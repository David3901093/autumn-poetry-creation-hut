import { useEffect, useRef, useState } from 'react'
import { Brain, ChevronDown, ChevronRight } from 'lucide-react'
import { cleanDisplayText } from '../../lib/agent/clean-text'

interface ThinkCardProps {
  /** 已发生的思考步骤（每条是一行 display 文本，可能含工具标记/JSON/emoji 前缀） */
  steps: string[]
  /** 是否折叠（收到正文后折叠，让位给流式正文） */
  collapsed: boolean
  /** 用户手动展开/收起 */
  onToggle: () => void
}

/**
 * 苏格拉底模式下的「思考过程」卡片。
 *
 * - 把 onStep 传来的步骤文本清洗成纯自然语言后，用打字机效果逐字呈现。
 * - 每行独立管理打字状态：一旦开始打字就独立打完，不受后续新步骤到达影响。
 * - 收到正文后由父组件设 collapsed=true，卡片收成一行摘要，点开可回看全部。
 */
export default function ThinkCard({ steps, collapsed, onToggle }: ThinkCardProps) {
  // 清洗：剔掉所有工具标记/JSON/emoji 前缀，只留自然语言；丢弃清洗后为空的步骤
  const cleanSteps = steps
    .map((s) => cleanDisplayText(s))
    .filter((s) => s.length > 0)

  if (cleanSteps.length === 0) return null

  return (
    <div className="p-3 rounded-xl salon-msg border border-accent/20 bg-accent-soft/30">
      {/* 折叠态：一行摘要 + 展开按钮 */}
      {collapsed ? (
        <button
          onClick={onToggle}
          className="flex items-center gap-1.5 w-full text-left text-[11px] text-text-muted hover:text-text-secondary transition-colors"
        >
          <ChevronRight className="w-3 h-3 shrink-0" />
          <Brain className="w-3 h-3 shrink-0 text-accent/70" />
          <span className="truncate">{summarize(steps)}</span>
          <span className="ml-auto shrink-0 text-[10px] text-text-muted">展开</span>
        </button>
      ) : (
        <div>
          <button
            onClick={onToggle}
            className="flex items-center gap-1.5 w-full text-left text-[11px] font-medium text-accent mb-2"
          >
            <ChevronDown className="w-3 h-3 shrink-0" />
            <Brain className="w-3 h-3 shrink-0" />
            思考过程
          </button>
          <div className="space-y-1.5">
            {cleanSteps.map((s, i) => (
              <TypewriterLine key={i} text={s} />
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

/**
 * 单行打字机：收到 text 后从头逐字 reveal，独立打完。
 *
 * 关键：用 ref 记录"上一次见过的文本"。
 * - 首次挂载（新行）：从空串开始逐字打。
 * - 同一行的 text 不变（父组件重渲染）：保持当前已打字数，继续打。
 * - text 变成新内容（极少见，AI 不重发同序号的 step）：从头打新内容。
 *
 * 这样后续新步骤到达导致父组件重渲染时，本行的打字进度不会被重置、
 * 也不会被强制跳成完整文本。
 */
function TypewriterLine({ text }: { text: string }) {
  const [shown, setShown] = useState('')
  const shownCountRef = useRef(0)
  const lastTextRef = useRef<string | null>(null)

  useEffect(() => {
    // 文本变了（新行或内容替换）：从头打
    if (lastTextRef.current !== text) {
      lastTextRef.current = text
      shownCountRef.current = 0
      setShown('')
    }

    // 已打完则不再启动定时器
    if (shownCountRef.current >= text.length) {
      setShown(text)
      return
    }

    let cancelled = false
    const tick = () => {
      if (cancelled) return
      shownCountRef.current += 1
      setShown(text.slice(0, shownCountRef.current))
      if (shownCountRef.current < text.length) {
        timer = window.setTimeout(tick, 28)
      }
    }
    let timer = window.setTimeout(tick, 28)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [text])

  const done = shown.length >= text.length

  return (
    <p className="text-[12px] text-text-secondary whitespace-pre-wrap leading-relaxed" style={{ fontFamily: 'var(--font-sans)' }}>
      {shown}
      {!done && (
        <span className="inline-block w-1 h-3 bg-accent ml-0.5 animate-pulse align-middle" />
      )}
    </p>
  )
}

/** 把步骤文本里提取 emoji 类型，拼成摘要行 */
function summarize(steps: string[]): string {
  const types: string[] = []
  for (const s of steps) {
    if (s.startsWith('💭')) types.push('思考')
    else if (s.startsWith('📋')) types.push('规划')
    else if (s.startsWith('🔍')) types.push('查典籍')
    else if (s.startsWith('📖')) types.push('引原文')
    else if (s.startsWith('✓') || s.startsWith('✅')) types.push('自查')
    else if (s.startsWith('❓')) types.push('反问')
  }
  const uniq = Array.from(new Set(types))
  const summary = uniq.length > 0 ? uniq.join(' · ') : '思考中'
  return `${summary}（${steps.length} 步）`
}
