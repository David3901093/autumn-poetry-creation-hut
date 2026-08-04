import { useState, useRef, useEffect } from 'react'
import { useEssayMessageStore, VISIBLE_RECENT } from '../../stores/essay-message'
import { useEssayConfigStore } from '../../stores/essay-config'
import { useEssayWorkStore } from '../../stores/essay-work'
import { useAppSettingsStore } from '../../stores/app-settings'
import { generateEssayStream, cleanOutput, loadStyles, getStyleById } from '../../lib/essay/generator'
import { exportConfig, pollForOutput, isFSASupported, resetKnownOutputs } from '../../lib/essay/zcode-bridge'
import { runAgent } from '../../lib/agent/agent-runner'
import { buildAgentSystemPrompt } from '../../lib/agent/agent-prompt'
import { assembleSystem } from '../../lib/essay/generator'
import type { EssayMessage } from '../../lib/types/essay'

interface Props {
  workId: number
}

/**
 * 命令区 —— 一问一答堆叠式（不聊天气泡）。
 * 用户输入指令 → AI 在下方堆叠输出卡片 → 卡片底部 [插入] 按钮。
 * 历史只显示最近 N 条，更早的折叠。
 */
export default function CommandPanel({ workId }: Props) {
  const { messages, load, add, markInserted, clear, historyExpanded, setHistoryExpanded } = useEssayMessageStore()
  const { config } = useEssayConfigStore()
  const work = useEssayWorkStore((s) => s.current)
  const updateBody = useEssayWorkStore((s) => s.updateBody)
  const flushNow = useEssayWorkStore((s) => s.flushNow)
  const saveSnapshot = useEssayWorkStore((s) => s.saveSnapshot)
  const zcodeMode = useAppSettingsStore((s) => s.zcodeModeEnabled)

  const [input, setInput] = useState('')
  const [streaming, setStreaming] = useState(false)
  const [streamText, setStreamText] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [progress, setProgress] = useState(0)
  const abortRef = useRef<AbortController | null>(null)
  const bottomRef = useRef<HTMLDivElement | null>(null)
  const progressTimer = useRef<ReturnType<typeof setInterval> | null>(null)

  // streaming 时启动模拟进度（3 分钟到 95%，结果出来跳 100%）
  useEffect(() => {
    if (streaming) {
      setProgress(0)
      progressTimer.current = setInterval(() => {
        setProgress((p) => {
          if (p >= 95) return 95 // 不到 100%，等结果出来才跳
          // 前 30 秒涨快，后面慢
          const inc = p < 30 ? 1.5 : p < 60 ? 0.8 : 0.3
          return Math.min(95, p + inc)
        })
      }, 1000)
    } else {
      if (progressTimer.current) { clearInterval(progressTimer.current); progressTimer.current = null }
      setProgress(100)
      setTimeout(() => setProgress(0), 1000)
    }
    return () => {
      if (progressTimer.current) { clearInterval(progressTimer.current); progressTimer.current = null }
    }
  }, [streaming])

  useEffect(() => {
    load(workId)
    setError(null)
    resetKnownOutputs()
    return () => {
      if (pollTimer.current) clearInterval(pollTimer.current)
    }
  }, [workId, load])

  // 滚到底
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages.length, streamText])

  // 决定可见消息：折叠时只看最近 N 条
  const visible = historyExpanded ? messages : messages.slice(-VISIBLE_RECENT)
  const hiddenCount = messages.length - visible.length

  const pollTimer = useRef<ReturnType<typeof setInterval> | null>(null)

  const handleZcodeMode = async (_userInput: string) => {
    // userInput 已存为 user 消息（send 函数里 add 了），ZCode 从消息历史里能看到
    if (!work) return
    // 检查浏览器支持
    if (!isFSASupported()) {
      setError('ZCode 模式需要 Chrome/Edge 浏览器（File System Access API）。请换浏览器或在设置里关闭 ZCode 模式。')
      return
    }
    // 获取形态信息
    const styles = loadStyles()
    const style = work.styleId ? getStyleById(styles, work.styleId) : undefined
    // 写出 config.json
    const ok = await exportConfig(
      work,
      config,
      style?.name ?? '',
      style?.sentenceBase ?? '',
      style?.promptHint ?? '',
    )
    if (!ok) {
      setError('无法写出配置文件。请在弹出的目录选择框里选择项目根目录。')
      return
    }
    // 提示用户去 ZCode 执行 /write
    setError(null)
    await add({ workId, type: 'idea', content: `配置已写出。请在 ZCode 执行 /write 生成《${work.title}》。生成完后切回浏览器，页面会自动读取结果。` })
    // 启动轮询（每 2 秒检查 作品/ 目录，30 秒超时）
    resetKnownOutputs()
    if (pollTimer.current) clearInterval(pollTimer.current)
    let elapsed = 0
    pollTimer.current = setInterval(async () => {
      elapsed += 2
      const newCount = await pollForOutput(workId)
      if (newCount > 0) {
        // 读到了新内容，重新加载消息
        await load(workId)
        if (pollTimer.current) { clearInterval(pollTimer.current); pollTimer.current = null }
      } else if (elapsed >= 60) {
        // 超时
        if (pollTimer.current) { clearInterval(pollTimer.current); pollTimer.current = null }
        setError('未检测到生成结果（60 秒超时）。请确认已在 ZCode 执行 /write。')
      }
    }, 2000)
  }

  const send = async () => {
    const text = input.trim()
    if (!text || streaming) return
    setInput('')
    setError(null)

    // 发指令前先 flush 正文（用户编辑过的正文立即存库，避免丢失）
    if (work?.id) await flushNow(work.id)

    // 1. 先存用户消息
    await add({ workId, type: 'user', content: text })

    // 2. ZCode 模式：写出 config + 提示用户 + 启动轮询
    if (zcodeMode && config?.genMode === 'zcode') {
      await handleZcodeMode(text)
      return
    }

    // 3. 流式调 AI（Agent 模式 vs 普通模式）
    const agentMode = useAppSettingsStore.getState().agentModeEnabled
    setStreaming(true)
    setStreamText('')
    const controller = new AbortController()
    abortRef.current = controller

    try {
      const styles = loadStyles()
      const style = work?.styleId ? getStyleById(styles, work.styleId) : undefined
      const history = useEssayMessageStore.getState().messages
      const bodyContext = work?.body ?? ''

      let acc = ''

      if (agentMode) {
        // === Agent 模式 ===
        const systemPrompt = buildAgentSystemPrompt({
          constitution: assembleSystem({ style, config }).split('【文体形态要求】')[0], // 取 constitution+persona 部分
          styleHint: style?.promptHint ?? '按用户选定的形态写作。',
          styleBase: style?.sentenceBase,
          topic: config?.topic,
          coreQuestion: config?.coreQuestion,
          stance: config?.stance,
          projectDirective: config?.projectDirective,
        })
        // 把 history 转成 ChatMessage[]
        const chatHistory = history.slice(-6).map((m) => ({
          role: (m.type === 'user' ? 'user' : 'assistant') as 'user' | 'assistant',
          content: m.content,
        }))
        const gen = runAgent({
          systemPrompt,
          history: chatHistory,
          userInput: text,
          bodyContext,
          signal: controller.signal,
          meta: { category: 'essay.agent', projectId: null },
          onStep: (step) => {
            // Agent 中间步骤作为 idea 消息显示
            add({ workId, type: 'idea', content: step.display })
          },
        })
        for await (const chunk of gen) {
          acc += chunk
          setStreamText(cleanOutput(acc))
        }
      } else {
        // === 普通模式（现有逻辑） ===
        const gen = generateEssayStream({
          style,
          config,
          history,
          bodyContext,
          userInput: text,
          signal: controller.signal,
          meta: { category: 'essay.command', projectId: null },
        })

        for await (const chunk of gen) {
          acc += chunk
          setStreamText(cleanOutput(acc))
        }
      }

      // 4. 流完，清洗后存为 draft（草稿，带 [插入] 按钮）
      const cleaned = cleanOutput(acc)
      if (cleaned.trim()) {
        await add({ workId, type: 'draft', content: cleaned })
      }
    } catch (e) {
      const msg = (e as Error).message || '生成失败'
      // AbortError 是用户主动停，不报错
      if (!(e instanceof Error && e.name === 'AbortError')) {
        setError(msg)
      }
    } finally {
      setStreaming(false)
      setStreamText('')
      abortRef.current = null
    }
  }

  const stop = () => {
    abortRef.current?.abort()
  }

  const insertDraft = async (m: EssayMessage) => {
    if (!work) return
    let next = work.body
    if (m.type === 'revision' && typeof m.replaceTarget === 'number') {
      // 改稿替换某段
      const paras = work.body.split(/\n\n+/)
      if (m.replaceTarget >= 0 && m.replaceTarget < paras.length) {
        paras[m.replaceTarget] = m.content
        next = paras.join('\n\n')
      } else {
        next = work.body + '\n\n' + m.content
      }
    } else {
      // 草稿追加
      next = work.body ? work.body + '\n\n' + m.content : m.content
    }
    await updateBody(workId, next)
    // 插入正文后存快照（版本历史）
    await saveSnapshot(workId, next, 'insert')
    if (m.id) await markInserted(m.id)
    // 插入后强制 flush 一次（连同侧边栏设定的未保存改动一起入库）
    if (work.id) await flushNow(work.id)
  }

  return (
    <div className="w-full h-full flex flex-col overflow-hidden">
      <div className="px-3 py-2 border-b border-border-subtle flex items-center justify-between">
        <span className="text-xs font-semibold text-text-secondary tracking-wider">对话</span>
        <button
          onClick={() => {
            if (messages.length === 0) return
            if (confirm('清空所有对话？已插入正文的内容不受影响，但命令区的对话记录将全部删除。')) {
              clear(workId)
            }
          }}
          disabled={messages.length === 0}
          className="text-[10px] text-text-muted hover:text-error disabled:opacity-30 transition-colors"
          title="清空所有对话记录"
        >
          清除对话
        </button>
      </div>

      {/* 消息列表 */}
      <div className="flex-1 overflow-auto px-3 py-3 space-y-2">
        {/* 折叠提示 */}
        {hiddenCount > 0 && !historyExpanded && (
          <button
            onClick={() => setHistoryExpanded(true)}
            className="w-full py-1 text-center text-xs text-text-muted hover:text-text-secondary border-y border-border"
          >
            ──── 更早的 {hiddenCount} 条对话（点击展开）────
          </button>
        )}
        {historyExpanded && messages.length > VISIBLE_RECENT && (
          <button
            onClick={() => setHistoryExpanded(false)}
            className="w-full py-1 text-center text-xs text-text-muted hover:text-text-secondary border-y border-border"
          >
            ──── 只看最近 {VISIBLE_RECENT} 条 ────
          </button>
        )}

        {visible.map((m) => (
          <MsgCard key={m.id} m={m} onInsert={() => insertDraft(m)} />
        ))}

        {/* 流式输出中 */}
        {streaming && streamText && (
          <div className="p-3 rounded-lg bg-bg-elevated border border-border">
            <Tag color="draft">AI 草稿（生成中…）</Tag>
            <p className="text-sm text-text-secondary whitespace-pre-wrap mt-1.5" style={{ fontFamily: 'var(--font-serif)' }}>
              {streamText}
            </p>
          </div>
        )}

        {/* 思考中（streaming 但还没收到第一个 chunk）-- 动态 loading + 进度 */}
        {streaming && !streamText && (
          <div className="p-4 rounded-lg bg-bg-elevated border border-border">
            <div className="flex items-center gap-2 mb-2">
              <span className="thinking-dot" />
              <span className="text-xs text-accent font-medium">Agent 思考中</span>
            </div>
            {/* 进度条 */}
            <div className="w-full h-1.5 bg-bg-hover rounded-full overflow-hidden">
              <div
                className="h-full bg-accent rounded-full transition-all duration-1000 ease-out"
                style={{ width: `${progress}%` }}
              />
            </div>
            <div className="flex justify-between mt-1.5">
              <span className="text-[10px] text-text-muted">
                {progress < 20 ? '规划步骤中…' : progress < 40 ? '查阅典籍库…' : progress < 70 ? '组织思辨与写作…' : '自查思辨边界…'}
              </span>
              <span className="text-[10px] text-text-muted">{Math.round(progress)}%</span>
            </div>
          </div>
        )}

        {error && (
          <div className="p-3 rounded-lg bg-error/10 border border-error/30 text-sm text-error">
            {error}
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* 输入区 */}
      <div className="border-t border-border p-3">
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); send() }
          }}
          placeholder="输入指令…（如：写一段武则天驯马狮子骢 / 改第2段语气更冷 / 给我下一步思路）"
          rows={3}
          className="w-full px-3 py-2 text-sm bg-bg-elevated border border-border rounded-lg text-text-primary resize-none focus:outline-none focus:border-accent"
          disabled={streaming}
        />
        <div className="flex items-center justify-between mt-2">
          <span className="text-[10px] text-text-muted">Ctrl+Enter 发送</span>
          {streaming ? (
            <button onClick={stop} className="px-3 py-1 text-sm border border-border rounded-lg text-text-secondary hover:bg-bg-hover">
              停止
            </button>
          ) : (
            <button
              onClick={send}
              disabled={!input.trim()}
              className="px-4 py-1 text-sm bg-accent text-white rounded-lg hover:bg-accent-hover disabled:opacity-40 font-medium"
            >
              发送
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

/** 单条消息卡片 */
function MsgCard({ m, onInsert }: { m: EssayMessage; onInsert: () => void }) {
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(m.content)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // 降级
      const ta = document.createElement('textarea')
      ta.value = m.content
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      document.body.removeChild(ta)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  if (m.type === 'user') {
    return (
      <div className="p-3 rounded-lg bg-bg-hover">
        <Tag color="user">你</Tag>
        <p className="text-sm text-text-primary mt-1.5 whitespace-pre-wrap">{m.content}</p>
      </div>
    )
  }
  const tagText = m.type === 'draft' ? 'AI 草稿' : m.type === 'revision' ? 'AI 改稿' : 'AI 思辨'
  const isIdea = m.type === 'idea'
  return (
    <div className={[
      'p-3 rounded-lg border',
      isIdea ? 'bg-bg-elevated border-border-subtle' : 'bg-bg-elevated border-border',
    ].join(' ')}>
      <Tag color={m.type}>{tagText}</Tag>
      <p className="text-sm text-text-secondary whitespace-pre-wrap mt-1.5" style={{ fontFamily: 'var(--font-serif)' }}>
        {m.content}
      </p>
      <div className="mt-2 flex items-center gap-2">
        {/* 复制按钮（所有 AI 卡片都有，含思辨） */}
        <button
          onClick={handleCopy}
          className={[
            'px-2 py-0.5 text-xs rounded border transition-colors',
            copied
              ? 'border-success text-success'
              : 'border-border text-text-muted hover:text-text-primary hover:bg-bg-hover',
          ].join(' ')}
        >
          {copied ? '已复制' : '复制'}
        </button>
        {/* 插入按钮（草稿/改稿才有，思辨没有） */}
        {!isIdea && (
          <button
            onClick={onInsert}
            disabled={m.inserted}
            className={[
              'px-2 py-0.5 text-xs rounded border transition-colors',
              m.inserted
                ? 'border-border text-text-muted cursor-default'
                : 'border-accent text-accent hover:bg-accent-soft',
            ].join(' ')}
          >
            {m.inserted ? '已插入' : '插入正文'}
          </button>
        )}
      </div>
    </div>
  )
}

function Tag({ color, children }: { color: string; children: React.ReactNode }) {
  const cls = {
    user: 'text-text-muted',
    draft: 'text-accent',
    revision: 'text-accent',
    idea: 'text-info',
  }[color] || 'text-text-muted'
  return <span className={['text-[10px] font-medium', cls].join(' ')}>{children}</span>
}
