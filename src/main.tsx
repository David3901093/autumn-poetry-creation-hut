import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import ErrorBoundary from './components/shared/ErrorBoundary'
import { DialogProvider } from './components/shared/Dialog'
import { ToastProvider } from './components/shared/Toast'
import { usePromptStore } from './stores/prompt'
import { useWorkflowStore } from './stores/workflow'
import { ensureSchema, REQUIRED_TABLES } from './lib/db/ensure-schema'
import { validateRegistry } from './lib/registry/validate'
import { db } from './lib/db/schema'
import { finalizeCharacterAxesMigrationSnapshots } from './lib/migrations/finalize-character-axes-snapshots'
// LLM 监控探针已禁用：其 fetch 拦截器在非流式/错误分支会消费 response body 后又把
// 同一个 response 返回给业务层，导致下游 response.json()/.text() 抛
// "Failed to execute 'text' on 'Response': body stream already read"，
// 进而使导入文档解析收到空内容、报「没有找到 JSON 代码块」。
// 彻底不装这个拦截器即可从根上消除该 bug。如需恢复探针，请先修复
// src/lib/debug/interceptor.ts 的非流式分支(改用 response.clone())再放开下面 import。
// import './lib/debug/install'
// dev: ensure assemble-context module is loaded so window.__assembleContext is available at app boot
if (import.meta.env && import.meta.env.DEV) void import('./lib/registry/assemble-context')
import './index.css'

// 从 localStorage 恢复主题。
// 新项目（秋天的怀念文创小助手）默认用 sage 草绿主题，不继承 storyforge 的旧主题偏好。
// 用独立的 INIT_KEY 标记"新项目是否已初始化主题"：
//   - 没初始化（首次进新项目）→ 强制 sage，无论 autumn-theme 里有什么（防被旧逻辑污染）
//   - 已初始化 → 读用户在新项目里主动选的 autumn-theme
const THEME_INIT_KEY = 'autumn-theme-initialized'
let savedTheme: string
if (!localStorage.getItem(THEME_INIT_KEY)) {
  // 首次进入新项目，强制 sage
  savedTheme = 'bamboo'
  localStorage.setItem('autumn-theme', 'bamboo')
  localStorage.setItem(THEME_INIT_KEY, '1')
} else {
  savedTheme = localStorage.getItem('autumn-theme') || 'bamboo'
}
const THEME_MIGRATE: Record<string, string> = {
  work: 'forge', midnight: 'forge', ocean: 'forge', graphite: 'forge',
  mist: 'paper', parchment: 'paper',
}
if (THEME_MIGRATE[savedTheme]) {
  savedTheme = THEME_MIGRATE[savedTheme]
}
localStorage.setItem('autumn-theme', savedTheme)
document.documentElement.setAttribute('data-theme', savedTheme)

// 应用外观偏好（字体/字号/行高/阅读宽度），从 localStorage 读取并设到 CSS 变量
import { applyAppearance } from './stores/appearance'
applyAppearance()

/**
 * FB-11 数据持久 · 启动期申请「持久化存储」。
 * 不申请时浏览器把 IndexedDB 当 best-effort,可在磁盘压力/关闭清理/隐私插件下
 * 直接驱逐整库 → 用户表现为"数据被重置"。persist() 在 Chrome 是静默授予(按使用度
 * 启发式,不弹窗),被拒或不支持都不影响主流程,故 fire-and-forget。
 */
async function requestPersistentStorage() {
  try {
    if (navigator.storage?.persist) {
      const already = await navigator.storage.persisted()
      if (!already) {
        const granted = await navigator.storage.persist()
        console.info(`[bootstrap] persistent storage ${granted ? '已授予' : '未授予(浏览器启发式未满足,可稍后再试)'}`)
      }
    }
  } catch (e) {
    console.warn('[bootstrap] persist storage 申请失败(不影响运行):', e)
  }
}

async function bootstrap() {
  // 0. FB-11: 尽早申请持久化存储,降低 IndexedDB 被浏览器驱逐("重置")的概率。
  void requestPersistentStorage()

  // 0. Phase 1.1b: 注册表完整性校验。开发环境 throw(立刻发现漏登记),生产环境只告警。
  try {
    validateRegistry({ throwOnError: import.meta.env.DEV })
  } catch (e) {
    console.error('[bootstrap] registry validation failed:', e)
  }

  // 1. Schema 健康自检：开发环境可自动 reset，生产环境绝不自动删库。
  try {
    await ensureSchema(REQUIRED_TABLES, { allowReset: import.meta.env.DEV })
    await db.open()
    await finalizeCharacterAxesMigrationSnapshots()
  } catch (e) {
    console.error('[bootstrap] schema check failed:', e)
  }

  // 2. Phase 1：初始化提示词模板（必要时 seed 系统模板）
  try {
    await usePromptStore.getState().init()
  } catch (e) {
    console.error('[bootstrap] prompt store init failed:', e)
  }

  // 3. Phase 16：初始化工作流（必要时 seed 系统工作流）
  try {
    await useWorkflowStore.getState().init()
  } catch (e) {
    console.error('[bootstrap] workflow store init failed:', e)
  }

  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <ErrorBoundary>
        <BrowserRouter basename="/autumn">
          <ToastProvider>
            <DialogProvider>
              <App />
            </DialogProvider>
          </ToastProvider>
        </BrowserRouter>
      </ErrorBoundary>
    </React.StrictMode>,
  )
}

bootstrap()
