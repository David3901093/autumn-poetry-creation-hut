/**
 * ZCode 桥 -- 页面侧。
 *
 * 流程：
 * 1. exportConfig: 把当前作品配置写成 current-config.json
 * 2. pollForOutput: 轮询 作品/ 目录，发现新 md 后读入 DB
 *
 * 文件系统访问用 File System Access API（Chrome/Edge）。
 * 首次调用时让用户授权项目根目录，之后记住句柄。
 */
import { db } from '../db/schema'
import type { EssayWork, EssayConfig } from '../types/essay'

const CONFIG_FILENAME = 'current-config.json'
const OUTPUT_DIR = '作品'
const HANDLE_DB = 'autumn-poetry-fsa'
const HANDLE_STORE = 'zcode-handle'
const HANDLE_KEY = 'project-root'

/** 句柄存在独立的 IndexedDB（跟主库分开，不导出不参与生命周期） */
function getHandleDB(): Promise<IDBDatabase> {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(HANDLE_DB, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(HANDLE_STORE)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function loadHandle(): Promise<FileSystemDirectoryHandle | null> {
  try {
    const idb = await getHandleDB()
    return await new Promise((resolve, reject) => {
      const tx = idb.transaction(HANDLE_STORE, 'readonly')
      const req = tx.objectStore(HANDLE_STORE).get(HANDLE_KEY)
      req.onsuccess = () => resolve(req.result ?? null)
      req.onerror = () => reject(req.error)
    })
  } catch { return null }
}

async function saveHandle(h: FileSystemDirectoryHandle): Promise<void> {
  const idb = await getHandleDB()
  await new Promise<void>((resolve, reject) => {
    const tx = idb.transaction(HANDLE_STORE, 'readwrite')
    tx.objectStore(HANDLE_STORE).put(h, HANDLE_KEY)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}

/** 是否支持 File System Access API */
export function isFSASupported(): boolean {
  return typeof window !== 'undefined' && 'showDirectoryPicker' in window
}

/** 让用户选项目根目录（首次调用） */
export async function pickProjectRoot(): Promise<FileSystemDirectoryHandle | null> {
  if (!isFSASupported()) return null
  try {
    const h = await (window as any).showDirectoryPicker({ mode: 'readwrite' })
    await saveHandle(h)
    return h
  } catch { return null }
}

/** 获取已授权的根目录句柄（没有则返回 null） */
export async function getProjectRoot(): Promise<FileSystemDirectoryHandle | null> {
  const h = await loadHandle()
  if (!h) return null
  // 重新授权确认
  try {
    await (h as any).requestPermission?.({ mode: 'readwrite' })
    return h
  } catch { return null }
}

/**
 * 导出当前作品配置到 current-config.json。
 * 返回 true 表示成功，false 表示需要先授权目录。
 */
export async function exportConfig(
  work: EssayWork,
  config: EssayConfig | null,
  styleName: string,
  styleBase: string,
  styleHint: string,
): Promise<boolean> {
  let root = await getProjectRoot()
  if (!root) {
    root = await pickProjectRoot()
    if (!root) return false
  }

  const payload = {
    title: work.title,
    styleId: work.styleId,
    styleName,
    styleBase,
    styleHint,
    coreQuestion: config?.coreQuestion ?? '',
    projectDirective: config?.projectDirective ?? '',
    topic: config?.topic ?? '',
    stance: config?.stance ?? '',
    rhythm: config?.rhythm ?? 'step',
    exportedAt: new Date().toISOString(),
  }

  const fileHandle = await root.getFileHandle(CONFIG_FILENAME, { create: true })
  const writable = await (fileHandle as any).createWritable()
  await writable.write(JSON.stringify(payload, null, 2))
  await writable.close()
  return true
}

/** 已知的输出文件名集合（避免重复读入同一个文件） */
const _knownOutputs = new Set<string>()

/**
 * 轮询 作品/ 目录，发现新 md 文件就读入 DB。
 * 返回新读入的文件数。
 */
export async function pollForOutput(workId: number): Promise<number> {
  const root = await getProjectRoot()
  if (!root) return 0

  let outputDir: FileSystemDirectoryHandle
  try {
    outputDir = await root.getDirectoryHandle(OUTPUT_DIR)
  } catch { return 0 } // 作品/ 目录还没创建

  let newCount = 0
  for await (const entry of (outputDir as any).values()) {
    if (entry.kind !== 'file') continue
    if (!entry.name.endsWith('.md')) continue
    if (_knownOutputs.has(entry.name)) continue

    try {
      const file = await entry.getFile()
      const text = await file.text()
      // 读入 DB：作为 draft 消息存到当前作品
      const existing = await db.essayMessages.where('workId').equals(workId).toArray()
      const maxSeq = existing.reduce((m, x) => Math.max(m, x.seq), 0)
      await db.essayMessages.add({
        workId,
        seq: maxSeq + 1,
        type: 'draft',
        content: text,
        createdAt: Date.now(),
      })
      _knownOutputs.add(entry.name)
      newCount++
    } catch (e) {
      console.error('[zcode-bridge] 读入失败', entry.name, e)
    }
  }
  return newCount
}

/** 清空已知文件记录（切换作品时调用） */
export function resetKnownOutputs(): void {
  _knownOutputs.clear()
}
