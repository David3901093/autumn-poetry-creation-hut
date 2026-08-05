import { useRef } from 'react'

interface Props {
  /** 命令区是否展开 */
  expanded: boolean
  /** 展开/收起回调 */
  onToggle: () => void
}

/**
 * 诗歌专属：CSS 毛笔悬停在宣纸上方。
 *
 * 纯 CSS + 少量 JS 实现伪3D 毛笔造型：
 * - 收起态：毛笔斜挂右上角（rotate -25deg），轻微浮动，点击展开命令区
 * - 展开态：毛笔竖直（rotate 0），笔尖朝下，蘸墨动画
 * - 鼠标悬停：毛笔跟随鼠标轻微偏转
 *
 * 所有颜色用 CSS 变量，自动适配 5 个主题。
 * 挂载在 scroll-paper 内，position: absolute 悬浮在编辑区右上角。
 */
export default function PoetryBrush({ expanded, onToggle }: Props) {
  const brushRef = useRef<HTMLDivElement>(null)

  /** 鼠标移动时毛笔轻微偏转（增强立体感） */
  const onMouseMove = (e: React.MouseEvent) => {
    const el = brushRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const cx = rect.left + rect.width / 2
    const cy = rect.top + rect.height / 2
    // 鼠标相对毛笔中心的偏移量，映射到 -6~6 度
    const dx = (e.clientX - cx) / rect.width
    const dy = (e.clientY - cy) / rect.height
    const tilt = Math.max(-6, Math.min(6, dx * 8))
    const tiltY = Math.max(-4, Math.min(4, dy * 6))
    el.style.setProperty('--tilt', `${tilt}deg`)
    el.style.setProperty('--tilt-y', `${tiltY}deg`)
  }

  const onMouseLeave = () => {
    const el = brushRef.current
    if (!el) return
    el.style.setProperty('--tilt', '0deg')
    el.style.setProperty('--tilt-y', '0deg')
  }

  return (
    <div
      ref={brushRef}
      className="poetry-brush"
      data-expanded={expanded}
      onClick={onToggle}
      onMouseMove={onMouseMove}
      onMouseLeave={onMouseLeave}
      title={expanded ? '收起命令区' : '展开命令区'}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onToggle() }
      }}
    >
      {/* 笔挂（金属圆环，挂在笔架顶端） */}
      <div className="brush-cap" />

      {/* 笔杆（竹木质感圆柱） */}
      <div className="brush-handle">
        {/* 竹节纹路装饰 */}
        <span className="brush-handle-joint" style={{ top: '25%' }} />
        <span className="brush-handle-joint" style={{ top: '55%' }} />
      </div>

      {/* 笔颈（从笔杆到笔毫的收窄过渡） */}
      <div className="brush-neck" />

      {/* 笔毫（墨色圆锥，书写部分） */}
      <div className="brush-tip">
        {/* 墨珠（笔尖一滴墨，展开时显示） */}
        {expanded && <span className="brush-ink-drop" />}
      </div>

      {/* 投影（毛笔在宣纸上的影子） */}
      <div className="brush-shadow" />

      {/* 展开态提示文字 */}
      {!expanded && (
        <span className="brush-label">灵感</span>
      )}
    </div>
  )
}
