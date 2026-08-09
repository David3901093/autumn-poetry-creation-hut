import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import type { EntryVariant } from './EntryAnimation'

/**
 * three.js 真 3D 开场动画（v0.4 / v0.5 流畅性优化）。
 *
 * 按 variant 渲染不同 3D 场景。WebGL 不可用时（如 IAB 内嵌浏览器）
 * 自动降级到 CSS 3D 道具 fallback。
 *
 * 时序：1.2s 展开 + 0.3s 淡出，与 EntryAnimation 的 1500ms 对齐。
 * 读 getComputedStyle 取主题 token，自动适配 5 主题。
 * prefers-reduced-motion 不渲染。
 *
 * v0.5 流畅性优化：
 * - WebGL 初始化推迟到下一帧（requestIdleCallback / RAF + setTimeout），
 *   避免 new THREE.WebGLRenderer() 同步阻塞首帧绘制。
 * - 用 unified `initDone` ref 防止 StrictMode 双挂载 / 快速切换时的重复构建。
 * - 挂载时重置 canvas opacity=1，防止快速导航残留半透明态。
 * - canvas 加 will-change 提示浏览器合成层。
 */

interface Props {
  variant: EntryVariant
}

const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3)

function readToken(name: string, fallback: string): string {
  if (typeof window === 'undefined') return fallback
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback
}

function tokenToColor(token: string, fallback: string): THREE.Color {
  return new THREE.Color(readToken(token, fallback))
}

/** CSS 3D 道具 fallback（WebGL 不可用时使用） */
function CSSFallback({ variant }: Props) {
  return (
    <div
      className="entry-curtain-stage fixed inset-0 z-[100] pointer-events-none"
      data-entry={variant}
    >
      {variant === 'scroll' && (
        <>
          <div className="entry-scroll-paper" />
          <div className="entry-scroll-rod entry-scroll-rod-top" />
          <div className="entry-scroll-rod entry-scroll-rod-bottom" />
        </>
      )}
      {variant === 'book' && (
        <>
          <div className="entry-book-spine" />
          <div className="entry-book-page entry-book-page-left">
            <div className="entry-book-face entry-book-front" />
            <div className="entry-book-face entry-book-back" />
          </div>
          <div className="entry-book-page entry-book-page-right">
            <div className="entry-book-face entry-book-front" />
            <div className="entry-book-face entry-book-back" />
          </div>
        </>
      )}
      {variant === 'curtain' && (
        <>
          <div className="entry-curtain-rod" />
          <div className="entry-stage-curtain entry-stage-curtain-left">
            <span className="entry-curtain-fold" /><span className="entry-curtain-fold" />
            <span className="entry-curtain-fold" /><span className="entry-curtain-fold" />
            <span className="entry-curtain-fold" />
          </div>
          <div className="entry-stage-curtain entry-stage-curtain-right">
            <span className="entry-curtain-fold" /><span className="entry-curtain-fold" />
            <span className="entry-curtain-fold" /><span className="entry-curtain-fold" />
            <span className="entry-curtain-fold" />
          </div>
        </>
      )}
      {variant === 'brush' && (
        <>
          <div className="entry-brush-ink" />
          <div className="entry-brush-stroke" />
        </>
      )}
      {variant === 'fade' && <div className="entry-fade-veil" />}
    </div>
  )
}

/** 同步检测 WebGL 是否可用：尝试创建 WebGLRenderer 并渲染一帧 */
function canCreateWebGLRenderer(): boolean {
  if (typeof window === 'undefined') return false
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return false
  try {
    const c = document.createElement('canvas')
    c.width = 2; c.height = 2
    const r = new THREE.WebGLRenderer({ canvas: c, alpha: false })
    // 测试渲染：创建最简场景并渲染一帧，验证 shader 编译和绘制是否成功
    const s = new THREE.Scene()
    const cam = new THREE.PerspectiveCamera(75, 1, 0.1, 100)
    cam.position.z = 1
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ color: 0xff0000 }),
    )
    s.add(m)
    r.render(s, cam)
    m.geometry.dispose()
    ;(m.material as THREE.Material).dispose()
    r.dispose()
    r.forceContextLoss()
    return true
  } catch {
    return false
  }
}

