import { useState, useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { streamChat } from '../../lib/ai/client'
import { useAIConfigStore } from '../../stores/ai-config'
import { useInspirationStore } from '../../stores/inspiration'
import { useEssayWorkStore } from '../../stores/essay-work'
import { useCategoryStore } from '../../stores/category'
import { buildInspirationAgentSystemPrompt } from '../../lib/agent/agent-prompt'
import { cleanStreamChunk, cleanDisplayText } from '../../lib/agent/clean-text'
import { formatAIError } from '../../lib/ai/format-ai-error'
import { MarkdownLite } from '../shared/MarkdownLite'

/**
 * 全局机器人助手 -- 固定在右下角，点击展开对话面板。
 *
 * 能跨页面感知当前上下文：
 * - 在散文工作区时知道你在写什么（标题/核心问题/正文进度）
 * - 在灵感沙龙时知道对话到哪了
 * - 在首页时知道当前选的大类
 *
 * 能主动发起建议（基于上下文分析）。
 */
interface ChatMsg {
  role: 'user' | 'assistant'
  content: string
}

export default function AgentAssistant() {
  const location = useLocation()
  const [open, setOpen] = useState(false)
  const [hovered, setHovered] = useState(false)
  const [messages, setMessages] = useState<ChatMsg[]>([])
  const [input, setInput] = useState('')
  const [streaming, setStreaming] = useState(false)
  const [streamText, setStreamText] = useState('')
  const abortRef = useRef<AbortController | null>(null)
  const bottomRef = useRef<HTMLDivElement | null>(null)

  // 感知当前页面上下文
  const activeCategory = useCategoryStore((s) => s.active)
  const essayCurrent = useEssayWorkStore((s) => s.current)
  const inspirationCurrent = useInspirationStore((s) => s.current)
  const inspirationMessages = useInspirationStore((s) => s.messages)

  // 获取当前上下文描述（给 AI 看的）
  const getContext = (): string => {
    const path = location.pathname
    if (path.startsWith('/essay/')) {
      const body = essayCurrent?.body ?? ''
      const bodyLen = body.trim().length
      // 软上限 4000 字：超出截断尾部，避免撑爆上下文窗口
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
    if (path.startsWith('/settings')) {
      return '用户在设置页面。'
    }
    return '用户在浏览应用。'
  }

  // 主动建议（进入时根据上下文生成一条提示）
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
  }, [messages.length, streamText])

  const send = async () => {
    const text = input.trim()
    if (!text || streaming) return
    setInput('')
    setMessages((m) => [...m, { role: 'user', content: text }])

    const aiConfig = useAIConfigStore.getState().config
    if (!aiConfig.apiKey) {
      setMessages((m) => [...m, { role: 'assistant', content: '请先到设置页配置 AI API Key。' }])
      return
    }

    setStreaming(true)
    setStreamText('')
    const controller = new AbortController()
    abortRef.current = controller

    try {
      const context = getContext()
      const systemPrompt = `你是秋天的怀念文创小助手的内置助手。${buildInspirationAgentSystemPrompt()}

当前上下文：${context}

你是一个轻量级的助手窗口，回答要简洁（通常 2-5 句话）。如果用户的问题需要详细展开，建议他们去对应的功能页面（散文工作区/灵感沙龙）。`

      const msgs = [
        { role: 'system' as const, content: systemPrompt },
        ...messages.slice(-6).map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content })),
        { role: 'user' as const, content: text },
      ]

      let acc = ''
      for await (const chunk of streamChat(msgs, aiConfig, controller.signal, undefined, { category: 'agent.assistant', projectId: null }, { contentOnly: true })) {
        acc += chunk
        setStreamText(cleanStreamChunk(acc))
      }
      const cleaned = cleanDisplayText(acc)
      if (cleaned.trim()) {
        setMessages((m) => [...m, { role: 'assistant', content: cleaned }])
      }
    } catch (e) {
      if (!(e instanceof Error && e.name === 'AbortError')) {
        setMessages((m) => [...m, { role: 'assistant', content: '出错了：' + formatAIError(e) }])
      }
    } finally {
      setStreaming(false)
      setStreamText('')
      abortRef.current = null
    }
  }

  // 不显示在设置页（设置页自己有配置区）
  if (location.pathname.startsWith('/settings')) return null

  return (
    <>
      {/* 抽屉式入口 —— 平时只露屏幕右缘一条细缝（不挡任何按钮），
          鼠标移到右下角时，按钮从屏幕外侧滑进来；点击才展开对话面板。
          鼠标移开按钮自动缩回屏幕外。 */}
      {!open && (
        <div
          className="fixed bottom-6 right-0 z-40"
          style={{ width: 52, height: 52 }}
          onMouseEnter={() => setHovered(true)}
          onMouseLeave={() => setHovered(false)}
        >
          {/* 永久薄边：屏幕右缘一条细缝，提示这里有抽屉；hover 时淡出让位给滑出的按钮 */}
          <div
            className="absolute right-0 top-1/2 rounded-l-full transition-opacity duration-200"
            style={{ width: 5, height: 46, background: 'var(--accent)', opacity: hovered ? 0 : 0.8, transform: 'translateY(-50%)' }}
          />
          {/* 滑出按钮：默认藏在屏幕外右侧，hover 角落时滑入 */}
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

      {/* 对话面板 —— 按钮正上方弹出（水平居中、底边对齐），同样水平居中 */}
      {open && (
        <div className="fixed right-4 bottom-6 z-40 w-80 max-w-[calc(100vw-2rem)] h-96 max-h-[60vh] bg-bg-surface border border-border rounded-2xl shadow-2xl flex flex-col overflow-hidden">
          {/* 头部 */}
          <div className="flex items-center justify-between px-4 py-2 border-b border-border bg-bg-elevated">
            <span className="text-xs font-medium text-text-primary">
              🌿 小秋
            </span>
            <button
              onClick={() => setOpen(false)}
              className="text-text-muted hover:text-text-primary text-xs"
            >
              ✕
            </button>
          </div>

          {/* 消息区 */}
          <div className="flex-1 overflow-auto p-3 space-y-2">
            {messages.map((m, i) => (
              <div key={i} className={[
                'p-2.5 rounded-lg text-xs',
                m.role === 'user' ? 'bg-accent-soft ml-4' : 'bg-bg-elevated mr-4',
              ].join(' ')}>
                {m.role === 'assistant' && (
                  <div className="text-[9px] text-accent font-medium mb-0.5">小秋</div>
                )}
                <div className={m.role === 'assistant' ? 'text-text-secondary sf-prose' : 'text-text-primary'}>
                  {m.role === 'assistant' ? <MarkdownLite text={m.content} /> : m.content}
                </div>
              </div>
            ))}

            {streaming && streamText && (
              <div className="p-2.5 rounded-lg bg-bg-elevated mr-4">
                <div className="text-[9px] text-accent font-medium mb-0.5">Agent</div>
                <div className="text-xs text-text-secondary sf-prose">
                  <MarkdownLite text={streamText} />
                </div>
              </div>
            )}

            {streaming && !streamText && (
              <div className="p-2.5 rounded-lg bg-bg-elevated mr-4 text-center">
                <span className="thinking-dot mr-1" />
                <span className="text-[10px] text-text-muted">思考中…</span>
              </div>
            )}

            <div ref={bottomRef} />
          </div>

          {/* 输入区 */}
          <div className="border-t border-border p-2 flex gap-1.5">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') send() }}
              placeholder="问点什么…"
              className="flex-1 px-2 py-1 text-xs bg-bg-elevated border border-border rounded-lg text-text-primary outline-none focus:border-accent"
              disabled={streaming}
            />
            <button
              onClick={send}
              disabled={!input.trim() || streaming}
              className="px-3 py-1 text-xs bg-accent text-white rounded-lg disabled:opacity-40"
            >
              发送
            </button>
          </div>
        </div>
      )}
    </>
  )
}
