import { useState, useRef, useEffect } from 'react'
import { useEssayMessageStore, VISIBLE_RECENT } from '../../stores/essay-message'
import { useEssayConfigStore } from '../../stores/essay-config'
import { useEssayWorkStore } from '../../stores/essay-work'
import { useAppSettingsStore } from '../../stores/app-settings'
import { generateEssayStream, cleanOutput, loadStyles, getStyleById } from '../../lib/essay/generator'
import { exportConfig, pollForOutput, isFSASupported, resetKnownOutputs } from '../../lib/essay/zcode-bridge'
import { createAgentRunner, type AgentRunner } from '../../lib/agent/agent-runner'
import { buildAgentSystemPrompt } from '../../lib/agent/agent-prompt'
import { formatAIError } from '../../lib/ai/format-ai-error'
import { assembleSystem } from '../../lib/essay/generator'
import type { EssayMessage } from '../../lib/types/essay'
import type { QuestionPayload } from '../../lib/agent/tools'

interface Props {
  workId: number
}

/**
 * 命令区 —— 一问一答堆叠式（不聊天气泡）。
 * 用户输入指令 → AI 在下方堆叠输出卡片 → 卡片底部 [插入] 按钮。
 * 历史只显示最近 N 条，更早的折叠。
 */
export default function CommandPanel({ workId }: Props) {
  const { messages, load, add, markInserted, markAnswered, clear, historyExpanded, setHistoryExpanded } = useEssayMessageStore()
  const { config } = useEssayConfigStore()
  const work = useEssayWorkStore((s) => s.current)
  const updateBody = useEssayWorkStore((s) => s.updateBody)
  const flushNow = useEssayWorkStore((s) => s.flushNow)
  const saveSnapshot = useEssayWorkStore((s) => s.saveSnapshot)
  const zcodeMode = useAppSettingsStore((s) => s.zcodeModeEnabled)
  const agentMode = useAppSettingsStore((s) => s.agentModeEnabled)

  const [input, setInput] = useState('')
  const [streaming, setStreaming] = useState(false)
  const [streamText, setStreamText] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [progress, setProgress] = useState(0)
  const abortRef = useRef<AbortController | null>(null)
  const bottomRef = useRef<HTMLDivElement | null>(null)
  const progressTimer = useRef<ReturnType<typeof setInterval> | null>(null)
  // 苏格拉底模式:Agent runner 句柄(反问暂停后用它 resume)
  const runnerRef = useRef<AgentRunner | null>(null)
  // 直写模式:本次 send 强制直出(不反问、放开篇幅),发送后重置
  const [forceDirectWrite, setForceDirectWrite] = useState(false)
  // 当前等待回答的反问 payload(用于渲染选项卡片 + 自定义输入)
  const [pendingQuestion, setPendingQuestion] = useState<QuestionPayload | null>(null)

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
    // 提示用户去 ZCode 执行 /写
    setError(null)
    await add({ workId, type: 'idea', content: `配置已写出到项目根目录。现在请切换到 ZCode 桌面程序，执行 /写 生成《${work.title}》。完成后切回浏览器，页面会自动检测生成结果（最长 60 秒）。` })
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

    // 3. 流式调 AI（Agent 模式 vs 普通模式）-- agentMode 取自顶部订阅
    setStreaming(true)
    setStreamText('')
    const controller = new AbortController()
    abortRef.current = controller

    // 捕获本次的直写标志(发送后立即重置,下次回苏格拉底)
    const directWrite = forceDirectWrite
    setForceDirectWrite(false)
    // 反问暂停标志(本地,避免 React state 时序问题)
    let paused = false

    try {
      const styles = loadStyles()
      const style = work?.styleId ? getStyleById(styles, work.styleId) : undefined
      const history = useEssayMessageStore.getState().messages
      const bodyContext = work?.body ?? ''

      let acc = ''

      if (agentMode) {
        // === Agent 模式(苏格拉底) ===
        const systemPrompt = buildAgentSystemPrompt({
          constitution: (await assembleSystem({ style, config })).split('【文体形态要求】')[0], // 取 constitution+persona 部分
          styleHint: style?.promptHint ?? '按用户选定的形态写作。',
          styleBase: style?.sentenceBase,
          topic: config?.topic,
          coreQuestion: config?.coreQuestion,
          stance: config?.stance,
          projectDirective: config?.projectDirective,
          forceDirectWrite: directWrite,
        })
        // 把 history 转成 ChatMessage[]
        const chatHistory = history.slice(-6).map((m) => ({
          role: (m.type === 'user' ? 'user' : 'assistant') as 'user' | 'assistant',
          content: m.content,
        }))
        const runner = createAgentRunner({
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
        runnerRef.current = runner
        // 消费 runner 产出(可能 yield question 暂停,或 yield text 累积)
        for await (const item of runner) {
          if (item.type === 'question') {
            // 反问:存为 question 消息,暂停等用户回答
            await add({ workId, type: 'question', content: item.payload.prompt, questionData: item.payload })
            setPendingQuestion(item.payload)
            paused = true
            return
          } else {
            // 正文片段:累积流式显示
            acc += item.text
            setStreamText(cleanOutput(acc))
          }
        }
        // runner 正常结束(无反问)-> 存为 draft
        const cleaned = cleanOutput(acc)
        if (cleaned.trim()) {
          await add({ workId, type: 'draft', content: cleaned })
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
        // 4. 流完，清洗后存为 draft（草稿，带 [插入] 按钮）
        const cleaned = cleanOutput(acc)
        if (cleaned.trim()) {
          await add({ workId, type: 'draft', content: cleaned })
        }
      }
    } catch (e) {
      // AbortError 是用户主动停，不报错
      if (!(e instanceof Error && e.name === 'AbortError')) {
        setError(formatAIError(e))
      }
    } finally {
      setStreaming(false)
      setStreamText('')
      abortRef.current = null
      // 反问暂停时保留 runnerRef(供 answerQuestion resume);其它情况清掉
      if (!paused) {
        runnerRef.current = null
      }
    }
  }

  /**
   * 回答 Agent 的反问,把答案喂回 runner 继续。
   * answer 可以是用户点的选项 label,也可以是自定义输入。
   */
  const answerQuestion = async (answer: string) => {
    const runner = runnerRef.current
    if (!runner || !pendingQuestion) return
    // 1. 存用户回答为 user 消息
    await add({ workId, type: 'user', content: answer })
    // 2. 标记最近一条未回答的 question 消息为已回答
    const msgs = useEssayMessageStore.getState().messages
    for (let i = msgs.length - 1; i >= 0; i--) {
      if (msgs[i].type === 'question' && !msgs[i].answered && msgs[i].id) {
        await markAnswered(msgs[i].id!)
        break
      }
    }
    setPendingQuestion(null)
    setStreamText('')
    // streaming 保持 true(还在一次会话里)

    try {
      let acc = ''
      for await (const item of runner.resume(answer)) {
        if (item.type === 'question') {
          // 继续反问
          await add({ workId, type: 'question', content: item.payload.prompt, questionData: item.payload })
          setPendingQuestion(item.payload)
          return
        } else {
          acc += item.text
          setStreamText(cleanOutput(acc))
        }
      }
      // 结束 -> 存 draft
      const cleaned = cleanOutput(acc)
      if (cleaned.trim()) {
        await add({ workId, type: 'draft', content: cleaned })
      }
    } catch (e) {
      const msg = (e as Error).message || '生成失败'
      if (!(e instanceof Error && e.name === 'AbortError')) {
        setError(msg)
      }
    } finally {
      setStreaming(false)
      setStreamText('')
      abortRef.current = null
      runnerRef.current = null
    }
  }

  const stop = () => {
    abortRef.current?.abort()
    // 反问暂停时点停止:清掉等待状态
    if (pendingQuestion) {
      setPendingQuestion(null)
      setStreaming(false)
      runnerRef.current = null
    }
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
        {pendingQuestion ? (
          /* 反问等待:显示选项 + 自定义输入,替代普通输入框 */
          <PendingQuestionInput
            payload={pendingQuestion}
            onAnswer={answerQuestion}
            onSkip={() => {
              // 跳过反问 = 当作"不回答,直接按你的判断写"
              answerQuestion('（跳过反问，请按你的判断直接写）')
            }}
          />
        ) : (
          <>
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() }
              }}
              placeholder="输入指令…（如：写一段武则天驯马狮子骢 / 改第2段语气更冷 / 给我下一步思路）"
              rows={3}
              className="w-full px-3 py-2 text-sm bg-bg-elevated border border-border rounded-lg text-text-primary resize-none focus:outline-none focus:border-accent"
              disabled={streaming}
            />
            <div className="flex items-center justify-between mt-2">
              <div className="flex items-center gap-2">
                <span className="text-[10px] text-text-muted">Enter 发送 · Shift+Enter 换行</span>
                {/* 直写钮:仅 agent 模式显示。点击后本次强制直出(不反问、放开篇幅) */}
                {agentMode && !streaming && (
                  <button
                    onClick={() => setForceDirectWrite((v) => !v)}
                    title="开启后,本次发送直接输出正文,不反问、不限 300 字。发送后自动关闭。"
                    className={[
                      'px-1.5 py-0.5 text-[10px] rounded border transition-colors',
                      forceDirectWrite
                        ? 'border-accent text-accent bg-accent-soft'
                        : 'border-border text-text-muted hover:text-text-primary hover:bg-bg-hover',
                    ].join(' ')}
                  >
                    ✍ 直写{forceDirectWrite ? ' ✓' : ''}
                  </button>
                )}
              </div>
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
          </>
        )}
      </div>
    </div>
  )
}

