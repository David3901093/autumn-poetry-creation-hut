import { useState, useEffect, useRef, useCallback } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAIConfigStore } from '../../stores/ai-config'
import { useInspirationStore } from '../../stores/inspiration'
import { useEssayWorkStore } from '../../stores/essay-work'
import { useCategoryStore } from '../../stores/category'
import { buildInspirationAgentSystemPrompt } from '../../lib/agent/agent-prompt'
import { createAgentRunner } from '../../lib/agent/agent-runner'
import { cleanStreamChunk, cleanDisplayText } from '../../lib/agent/clean-text'
import { loadMemoriesForPrompt, formatMemoryBlock, bumpMemoryHit } from '../../lib/agent/memory-api'
import { useAgentMemoryStore } from '../../stores/agent-memory'
import { formatAIError } from '../../lib/ai/format-ai-error'
import { MarkdownLite } from '../shared/MarkdownLite'
import MemoryPanel from './MemoryPanel'

/**
 * 全局机器人助手「小秋」 -- 可自由拖动 / 自由缩放 / 可插入编辑区的对话窗口。
 *
 * 底层走 agent-runner（ReAct 循环 + 工具执行 + 可恢复反问）。
 * 能力要点：
 * - 会主动 [THINK] 展示思考、[PLAN] 规划、[SEARCH]/[QUOTE] 查典籍、[CHECK] 自查
 * - 遇到方向不明 / 设定矛盾时 [ASK] 反问，暂停等人，把选择权交给用户
 * - 用户回答后 runner.resume(answer) 继续，多轮迭代直到产出
 * - 在散文详情页时，产出可一键"插入编辑区"（追加到正文并留快照）
 * - 用户全程可 abort（关闭面板/切页面）
 *
 * 窗口行为：
 * - 拖动：鼠标按下标题栏 → 移动时更新 left/top
 * - 缩放：右下角 nwse-resize 手柄，宽度 280~900px、高度 280~80vh
 * - 记忆：位置 + 尺寸存 localStorage，跨会话保持
 */

const WINDOW_STATE_KEY = 'autumn-agent-window-state'
const DEFAULT_WIDTH = 360
const DEFAULT_HEIGHT = 440
const MIN_W = 280
const MAX_W = 900
const MIN_H = 280

interface ChatMsg {
  role: 'user' | 'assistant' | 'status'
  content: string
}

interface WindowState {
  left: number
  top: number
  width: number
  height: number
}

function defaultWindowState(): WindowState {
  return {
    left: 24,
    top: 24,
    width: DEFAULT_WIDTH,
    height: DEFAULT_HEIGHT,
  }
}

function loadWindowState(): WindowState {
  try {
    const raw = localStorage.getItem(WINDOW_STATE_KEY)
    if (!raw) return defaultWindowState()
    const s = JSON.parse(raw) as Partial<WindowState>
    const vw = window.innerWidth
    const vh = window.innerHeight
    const w = Math.max(MIN_W, Math.min(MAX_W, s.width ?? DEFAULT_WIDTH))
    const h = Math.max(MIN_H, Math.min(Math.floor(vh * 0.8), s.height ?? DEFAULT_HEIGHT))
    return {
      left: Math.max(0, Math.min(vw - w, s.left ?? 24)),
      top: Math.max(0, Math.min(vh - h, s.top ?? 24)),
      width: w,
      height: h,
    }
  } catch {
    return defaultWindowState()
  }
}

function saveWindowState(s: WindowState): void {
  try {
    localStorage.setItem(WINDOW_STATE_KEY, JSON.stringify(s))
  } catch { /* ignore */ }
}

