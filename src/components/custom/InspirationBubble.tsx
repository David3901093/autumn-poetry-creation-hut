interface Props {
  /** 命令区是否展开 */
  expanded: boolean
  /** 展开/收起回调 */
  onToggle: () => void
}

/**
 * 自定义专属：灵感气泡悬停在编辑区右上角。
 *
 * 纯 CSS 造型：
 * - 收起态：气泡小圆球，轻微飘动 + 呼吸光晕，点击展开
 * - 展开态：气泡膨胀，底部尾巴指向命令区
 *
 * 所有颜色用 CSS 变量，自动适配 5 个主题。
 */
export default function InspirationBubble({ expanded, onToggle }: Props) {
  return (
    <div
      className="inspiration-bubble"
      data-expanded={expanded}
      onClick={onToggle}
      title={expanded ? '收起命令区' : '展开命令区'}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onToggle() }
      }}
    >
      {/* 气泡光晕（呼吸效果） */}
      <div className="bubble-glow" />

      {/* 气泡主体 */}
      <div className="bubble-body">
        <span className="bubble-icon">💡</span>
        <span className="bubble-text">灵感</span>
      </div>

      {/* 气泡尾巴（展开时指向命令区） */}
      {expanded && <div className="bubble-tail" />}
    </div>
  )
}
