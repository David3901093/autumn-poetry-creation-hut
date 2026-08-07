import { useEffect, useRef } from 'react'

/**
 * 全局氛围粒子层（v0.2 立体纵深感）。
 *
 * 与 SalonCanvas 的区别：
 *  - 全局挂载（fixed inset-0），z-0 在内容之下
 *  - 粒子数克制（8 个，沙龙页用 15 个）
 *  - 颜色读 getComputedStyle(--accent/--salon-particle)，不再硬编码 hex，
 *    自动跟随 5 主题切换
 *  - prefers-reduced-motion 时不渲染
 *
 * 5 主题各一视觉元素（复用 SalonCanvas 绘制逻辑）：
 *  bamboo 竹叶 / ink 墨点 / ancient 烛光 / autumn 枫叶 / night 星点
 */
interface Props {
  /** 粒子数（默认 8，沙龙页可传更多） */
  count?: number
  /** z-index（默认 0，内容之下） */
  zIndex?: number
}

export default function AmbientCanvas({ count = 8, zIndex = 0 }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const animRef = useRef<number>(0)

  useEffect(() => {
    // 无障碍：偏好减少动效时不渲染粒子
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return

    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    // 读当前主题（data-theme 属性）
    const getTheme = () => document.documentElement.getAttribute('data-theme') || 'bamboo'
    // 读主题色 token（不硬编码 hex）
    const readVar = (name: string) =>
      getComputedStyle(document.documentElement).getPropertyValue(name).trim()

    let w = (canvas.width = window.innerWidth)
    let h = (canvas.height = window.innerHeight)

    const onResize = () => {
      w = canvas.width = window.innerWidth
      h = canvas.height = window.innerHeight
    }
    window.addEventListener('resize', onResize)

    interface Particle {
      x: number; y: number; vx: number; vy: number
      size: number; rotation: number; vr: number
      opacity: number; phase: number; life: number; maxLife: number
    }

    let particles: Particle[] = []
    const initParticles = () => {
      particles = []
      for (let i = 0; i < count; i++) {
        particles.push({
          x: Math.random() * w,
          y: Math.random() * h,
          vx: (Math.random() - 0.5) * 0.25,
          vy: Math.random() * 0.4 + 0.08,
          size: Math.random() * 7 + 4,
          rotation: Math.random() * Math.PI * 2,
          vr: (Math.random() - 0.5) * 0.015,
          opacity: Math.random() * 0.22 + 0.08,
          phase: Math.random() * Math.PI * 2,
          life: 0,
          maxLife: 200 + Math.random() * 300,
        })
      }
    }
    initParticles()

    // 主题切换时重新读色（监听 data-theme 变化的简易方式：每 60 帧重读一次）
    let cachedTheme = getTheme()
    let themeCheckCounter = 0

    const draw = () => {
      ctx.clearRect(0, 0, w, h)
      themeCheckCounter++
      if (themeCheckCounter > 60) {
        themeCheckCounter = 0
        const now = getTheme()
        if (now !== cachedTheme) cachedTheme = now
      }

      // 当前主题色（缓存读取，避免每帧 getComputedStyle）
      const accent = readVar('--accent') || '#5E9E63'
      const particleColor = readVar('--salon-particle') || accent

      particles.forEach((p) => {
        p.x += p.vx
        p.y += p.vy
        p.rotation += p.vr
        p.phase += 0.02
        p.life++

        if (p.y > h + 20) { p.y = -20; p.x = Math.random() * w }
        if (p.x < -20) p.x = w + 20
        if (p.x > w + 20) p.x = -20
        if (p.life > p.maxLife) { p.life = 0; p.opacity = 0.08 }

        const flicker = Math.sin(p.phase) * 0.15 + 0.85
        const op = p.opacity * flicker

        switch (cachedTheme) {
          case 'bamboo': drawBambooLeaf(ctx, p.x, p.y, p.size, p.rotation, op, particleColor); break
          case 'ink': drawInkDrop(ctx, p.x, p.y, p.size, p.life, p.maxLife, op, particleColor); break
          case 'ancient': drawCandleGlow(ctx, p.x, p.y, p.size, flicker, op); break
          case 'autumn': drawMapleLeaf(ctx, p.x, p.y, p.size, p.rotation, op, particleColor); break
          case 'night': drawStarGlow(ctx, p.x, p.y, p.size, flicker, op, particleColor); break
        }
      })

      animRef.current = requestAnimationFrame(draw)
    }
    draw()

    return () => {
      cancelAnimationFrame(animRef.current)
      window.removeEventListener('resize', onResize)
    }
  }, [count])

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 pointer-events-none ambient-canvas"
      style={{ zIndex, display: 'block' }}
      aria-hidden
    />
  )
}