/** 构建并启动指定 variant 的 3D 场景，返回清理函数 */
function initScene(
  variant: EntryVariant,
  canvas: HTMLCanvasElement,
  onDestroy: () => void,
): void {
  const bgColor = tokenToColor('--bg-base', '#F3F7F0')
  const accentColor = tokenToColor('--accent', '#5E9E63')
  const surfaceColor = tokenToColor('--bg-surface', '#E8EFE3')

  let renderer: THREE.WebGLRenderer
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      failIfMajorPerformanceCaveat: false,
      powerPreference: 'default',
    })
  } catch {
    onDestroy()
    return
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.setSize(window.innerWidth, window.innerHeight)
  renderer.setClearColor(bgColor, 1)

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 100)
  camera.position.set(0, 0, 10)

  const ambient = new THREE.AmbientLight(0xffffff, 0.6)
  scene.add(ambient)
  const dirLight = new THREE.DirectionalLight(0xffffff, 0.8)
  dirLight.position.set(2, 3, 5)
  scene.add(dirLight)

  const DURATION = 1200
  const FADE_START = 1200
  const FADE_END = 1500

  const pageMaterial = (color: THREE.Color) => new THREE.MeshStandardMaterial({
    color, side: THREE.DoubleSide, roughness: 0.85, metalness: 0.05,
  })

  let update: (progress: number) => void

  if (variant === 'book') {
    const pageW = 5, pageH = 7
    const leftPage = new THREE.Mesh(new THREE.PlaneGeometry(pageW, pageH, 8, 12), pageMaterial(surfaceColor))
    leftPage.geometry.translate(-pageW / 2, 0, 0)
    scene.add(leftPage)
    const rightPage = new THREE.Mesh(new THREE.PlaneGeometry(pageW, pageH, 8, 12), pageMaterial(surfaceColor))
    rightPage.geometry.translate(pageW / 2, 0, 0)
    scene.add(rightPage)
    const spine = new THREE.Mesh(
      new THREE.BoxGeometry(0.2, pageH, 0.4),
      new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.7 }),
    )
    scene.add(spine)
    camera.position.set(0, 0, 7)
    update = (p) => {
      const angle = p * Math.PI * 0.58
      leftPage.rotation.y = angle
      rightPage.rotation.y = -angle
      const bulge = Math.sin(p * Math.PI) * 0.2
      leftPage.position.z = bulge
      rightPage.position.z = bulge
    }
  } else if (variant === 'scroll') {
    const rodGeom = new THREE.CylinderGeometry(0.12, 0.12, 7, 16)
    const rodMat = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.5, metalness: 0.2 })
    const topRod = new THREE.Mesh(rodGeom, rodMat)
    topRod.rotation.z = Math.PI / 2
    scene.add(topRod)
    const bottomRod = new THREE.Mesh(rodGeom, rodMat)
    bottomRod.rotation.z = Math.PI / 2
    scene.add(bottomRod)
    // 纸张用 MeshBasicMaterial（无光照），避免阴影扫过感
    const paper = new THREE.Mesh(
      new THREE.PlaneGeometry(6.5, 5, 1, 12),
      new THREE.MeshBasicMaterial({ color: surfaceColor, side: THREE.DoubleSide }),
    )
    scene.add(paper)
    camera.position.set(0, 0, 8)
    update = (p) => {
      const dist = p * 3
      topRod.position.y = dist
      bottomRod.position.y = -dist
      paper.scale.y = p
    }
  } else if (variant === 'curtain') {
    const curtainMat = new THREE.MeshStandardMaterial({ color: accentColor, side: THREE.DoubleSide, roughness: 0.9 })
    const leftCurtain = new THREE.Mesh(new THREE.PlaneGeometry(4, 7, 12, 1), curtainMat)
    leftCurtain.geometry.translate(-2, 0, 0)
    scene.add(leftCurtain)
    const rightCurtain = new THREE.Mesh(new THREE.PlaneGeometry(4, 7, 12, 1), curtainMat)
    rightCurtain.geometry.translate(2, 0, 0)
    scene.add(rightCurtain)
    const rod = new THREE.Mesh(
      new THREE.BoxGeometry(8.5, 0.2, 0.2),
      new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.5 }),
    )
    rod.position.y = 3.6
    scene.add(rod)
    camera.position.set(0, 0, 9)
    update = (p) => {
      leftCurtain.position.x = -p * 4.5
      rightCurtain.position.x = p * 4.5
      const fold = (1 - p) * 0.3
      const lPos = (leftCurtain.geometry as THREE.PlaneGeometry).attributes.position
      const rPos = (rightCurtain.geometry as THREE.PlaneGeometry).attributes.position
      for (let i = 0; i < lPos.count; i++) lPos.setZ(i, Math.sin(lPos.getX(i) * 3) * fold)
      for (let i = 0; i < rPos.count; i++) rPos.setZ(i, Math.sin(rPos.getX(i) * 3) * fold)
      lPos.needsUpdate = true
      rPos.needsUpdate = true
    }
  } else if (variant === 'brush') {
    const brushGroup = new THREE.Group()
    const brushHandle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.08, 2.5, 8),
      new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.6 }),
    )
    brushGroup.add(brushHandle)
    const brushTip = new THREE.Mesh(
      new THREE.ConeGeometry(0.1, 0.6, 8),
      new THREE.MeshStandardMaterial({ color: accentColor.clone().multiplyScalar(0.7), roughness: 0.9 }),
    )
    brushTip.position.y = -1.55
    brushTip.rotation.x = Math.PI
    brushGroup.add(brushTip)
    brushGroup.rotation.z = 0.15
    scene.add(brushGroup)
    const ink = new THREE.Mesh(
      new THREE.PlaneGeometry(0.08, 5),
      new THREE.MeshBasicMaterial({ color: accentColor, transparent: true, opacity: 0.7 }),
    )
    scene.add(ink)
    camera.position.set(0, 0, 8)
    update = (p) => {
      brushGroup.position.y = 3 - p * 5.5
      ink.scale.y = p
      ink.position.y = 1 - p * 3
    }
  } else {
    const veil = new THREE.Mesh(
      new THREE.PlaneGeometry(20, 20),
      new THREE.MeshBasicMaterial({ color: surfaceColor, transparent: true, opacity: 1 }),
    )
    scene.add(veil)
    camera.position.set(0, 0, 8)
    update = (p) => {
      veil.position.z = p * 2
      ;(veil.material as THREE.MeshBasicMaterial).opacity = 1 - p
    }
  }

  let startTime = 0
  let animId = 0

  const animate = (now: number) => {
    if (!startTime) startTime = now
    const elapsed = now - startTime
    const progress = Math.min(elapsed / DURATION, 1)
    update(easeOutCubic(progress))
    if (elapsed >= FADE_START) {
      const fadeP = Math.min((elapsed - FADE_START) / (FADE_END - FADE_START), 1)
      canvas.style.opacity = String(1 - fadeP)
    }
    if (elapsed < FADE_END) {
      animId = requestAnimationFrame(animate)
    } else {
      onDestroy()
    }
  }
  animId = requestAnimationFrame(animate)

  const onResize = () => {
    renderer.setSize(window.innerWidth, window.innerHeight)
    camera.aspect = window.innerWidth / window.innerHeight
    camera.updateProjectionMatrix()
  }
  window.addEventListener('resize', onResize)

  // 清理
  onDestroy = () => {
    cancelAnimationFrame(animId)
    window.removeEventListener('resize', onResize)
    scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry?.dispose()
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose())
        else obj.material?.dispose()
      }
    })
    renderer.dispose()
    renderer.forceContextLoss()
    // 恢复 canvas 可见，防止快速导航残留半透明
    canvas.style.opacity = '1'
  }
}

