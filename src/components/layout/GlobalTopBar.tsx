import { useNavigate } from 'react-router-dom'
import { CATEGORY_OPTIONS, useCategoryStore, type Category } from '../../stores/category'

/**
 * 全局顶栏 —— 在所有页面（首页、列表、工作区、设置）顶部显示。
 *
 * 三段式布局（纯文字，无图标）：
 *   左：品牌区（「秋天的怀念」衬线斜体 + 副标「文创小助手」）
 *   中：大类切换 tab（小说 / 散文 / 剧本 / 诗歌 / 自定义）
 *   右：设置入口
 *
 * 大类切换由 useCategoryStore 管理，持久化到 localStorage。
 */
interface Props {
  /** 全屏模式时隐藏顶栏（灵感沙龙等页面用） */
  hidden?: boolean
}

export default function GlobalTopBar({ hidden }: Props = {}) {
  const navigate = useNavigate()
  const active = useCategoryStore((s) => s.active)
  const setActive = useCategoryStore((s) => s.setActive)

  const handleSelect = (c: Category) => {
    setActive(c)
    navigate('/')
  }

  if (hidden) return null

  return (
    <header className="border-b border-border px-6 py-3 flex items-center gap-6 sticky top-0 bg-bg-base/90 backdrop-blur-sm z-30">
      {/* ── 左：品牌区 ── */}
      <button
        onClick={() => { setActive('novel'); navigate('/') }}
        className="flex items-baseline gap-2 group shrink-0"
        title="回到首页"
      >
        <span
          className="text-text-primary leading-none"
          style={{ fontFamily: 'var(--font-serif)', fontSize: 17, fontStyle: 'italic', letterSpacing: -0.3 }}
        >
          秋天的怀念
        </span>
        <span
          className="text-text-muted hidden sm:inline"
          style={{ fontSize: 10, letterSpacing: 2, textTransform: 'uppercase', fontFamily: 'var(--font-sans)' }}
        >
          文创小助手
        </span>
      </button>

      {/* ── 中：大类切换 ── */}
      <nav className="flex items-center gap-1 mx-auto">
        {CATEGORY_OPTIONS.map((opt) => {
          const isActive = active === opt.value
          return (
            <button
              key={opt.value}
              onClick={() => handleSelect(opt.value)}
              title={opt.desc}
              className={[
                'px-3 py-1.5 rounded-lg text-sm transition-colors whitespace-nowrap',
                isActive
                  ? 'bg-accent text-white font-medium'
                  : 'text-text-secondary hover:text-text-primary hover:bg-bg-hover',
              ].join(' ')}
            >
              {opt.label}
            </button>
          )
        })}
      </nav>

      {/* ── 右：灵感 + 设置 ── */}
      <div className="flex items-center gap-1 shrink-0">
        <button
          onClick={() => navigate('/inspiration')}
          className="px-2 py-1 rounded-lg text-sm text-text-secondary hover:text-text-primary hover:bg-bg-hover transition-colors"
          title="灵感沙龙"
        >
          灵感
        </button>
        <button
          onClick={() => navigate('/guwen')}
          className="px-2 py-1 rounded-lg text-sm text-text-secondary hover:text-text-primary hover:bg-bg-hover transition-colors"
          title="古文译注"
        >
          译注
        </button>
        <button
          onClick={() => navigate('/settings')}
          className="px-2 py-1 rounded-lg text-sm text-text-secondary hover:text-text-primary hover:bg-bg-hover transition-colors"
          title="设置"
        >
          设置
        </button>
      </div>
    </header>
  )
}
