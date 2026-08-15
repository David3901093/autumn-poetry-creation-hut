import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { createRoot } from 'react-dom/client'
import { act } from 'react-dom/test-utils'
import EntryAnimation, { type EntryVariant } from '../../src/components/effects/EntryAnimation'

let actFn: typeof act
beforeEach(async () => {
  // @ts-expect-error - React 19 将 act 迁移到 react-dom/test-utils，运行时存在
  actFn = (await import('react-dom/test-utils')).act
})

let containers: HTMLElement[] = []
function render(node: React.ReactNode) {
  const container = document.createElement('div')
  document.body.appendChild(container)
  containers.push(container)
  const root = createRoot(container)
  actFn(() => root.render(node))
  return { container, root }
}
beforeEach(() => {
  window.__entryPlay = true
})
afterEach(() => {
  for (const c of containers) c.remove()
  containers = []
  sessionStorage.clear()
  window.__entryPlay = false
})

function stubMatchMedia(reduce: boolean) {
  const mq: MediaQueryList = {
    matches: reduce,
    media: '(prefers-reduced-motion: reduce)',
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  }
  // @ts-expect-error - 测试桩覆盖全局
  window.matchMedia = vi.fn(() => mq)
}

/** 开场道具存在：CSS 道具（.entry-curtain-stage） */
function hasEntryProp(container: HTMLElement): boolean {
  return !!container.querySelector('.entry-curtain-stage')
}

describe('EntryAnimation + three.js / CSS fallback（v0.4）', () => {
  const variants: EntryVariant[] = ['book', 'scroll', 'brush', 'curtain', 'fade']

  it.each(variants)('渲染时 children 在 entry-root 内 + 开场道具存在（%s）', (variant) => {
    stubMatchMedia(false)
    const { container } = render(
      <EntryAnimation variant={variant}>
        <span className="page-content">页面内容</span>
      </EntryAnimation>,
    )
    expect(container.querySelector('.page-content')).not.toBeNull()
    const root = container.querySelector('.entry-root') as HTMLElement
    expect(root).not.toBeNull()
    expect(root.getAttribute('data-entering')).toBe('true')
    expect(root.getAttribute('data-variant')).toBe(variant)
    // three.js canvas 或 CSS fallback 存在
    expect(hasEntryProp(container)).toBe(true)
  })

  it('关键：开场道具 pointer-events:none，永远不锁页面交互', () => {
    stubMatchMedia(false)
    const { container } = render(
      <EntryAnimation variant="fade"><span>x</span></EntryAnimation>,
    )
    // 检查 CSS fallback 的 pointer-events:none（canvas 的在 inline style）
    const stage = container.querySelector('.entry-curtain-stage') as HTMLElement
    const canvas = container.querySelector('canvas.entry-scene-canvas') as HTMLElement
    const target = stage || canvas
    expect(target).not.toBeNull()
    if (stage) expect(stage.className).toContain('pointer-events-none')
    if (canvas) expect(canvas.style.pointerEvents).toBe('none')
  })

  it('定时器触发后道具卸载 + 进入揭幕阶段，最终完成（fade）', () => {
    stubMatchMedia(false)
    vi.useFakeTimers()
    const { container } = render(
      <EntryAnimation variant="fade">
        <span className="page-content">页面</span>
      </EntryAnimation>,
    )
    expect(container.querySelector('.entry-root')?.getAttribute('data-entering')).toBe('true')
    expect(hasEntryProp(container)).toBe(true)
    actFn(() => { vi.advanceTimersByTime(1200) })
    // 1.2s：道具撤场，进入揭幕阶段
    expect(container.querySelector('.entry-root')?.getAttribute('data-entering')).toBe('reveal')
    expect(hasEntryProp(container)).toBe(false)
    actFn(() => { vi.advanceTimersByTime(500) })
    // 1.7s：揭幕完成
    expect(container.querySelector('.entry-root')?.getAttribute('data-entering')).toBe('done')
    expect(container.querySelector('.page-content')).not.toBeNull()
    vi.useRealTimers()
  })

  it('scroll 变体维持 1.5s 直收（无揭幕阶段）', () => {
    stubMatchMedia(false)
    vi.useFakeTimers()
    const { container } = render(
      <EntryAnimation variant="scroll">
        <span className="page-content">页面</span>
      </EntryAnimation>,
    )
    actFn(() => { vi.advanceTimersByTime(1200) })
    expect(container.querySelector('.entry-root')?.getAttribute('data-entering')).toBe('true')
    actFn(() => { vi.advanceTimersByTime(300) })
    expect(container.querySelector('.entry-root')?.getAttribute('data-entering')).toBe('done')
    expect(hasEntryProp(container)).toBe(false)
    vi.useRealTimers()
  })

  it('每次挂载都播（路由进入即播）', () => {
    stubMatchMedia(false)
    const { container } = render(<EntryAnimation variant="book"><span className="p1">x</span></EntryAnimation>)
    expect(container.querySelector('.entry-root')?.getAttribute('data-entering')).toBe('true')
    expect(hasEntryProp(container)).toBe(true)
    expect(container.querySelector('.p1')).not.toBeNull()
  })

  it('prefers-reduced-motion 时直接跳过（entering=done + 无道具）', () => {
    stubMatchMedia(true)
    const { container } = render(
      <EntryAnimation variant="scroll">
        <span className="page-content">页面</span>
      </EntryAnimation>,
    )
    expect(container.querySelector('.entry-root')?.getAttribute('data-entering')).toBe('done')
    expect(hasEntryProp(container)).toBe(false)
    expect(container.querySelector('.page-content')).not.toBeNull()
  })
})
