import { useEffect, useRef } from 'react'

/**
 * 沙龙背景 Canvas -- 每个主题画不同的视觉元素。
 *
 * bamboo:  竹子（几根竖向竹竿 + 竹叶）
 * ink:     墨点晕染（多个大小不一的墨圆，缓慢扩散）
 * ancient: 烛火光斑（暖黄色光点，微闪烁摇曳）
 * autumn:  枫叶飘落（橘红色叶片，旋转下落）
 * night:   星点闪烁（银白小点，已有 CSS 星点，canvas 补流星）
 */

interface Props {
  theme: string
}

export default function SalonCanvas({ theme }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const animRef = useRef<number>(0)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    // 直接用 window 尺寸（沙龙是全屏页面）
    let w = (canvas.width = window.innerWidth)
    let h = (canvas.height = window.innerHeight)

    const onResize = () => {
      w = canvas.width = window.innerWidth
      h = canvas.height = window.innerHeight
    }
    window.addEventListener('resize', onResize)

    // 粒子数据
    interface Particle {
      x: number; y: number; vx: number; vy: number
      size: number; rotation: number; vr: number
      opacity: number; phase: number; life: number; maxLife: number
    }

    let particles: Particle[] = []
    const PARTICLE_COUNT = 15

    const initParticles = () => {
      particles = []
      for (let i = 0; i < PARTICLE_COUNT; i++) {
        particles.push({
          x: Math.random() * w,
          y: Math.random() * h,
          vx: (Math.random() - 0.5) * 0.3,
          vy: Math.random() * 0.5 + 0.1,
          size: Math.random() * 8 + 4,
          rotation: Math.random() * Math.PI * 2,
          vr: (Math.random() - 0.5) * 0.02,
          opacity: Math.random() * 0.3 + 0.1,
          phase: Math.random() * Math.PI * 2,
          life: 0,
          maxLife: 200 + Math.random() * 300,
        })
      }
    }
    initParticles()

    let frame = 0

    const draw = () => {
      ctx.clearRect(0, 0, w, h)
      frame++

      particles.forEach((p) => {
        p.x += p.vx
        p.y += p.vy
        p.rotation += p.vr
        p.phase += 0.02
        p.life++

        // 循环
        if (p.y > h + 20) { p.y = -20; p.x = Math.random() * w }
        if (p.x < -20) p.x = w + 20
        if (p.x > w + 20) p.x = -20
        if (p.life > p.maxLife) { p.life = 0; p.opacity = 0.1 }

        const flicker = Math.sin(p.phase) * 0.15 + 0.85
        const op = p.opacity * flicker

        if (theme === 'bamboo') {
          drawBambooLeaf(ctx, p.x, p.y, p.size, p.rotation, op)
        } else if (theme === 'ink') {
          drawInkDrop(ctx, p.x, p.y, p.size, p.life, p.maxLife, op)
        } else if (theme === 'ancient') {
          drawCandleGlow(ctx, p.x, p.y, p.size, flicker, op)
        } else if (theme === 'autumn') {
          drawMapleLeaf(ctx, p.x, p.y, p.size, p.rotation, op)
        } else if (theme === 'night') {
          drawStarGlow(ctx, p.x, p.y, p.size, flicker, op)
        }
      })

      animRef.current = requestAnimationFrame(draw)
    }

    draw()
    return () => {
      cancelAnimationFrame(animRef.current)
      window.removeEventListener('resize', onResize)
    }
  }, [theme])

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 pointer-events-none"
      style={{ zIndex: 1, display: 'block' }}
    />
  )
}

// ── 绘制函数 ──

/** 竹叶 */
function drawBambooLeaf(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, rotation: number, opacity: number) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(rotation)
  ctx.globalAlpha = opacity
  ctx.fillStyle = '#5E9E63'
  ctx.beginPath()
  ctx.ellipse(0, 0, size * 0.3, size * 0.8, 0, 0, Math.PI * 2)
  ctx.fill()
  // 叶脉
  ctx.strokeStyle = 'rgba(94, 158, 99, 0.3)'
  ctx.lineWidth = 0.5
  ctx.beginPath()
  ctx.moveTo(0, -size * 0.7)
  ctx.lineTo(0, size * 0.7)
  ctx.stroke()
  ctx.restore()
}

/** 墨点晕染 */
function drawInkDrop(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, life: number, maxLife: number, opacity: number) {
  const progress = life / maxLife
  const radius = size * (0.5 + progress * 1.5)
  const fade = opacity * (1 - progress)
  ctx.save()
  ctx.globalAlpha = Math.max(0, fade)
  const grad = ctx.createRadialGradient(x, y, 0, x, y, radius)
  grad.addColorStop(0, 'rgba(60, 55, 50, 0.4)')
  grad.addColorStop(0.5, 'rgba(60, 55, 50, 0.15)')
  grad.addColorStop(1, 'rgba(60, 55, 50, 0)')
  ctx.fillStyle = grad
  ctx.beginPath()
  ctx.arc(x, y, radius, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

/** 烛火光斑 */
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
  // 中心亮点
  ctx.globalAlpha = opacity * flicker * 1.5
  ctx.fillStyle = 'rgba(255, 230, 150, 0.6)'
  ctx.beginPath()
  ctx.arc(x, y, size * 0.3, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

/** 枫叶 */
function drawMapleLeaf(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, rotation: number, opacity: number) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(rotation)
  ctx.globalAlpha = opacity
  ctx.fillStyle = '#C97A3A'
  // 简化枫叶：5 个尖角的星形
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
  // 叶柄
  ctx.strokeStyle = 'rgba(160, 80, 30, 0.4)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(0, innerR)
  ctx.lineTo(0, size * 0.8)
  ctx.stroke()
  ctx.restore()
}

/** 星点发光 */
function drawStarGlow(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, flicker: number, opacity: number) {
  ctx.save()
  ctx.globalAlpha = opacity * flicker
  const grad = ctx.createRadialGradient(x, y, 0, x, y, size * 1.5)
  grad.addColorStop(0, 'rgba(232, 228, 216, 0.6)')
  grad.addColorStop(0.5, 'rgba(232, 228, 216, 0.2)')
  grad.addColorStop(1, 'rgba(232, 228, 216, 0)')
  ctx.fillStyle = grad
  ctx.beginPath()
  ctx.arc(x, y, size * 1.5, 0, Math.PI * 2)
  ctx.fill()
  // 中心
  ctx.globalAlpha = opacity * flicker * 2
  ctx.fillStyle = '#E8E4D8'
  ctx.beginPath()
  ctx.arc(x, y, 1, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}