// ── 绘制函数（复用 SalonCanvas 逻辑，颜色参数化）──

function drawBambooLeaf(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, rotation: number, opacity: number, color: string) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(rotation)
  ctx.globalAlpha = opacity
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.ellipse(0, 0, size * 0.3, size * 0.8, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = color
  ctx.globalAlpha = opacity * 0.4
  ctx.lineWidth = 0.5
  ctx.beginPath()
  ctx.moveTo(0, -size * 0.7)
  ctx.lineTo(0, size * 0.7)
  ctx.stroke()
  ctx.restore()
}

function drawInkDrop(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, life: number, maxLife: number, opacity: number, color: string) {
  const progress = life / maxLife
  const radius = size * (0.5 + progress * 1.5)
  const fade = opacity * (1 - progress)
  ctx.save()
  ctx.globalAlpha = Math.max(0, fade)
  const grad = ctx.createRadialGradient(x, y, 0, x, y, radius)
  // 把 hex 转 rgba
  const rgb = hexToRgb(color)
  const c = rgb ? `${rgb.r}, ${rgb.g}, ${rgb.b}` : '60, 55, 50'
  grad.addColorStop(0, `rgba(${c}, 0.4)`)
  grad.addColorStop(0.5, `rgba(${c}, 0.15)`)
  grad.addColorStop(1, `rgba(${c}, 0)`)
  ctx.fillStyle = grad
  ctx.beginPath()
  ctx.arc(x, y, radius, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

function drawCandleGlow(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, flicker: number, opacity: number) {
  ctx.save()
  ctx.globalAlpha = opacity * flicker
  const grad = ctx.createRadialGradient(x, y, 0, x, y, size * 2)
  grad.addColorStop(0, 'rgba(255, 200, 100, 0.5)')
  grad.addColorStop(0.4, 'rgba(220, 160, 60, 0.2)')
  grad.addColorStop(1, 'rgba(220, 160, 60, 0)')
  ctx.fillStyle = grad
  ctx.beginPath()
  ctx.arc(x, y, size * 2, 0, Math.PI * 2)
  ctx.fill()
  ctx.globalAlpha = opacity * flicker * 1.5
  ctx.fillStyle = 'rgba(255, 230, 150, 0.6)'
  ctx.beginPath()
  ctx.arc(x, y, size * 0.3, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

function drawMapleLeaf(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, rotation: number, opacity: number, color: string) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(rotation)
  ctx.globalAlpha = opacity
  ctx.fillStyle = color
  const spikes = 5
  const outerR = size * 0.6
  const innerR = size * 0.25
  ctx.beginPath()
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR
    const angle = (i / (spikes * 2)) * Math.PI * 2 - Math.PI / 2
    const px = Math.cos(angle) * r
    const py = Math.sin(angle) * r
    if (i === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  }
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

function drawStarGlow(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, flicker: number, opacity: number, color: string) {
  ctx.save()
  ctx.globalAlpha = opacity * flicker
  const grad = ctx.createRadialGradient(x, y, 0, x, y, size * 1.5)
  const rgb = hexToRgb(color)
  const c = rgb ? `${rgb.r}, ${rgb.g}, ${rgb.b}` : '232, 228, 216'
  grad.addColorStop(0, `rgba(${c}, 0.6)`)
  grad.addColorStop(0.5, `rgba(${c}, 0.2)`)
  grad.addColorStop(1, `rgba(${c}, 0)`)
  ctx.fillStyle = grad
  ctx.beginPath()
  ctx.arc(x, y, size * 1.5, 0, Math.PI * 2)
  ctx.fill()
  ctx.globalAlpha = opacity * flicker * 2
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.arc(x, y, 1, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

/** hex(#rrggbb) -> {r,g,b}，失败返回 null */
function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex.trim())
  if (!m) return null
  return { r: parseInt(m[1], 16), g: parseInt(m[2], 16), b: parseInt(m[3], 16) }
}
