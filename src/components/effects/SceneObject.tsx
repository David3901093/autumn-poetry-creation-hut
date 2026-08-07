/**
 * 主题背景意象（v0.4 全屏背景点缀）。
 *
 * 将单个锚定意向体改为**全屏背景铺陈**：每主题一组意象，通过 JS 生成多份
 * 错散排布的实例铺满页面，作为视觉背景点缀。整体透明度调低（0.6），
 * pointer-events:none，不影响交互。
 *
 * 5 主题意象（均为可重复的"单元"）：
 *   bamboo  翠竹居  单片竹叶 → 生成若干片，四散飘飞
 *   ink     墨池烟  主墨晕 + 小墨溅
 *   ancient 黄卷灯  一盏青灯（光晕 + 灯芯 + 灯座）
 *   autumn  霜叶晚  小枫叶 → 多片散叶
 *   night   月如霜  银白圆月 + 光晕（首页单片；沙龙页不重复）
 *
 * 仅在 HomePage + InspirationPage 渲染。
 */
import { useMemo } from 'react'

/* 伪随机（种子固定，5 个实例的排布稳定可复现） */
function seeded(seed: number) {
  let s = seed | 0
  return () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff
    return s / 0x7fffffff
  }
}

/* 生成 n 个随机散布位置的 {topPct, leftPct, size, r} 配置 */
function scatter(count: number, sizeRange: [number, number], opt?: { seed?: number; topRange?: [number, number]; leftRange?: [number, number] }) {
  const rand = seeded(opt?.seed ?? count * 7)
  const [top0, top1] = opt?.topRange ?? [0, 100]
  const [left0, left1] = opt?.leftRange ?? [0, 110]
  const out: Array<{ topPct: number; leftPct: number; size: number; r: number }> = []
  for (let i = 0; i < count; i++) {
    out.push({
      topPct: top0 + rand() * (top1 - top0),
      leftPct: left0 + rand() * (left1 - left0),
      size: sizeRange[0] + rand() * (sizeRange[1] - sizeRange[0]),
      r: -90 + rand() * 180,
    })
  }
  return out
}

/*
 * 翠竹 — 多片竹叶四散飘飞。无竹竿。
 * 每片叶子是一个 .sceneobj-leaf 单元，外层 .leaf-tile 负责位置 + 整体旋转。
 */
function BambooLeaves() {
  const leaves = useMemo(() => scatter(14, [28, 56], { seed: 33, leftRange: [-5, 115], topRange: [0, 110] }), [])
  return (
    <div className="sceneobj-grid">
      {leaves.map((l, i) => (
        <div
          key={i}
          className="leaf-tile"
          style={{
            top: `${l.topPct}%`,
            left: `${l.leftPct}%`,
            animationDelay: `${(i % 7) * 0.5}s`,
          }}
        >
          <span className="sceneobj-leaf" style={{ transform: `rotate(${l.r}deg)` }} />
        </div>
      ))}
    </div>
  )
}

/* 墨池 — 多团墨晕 + 散落墨溅 */
function InkSplatter() {
  const blobs = useMemo(() => scatter(5, [80, 200], { seed: 17, leftRange: [0, 110], topRange: [0, 110] }), [])
  const dots = useMemo(() => scatter(14, [10, 18], { seed: 29, leftRange: [-5, 115], topRange: [0, 110] }), [])
  return (
    <div className="sceneobj-grid">
      {blobs.map((b, i) => (
        <span
          key={`blob-${i}`}
          className="sceneobj-ink-splash"
          style={{
            top: `${b.topPct}%`,
            left: `${b.leftPct}%`,
            opacity: 0.5,
          }}
        />
      ))}
      {dots.map((d, i) => (
        <span
          key={`dot-${i}`}
          className="sceneobj-ink-dot scatter-dot"
          style={{
            top: `${d.topPct}%`,
            left: `${d.leftPct}%`,
          }}
        />
      ))}
    </div>
  )
}

/* 黄卷 — 单盏青灯（右上角，与 v0.3 行为一致） */
function AncientLamp() {
  return (
    <div className="sceneobj-grid">
      <div className="sceneobj-ancient-anchored">
        <span className="sceneobj-candle-glow" />
        <span className="sceneobj-candle-flame" />
        <span className="sceneobj-candle-wick" />
        <span className="sceneobj-candle-base" />
      </div>
    </div>
  )
}

/* 霜叶 — 多片小枫叶四散飘落 */
function AutumnLeaves() {
  const leaves = useMemo(() => scatter(12, [16, 24], { seed: 53, leftRange: [-5, 115], topRange: [0, 110] }), [])
  return (
    <div className="sceneobj-grid">
      {leaves.map((l, i) => (
        <span
          key={i}
          className="sceneobj-maple-mini"
          style={{
            top: `${l.topPct}%`,
            left: `${l.leftPct}%`,
            '--r': `${l.r}deg`,
            animationDelay: `${(i % 7) * 0.4}s`,
          } as React.CSSProperties}
        />
      ))}
    </div>
  )
}

/* 夜 — 单片月亮（右上角点缀，与 v0.3 行为一致） */
function NightMoon() {
  return (
    <div className="sceneobj-grid">
      <div className="sceneobj-night-anchored">
        <span className="sceneobj-night-halo" />
        <span className="sceneobj-night-disk" />
      </div>
    </div>
  )
}

export default function SceneObject() {
  return (
    <div className="sceneobject-bg" aria-hidden>
      <BambooLeaves />
      <InkSplatter />
      <AncientLamp />
      <AutumnLeaves />
      <NightMoon />
    </div>
  )
}
