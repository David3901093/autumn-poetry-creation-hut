interface Props {
  /** 命令区是否展开 */
  expanded: boolean
  /** 展开/收起回调 */
  onToggle: () => void
}

/**
 * 剧本专属：戏折子悬停在舞台右上角。
 *
 * 纯 CSS 造型：
 * - 收起态：戏折子卷起（窄条），轻微飘动，点击展开
 * - 展开态：戏折子展开（卷轴展开效果），露出内容
 *
 * 戏折子 = 传统戏曲的折叠式剧本，展开时从上往下拉开。
 * 所有颜色用 CSS 变量，自动适配 5 个主题。
 */
export default function ScriptScroll({ expanded, onToggle }: Props) {
  return (
    <div
      className="script-scroll"
      data-expanded={expanded}
      onClick={onToggle}
      title={expanded ? '收起命令区' : '展开命令区'}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onToggle() }
      }}
    >
      {/* 戏折子卷轴顶部（竹简横条） */}
      <div className="script-scroll-rod script-scroll-rod-top" />

      {/* 戏折子纸面（折叠态窄、展开态宽） */}
      <div className="script-scroll-paper">
        <span className="script-scroll-text">幕</span>
        <span className="script-scroll-text-sub">本</span>
      </div>

      {/* 戏折子卷轴底部 */}
      <div className="script-scroll-rod script-scroll-rod-bottom" />

      {/* 投影 */}
      <div className="script-scroll-shadow" />
    </div>
  )
}
