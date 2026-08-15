import { useEffect, useRef, useState, type ReactNode } from 'react'
import EntrySceneCanvas from './EntrySceneCanvas'

// 全局标志：点击导航进入时设 true（播开场），后退时不设（默认 undefined，不播）
declare global {
  interface Window { __entryPlay?: boolean }
}

/**
 * 双层无缝衔接开场动画（v0.6）。
 *
 * 道具（卷轴杆/书页/幕布）做展开动作的同时，页面元素（侧栏/主内容/标题）
 * 从偏移态动画到静止态。两者时序咬合，结束时道具淡出、元素就位，无缝。
 *
 * 实现：
 *  - children 外层包一个带 data-entering 的 div（动画期 'true'，1.5s 后 'done'）。
 *    CSS 用 [data-entering='true'] 驱动页面元素自身做进场动画。
 *  - 道具 overlay 仍渲染（卷轴杆/书页/幕布），但缩短到 1.2s 展开 + 0.3s 淡出。
 *  - 不锁 pointer-events（元素初始视觉偏移但可交互）。
 *  - prefers-reduced-motion 跳过所有动画。
 *  - 在 mount 瞬间把 __entryPlay 快照进 useRef，避免 StrictMode 双挂载时
 *    第 2 次 mount 读到被第 1 次 useEffect 清零的 false 而跳过动画。
 *  - 仅在非双挂载（production）时由 useEffect 清零 __entryPlay，防止后退误播；
 *    StrictMode 下不清零（反正生产也不双挂载）。
 *  - setTimeout(1.5s) 定时清除 entering 态 + 卸载道具，不依赖 animationend。
 *
 * variant -> 主题隐喻：
 *   scroll  小说  卷轴杆从中央向两端拉开 + 侧栏滑入 + 主内容淡入上移
 *   book    散文  书封左右翻开 + 书脊侧栏 rotateY 进场 + 书页正文 rotateY 进场
 *   curtain 剧本  幕布左右拉开 + 舞台侧栏滑入 + 舞台正文缩放淡入
 *   brush   诗歌  毛笔落下 + 笔搁侧栏下落 + 宣纸正文 clip-path 渐显
 *   fade    自定义 遮罩淡出 + 侧栏滑入 + 正文淡入
 */
export type EntryVariant = 'book' | 'scroll' | 'brush' | 'curtain' | 'fade'

interface Props {
  variant: EntryVariant
  children: ReactNode
}

export default function EntryAnimation({ variant, children }: Props) {
  const reduce = typeof window !== 'undefined'
    && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

  // 首次 mount 时快照 __entryPlay，StrictMode 双挂载复用此值
  const snapshotRef = useRef<boolean | undefined>(undefined)
  if (snapshotRef.current === undefined) {
    snapshotRef.current = typeof window !== 'undefined' ? window.__entryPlay : undefined
  }
  const wantPlay = snapshotRef.current === true || snapshotRef.current === undefined
  const skip = reduce || !wantPlay

  const [entering, setEntering] = useState<'true' | 'reveal' | 'done'>(skip ? 'done' : 'true')
  const [done, setDone] = useState(skip)
  const timerRef = useRef<number | null>(null)

  useEffect(() => {
    if (skip) return
    // 除小说（scroll）外的变体：道具 1.2s 收势即撤画布，真实页面以 clip-path 揭幕接力
    // （book/curtain 从中缝向两侧、brush 自上而下、fade 中心扩散），1.65s 完成。
    // 揭幕是 mask 展开不是淡入；scroll 维持 1.5s 直收
    if (variant !== 'scroll') {
      // 剧本整体放缓：道具收势更久、揭幕更长，避免闪现
      const propsMs = variant === 'curtain' ? 1600 : 1200
      const revealMs = variant === 'curtain' ? 700 : 450
      const tReveal = window.setTimeout(() => {
        setDone(true)
        setEntering('reveal')
      }, propsMs)
      const tDone = window.setTimeout(() => {
        setEntering('done')
        window.__entryPlay = false
      }, propsMs + revealMs + 50)
      return () => {
        window.clearTimeout(tReveal)
        window.clearTimeout(tDone)
      }
    }
    // 播完后清零 __entryPlay，避免后退导航误播
    timerRef.current = window.setTimeout(() => {
      setDone(true)
      setEntering('done')
      window.__entryPlay = false
    }, 1500)
    return () => {
      if (timerRef.current != null) window.clearTimeout(timerRef.current)
    }
  }, [skip, variant])

  return (
    <>
      {/* 页面内容：data-entering 双态驱动 */}
      <div data-entering={entering} data-variant={variant} data-done={done} className="entry-root">
        {children}
      </div>
      {/* 道具层：优先 three.js 三维开场（WebGL 可用时），不可用自动退回 CSS 道具 */}
      {!done && <EntrySceneCanvas variant={variant} />}
    </>
  )
}