/**
 * 反问等待时的输入组件:显示选项按钮 + 自定义输入框。
 */
function PendingQuestionInput({
  payload,
  onAnswer,
  onSkip,
}: {
  payload: QuestionPayload
  onAnswer: (answer: string) => void
  onSkip: () => void
}) {
  const [custom, setCustom] = useState('')
  return (
    <div className="space-y-2">
      <div className="text-[10px] text-warning font-medium">❓ AI 反问 · 请选择或作答</div>
      {payload.options.length > 0 && (
        <div className="space-y-1.5">
          {payload.options.map((opt, i) => (
            <button
              key={i}
              onClick={() => onAnswer(opt.label)}
              className="w-full text-left p-2 rounded-lg border border-border bg-bg-elevated hover:border-accent hover:bg-accent-soft transition-colors"
            >
              <div className="text-sm text-text-primary font-medium">{opt.label}</div>
              {opt.note && <div className="text-[11px] text-text-muted mt-0.5">{opt.note}</div>}
            </button>
          ))}
        </div>
      )}
      {payload.allowCustom && (
        <div className="flex gap-2">
          <input
            value={custom}
            onChange={(e) => setCustom(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && custom.trim()) { e.preventDefault(); onAnswer(custom.trim()) }
            }}
            placeholder="或输入你的回答…"
            className="flex-1 px-3 py-1.5 text-sm bg-bg-elevated border border-border rounded-lg text-text-primary focus:outline-none focus:border-accent"
          />
          <button
            onClick={() => custom.trim() && onAnswer(custom.trim())}
            disabled={!custom.trim()}
            className="px-3 py-1.5 text-sm bg-accent text-white rounded-lg hover:bg-accent-hover disabled:opacity-40"
          >
            回答
          </button>
        </div>
      )}
      <button
        onClick={onSkip}
        className="w-full py-1 text-[10px] text-text-muted hover:text-text-secondary transition-colors"
      >
        跳过反问，让 AI 自行判断
      </button>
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

  // 反问卡片:显示反问语 + 选项(只读,已答的标"已回应")
  if (m.type === 'question') {
    return (
      <div className="p-3 rounded-lg border bg-bg-elevated border-warning/40">
        <Tag color="question">❓ AI 反问{m.answered ? ' · 已回应' : ''}</Tag>
        <p className="text-sm text-text-secondary whitespace-pre-wrap mt-1.5" style={{ fontFamily: 'var(--font-serif)' }}>
          {m.content}
        </p>
        {m.questionData && m.questionData.options.length > 0 && (
          <div className="mt-2 space-y-1">
            {m.questionData.options.map((opt, i) => (
              <div key={i} className="p-1.5 rounded border border-border-subtle text-xs text-text-secondary">
                <span className="font-medium text-text-primary">{opt.label}</span>
                {opt.note && <span className="text-text-muted"> — {opt.note}</span>}
              </div>
            ))}
          </div>
        )}
        <div className="mt-2">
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
        </div>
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
      {/* 苏格拉底模式出文体量标注:draft 超 300 字提醒较长 */}
      {m.type === 'draft' && m.content.length > 300 && (
        <div className="mt-1 text-[10px] text-warning">⚠ 较长（{m.content.length} 字），确认是否插入</div>
      )}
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
    question: 'text-warning',
  }[color] || 'text-text-muted'
  return <span className={['text-[10px] font-medium', cls].join(' ')}>{children}</span>
}