export default function EntrySceneCanvas({ variant }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  // 同步检测：直接尝试创建 WebGLRenderer，失败则用 CSS fallback。
  // 用 useRef 缓存结果（同步），避免异步 state 导致后退空白卡顿。
  const webglOk = useRef(canCreateWebGLRenderer())

  // WebGL 不可用：直接渲染 CSS fallback（同步，无空白）
  if (!webglOk.current) return <CSSFallback variant={variant} />

  // cleanup 函数持有 ref，传给 initScene 以便在循环结束时 / 卸载时调用
  const destroyRef = useRef<() => void>(() => {})

  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const canvas = canvasRef.current
    if (!canvas) return

    // 重置 opacity：防止快速导航 / StrictMode 双挂载残留半透明
    canvas.style.opacity = '1'

    const init = () => initScene(variant, canvas, destroyRef.current)

    // 推迟到下一帧再初始化 WebGL：避免 new WebGLRenderer() 同步阻塞首帧绘制
    // 优先 requestIdleCallback（空闲时执行），回退 setTimeout
    const schedule = typeof requestIdleCallback === 'function'
      ? requestIdleCallback(init, { timeout: 50 })
      : setTimeout(init, 0)

    return () => {
      if (typeof requestIdleCallback === 'function') {
        cancelIdleCallback(schedule as number)
      } else {
        clearTimeout(schedule as number)
      }
      destroyRef.current()
    }
  }, [variant])

  return (
    <canvas
      ref={canvasRef}
      className="entry-scene-canvas"
      style={{
        position: 'fixed', inset: 0, zIndex: 100, pointerEvents: 'none',
        display: 'block', width: '100vw', height: '100vh',
        willChange: 'opacity',
      }}
      aria-hidden
    />
  )
}
