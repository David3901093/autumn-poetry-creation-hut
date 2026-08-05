import { useRef, useEffect } from 'react'

export type DockVariant = 'note' | 'curtain' | 'brush' | 'panel'

interface Props {
  /** 文体变体：决定外壳视觉风格 */
  variant?: DockVariant
  /** 展开状态（受控） */
  expanded: boolean
  /** 展开/收起回调 */
  onToggle: () => void
  /** 标题文字 */
  title?: string
  /** 折叠态显示的摘要徽章（如消息数） */
  hint?: string
  children: React.ReactNode
}

/**
 * 右侧命令坞 -- 固定在右侧的竖向面板，不浮动、不飘。
 *
 * 收起态：右侧一条窄竖条（48px），显示竖排标题 + 展开箭头。
 *   诗歌 variant='brush' 时收起态隐藏竖条，由外部 PoetryBrush 组件充当入口。
 * 展开态：360px 宽侧栏，消息列表纵向可滚动看完整历史 + 输入框。
 *
 * variant 决定外壳视觉风格（全部用 CSS 变量，适配 5 个主题）：
 *   note    - 散文：便签贴书页（不对称圆角、折角、轻微旋转）
 *   curtain - 剧本：幕布侧条（竖条纹高光、褶皱、暗色下摆）
 *   brush   - 诗歌：毛笔风（淡墨晕染、笔架装饰）
 *   panel   - 自定义：简洁面板（默认）
 */
export default function CommandDock({
  variant = 'panel',
  expanded,
  onToggle,
  title = '写作Agent',
  hint,
  children,
}: Props) {
  const railRef = useRef<HTMLButtonElement>(null)

  // 诗歌 variant=brush 时，收起态竖条由 PoetryBrush 替代，不渲染 rail
  const showRail = !(variant === 'brush' && !expanded)

  // 收起态按 Enter/Space 也能展开（无障碍）
  useEffect(() => {
    const el = railRef.current
    if (!el) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onToggle() }
    }
    el.addEventListener('keydown', onKey)
    return () => el.removeEventListener('keydown', onKey)
  }, [onToggle])

  return (
    <div
      className={`command-dock command-dock--${variant} ${expanded ? 'expanded' : 'collapsed'}`}
    >
      {/* 展开：完整侧栏 */}
      {expanded && (
        <div className="command-dock-body">
          {children}
        </div>
      )}

      {/* 收起态：窄竖条入口（brush 变体除外，由 PoetryBrush 替代） */}
      {!expanded && showRail && (
        <button
          ref={railRef}
          className="command-dock-rail"
          onClick={onToggle}
          title="展开命令区"
        >
          {hint && <span className="dock-rail-badge">{hint}</span>}
          <span className="dock-rail-icon">
            {variant === 'note' ? '📝' : variant === 'curtain' ? '🎭' : '⚙'}
          </span>
          <span className="dock-rail-text">{title}</span>
          <span className="dock-rail-arrow">▸</span>
        </button>
      )}

      {/* 展开态：收起按钮（左边缘中部） */}
      {expanded && (
        <button
          className="command-dock-collapse"
          onClick={onToggle}
          title="收起命令区"
        >
          ▸
        </button>
      )}
    </div>
  )
}
