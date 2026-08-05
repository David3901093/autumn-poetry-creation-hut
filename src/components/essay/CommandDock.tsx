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
 * 收起态：宽度 0（由各文体的信物组件充当展开入口）：
 *   散文=书签、剧本=戏折子、诗歌=毛笔、自定义=灵感气泡
 * 展开态：360px 宽侧栏，消息列表纵向可滚动看完整历史 + 输入框。
 *
 * variant 决定外壳视觉风格（全部用 CSS 变量，适配 5 个主题）：
 *   note    - 散文：便签贴书页 + 翻页展开动画
 *   curtain - 剧本：幕布侧条 + 戏折子展开动画
 *   brush   - 诗歌：毛笔风 + 蘸墨展开动画
 *   panel   - 自定义：灵感气泡 + 气泡膨胀展开动画
 */
export default function CommandDock({
  variant = 'panel',
  expanded,
  onToggle,
  title = '写作Agent',
  hint,
  children,
}: Props) {
  return (
    <div
      className={`command-dock command-dock--${variant} ${expanded ? 'expanded' : 'collapsed'}`}
      data-title={title}
      data-hint={hint}
    >
      {/* 展开：完整侧栏 */}
      {expanded && (
        <div className="command-dock-body">
          {children}
        </div>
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
