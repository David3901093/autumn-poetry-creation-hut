interface Props {
  /** 命令区是否展开 */
  expanded: boolean
  /** 展开/收起回调 */
  onToggle: () => void
}

/**
 * 散文专属：书签悬停在书页右上角。
 *
 * 纯 CSS 造型：
 * - 收起态：书签斜插在书页上方，轻微飘动，点击展开命令区
 * - 展开态：书签竖直，翻页动画效果
 *
 * 所有颜色用 CSS 变量，自动适配 5 个主题。
 */
export default function EssayBookmark({ expanded, onToggle }: Props) {
  return (
    <div
      className="essay-bookmark"
      data-expanded={expanded}
      onClick={onToggle}
      title={expanded ? '收起命令区' : '展开命令区'}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onToggle() }
      }}
    >
      {/* 书签主体（长条形，底部V型缺口） */}
      <div className="bookmark-body">
        <span className="bookmark-text">批注</span>
      </div>
      {/* 书签投影 */}
      <div className="bookmark-shadow" />
    </div>
  )
}
