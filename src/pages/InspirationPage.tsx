import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { streamChat } from '../lib/ai/client'
import { useAIConfigStore } from '../stores/ai-config'
import { useAppSettingsStore } from '../stores/app-settings'
import { useInspirationStore } from '../stores/inspiration'
import { buildInspirationMessages, buildOutlineMessages } from '../lib/essay/inspiration-prompt'
import { useEssayWorkStore } from '../stores/essay-work'
import { useEssayConfigStore } from '../stores/essay-config'
import { useCategoryStore, CATEGORY_OPTIONS } from '../stores/category'
import { loadStyles } from '../lib/essay/generator'
import { createAgentRunner, type AgentRunner } from '../lib/agent/agent-runner'
import { buildInspirationAgentSystemPrompt } from '../lib/agent/agent-prompt'
import { cleanDisplayText, cleanStreamChunk } from '../lib/agent/clean-text'
import { formatAIError } from '../lib/ai/format-ai-error'
import type { QuestionPayload } from '../lib/agent/tools'
import GlobalTopBar from '../components/layout/GlobalTopBar'
import EntryAnimation from '../components/effects/EntryAnimation'
import SceneObject from '../components/effects/SceneObject'
import { MarkdownLite } from '../components/shared/MarkdownLite'
import SalonCanvas from '../components/salon/SalonCanvas'
import ThinkCard from '../components/salon/ThinkCard'
import type { Category } from '../stores/category'

