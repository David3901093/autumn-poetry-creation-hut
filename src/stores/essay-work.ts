import { create } from 'zustand'
import { db } from '../lib/db/schema'
import type { EssayWork, EssayCategory } from '../lib/types/essay'

interface CreateEssayInput {
  category: EssayCategory
  customCategoryId?: number | null
  title: string
  styleId: string
}

export type SaveStatus = 'idle' | 'dirty' | 'saving' | 'saved'

interface EssayWorkStore {
  /** 当前大类的作品列表（按 category 筛选） */
  list: EssayWork[]
  /** 当前打开的作品 */
  current: EssayWork | null
  loading: boolean
  /** 保存状态：idle 无改动 / dirty 有未保存改动 / saving 保存中 / saved 刚保存完 */
  saveStatus: SaveStatus
  /** 未写入 DB 的正文草稿（编辑中、防抖未触发时存在这里） */
  pendingBody: string | null

  loadList: (category: EssayCategory) => Promise<void>
  loadCurrent: (id: number) => Promise<void>
  create: (data: CreateEssayInput) => Promise<number>
  updateBody: (id: number, body: string) => Promise<void>
  /** 仅更新内存中的正文草稿（标记 dirty，不立即写库） */
  stageBody: (body: string) => void
  updateMeta: (id: number, data: Partial<Pick<EssayWork, 'title' | 'styleId'>>) => Promise<void>
  remove: (id: number) => Promise<void>
  setCurrent: (w: EssayWork | null) => void
  /** 标记为 dirty（有未保存改动） */
  markDirty: () => void
  /** 强制立即把 pendingBody 写入 DB（发指令前/插入后/手动保存时调用） */
  flushNow: (id: number) => Promise<void>
  /** 存快照（插入正文时/手动保存时调用） */
  saveSnapshot: (workId: number, body: string, source: 'insert' | 'edit' | 'restore') => Promise<void>
  /** 列出某作品的快照 */
  listSnapshots: (workId: number) => Promise<{ id: number; body: string; source: string; createdAt: number }[]>
  /** 恢复到某个快照 */
  restoreSnapshot: (workId: number, snapshotId: number) => Promise<void>
}

