/**
 * 小秋长期记忆 Store（FB-Agent · 长期记忆）
 *
 * 给记忆管理 UI（MemoryPanel）用：列表/增/改/删/清空 + 面板开关。
 * 写操作直接走 db + 刷新 list。agent 工具层的写入（[REMEMBER]）走 memory-api.appendMemory，
 * 不经此 store——所以本 store 暴露 refresh() 让 UI 在面板打开时拉最新数据。
 */
import { create } from 'zustand'
import { db } from '../lib/db/schema'
import type { AgentMemory, MemoryKind } from '../lib/types/agent-memory'
import { clampImportant, normalizeKind } from '../lib/types/agent-memory'

export interface AddMemoryInput {
  content: string
  kind?: MemoryKind
  important?: number
  source?: 'ai' | 'user'
}

interface AgentMemoryState {
  memories: AgentMemory[]
  loading: boolean
  panelOpen: boolean

  refresh: () => Promise<void>
  add: (input: AddMemoryInput) => Promise<void>
  update: (id: number, patch: Partial<Pick<AgentMemory, 'content' | 'kind' | 'important'>>) => Promise<void>
  remove: (id: number) => Promise<void>
  clearAll: () => Promise<void>
  setPanelOpen: (open: boolean) => void
}

export const useAgentMemoryStore = create<AgentMemoryState>((set, get) => ({
  memories: [],
  loading: false,
  panelOpen: false,

  refresh: async () => {
    set({ loading: true })
    try {
      const rows = await db.agentMemories.orderBy('createdAt').reverse().toArray()
      set({ memories: rows })
    } finally {
      set({ loading: false })
    }
  },

  add: async (input) => {
    const content = input.content.trim()
    if (!content) return
    const now = Date.now()
    const row: AgentMemory = {
      scope: 'global',
      projectId: null,
      kind: normalizeKind(input.kind),
      content,
      important: clampImportant(input.important ?? 3),
      source: input.source ?? 'user',
      createdAt: now,
      lastUsedAt: now,
      hitCount: 0,
    }
    await db.agentMemories.add(row)
    await get().refresh()
  },

  update: async (id, patch) => {
    const cleanPatch: Partial<AgentMemory> = { ...patch }
    if (patch.content != null) cleanPatch.content = patch.content.trim()
    if (patch.kind != null) cleanPatch.kind = normalizeKind(patch.kind)
    if (patch.important != null) cleanPatch.important = clampImportant(patch.important)
    await db.agentMemories.update(id, cleanPatch)
    await get().refresh()
  },

  remove: async (id) => {
    await db.agentMemories.delete(id)
    await get().refresh()
  },

  clearAll: async () => {
    await db.agentMemories.clear()
    await get().refresh()
  },

  setPanelOpen: (open) => set({ panelOpen: open }),
}))
