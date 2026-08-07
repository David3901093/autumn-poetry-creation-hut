import { useNavigate } from 'react-router-dom'
import { CATEGORY_OPTIONS, useCategoryStore, type Category } from '../../stores/category'

/**
 * 全局顶栏（v0.4 现代扁平重设计）。
 *
 * 去掉复古元素（竹简纹、衬线斜体、墨笔下划线），改为现代扁平风：
 *   左：品牌区（衬线正常体，非斜体）
 *   中：分段控件式大类切换（激活态渐变填充）
 *   右：功能入口
 *
 * 响应式：移动端品牌缩写、tab 横滚、功能入口紧凑。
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
    <header className="topbar-flat px-4 md:px-6 py-2.5 flex items-center gap-3 sticky top-0 z-30">
      {/* ── 左：品牌区（衬线正常体，非斜体）── */}
      <button
        onClick={() => { setActive('novel'); navigate('/') }}
        className="flex items-center gap-1.5 shrink-0 group"
        title="回到首页"
      >
        <span
          className="text-text-primary leading-none hidden sm:inline"
          style={{ fontFamily: 'var(--font-serif)', fontSize: 16, fontWeight: 600, letterSpacing: 0.5 }}
        >
          秋天的怀念
        </span>
        {/* 移动端：只显示首字 */}
        <span
          className="text-text-primary leading-none sm:hidden"
          style={{ fontFamily: 'var(--font-serif)', fontSize: 18, fontWeight: 600 }}
        >
          秋
        </span>
        <span
          className="text-text-muted hidden lg:inline"
          style={{ fontSize: 10, letterSpacing: 1.5, fontFamily: 'var(--font-sans)' }}
        >
          文创小助手
        </span>
      </button>

      {/* ── 中：分段控件式大类切换 ── */}
      <nav className="flex items-center gap-0.5 mx-auto overflow-x-auto scrollbar-none topbar-seg">
        {CATEGORY_OPTIONS.map((opt) => {
          const isActive = active === opt.value
          return (
            <button
              key={opt.value}
              onClick={() => handleSelect(opt.value)}
              title={opt.desc}
              className={[
                'topbar-seg-btn px-3 py-1.5 rounded-md text-sm whitespace-nowrap transition-all',
                isActive
                  ? 'topbar-seg-active text-white font-medium'
                  : 'text-text-secondary hover:text-text-primary hover:bg-bg-hover',
              ].join(' ')}
            >
              {opt.label}
            </button>
          )
        })}
      </nav>

      {/* ── 右：功能入口 ── */}
      <div className="flex items-center gap-0.5 shrink-0">
        <button
          onClick={() => navigate('/inspiration')}
          className="topbar-btn px-2.5 py-1.5 rounded-md text-sm text-text-secondary hover:text-text-primary hover:bg-bg-hover transition-colors"
          title="灵感沙龙"
        >
          灵感
        </button>
        <button
          onClick={() => navigate('/guwen')}
          className="topbar-btn px-2.5 py-1.5 rounded-md text-sm text-text-secondary hover:text-text-primary hover:bg-bg-hover transition-colors"
          title="古文译注"
        >
          译注
        </button>
        <button
          onClick={() => navigate('/settings')}
          className="topbar-btn px-2.5 py-1.5 rounded-md text-sm text-text-secondary hover:text-text-primary hover:bg-bg-hover transition-colors"
          title="设置"
        >
          设置
        </button>
      </div>
    </header>
  )
}
