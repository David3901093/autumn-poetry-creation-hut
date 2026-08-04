import { useState } from 'react'

interface Props {
  /** 标题文字 */
  title?: string
  /** 折叠态显示的摘要徽章（如消息数） */
  hint?: string
  children: React.ReactNode
}

/**
 * 底部命令坞 -- 平时是底部一行横条（标题 + 箭头 + 摘要），
 * 点展开向上撑开消息列表 + 输入区。不浮动、不挡编辑区宽度、随时可用。
 *
 * 结构（固定在布局区底部，编辑区宽度始终完整）：
 *   收起：┌──────────────────────────┐
 *         │  编辑区（flex-1，宽度完整）  │
 *         ├──────────────────────────┤
 *         │ ✍ 写作Agent  ▲ (点展开)    │
 *         └──────────────────────────┘
 *   展开：┌──────────────────────────┐
 *         │  编辑区（高度收缩）         │
 *         ├──────────────────────────┤
 *         │ 消息列表（滚动，~340px）    │
 *         │ 输入框 + 发送              │
 *         └──────────────────────────┘
 */
export default function CommandDock({ title = '写作Agent', hint, children }: Props) {
  const [expanded, setExpanded] = useState(false)

  return (
    <div className={`command-dock ${expanded ? 'expanded' : 'collapsed'}`}>
      {/* 消息+输入区：展开时撑开，收起时高度 0 隐藏 */}
      <div className="command-dock-body">
        {children}
      </div>

      {/* 底部横条（始终可见，点击展开/收起） */}
      <button
        className="command-dock-bar"
        onClick={() => setExpanded(v => !v)}
        title={expanded ? '收起命令区' : '展开命令区'}
      >
        <span className="command-dock-icon">✍</span>
        <span className="command-dock-title">{title}</span>
        {hint && <span className="command-dock-hint">{hint}</span>}
        <span className={`command-dock-arrow ${expanded ? 'down' : 'up'}`}>
          {expanded ? '▼' : '▲'}
        </span>
      </button>
    </div>
  )
}
