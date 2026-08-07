import type { ReactNode, CSSProperties } from 'react'

/**
 * 立体卡片原语（v0.2）。
 *
 * 告别纯色块：渐变表面 + 浮起阴影 + 悬停微浮。
 * 色调全走 token，自动适配 5 主题。
 */
interface Props {
  children: ReactNode
  className?: string
  style?: CSSProperties
  /** 花纹底（竹简纹），用于强调古风质感的卡片 */
  pattern?: boolean
  /** 悬停时是否上浮（默认 true；列表项内嵌卡片可关） */
  hover?: boolean
  onClick?: () => void
}

export default function Card({ children, className, style, pattern, hover = true, onClick }: Props) {
  const classes = [
    'card-3d rounded-lg',
    hover ? '' : 'hover:translate-y-0 hover:shadow-[var(--shadow-float-sm)]',
    pattern ? 'bg-pattern-bamboo bg-blend-overlay' : '',
    className,
  ].filter(Boolean).join(' ')
  return (
    <div className={classes} style={style} onClick={onClick}>
      {children}
    </div>
  )
}
