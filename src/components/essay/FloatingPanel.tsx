import { useState, useRef, useEffect, useCallback } from 'react'

/** 主题变体 */
export type PanelVariant = 'note' | 'curtain' | 'bubble' | 'panel'

/** 每个 variant 的默认位置（相对于 layout 容器的 right/bottom 偏移） */
const DEFAULT_POS: Record<PanelVariant, { right: number; top: number; width: number; height: number | 'auto' }> = {
  note:    { right: 24,  top: 14,  width: 520, height: 'auto' },
  curtain: { right: 24,  top: 14,  width: 500, height: 'auto' },
  bubble:  { right: 28,  top: 14,  width: 500, height: 'auto' },
  panel:   { right: 24,  top: 14,  width: 540, height: 'auto' },
}

/** 变体对应的标题文字 */
const VARIANT_TITLE: Record<PanelVariant, string> = {
  note:    '✍ 写作Agent',
  curtain: '🎭 命令',
  bubble:  '💭 灵感',
  panel:   '⚙ 命令',
}

interface Props {
  variant: PanelVariant
  /** 展开时的固定宽度（px） */
  width?: number
  /** 展开时的最大高度（CSS string，如 '55vh'），不传则自适应 */
  maxHeightCSS?: string
  /** 折叠入口 callback（从父组件控制） */
  collapsed?: boolean
  onToggle?: () => void
  children: React.ReactNode
}

/**
 * 可拖动、可折叠的命令面板浮层。
 *
 * 定位：absolute，相对父级 .layout-* 容器。
 * 拖动：顶部 drag handle 按住拖动，限制在容器范围内。
 * 折叠：点折叠按钮缩成顶部一条标题栏。
 */
export default function FloatingPanel({
  variant,
  width: propWidth,
  maxHeightCSS,
  collapsed,
  onToggle,
  children,
}: Props) {
  const dflt = DEFAULT_POS[variant]
  const panelWidth = propWidth ?? dflt.width

  // 位置状态：null 表示使用 variant 默认位置（right/top 偏移）
  const [left, setLeft] = useState<number | null>(null)
  const [top, setTop] = useState<number | null>(null)
  // 内部折叠状态：collapsed prop 仅作为初始默认值，之后由内部接管
  const [selfCollapsed, setSelfCollapsed] = useState(collapsed ?? false)
  const isCollapsed = selfCollapsed

  const panelRef = useRef<HTMLDivElement>(null)
  const dragging = useRef(false)
  const dragOffset = useRef({ x: 0, y: 0 })
  const lastWidth = useRef(panelWidth)

  /** 容器（layout 容器）的 ref —— 在父组件传递进来 */
  // 通过 parent 传 ref
  const [containerRect, setContainerRect] = useState<DOMRect | null>(null)

  // 观察 layout 容器大小变化（用 ResizeObserver）
  useEffect(() => {
    const el = panelRef.current?.parentElement
    if (!el) return
    const ro = new ResizeObserver(() => {
      setContainerRect(el.getBoundingClientRect())
    })
    ro.observe(el)
    setContainerRect(el.getBoundingClientRect())
    return () => ro.disconnect()
  }, [])

  // 折叠时自动更新 lastWidth（展开时的面板宽度，用于碰撞检测）
  useEffect(() => {
    if (!isCollapsed) {
      lastWidth.current = panelWidth
    }
  }, [isCollapsed, panelWidth])

  /** 根据当前 left/top 算出 right/bottom 显示值 */
  // 最大高度：基于父容器实际高度计算（容器已是视口减去顶栏后的剩余高度），
  // 减去 top 偏移和底部留白，保证和顶栏一起刚好占满视口、不被 Chrome 底部遮挡。
  const computedMaxHeight = containerRect
    ? `calc(${containerRect.height - dflt.top - 14}px)`
    : (maxHeightCSS ?? 'calc(100vh - 110px)')

  const cssStyle: React.CSSProperties = isCollapsed
    ? { position: 'absolute', left: left ?? (containerRect ? containerRect.width - dflt.right - 120 : undefined), top: top ?? dflt.top, width: 120, height: 'auto', transition: 'left 0.25s ease, top 0.25s ease, width 0.25s ease' }
    : { position: 'absolute', left: left ?? (containerRect ? containerRect.width - dflt.right - panelWidth : undefined), top: top ?? dflt.top, width: panelWidth, height: 'auto', transition: 'left 0.25s ease, top 0.25s ease, width 0.25s ease, max-height 0.25s ease', maxHeight: computedMaxHeight }

  /** 鼠标按下拖动 handle */
  const onDragStart = useCallback((e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (!panelRef.current) return
    const rect = panelRef.current.getBoundingClientRect()
    dragging.current = true
    dragOffset.current = { x: e.clientX - rect.left, y: e.clientY - rect.top }
    document.body.style.userSelect = 'none'
  }, [])

  /** 鼠标移动 */
  const onDragMove = useCallback((e: MouseEvent) => {
    if (!dragging.current || !containerRect) return
    const newLeft = e.clientX - containerRect.left - dragOffset.current.x
    const newTop = e.clientY - containerRect.top - dragOffset.current.y
    const panelW = isCollapsed ? 120 : lastWidth.current
    void (panelRef.current?.getBoundingClientRect().height ?? 200)
    // 横向限制
    const clampedLeft = Math.max(0, Math.min(containerRect.width - panelW, newLeft))
    // 纵向限制
    const clampedTop = Math.max(0, Math.min(containerRect.height - 40, newTop))
    setLeft(clampedLeft)
    setTop(clampedTop)
  }, [containerRect, isCollapsed])

  /** 鼠标抬起 */
  const onDragEnd = useCallback(() => {
    dragging.current = false
    document.body.style.userSelect = ''
  }, [])

  useEffect(() => {
    window.addEventListener('mousemove', onDragMove)
    window.addEventListener('mouseup', onDragEnd)
    return () => {
      window.removeEventListener('mousemove', onDragMove)
      window.removeEventListener('mouseup', onDragEnd)
      dragging.current = false
    }
  }, [onDragMove, onDragEnd])

  const handleToggle = () => {
    setSelfCollapsed((v) => !v)
    onToggle?.()
  }

  const variantClass = `fp-variant-${variant}`
  const collapsedClass = isCollapsed ? 'fp-collapsed' : ''

  return (
    <div
      ref={panelRef}
      className={`fp-floating-panel ${variantClass} ${collapsedClass}`}
      style={cssStyle}
    >
      {/* 拖动条 */}
      <div
        className="fp-drag-handle"
        onMouseDown={onDragStart}
        title="按住拖动"
      >
        <span className="fp-drag-dots">⋮⋮</span>
        <span className="fp-drag-title">{VARIANT_TITLE[variant]}</span>
        <button
          className="fp-drag-toggle"
          onClick={(e) => { e.stopPropagation(); handleToggle() }}
          title={isCollapsed ? '展开面板' : '折叠面板'}
        >
          {isCollapsed ? '▸' : '▾'}
        </button>
      </div>

      {/* 内容 */}
      {!isCollapsed && (
        <div className="fp-content">
          {children}
        </div>
      )}
      {isCollapsed && (
        <div className="fp-collapsed-hint" onClick={handleToggle}>
          <span>{VARIANT_TITLE[variant]}</span>
        </div>
      )}
    </div>
  )
}