export const useEssayWorkStore = create<EssayWorkStore>((set, get) => ({
  list: [],
  current: null,
  loading: false,
  saveStatus: 'idle',
  pendingBody: null,

  loadList: async (category) => {
    set({ loading: true })
    try {
      const rows = await db.essayWorks
        .where('category').equals(category)
        .sortBy('updatedAt')
      // sortBy 升序，反转得到"最近在前"
      set({ list: rows.reverse(), loading: false })
    } catch (e) {
      console.error('[essay-work] loadList failed:', e)
      set({ list: [], loading: false })
    }
  },

  loadCurrent: async (id) => {
    const w = await db.essayWorks.get(id)
    set({ current: w ?? null })
  },

  create: async (data) => {
    const now = Date.now()
    const id = await db.essayWorks.add({
      category: data.category,
      customCategoryId: data.customCategoryId ?? null,
      title: data.title,
      styleId: data.styleId,
      body: '',
      createdAt: now,
      updatedAt: now,
    })
    // 同时为它建一份空配置档案
    await db.essayConfigs.add({
      workId: id,
      coreQuestion: '',
      projectDirective: '',
      topic: '',
      stance: '',
      lengthPref: 'medium',
      genMode: 'api',
      rhythm: 'step',
      updatedAt: now,
    })
    return id as number
  },

  updateBody: async (id, body) => {
    set({ saveStatus: 'saving' })
    try {
      await db.essayWorks.update(id, { body, updatedAt: Date.now() })
      set((s) => (s.current?.id === id
        ? { current: { ...s.current, body, updatedAt: Date.now() }, saveStatus: 'saved', pendingBody: null }
        : { saveStatus: 'saved', pendingBody: null }))
      // 1.5 秒后从 saved 回到 idle
      setTimeout(() => set({ saveStatus: 'idle' }), 1500)
    } catch (e) {
      console.error('[essay-work] updateBody failed:', e)
      // 写失败：回退到 dirty（保留 pendingBody 让用户可重试），不卡在 saving
      set({ saveStatus: 'dirty' })
      throw e
    }
  },

  stageBody: (body) => {
    set((s) => ({ pendingBody: body, saveStatus: s.saveStatus === 'saving' ? 'saving' : 'dirty' }))
  },

  markDirty: () => {
    set((s) => ({ saveStatus: s.saveStatus === 'saving' ? 'saving' : 'dirty' }))
  },

  flushNow: async (id) => {
    const { pendingBody, current } = get()
    // 把未保存的正文草稿写入 DB
    const bodyToSave = pendingBody ?? current?.body ?? ''
    set({ saveStatus: 'saving' })
    try {
      await db.essayWorks.update(id, { body: bodyToSave, updatedAt: Date.now() })
      set((s) => (s.current?.id === id
        ? { current: { ...s.current, body: bodyToSave, updatedAt: Date.now() }, saveStatus: 'saved', pendingBody: null }
        : { saveStatus: 'saved', pendingBody: null }))
      setTimeout(() => set({ saveStatus: 'idle' }), 1500)
    } catch (e) {
      console.error('[essay-work] flushNow failed:', e)
      // 写失败：回退到 dirty（保留 pendingBody），不卡在 saving
      set({ saveStatus: 'dirty' })
      throw e
    }
  },

  updateMeta: async (id, data) => {
    const patch = { ...data, updatedAt: Date.now() }
    try {
      await db.essayWorks.update(id, patch)
      set((s) => (s.current?.id === id ? { current: { ...s.current, ...patch } } : {}))
    } catch (e) {
      console.error('[essay-work] updateMeta failed:', e)
      // 写失败：不更新内存 current（保持旧值），让调用方感知失败
      throw e
    }
  },

  remove: async (id) => {
    // 自实现级联删（散文表不走 storyforge 的项目级联删机制）
    await db.transaction('rw', db.essayWorks, db.essayConfigs, db.essayMessages, db.essaySnapshots, async () => {
      await db.essayMessages.where('workId').equals(id).delete()
      await db.essayConfigs.where('workId').equals(id).delete()
      await db.essaySnapshots.where('workId').equals(id).delete()
      await db.essayWorks.delete(id)
    })
    set((s) => ({
      list: s.list.filter((w) => w.id !== id),
      current: s.current?.id === id ? null : s.current,
    }))
  },

  saveSnapshot: async (workId, body, source) => {
    await db.essaySnapshots.add({
      workId,
      body,
      source,
      createdAt: Date.now(),
    })
    // 最多保留 50 条快照，超出删最早的
    const count = await db.essaySnapshots.where('workId').equals(workId).count()
    if (count > 50) {
      const oldest = await db.essaySnapshots.where('workId').equals(workId).sortBy('createdAt')
      const toDelete = oldest.slice(0, count - 50)
      await db.essaySnapshots.bulkDelete(toDelete.map((s) => s.id!))
    }
  },

  listSnapshots: async (workId) => {
    const rows = await db.essaySnapshots.where('workId').equals(workId).reverse().sortBy('createdAt')
    return rows.map((s) => ({ id: s.id!, body: s.body, source: s.source, createdAt: s.createdAt }))
  },

  restoreSnapshot: async (workId, snapshotId) => {
    const snap = await db.essaySnapshots.get(snapshotId)
    if (!snap) return
    // 先存当前状态为 restore 快照（恢复前留个后悔药）
    const current = get().current
    if (current?.body) {
      await db.essaySnapshots.add({ workId, body: current.body, source: 'restore', createdAt: Date.now() })
    }
    // 恢复
    await db.essayWorks.update(workId, { body: snap.body, updatedAt: Date.now() })
    set((s) => (s.current?.id === workId ? { current: { ...s.current, body: snap.body, updatedAt: Date.now() } } : {}))
  },

  setCurrent: (w) => set({ current: w }),
}))
