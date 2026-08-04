import { create } from 'zustand'
import { db } from '../lib/db/schema'
import type { EssayConfig } from '../lib/types/essay'

interface EssayConfigStore {
  /** 当前作品的配置档案 */
  config: EssayConfig | null
  loading: boolean

  load: (workId: number) => Promise<void>
  save: (workId: number, patch: Partial<EssayConfig>) => Promise<void>
}

export const useEssayConfigStore = create<EssayConfigStore>((set) => ({
  config: null,
  loading: false,

  load: async (workId) => {
    set({ loading: true })
    const rows = await db.essayConfigs.where('workId').equals(workId).toArray()
    set({ config: rows[0] ?? null, loading: false })
  },

  save: async (workId, patch) => {
    const rows = await db.essayConfigs.where('workId').equals(workId).toArray()
    const existing = rows[0]
    const now = Date.now()
    if (existing) {
      const next = { ...existing, ...patch, updatedAt: now }
      await db.essayConfigs.update(existing.id!, patch)
      set({ config: next })
    } else {
      // 没有就新建一份（兼容老数据）
      const fresh: EssayConfig = {
        workId,
        coreQuestion: '',
        projectDirective: '',
        topic: '',
        stance: '',
        lengthPref: 'medium',
        genMode: 'api',
        rhythm: 'step',
        ...patch,
        updatedAt: now,
      }
      await db.essayConfigs.add(fresh)
      set({ config: fresh })
    }
  },
}))