export default function InspirationPage() {
  const navigate = useNavigate()
  const { sessions, current, messages, loadSessions, loadSession, createSession, removeSession, renameSession, addMessage, editMessageAndTruncate, saveOutline } = useInspirationStore()
  const essayCreate = useEssayWorkStore((s) => s.create)
  const setActive = useCategoryStore((s) => s.setActive)
  const [currentTheme, setCurrentTheme] = useState(() => localStorage.getItem('autumn-theme') || 'bamboo')

  const [input, setInput] = useState('')
  const [streaming, setStreaming] = useState(false)
  const [streamText, setStreamText] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [showSessions, setShowSessions] = useState(false)
  const [showActions, setShowActions] = useState(false)
  const [outlineText, setOutlineText] = useState('')
  const [generatingOutline, setGeneratingOutline] = useState(false)
  const [inputExpanded, setInputExpanded] = useState(false)
  const [outlineCollapsed, setOutlineCollapsed] = useState(true)
  const [headerCollapsed, setHeaderCollapsed] = useState(false)
  // 文体选择对话框
  const [showStylePicker, setShowStylePicker] = useState(false)
  const [pickedCategory, setPickedCategory] = useState<string>('essay')
  const [pickedStyleId, setPickedStyleId] = useState<string>('')
  // 记住已选的文体（用于"开始创作"按钮）
  const [outlineCategory, setOutlineCategory] = useState<string>('essay')
  const [outlineStyleId, setOutlineStyleId] = useState<string>('')
  const abortRef = useRef<AbortController | null>(null)
  const bottomRef = useRef<HTMLDivElement | null>(null)
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const inputRef = useRef<HTMLTextAreaElement | null>(null)
  const [scrollY, setScrollY] = useState(0)
  // 苏格拉底模式:Agent runner 句柄(反问暂停后用它 resume)
  const runnerRef = useRef<AgentRunner | null>(null)
  // 当前等待回答的反问(沙龙用自然语言呈现,用户用普通输入框回答)
  const [pendingQuestion, setPendingQuestion] = useState<QuestionPayload | null>(null)
  // 思考过程可视化(苏格拉底模式):onStep 传来的步骤,逐条打字机呈现
  const [thinkSteps, setThinkSteps] = useState<string[]>([])
  // 思考卡片是否折叠(收到正文后折叠,让位给流式正文)
  const [thinkCollapsed, setThinkCollapsed] = useState(false)
  // 本次生成是否走 Agent 模式(渲染判断用;send() 里设定)
  const [agentRun, setAgentRun] = useState(false)
  // 进度条百分比(0-100);用于普通模式的"等待首字"阶段
  const [progress, setProgress] = useState(0)
  // 假进度定时器(普通模式等待首字时推进)
  const progressTimerRef = useRef<number | null>(null)

  // 视差滚动：监听对话区滚动位置
  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    const onScroll = () => setScrollY(el.scrollTop)
    el.addEventListener('scroll', onScroll, { passive: true })
    return () => el.removeEventListener('scroll', onScroll)
  }, [])

  // 大师数据
  const masters = [
    { name: '屈原', years: '前340-278', quote: '路漫漫其修远兮', top: '8%', left: '8%' },
    { name: '司马迁', years: '前145-87', quote: '究天人之际', top: '15%', left: '72%' },
    { name: '韩愈', years: '768-824', quote: '文以载道', top: '55%', left: '5%' },
    { name: '苏轼', years: '1037-1101', quote: '一蓑烟雨', top: '62%', left: '78%' },
    { name: '鲁迅', years: '1881-1936', quote: '直面惨淡', top: '40%', left: '85%' },
    { name: '史铁生', years: '1951-2010', quote: '我与地坛', top: '80%', left: '15%' },
  ]

  // 监听主题变化
  useEffect(() => {
    const handler = () => setCurrentTheme(localStorage.getItem('autumn-theme') || 'bamboo')
    window.addEventListener('themechange', handler)
    window.addEventListener('storage', handler)
    return () => {
      window.removeEventListener('themechange', handler)
      window.removeEventListener('storage', handler)
    }
  }, [])

  useEffect(() => {
    loadSessions().then(async () => {
      // 进入时：有历史会话就选最近一个，没有才创建新的
      // 不再每次刷新都创建新会话（那是 bug）
      const list = useInspirationStore.getState().sessions
      if (list.length > 0) {
        await loadSession(list[0].id!)
      } else {
        await createSession()
      }
    })
  }, [])

  useEffect(() => {
    if (current) setOutlineText(current.outline ?? '')
    // 切换会话时清理残留的反问暂停态：pendingQuestion/runnerRef 属于旧会话，
    // 不清理会导致在新会话发消息时误走 resume 分支，串到旧会话的 runner。
    if (pendingQuestion) {
      setPendingQuestion(null)
      runnerRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current?.id, current?.outline])

  useEffect(() => {
    // 用容器 scrollTop 强制滚到底，比 scrollIntoView 在 flex 布局里更可靠
    const el = scrollRef.current
    if (el) {
      requestAnimationFrame(() => {
        el.scrollTop = el.scrollHeight
      })
    }
  }, [messages.length, streamText, headerCollapsed, outlineCollapsed, inputExpanded, thinkSteps.length, thinkCollapsed])

  const ensureSession = async (): Promise<number> => {
    if (current?.id) return current.id
    return await createSession()
  }

  /**
   * 生成中守卫：streaming 或大纲生成中时，阻止切换会话/新建/删除/导出等
   * 会改变 current 或另起请求的操作，避免竞态导致数据串库或生成中断。
   * 返回 true 表示被拦截（调用方应直接 return）。
   */
  const guardBusy = (): boolean => {
    if (streaming || generatingOutline) {
      setError('生成进行中，请先等待完成或点「停止」后再操作。')
      return true
    }
    return false
  }

  /** 启动普通模式"等待首字"假进度定时器 */
  const startFakeProgress = () => {
    clearFakeProgress()
    setProgress(8)
    progressTimerRef.current = window.setInterval(() => {
      setProgress((p) => (p >= 98 ? p : p + Math.max(1, (98 - p) * 0.06)))
    }, 800)
  }
  /** 首字到达:把假进度贴到 70%,停掉定时器 */
  const bumpProgressOnFirstChunk = () => {
    clearFakeProgress()
    setProgress(70)
  }
  const clearFakeProgress = () => {
    if (progressTimerRef.current !== null) {
      window.clearInterval(progressTimerRef.current)
      progressTimerRef.current = null
    }
  }
  /** 进入生成:重置可视化状态 + (普通模式)启动假进度 */
  const beginGeneration = (isAgent: boolean) => {
    setStreaming(true)
    setStreamText('')
    setError(null)
    setThinkSteps([])
    setThinkCollapsed(false)
    setAgentRun(isAgent)
    setProgress(0)
    if (!isAgent) startFakeProgress()
  }
  /** 结束生成:清理可视化状态 */
  const endGeneration = () => {
    setStreaming(false)
    setStreamText('')
    setThinkSteps([])
    setThinkCollapsed(false)
    setAgentRun(false)
    setProgress(0)
    clearFakeProgress()
  }

  /** 编辑用户消息：更新内容 + 删掉它之后的所有消息 + 重新调 AI */
  const handleEditMessage = async (messageId: number, newText: string) => {
    if (streaming || !current?.id) return
    await editMessageAndTruncate(messageId, newText)
    // 重新调 AI（用编辑后的历史 + 这条用户消息）
    const aiConfig = useAIConfigStore.getState().config
    if (!aiConfig.apiKey) return
    const controller = new AbortController()
    abortRef.current = controller
    beginGeneration(false)
    try {
      const history = useInspirationStore.getState().messages
      // history 最后一条就是刚编辑的用户消息，把它作为 userInput
      const lastUser = history[history.length - 1]
      const priorHistory = history.slice(0, -1)
      const msgs = buildInspirationMessages(priorHistory, lastUser.content)
      let acc = ''
      for await (const chunk of streamChat(msgs, aiConfig, controller.signal, undefined, { category: 'inspiration.salon', projectId: null }, { contentOnly: true })) {
        if (!acc) bumpProgressOnFirstChunk()
        acc += chunk
        setStreamText(cleanStreamChunk(acc))
      }
      if (acc.trim()) {
        await addMessage(current.id, 'assistant', cleanDisplayText(acc))
      }
    } catch (e) {
      if (!(e instanceof Error && e.name === 'AbortError')) {
        setError(formatAIError(e))
      }
    } finally {
      endGeneration()
      abortRef.current = null
    }
  }

  const send = async () => {
    const text = input.trim()
    if (!text || streaming) return
    setInput('')
    // 重置 textarea 高度回 1 行（清空后自适应高度没自动触发）
    if (inputRef.current) {
      inputRef.current.style.height = 'auto'
    }
    setError(null)

    const aiConfig = useAIConfigStore.getState().config
    if (!aiConfig.apiKey) {
      setError('未配置 AI API Key，请先到设置页配置。')
      return
    }

    const sessionId = await ensureSession()
    // 用户消息存库：失败（如 IndexedDB 空间满）则中止，不继续调 AI
    try {
      await addMessage(sessionId, 'user', text)
    } catch {
      setError('保存消息失败，可能是浏览器存储空间已满。请导出并删除旧会话释放空间后重试。')
      return
    }

    // 如果正在等待反问回答,把回答喂回 runner resume(沙龙反问以自然语言呈现,用户用普通输入框回答)
    if (pendingQuestion && runnerRef.current) {
      const answer = text
      setPendingQuestion(null)
      const runner = runnerRef.current
      const controller = new AbortController()
      abortRef.current = controller
      beginGeneration(true)
      let paused = false
      try {
        let acc = ''
        for await (const item of runner.resume(answer)) {
          if (item.type === 'question') {
            const formatted = formatQuestionAsText(item.payload)
            setStreamText(formatted)
            acc = formatted
            setPendingQuestion(item.payload)
            paused = true
            break
          } else {
            acc += item.text
            setStreamText(cleanStreamChunk(acc))
          }
        }
        if (paused) {
          // 反问暂停:恢复输入框让用户答题,保留 runnerRef 供下次 resume
          if (acc.trim()) await addMessage(sessionId, 'assistant', acc)
          endGeneration()
          abortRef.current = null
          return
        }
        if (acc.trim()) await addMessage(sessionId, 'assistant', cleanDisplayText(acc))
      } catch (e) {
        if (!(e instanceof Error && e.name === 'AbortError')) {
          setError((e as Error).message || '生成失败')
        }
      } finally {
        // paused=true 时上面已 return,这里只兜底清非暂停场景
        if (!paused) {
          endGeneration()
          runnerRef.current = null
        }
        abortRef.current = null
      }
      return
    }

    const controller = new AbortController()
    abortRef.current = controller

    // 反问暂停标志(本地,避免 React state 时序问题)
    let paused = false

    try {
      const history = useInspirationStore.getState().messages
      const agentMode = useAppSettingsStore.getState().agentModeEnabled

      // 进入生成:重置可视化
      beginGeneration(agentMode)

      let acc = ''

      if (agentMode) {
        // === Agent 模式(苏格拉底) ===
        const systemPrompt = buildInspirationAgentSystemPrompt()
        const chatHistory = history.slice(-1).map((m) => ({
          role: m.role,
          content: m.content,
        }))
        const runner = createAgentRunner({
          systemPrompt,
          history: chatHistory,
          userInput: text,
          signal: controller.signal,
          meta: { category: 'inspiration.agent', projectId: null },
          onStep: (step) => {
            // 思考步骤:追加到 thinkSteps,ThinkCard 打字机呈现
            setThinkSteps((prev) => [...prev, step.display])
            setProgress((p) => Math.min(80, Math.max(p, 20) + 15))
          },
        })
        runnerRef.current = runner
        for await (const item of runner) {
          if (item.type === 'question') {
            // 沙龙反问:格式化成自然语言 markdown,当作大师回复
            const formatted = formatQuestionAsText(item.payload)
            setStreamText(formatted)
            acc = formatted
            setPendingQuestion(item.payload)
            paused = true
            break
          } else {
            // 收到首个正文片段:折叠思考卡片,推进进度
            if (!acc) {
              setThinkCollapsed(true)
              setProgress(80)
            }
            acc += item.text
            setStreamText(cleanStreamChunk(acc))
          }
        }
        if (paused) {
          // 反问暂停:存为 assistant 消息,保留 runnerRef 等用户回答后 resume
          if (acc.trim()) {
            await addMessage(sessionId, 'assistant', acc)
          }
        }
      } else {
        // === 普通模式 ===
        const msgs = buildInspirationMessages(history, text)
        for await (const chunk of streamChat(msgs, aiConfig, controller.signal, undefined, { category: 'inspiration.salon', projectId: null }, { contentOnly: true })) {
          if (!acc) bumpProgressOnFirstChunk()
          acc += chunk
          setStreamText(cleanStreamChunk(acc))
        }
      }

      if (!paused && acc.trim()) {
        await addMessage(sessionId, 'assistant', cleanDisplayText(acc))
      }
    } catch (e) {
      if (!(e instanceof Error && e.name === 'AbortError')) {
        setError(formatAIError(e))
      }
    } finally {
      // 反问暂停时保留 runnerRef(供下次 send resume);其它情况全清
      if (paused) {
        endGeneration()
      } else {
        endGeneration()
        runnerRef.current = null
      }
      abortRef.current = null
    }
  }

  /** 点"生成大纲" → 先弹文体选择 */
  const stop = () => {
    abortRef.current?.abort()
    endGeneration()
  }

  const onGenerateOutlineClick = () => {
    if (messages.length < 2 || generatingOutline || streaming) return
    setPickedCategory('essay')
    setPickedStyleId('')
    setShowStylePicker(true)
  }

  /** 文体选定后真正生成大纲 */
  const generateOutline = async (category: string, styleId: string) => {
    setShowStylePicker(false)
    if (messages.length < 2 || generatingOutline) return
    setError(null)
    const aiConfig = useAIConfigStore.getState().config
    if (!aiConfig.apiKey) {
      setError('未配置 AI API Key。')
      return
    }
    const sessionId = await ensureSession()

    // 记住选的文体（给"开始创作"用）
    setOutlineCategory(category)
    setOutlineStyleId(styleId)

    // 拿小分类名
    const allStyles = loadStyles()
    const styleName = styleId ? allStyles.find((s) => s.id === styleId)?.name : undefined

    setGeneratingOutline(true)
    setOutlineText('')
    setOutlineCollapsed(false)
    const controller = new AbortController()
    abortRef.current = controller

    try {
      const msgs = buildOutlineMessages(messages, category, styleName)
      let acc = ''
      for await (const chunk of streamChat(msgs, aiConfig, controller.signal, undefined, { category: 'inspiration.outline', projectId: null }, { contentOnly: true })) {
        acc += chunk
        setOutlineText(acc)
      }
      if (acc.trim() && current?.id) {
        await saveOutline(sessionId, acc)
      }
    } catch (e) {
      if (!(e instanceof Error && e.name === 'AbortError')) {
        setError('大纲生成失败：' + formatAIError(e))
      }
    } finally {
      setGeneratingOutline(false)
      abortRef.current = null
    }
  }

  /** 用大纲创建新作品：从大纲提取设定项填进 EssayConfig，全文存 projectDirective */
  const createWorkFromOutline = async () => {
    if (!outlineText.trim()) return
    // 从大纲提取标题（第一行 # 标题）
    const titleMatch = outlineText.match(/^#\s+(.+)$/m)
    const title = titleMatch ? titleMatch[1] : `灵感会话${new Date().toLocaleDateString('zh-CN')}`
    // 提取核心问题（## 核心问题 或 ## 核心冲突 下面的内容，到下一个 ##）
    const cqMatch = outlineText.match(/## (?:核心问题|核心冲突|核心主题|核心意象)[\s\S]*?\n([\s\S]*?)(?=\n##|\n$|$)/i)
    const coreQuestion = cqMatch ? cqMatch[1].trim() : ''
    // 提取立场（## 立场 下面的内容）
    const stanceMatch = outlineText.match(/## (?:立场与思辨方向|立场|思辨方向)[\s\S]*?\n([\s\S]*?)(?=\n##|\n$|$)/i)
    const stance = stanceMatch ? stanceMatch[1].trim() : ''

    const cat = outlineCategory as Category
    setActive(cat)
    const id = await essayCreate({
      category: cat as any,
      title,
      styleId: outlineStyleId,
    })
    // 大纲全文存进 projectDirective（作为项目设定词，AI 写作时能参考）
    // 同时把提取出的核心问题/立场也存进配置
    await useEssayConfigStore.getState().save(id, {
      coreQuestion,
      stance,
      topic: title,
      projectDirective: outlineText,
    })
    navigate(`/essay/${id}`)
  }

  const exportOutline = () => {
    if (!outlineText.trim()) return
    const blob = new Blob([outlineText], { type: 'text/markdown;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `灵感大纲-${(current?.title || '未命名').replace(/[/\\?%*:|"<>]/g, '-')}.md`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  /** 导出整个会话（对话+大纲）为 MD，导出后询问是否删除会话释放空间 */
  const handleExportSession = () => {
    if (messages.length === 0 || !current) return
    if (guardBusy()) return
    // 组装完整会话 MD
    const lines: string[] = []
    lines.push(`# ${current.title}`)
    lines.push('')
    lines.push(`> 导出于 ${new Date().toLocaleString('zh-CN')}`)
    lines.push('')
    for (const m of messages) {
      lines.push(`## ${m.role === 'user' ? '我' : '大师'}`)
      lines.push('')
      lines.push(m.content)
      lines.push('')
    }
    if (current.outline) {
      lines.push('---')
      lines.push('')
      lines.push('## 创作大纲')
      lines.push('')
      lines.push(current.outline)
    }
    const md = lines.join('\n')
    const safeName = (current.title || '未命名').replace(/[/\\?%*:|"<>]/g, '-')
    // 下载
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `灵感会话-${safeName}.md`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    setTimeout(() => URL.revokeObjectURL(url), 1000)

    // 导出后询问是否删除会话（浏览器 IndexedDB 空间有限，长对话会撑爆）
    setTimeout(() => {
      if (confirm(`已导出《${current.title}》到本地。\n\n是否删除浏览器里的这个会话以释放空间？\n（导出的 MD 文件已保存，删除会话不会丢失已导出的内容。建议删除，避免浏览器存储被撑满。）`)) {
        removeSession(current.id!)
        setOutlineText('')
        createSession()
      }
    }, 500)
  }

  return (
    <EntryAnimation variant="brush">
      <div className="h-screen flex flex-col overflow-hidden salon-parallax">
      <GlobalTopBar hidden={headerCollapsed} />

      {/* 视差背景层 */}
      <div className="salon-sky" />
      {/* 主题意向体（全屏背景点缀，每个主题一个意象） */}
      <SceneObject />
      {/* CSS 星点（背景层，始终显示） */}
      <div className="salon-stars-far" style={{ transform: `translateY(${scrollY * 0.1}px)` }}>
        {Array.from({ length: 30 }).map((_, i) => {
          const top = (i * 37 + 13) % 100
          const left = (i * 53 + 7) % 100
          const size = 1 + (i % 3)
          const delay = (i % 7) * 0.4
          return (
            <div key={i} className="salon-star" style={{
              top: `${top}%`, left: `${left}%`,
              width: `${size}px`, height: `${size}px`,
              animationDelay: `${delay}s`,
            }} />
          )
        })}
        {/* Canvas 主题粒子（竹叶/墨点/烛火/枫叶） */}
        <SalonCanvas theme={currentTheme} />
      </div>
      {/* 月亮（25% 速度）-- 银白月光；外层负责视差，内层负责升起动画，互不覆盖 transform */}
      <div className="salon-moon" style={{ top: '60px', right: '12%', transform: `translateY(${scrollY * 0.25}px)` }}>
        <span className="salon-moon-rise" />
      </div>
      {/* 大师剪影（40% 速度） */}
      <div className="salon-masters" style={{ transform: `translateY(${scrollY * 0.4}px)` }}>
        {masters.map((m, i) => (
          <div key={i} className="salon-master" style={{ top: m.top, left: m.left, animationDelay: `${i * 0.8}s` }}>
            <div className="name">{m.name}</div>
            <div className="years">{m.years}</div>
            <div className="quote">{m.quote}</div>
          </div>
        ))}
      </div>

      {/* ── 标题栏（可折叠：折叠时不渲染） ── */}
      {!headerCollapsed && (
      <div className="flex-shrink-0 salon-header px-3 flex items-center justify-between" style={{ height: 36 }}>
        <>
        <div className="flex items-center gap-2 min-w-0">
          <h1 className="text-sm font-medium text-text-primary truncate" style={{ fontFamily: 'var(--font-serif)' }}>
            灵感沙龙
          </h1>
          {current && (
            <input
              value={current.title}
              onChange={(e) => renameSession(current.id!, e.target.value)}
              className="text-xs text-text-muted bg-transparent border-none outline-none focus:text-text-secondary w-32 sm:w-48 min-w-0"
            />
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {/* 导出会话 */}
          <button
            onClick={handleExportSession}
            disabled={messages.length === 0}
            className="text-xs text-text-muted hover:text-accent transition-colors px-2 py-1 disabled:opacity-30"
            title="导出当前会话为 Markdown（导出后可选择删除会话以释放空间）"
          >
            导出
          </button>
          {/* 生成大纲 */}
          <button
            onClick={onGenerateOutlineClick}
            disabled={messages.length < 2 || generatingOutline || streaming}
            className="text-xs text-text-muted hover:text-accent transition-colors px-2 py-1 disabled:opacity-30"
            title="根据当前对话整理成创作大纲"
          >
            {generatingOutline ? '生成中…' : '生成大纲'}
          </button>
          {/* 会话菜单（收进下拉） */}
          <div className="relative">
            <button
              onClick={() => setShowActions((v) => !v)}
              className="text-xs text-text-muted hover:text-text-secondary transition-colors px-2 py-1"
            >
              会话 ▾
            </button>
            {showActions && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setShowActions(false)} />
                <div className="absolute right-0 top-full mt-1 z-20 bg-bg-elevated border border-border rounded-lg shadow-lg py-1 min-w-[200px]">
                  <button
                    onClick={() => { setShowActions(false); setShowSessions(true) }}
                    className="block w-full text-left px-3 py-1.5 text-xs text-text-secondary hover:bg-bg-hover"
                  >
                    切换会话…
                  </button>
                  <button
                    onClick={() => { if (guardBusy()) return; createSession(); setOutlineText(''); setShowActions(false) }}
                    className="block w-full text-left px-3 py-1.5 text-xs text-text-secondary hover:bg-bg-hover"
                  >
                    新建会话
                  </button>
                  {current && (
                    <button
                      onClick={() => { if (guardBusy()) return; if (confirm('删除此会话？')) { removeSession(current.id!); setOutlineText('') } setShowActions(false) }}
                      className="block w-full text-left px-3 py-1.5 text-xs text-error hover:bg-bg-hover"
                    >
                      删除当前会话
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
          {/* 折叠/展开大纲 */}
          {(outlineText || generatingOutline) && (
            <button
              onClick={() => setOutlineCollapsed((v) => !v)}
              className="text-xs text-text-muted hover:text-accent transition-colors px-2 py-1"
              title={outlineCollapsed ? '展开大纲' : '收起大纲'}
            >
              大纲{outlineCollapsed ? '▾' : '▴'}
            </button>
          )}
          {/* 折叠标题栏 */}
          <button
            onClick={() => setHeaderCollapsed(true)}
            className="text-xs text-text-muted hover:text-text-secondary transition-colors px-2 py-1"
            title="折叠标题栏（最大化对话区）"
          >
            ▴
          </button>
        </div>
        </>
      </div>
      )}

      {/* 标题栏折叠后，对话区顶部留一个极窄的展开按钮 */}
      {headerCollapsed && (
        <div className="flex-shrink-0 flex items-center justify-center border-b border-border bg-bg-base" style={{ height: 24 }}>
          <button
            onClick={() => setHeaderCollapsed(false)}
            className="text-[10px] text-text-muted hover:text-text-secondary"
            title="展开标题栏"
          >
            灵感沙龙 ▾
          </button>
        </div>
      )}

      {/* 切换会话浮层（独立浮层，不随标题栏折叠） */}
      {showSessions && (
        <div className="fixed inset-0 z-30 flex items-start justify-center pt-20 bg-black/30" onClick={() => setShowSessions(false)}>
          <div className="bg-bg-elevated border border-border rounded-xl shadow-2xl py-2 min-w-[300px] max-h-80 overflow-auto" onClick={(e) => e.stopPropagation()}>
            <div className="px-4 py-1 text-[10px] text-text-muted uppercase tracking-wider">最近会话</div>
            {sessions.length === 0 ? (
              <div className="px-4 py-3 text-xs text-text-muted">暂无历史会话</div>
            ) : sessions.map((s) => (
              <button
                key={s.id}
                onClick={() => { if (guardBusy()) return; loadSession(s.id!); setShowSessions(false); setOutlineText(s.outline ?? '') }}
                className={[
                  'block w-full text-left px-4 py-2 text-xs hover:bg-bg-hover transition-colors',
                  current?.id === s.id ? 'text-accent font-medium' : 'text-text-secondary',
                ].join(' ')}
              >
                <div className="truncate">{s.title}</div>
                <div className="text-[10px] text-text-muted">{new Date(s.updatedAt).toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' })}</div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ── 大纲浮层（可折叠，默认不占对话空间） ── */}
      {(outlineText || generatingOutline) && !outlineCollapsed && (
        <div className="flex-shrink-0 border-b border-accent/20 bg-accent-soft/50 px-4 py-3 max-h-[40vh] overflow-auto">
          <div className="max-w-3xl mx-auto">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-accent">创作大纲</span>
              <div className="flex gap-2">
                {outlineText && !generatingOutline && (
                  <>
                    <button onClick={exportOutline} className="text-[10px] text-text-secondary hover:text-accent">导出MD</button>
                    <button onClick={() => createWorkFromOutline()} className="text-[10px] px-2 py-0.5 rounded bg-accent text-white hover:bg-accent-hover font-medium">开始创作</button>
                  </>
                )}
              </div>
            </div>
            {generatingOutline ? (
              <p className="text-sm text-text-muted">正在梳理大纲…</p>
            ) : (
              <textarea
                value={outlineText}
                onChange={(e) => { setOutlineText(e.target.value); if (current?.id) saveOutline(current.id, e.target.value) }}
                className="w-full bg-transparent text-sm text-text-primary outline-none resize-none"
                style={{ fontFamily: 'var(--font-serif)', lineHeight: 1.75, minHeight: 120 }}
              />
            )}
          </div>
        </div>
      )}

      {/* ── 对话流（占满剩余空间） ── */}
      <div ref={scrollRef} className="flex-1 overflow-auto min-h-0 salon-dialogue">
        <div className="max-w-3xl mx-auto px-6 py-6 space-y-4">
          {messages.length === 0 && !streaming && (
            <div className="text-center py-16 salon-welcome">
              <p className="text-text-secondary text-sm mb-2" style={{ fontFamily: 'var(--font-serif)', fontSize: 18 }}>
                欢迎来到灵感沙龙
              </p>
              <p className="text-text-muted text-xs">
                这里是你的私人学术陪伴者。聊聊你想写的、想不通的、或者只是模糊感觉到的东西。
              </p>
            </div>
          )}

          {messages.map((m) => (
            <MsgBubble
              key={m.id}
              m={m}
              onEdit={(newText) => handleEditMessage(m.id!, newText)}
            />
          ))}

          {/* 思考过程卡片(苏格拉底模式):打字机呈现 onStep 步骤,收到正文后折叠 */}
          {streaming && agentRun && thinkSteps.length > 0 && (
            <ThinkCard
              steps={thinkSteps}
              collapsed={thinkCollapsed}
              onToggle={() => setThinkCollapsed((v) => !v)}
            />
          )}

          {/* 普通模式等待首字:进度卡片 */}
          {streaming && !agentRun && !streamText && (
            <div className="p-4 rounded-xl salon-msg border border-white/10">
              <div className="flex items-center gap-2 mb-2">
                <span className="thinking-dot" />
                <span className="text-[11px] font-medium" style={{ color: 'var(--accent)' }}>大师正在思考…</span>
              </div>
              <div className="w-full h-1.5 bg-bg-hover/50 rounded-full overflow-hidden">
                <div
                  className="h-full bg-accent rounded-full transition-all duration-700 ease-out"
                  style={{ width: `${Math.min(100, progress)}%` }}
                />
              </div>
              <div className="flex justify-between mt-1.5">
                <span className="text-[10px] text-text-muted">
                  {progress < 30 ? '正在品味你的话…' : progress < 60 ? '回忆相关典故…' : '组织回复中…'}
                </span>
                <span className="text-[10px] text-text-muted">{Math.round(progress)}%</span>
              </div>
            </div>
          )}

          {/* 流式正文 */}
          {streaming && streamText && (
            <div className="p-4 rounded-xl salon-msg border border-white/10">
              <div className="text-[10px] font-medium mb-1.5" style={{ color: 'var(--accent)' }}>大师</div>
              <div className="text-sm text-text-primary sf-prose" style={{ fontFamily: 'var(--font-serif)', lineHeight: 1.75 }}>
                <MarkdownLite text={streamText} />
              </div>
            </div>
          )}

          {error && (
            <div className="p-3 rounded-lg bg-error/10 border border-error/30 text-sm text-error">{error}</div>
          )}

          <div ref={bottomRef} />
        </div>
      </div>

      {/* ── 输入区（streaming 时收成最小，只留停止按钮） ──
          反问暂停时 streaming=false，输入框正常显示供用户答题。 */}
      <div className="flex-shrink-0 salon-input">
        <div className="max-w-3xl mx-auto px-4 py-2">
          {streaming ? (
            /* streaming 时：只显示一个居中的停止按钮，输入框隐藏 */
            <div className="flex items-center justify-center py-1">
              <button onClick={stop} className="px-6 py-1.5 text-sm border border-border rounded-lg text-text-secondary hover:bg-bg-hover hover:text-error transition-colors">
                停止生成
              </button>
            </div>
          ) : (
            <>
          {/* 展开时显示的工具栏 */}
          {inputExpanded && (
            <div className="flex items-center gap-2 mb-2">
              <span className="text-[10px] text-text-muted">Enter 发送 · Shift+Enter 换行 · 点标题栏"生成大纲"整理对话</span>
              <button
                onClick={() => setInputExpanded(false)}
                className="text-[10px] text-text-muted hover:text-text-secondary ml-auto"
              >
                收起 ▾
              </button>
            </div>
          )}

          {/* 输入框 + 发送 */}
          <div className="flex gap-2 items-end">
            <textarea
              ref={inputRef}
              value={input}
              onChange={(e) => {
                setInput(e.target.value)
                // 自适应高度：1~6 行
                const el = e.target
                el.style.height = 'auto'
                el.style.height = Math.min(el.scrollHeight, 144) + 'px'
              }}
              onFocus={() => { if (!inputExpanded) setInputExpanded(true) }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() }
              }}
              placeholder="聊聊你想写的、想不通的…"
              rows={1}
              className="flex-1 px-3 py-2 text-sm bg-bg-elevated border border-border rounded-lg text-text-primary resize-none focus:outline-none focus:border-accent overflow-hidden"
              style={{ minHeight: 36, maxHeight: 144 }}
            />
            <button
              onClick={send}
              disabled={!input.trim()}
              className="px-4 py-2 text-sm bg-accent text-white rounded-lg hover:bg-accent-hover disabled:opacity-40 font-medium shrink-0"
            >
              发送
            </button>
            {/* 折叠态的展开按钮 */}
            {!inputExpanded && (
              <button
                onClick={() => setInputExpanded(true)}
                className="text-xs text-text-muted hover:text-text-secondary shrink-0 px-2"
                title="展开工具栏"
              >
                ▴
              </button>
            )}
          </div>
            </>
          )}
        </div>
      </div>

      {/* ── 文体选择对话框（点"生成大纲"后弹出） ── */}
      {showStylePicker && (
        <StylePickerModal
          pickedCategory={pickedCategory}
          pickedStyleId={pickedStyleId}
          onCategoryChange={(c) => { setPickedCategory(c); setPickedStyleId('') }}
          onStyleChange={setPickedStyleId}
          onCancel={() => setShowStylePicker(false)}
          onConfirm={() => generateOutline(pickedCategory, pickedStyleId)}
        />
      )}
      </div>
    </EntryAnimation>
  )
}

/**
 * 把结构化反问 payload 格式化成自然语言 markdown(沙龙用纯文本反问,不做选项按钮)。
 */
function formatQuestionAsText(payload: QuestionPayload): string {
  const lines: string[] = [payload.prompt]
  if (payload.options.length > 0) {
    lines.push('')
    payload.options.forEach((opt, i) => {
      lines.push(`${i + 1}. **${opt.label}**${opt.note ? ` - ${opt.note}` : ''}`)
    })
  }
  return lines.join('\n')
}

/** 单条消息气泡（含复制 + 编辑按钮） */
function MsgBubble({ m, onEdit }: { m: { id?: number; role: 'user' | 'assistant'; content: string }; onEdit: (newText: string) => void }) {
  const [copied, setCopied] = useState(false)
  const [editing, setEditing] = useState(false)
  const [editText, setEditText] = useState(m.content)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(m.content)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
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

  const handleSaveEdit = () => {
    const t = editText.trim()
    if (!t || t === m.content) { setEditing(false); return }
    setEditing(false)
    onEdit(t)
  }

  return (
    <div className={[
      'p-4 rounded-xl',
      m.role === 'user' ? 'salon-msg salon-msg-user' : 'salon-msg border border-white/10',
    ].join(' ')}>
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-[10px] font-medium" style={{ color: m.role === 'user' ? 'var(--text-muted)' : 'var(--accent)' }}>
          {m.role === 'user' ? '你' : '大师'}
        </span>
        {/* 操作按钮 */}
        {!editing && (
          <div className="flex gap-1">
            <button
              onClick={handleCopy}
              className={[
                'text-[10px] px-1.5 py-0.5 rounded transition-colors',
                copied ? 'text-success' : 'text-text-muted hover:text-text-primary',
              ].join(' ')}
            >
              {copied ? '已复制' : '复制'}
            </button>
            {m.role === 'user' && (
              <button
                onClick={() => { setEditText(m.content); setEditing(true) }}
                className="text-[10px] px-1.5 py-0.5 rounded text-text-muted hover:text-accent transition-colors"
              >
                编辑
              </button>
            )}
          </div>
        )}
      </div>
      {editing ? (
        <div>
          <textarea
            value={editText}
            onChange={(e) => setEditText(e.target.value)}
            autoFocus
            rows={Math.min(8, editText.split('\n').length + 1)}
            className="w-full px-3 py-2 text-sm bg-bg-elevated border border-border rounded-lg text-text-primary outline-none resize-none focus:border-accent"
            style={{ fontFamily: 'var(--font-sans)' }}
          />
          <div className="flex gap-2 mt-1.5">
            <button onClick={handleSaveEdit} className="px-2 py-0.5 text-xs bg-accent text-white rounded">重新发送</button>
            <button onClick={() => setEditing(false)} className="px-2 py-0.5 text-xs text-text-muted hover:text-text-primary">取消</button>
          </div>
        </div>
      ) : m.role === 'assistant' ? (
        <div className="text-sm text-text-primary sf-prose" style={{ fontFamily: 'var(--font-serif)', lineHeight: 1.75 }}>
          <MarkdownLite text={m.content} />
        </div>
      ) : (
        <p className="text-sm text-text-primary whitespace-pre-wrap" style={{ fontFamily: 'var(--font-sans)', lineHeight: 1.75 }}>
          {m.content}
        </p>
      )}
    </div>
  )
}

/** 文体选择对话框 */
function StylePickerModal({ pickedCategory, pickedStyleId, onCategoryChange, onStyleChange, onCancel, onConfirm }: {
  pickedCategory: string
  pickedStyleId: string
  onCategoryChange: (c: string) => void
  onStyleChange: (s: string) => void
  onCancel: () => void
  onConfirm: () => void
}) {
  const allStyles = loadStyles()
  const applicableStyles = allStyles.filter((s) => {
    if (!s.applicableTo || s.applicableTo.length === 0) return true
    return s.applicableTo.includes(pickedCategory)
  })

  // 文体选项（去掉 novel 和 custom：小说走 storyforge 原路径，自定义阶段 5）
  const cats = CATEGORY_OPTIONS.filter((c) => c.value !== 'novel' && c.value !== 'custom')

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4" onClick={onCancel}>
      <div className="bg-bg-surface border border-border rounded-2xl w-full max-w-md p-6" onClick={(e) => e.stopPropagation()}>
        <h3 className="text-base font-semibold text-text-primary mb-4" style={{ fontFamily: 'var(--font-serif)' }}>
          选择文体生成大纲
        </h3>

        {/* 文体选择 */}
        <div className="grid grid-cols-2 gap-2 mb-4">
          {cats.map((c) => (
            <button
              key={c.value}
              onClick={() => onCategoryChange(c.value)}
              className={[
                'p-3 rounded-xl border text-left transition-colors',
                pickedCategory === c.value
                  ? 'border-accent bg-accent-soft'
                  : 'border-border hover:border-border-hover hover:bg-bg-hover',
              ].join(' ')}
            >
              <div className="text-sm font-medium text-text-primary">{c.label}</div>
              <div className="text-[10px] text-text-muted mt-0.5">{c.desc}</div>
            </button>
          ))}
        </div>

        {/* 小分类选择 */}
        {applicableStyles.length > 0 && (
          <div className="mb-4">
            <label className="block text-xs text-text-secondary mb-1.5 font-medium">小分类（可选）</label>
            <select
              value={pickedStyleId}
              onChange={(e) => onStyleChange(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-bg-elevated border border-border rounded-lg text-text-primary"
            >
              <option value="">（不指定，让大纲自由组织）</option>
              {applicableStyles.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>
        )}

        <div className="flex justify-end gap-2">
          <button onClick={onCancel} className="px-3 py-1.5 text-sm text-text-secondary hover:text-text-primary">取消</button>
          <button
            onClick={onConfirm}
            className="px-4 py-1.5 text-sm bg-accent text-white rounded-lg hover:bg-accent-hover font-medium"
          >
            生成大纲
          </button>
        </div>
      </div>
    </div>
  )
}