export default function AgentAssistant() {
  const location = useLocation()
  const navigate = useNavigate()

  // ── 面板状态 ──
  const [open, setOpen] = useState(false)
  const [hovered, setHovered] = useState(false)
  const [messages, setMessages] = useState<ChatMsg[]>([])
  const [input, setInput] = useState('')
  const [streaming, setStreaming] = useState(false)
  const [streamText, setStreamText] = useState('')
  const [pendingQuestionPrompt, setPendingQuestionPrompt] = useState<string | null>(null)
  const [pendingQuestionOptions, setPendingQuestionOptions] = useState<
    Array<{ label: string; note?: string }>
  >([])
  const [pendingQuestionAllowCustom, setPendingQuestionAllowCustom] = useState(true)
  const [inserting, setInserting] = useState(false)
  const [insertToast, setInsertToast] = useState<string | null>(null)

  // ── 窗口几何 ──
  const [win, setWin] = useState<WindowState>(loadWindowState)

  const questionResolveRef = useRef<((answer: string) => void) | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  const bottomRef = useRef<HTMLDivElement | null>(null)
  const panelRef = useRef<HTMLDivElement | null>(null)

  // 跨页面感知
  const activeCategory = useCategoryStore((s) => s.active)
  const essayCurrent = useEssayWorkStore((s) => s.current)
  const inspirationCurrent = useInspirationStore((s) => s.current)
  const inspirationMessages = useInspirationStore((s) => s.messages)

  // 是否在散文详情页（有 workId）
  const essayWorkId = (() => {
    const m = location.pathname.match(/^\/essay\/(\d+)/)
    return m ? Number(m[1]) : null
  })()
  const inEssayDetail = essayWorkId !== null && essayCurrent?.id === essayWorkId

  const getContext = (): string => {
    const path = location.pathname
    if (path.startsWith('/essay/')) {
      const body = essayCurrent?.body ?? ''
      const bodyLen = body.trim().length
      const BODY_LIMIT = 4000
      const bodyExcerpt = bodyLen > BODY_LIMIT
        ? body.slice(0, BODY_LIMIT) + '\n\n（前文省略，共 ' + bodyLen + ' 字）'
        : body
      return `用户正在散文工作区，作品《${essayCurrent?.title ?? '未命名'}》${essayCurrent?.styleId ? `，形态：${essayCurrent.styleId}` : ''}，正文已写 ${bodyLen} 字。${bodyExcerpt ? `\n\n当前正文：\n${bodyExcerpt}` : ''}`
    }
    if (path.startsWith('/inspiration')) {
      return `用户正在灵感沙龙，当前会话《${inspirationCurrent?.title ?? '新会话'}》，已对话 ${inspirationMessages.length} 轮。`
    }
    if (path === '/' || path === '/autumn/') {
      return `用户在首页，当前选中大类：${activeCategory}。`
    }
    return '用户在浏览应用。'
  }

  const getSuggestion = (): string => {
    const path = location.pathname
    if (path.startsWith('/essay/')) {
      const bodyLen = essayCurrent?.body?.trim().length ?? 0
      if (bodyLen === 0) return '你的正文还是空的。要不要我帮你写第一段？'
      if (bodyLen < 200) return '正文刚开始，需要我继续写下去吗？'
      return '正文已有一定篇幅。要不要我检查一下思辨是否到位？'
    }
    if (path.startsWith('/inspiration')) {
      if (inspirationMessages.length === 0) return '想聊点什么？可以是某个历史人物的争议、一个写作冲动、或一个解不开的情节。'
      if (inspirationMessages.length < 4) return '我们聊了几个轮次了。要不要深入某个方向？'
      return '对话积累得差不多了。需要我帮你整理成大纲吗？'
    }
    return '有什么我可以帮你的？'
  }

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages.length, streamText, pendingQuestionPrompt])

  function aiConfigRef() {
    const aiConfig = useAIConfigStore.getState().config
    if (!aiConfig.apiKey) throw new Error('未配置 AI API Key，请先到设置页配置。')
    return aiConfig
  }

  function buildSystemPrompt(memoryBlock?: string): string {
    const memorySection = memoryBlock ? `\n\n${memoryBlock}` : ''
    return `你是秋天的怀念文创小助手的内置助手「小秋」。${buildInspirationAgentSystemPrompt(memoryBlock)}

当前上下文：${getContext()}${memorySection}

你是悬浮在右下角的轻量助手窗口：
- 回答默认简洁（2-5 句话），必要时用反问引导方向，不要一次性吐长文。
- 遇到方向未定 / 设定矛盾 / 想探讨时，用 [ASK] 反问，给用户选项或开放提问，把选择权交回用户。
- 需要引经据典时，用 [SEARCH: 关键词] 或 [QUOTE: 篇名] 查原文，再引用分析。
- 每次行动前用 [THINK] 一句话告诉用户在想什么，让用户看见你的思考。
- 用户明确要产出正文（写/续写/帮我写/就按X写/扩写/补全），直接写，不受篇幅限制。
- 在散文详情页时，如果你产出的是正文，我会把内容一键插入到用户当前作品的编辑区正文末尾。
- 如果用户的问题需要详细展开（例如"生成一篇完整散文"），建议去对应功能页面，这里只做点拨。`
  }

  // ──────────────────────────────────────────────────────────
  // 拖拽：mousedown 在标题栏直接挂 window 监听，mouseup 摘掉。
  // （不用 ref + effect，因为 ref 变化不触发 re-render，监听器永远挂不上。）
  // ──────────────────────────────────────────────────────────
  const handleTitleMouseDown = useCallback((e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('button')) return
    e.preventDefault()
    const startX = e.clientX
    const startY = e.clientY
    const startLeft = win.left
    const startTop = win.top
    const w = win.width
    const h = win.height

    const onMove = (ev: MouseEvent) => {
      const vw = window.innerWidth
      const vh = window.innerHeight
      const left = Math.max(0, Math.min(vw - w, startLeft + (ev.clientX - startX)))
      const top = Math.max(0, Math.min(vh - h, startTop + (ev.clientY - startY)))
      setWin((s) => {
        const ns = { ...s, left, top }
        saveWindowState(ns)
        return ns
      })
    }
    const onUp = () => {
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
    }
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
  }, [win])

  // ──────────────────────────────────────────────────────────
  // 缩放（右下角手柄）：同上，mousedown 直接挂监听。
  // ──────────────────────────────────────────────────────────
  const handleResizeMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    const startX = e.clientX
    const startY = e.clientY
    const startW = win.width
    const startH = win.height

    const onMove = (ev: MouseEvent) => {
      const maxH = Math.floor(window.innerHeight * 0.8)
      const newW = Math.max(MIN_W, Math.min(MAX_W, startW + (ev.clientX - startX)))
      const newH = Math.max(MIN_H, Math.min(maxH, startH + (ev.clientY - startY)))
      setWin((s) => {
        const ns = { ...s, width: newW, height: newH }
        saveWindowState(ns)
        return ns
      })
    }
    const onUp = () => {
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
    }
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
  }, [win])

  // ──────────────────────────────────────────────────────────
  // Agent 驱动
  // ──────────────────────────────────────────────────────────
  async function driveAgent(initialInput: string): Promise<void> {
    const controller = new AbortController()
    abortRef.current = controller

    let assistantAcc = ''
    setStreaming(true)
    setStreamText('')

    try {
      aiConfigRef()
      // 读长期记忆,按 score 排序取 Top N,注入 prompt;并 bump 命中统计
      const mems = await loadMemoriesForPrompt('global')
      const memoryBlock = formatMemoryBlock(mems)
      if (mems.length) {
        void bumpMemoryHit(mems.map((m) => m.id!).filter((id) => id != null)).catch(() => {})
      }
      const systemPrompt = buildSystemPrompt(memoryBlock)
      const history = messages
        .filter((m) => m.role === 'user' || m.role === 'assistant')
        .slice(-10)
        .map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content }))

      const runner = createAgentRunner({
        systemPrompt,
        history,
        userInput: initialInput,
        signal: controller.signal,
        meta: { category: 'agent.assistant', projectId: null },
        maxRounds: 6,
        onStep: (step) => {
          setMessages((m) => [...m, { role: 'status', content: step.display }])
        },
        context: {
          essayWorkId,
          inspirationSessionId: useInspirationStore.getState().current?.id ?? null,
          navigate,
        },
      })

      let gen = runner[Symbol.asyncIterator]()

      while (true) {
        const { value, done } = await gen.next()
        if (done) break
        const item = value as {
          type: string
          text?: string
          payload?: {
            prompt: string
            options: Array<{ label: string; note?: string }>
            allowCustom?: boolean
          }
        }

        if (item.type === 'question' && item.payload) {
          if (assistantAcc.trim()) {
            const cleaned = cleanDisplayText(assistantAcc)
            if (cleaned) {
              setMessages((m) => [...m, { role: 'assistant', content: cleaned }])
            }
            assistantAcc = ''
          }
          const payload = item.payload
          setPendingQuestionPrompt(payload.prompt)
          setPendingQuestionOptions(payload.options ?? [])
          setPendingQuestionAllowCustom(payload.allowCustom ?? true)

          const answer = await new Promise<string>((resolve) => {
            questionResolveRef.current = resolve
          })

          gen = runner.resume(answer)[Symbol.asyncIterator]()
        } else if (item.type === 'text') {
          assistantAcc += item.text ?? ''
          setStreamText(cleanStreamChunk(assistantAcc))
        }
      }

      const cleaned = cleanDisplayText(assistantAcc)
      if (cleaned.trim()) {
        setMessages((m) => [...m, { role: 'assistant', content: cleaned }])
      }
    } catch (e) {
      if (e instanceof Error && e.name === 'AbortError') return
      setMessages((m) => [...m, { role: 'assistant', content: '出错了：' + formatAIError(e) }])
    } finally {
      setStreaming(false)
      setStreamText('')
      setPendingQuestionPrompt(null)
      setPendingQuestionOptions([])
      setPendingQuestionAllowCustom(true)
      questionResolveRef.current = null
      abortRef.current = null
    }
  }

  const send = async () => {
    const text = input.trim()
    if (!text) return
    setInput('')
    setMessages((m) => [...m, { role: 'user', content: text }])

    try {
      aiConfigRef()
    } catch (e) {
      setMessages((m) => [...m, { role: 'assistant', content: (e as Error).message }])
      return
    }

    await driveAgent(text)
  }

  const handleAnswer = () => {
    const answer = input.trim()
    if (!answer) return
    setInput('')
    setMessages((m) => [...m, { role: 'user', content: answer }])
    questionResolveRef.current?.(answer)
    questionResolveRef.current = null
    setPendingQuestionPrompt(null)
    setPendingQuestionOptions([])
    setPendingQuestionAllowCustom(true)
  }

  const handleSend = async () => {
    if (pendingQuestionPrompt) {
      handleAnswer()
      return
    }
    await send()
  }

  // ──────────────────────────────────────────────────────────
  // 插入编辑区（散文详情页）
  // ──────────────────────────────────────────────────────────
  const handleInsertToEditor = async () => {
    if (!inEssayDetail || !essayCurrent) return
    // 优先取当前流式文本；没有则取最近一条 assistant 正文
    let content = streamText.trim()
    if (!content) {
      const last = messages
        .filter((m) => m.role === 'assistant')
        .slice(-1)[0]
      content = last?.content?.trim() ?? ''
    }
    if (!content) return
    // 再清洗一次，确保不含 [THINK]/[ASK] 等残留
    const cleaned = cleanDisplayText(content)
    if (!cleaned) return

    const id = essayCurrent.id
    if (!id) return

    setInserting(true)
    setInsertToast(null)
    try {
      const store = useEssayWorkStore.getState()
      const currentBody = store.current?.body ?? ''
      const separator = currentBody.trim() ? '\n\n' : ''
      const newBody = currentBody + separator + cleaned

      // 先留快照（insert 来源）
      await store.saveSnapshot(id, currentBody, 'insert')
      // 写入新正文
      await store.updateBody(id, newBody)

      setInsertToast('✓ 已插入编辑区')
      setTimeout(() => setInsertToast(null), 2500)
    } catch (e) {
      setInsertToast('✗ 插入失败：' + (e as Error).message)
      setTimeout(() => setInsertToast(null), 3500)
    } finally {
      setInserting(false)
    }
  }

  // 面板关闭 / 切到设置页 -> 中断
  useEffect(() => {
    if (!open && abortRef.current) {
      abortRef.current.abort()
      abortRef.current = null
      setStreaming(false)
      setStreamText('')
      setPendingQuestionPrompt(null)
      setPendingQuestionOptions([])
      questionResolveRef.current?.('（用户关闭了对话框）')
      questionResolveRef.current = null
    }
  }, [open])

  useEffect(() => {
    if (location.pathname.startsWith('/settings') && abortRef.current) {
      abortRef.current.abort()
      abortRef.current = null
      setStreaming(false)
      setStreamText('')
      setPendingQuestionPrompt(null)
      setPendingQuestionOptions([])
      questionResolveRef.current?.('（用户离开了对话）')
      questionResolveRef.current = null
    }
  }, [location.pathname])

  if (location.pathname.startsWith('/settings')) return null

  const hasPendingQuestion = !!pendingQuestionPrompt

  // ──────────────────────────────────────────────────────────
  // 渲染
  // ──────────────────────────────────────────────────────────
  return (
    <>
      {!open && (
        <div
          className="fixed bottom-6 right-0 z-40"
          style={{ width: 52, height: 52 }}
          onMouseEnter={() => setHovered(true)}
          onMouseLeave={() => setHovered(false)}
        >
          <div
            className="absolute right-0 top-1/2 rounded-l-full transition-opacity duration-200"
            style={{ width: 5, height: 46, background: 'var(--accent)', opacity: hovered ? 0 : 0.8, transform: 'translateY(-50%)' }}
          />
          <button
            onClick={() => {
              setOpen(true)
              if (messages.length === 0) {
                setMessages([{ role: 'assistant', content: getSuggestion() }])
              }
            }}
            className="absolute top-1/2 right-1 rounded-full shadow-lg flex items-center justify-center w-10 h-10"
            style={{
              background: 'var(--accent)', color: 'white',
              transform: hovered ? 'translate(0, -50%)' : 'translate(120%, -50%)',
              transition: 'transform 0.3s cubic-bezier(0.16, 1, 0.3, 1)',
            }}
            title="小秋"
          >
            <span className="text-lg">🌿</span>
          </button>
        </div>
      )}

      {open && (
        <div
          ref={panelRef}
          className="fixed z-50 bg-bg-surface border border-border rounded-2xl shadow-2xl flex flex-col overflow-hidden"
          style={{
            left: win.left,
            top: win.top,
            width: win.width,
            height: win.height,
            minWidth: MIN_W,
            minHeight: MIN_H,
          }}
        >
          {/* 标题栏 —— 拖动起点 */}
          <div
            className="flex items-center justify-between px-4 py-2 border-b border-border bg-bg-elevated cursor-grab active:cursor-grabbing select-none"
            onMouseDown={handleTitleMouseDown}
            style={{ touchAction: 'none' }}
          >
            <span className="text-xs font-medium text-text-primary">🌿 小秋</span>
            <div className="flex items-center gap-2">
              {inEssayDetail && (
                <button
                  onClick={handleInsertToEditor}
                  disabled={!streamText && !messages.some((m) => m.role === 'assistant') || inserting || streaming}
                  className="text-[10px] px-2 py-0.5 rounded-full bg-accent-soft hover:bg-accent/20 border border-accent/30 text-text-primary disabled:opacity-40 transition-colors"
                  title="把小秋当前的产出追加到散文编辑区正文末尾（会留一条快照）"
                >
                  {inserting ? '写入中…' : '📝 写入编辑区'}
                </button>
              )}
              <button
                onClick={() => useAgentMemoryStore.getState().setPanelOpen(true)}
                className="text-[10px] px-2 py-0.5 rounded-full hover:bg-bg-surface text-text-muted hover:text-text-primary transition-colors"
                title="查看/管理小秋的长期记忆"
              >
                🧠
              </button>
              {insertToast && (
                <span className="text-[10px] text-accent font-medium">{insertToast}</span>
              )}
              <button
                onClick={() => setOpen(false)}
                className="text-text-muted hover:text-text-primary text-xs"
              >
                ✕
              </button>
            </div>
          </div>

          {/* 消息区 */}
          <div className="flex-1 overflow-auto p-3 space-y-2 min-h-0">
            {messages.map((m, i) => (
              <div key={i} className={[
                'p-2.5 rounded-lg text-xs',
                m.role === 'user'
                  ? 'bg-accent-soft ml-4'
                  : m.role === 'status'
                    ? 'bg-bg-elevated mr-4 border-l-2 border-accent/40'
                    : 'bg-bg-elevated mr-4',
              ].join(' ')}>
                {m.role === 'assistant' && (
                  <div className="text-[9px] text-accent font-medium mb-0.5">小秋</div>
                )}
                {m.role === 'status' && (
                  <div className="text-[9px] text-text-muted font-medium mb-0.5">正在思考</div>
                )}
                <div className={m.role === 'user' ? 'text-text-primary' : 'text-text-secondary sf-prose'}>
                  {m.role === 'assistant' || m.role === 'status' ? (
                    <MarkdownLite text={m.content} />
                  ) : m.content}
                </div>
              </div>
            ))}

            {streaming && streamText && (
              <div className="p-2.5 rounded-lg bg-bg-elevated mr-4">
                <div className="text-[9px] text-accent font-medium mb-0.5">小秋</div>
                <div className="text-xs text-text-secondary sf-prose">
                  <MarkdownLite text={streamText} />
                </div>
              </div>
            )}

            {streaming && !streamText && !hasPendingQuestion && (
              <div className="p-2.5 rounded-lg bg-bg-elevated mr-4 text-center">
                <span className="thinking-dot mr-1" />
                <span className="text-[10px] text-text-muted">思考中…</span>
              </div>
            )}

            {hasPendingQuestion && (
              <div className="p-2.5 rounded-lg bg-bg-elevated mr-4 border-l-2 border-accent/60 space-y-1.5">
                <div className="text-[9px] text-accent font-medium mb-0.5">❓ 小秋问你</div>
                <div className="text-xs text-text-secondary">
                  <MarkdownLite text={pendingQuestionPrompt} />
                </div>
                {pendingQuestionOptions.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-1">
                    {pendingQuestionOptions.map((o, oi) => (
                      <button
                        key={oi}
                        onClick={() => {
                          setInput(o.label)
                          handleAnswer()
                        }}
                        className="px-2 py-0.5 text-[10px] bg-accent-soft hover:bg-accent/20 border border-accent/30 rounded-full text-text-primary transition-colors"
                        title={o.note || undefined}
                      >
                        {o.label}
                      </button>
                    ))}
                  </div>
                )}
                {pendingQuestionAllowCustom && (
                  <div className="text-[9px] text-text-muted">
                    或直接在下方输入你的想法
                  </div>
                )}
              </div>
            )}

            <div ref={bottomRef} />
          </div>

          {/* 输入区 */}
          <div className="border-t border-border p-2 flex gap-1.5 shrink-0">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') handleSend() }}
              placeholder={hasPendingQuestion ? '回答小秋的问题…' : '问点什么…'}
              className="flex-1 px-2 py-1 text-xs bg-bg-elevated border border-border rounded-lg text-text-primary outline-none focus:border-accent"
              disabled={streaming && !hasPendingQuestion}
            />
            <button
              onClick={handleSend}
              disabled={(streaming && !hasPendingQuestion) || !input.trim()}
              className="px-3 py-1 text-xs bg-accent text-white rounded-lg disabled:opacity-40"
            >
              {hasPendingQuestion ? '回答' : '发送'}
            </button>
          </div>

          {/* 缩放手柄：右下角 16×16 的 nwse-resize */}
          <div
            className="absolute right-0 bottom-0 w-4 h-4 cursor-nwse-resize"
            style={{ touchAction: 'none' }}
            onMouseDown={handleResizeMouseDown}
            title="拖拽缩放"
          >
            {/* 视觉提示：两条短斜线 */}
            <svg width="10" height="10" viewBox="0 0 10 10" className="absolute right-0.5 bottom-0.5 opacity-40">
              <path d="M2 8 L8 8 M2 5 L8 5 M2 2 L8 2" stroke="currentColor" strokeWidth="0.8" fill="none" />
            </svg>
          </div>
        </div>
      )}

      {/* 长期记忆管理面板（由标题栏 🧠 按钮触发） */}
      <MemoryPanel />
    </>
  )
}
