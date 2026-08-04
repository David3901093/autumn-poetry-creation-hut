import { useState } from 'react'

interface Props {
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
 * 展开态：360px 宽侧栏，消息列表纵向可滚动看完整历史 + 输入框。
 *
 * 编辑区高度始终完整，只让出右侧宽度。
 *
 *   收起：┌──────────────┬──┐
 *         │              │写│
 *         │  编辑区       │作│
 *         │  （完整宽度）  │A │
 *         │              │g │
 *         │              │▸ │
 *         └──────────────┴──┘
 *   展开：┌──────────┬────────┐
 *         │          │消息列表│
 *         │ 编辑区    │(滚动)  │
 *         │（让出360）│        │
 *         │          │输入框  │
 *         │          │[发送]  │
 *         └──────────┴────────┘
 */
export default function CommandDock({ title = '写作Agent', hint, children }: Props) {
  const [expanded, setExpanded] = useState(false)

  return (
    <div className={`command-dock ${expanded ? 'expanded' : 'collapsed'}`}>
      {/* 展开：完整侧栏 */}
      {expanded && (
        <div className="command-dock-body">
          {children}
        </div>
      )}

      {/* 收起态：窄竖条入口 */}
      {!expanded && (
        <button
          className="command-dock-rail"
          onClick={() => setExpanded(true)}
          title="展开命令区"
        >
          {hint && <span className="dock-rail-badge">{hint}</span>}
          <span className="dock-rail-icon">✍</span>
          <span className="dock-rail-text">{title}</span>
          <span className="dock-rail-arrow">▸</span>
        </button>
      )}

      {/* 展开态：顶部收回按钮 */}
      {expanded && (
        <button
          className="command-dock-collapse"
          onClick={() => setExpanded(false)}
          title="收起命令区"
        >
          ▸
        </button>
      )}
    </div>
  )
}
