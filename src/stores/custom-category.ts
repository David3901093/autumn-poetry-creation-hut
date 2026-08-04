import { create } from 'zustand'
import { db } from '../lib/db/schema'
import type { CustomCategory } from '../lib/types/essay'

interface CustomCategoryStore {
  list: CustomCategory[]
  loading: boolean

  load: () => Promise<void>
  create: (name: string, prompt: string, desc?: string) => Promise<number>
  update: (id: number, data: Partial<Pick<CustomCategory, 'name' | 'prompt' | 'desc'>>) => Promise<void>
  remove: (id: number) => Promise<void>
}

export const useCustomCategoryStore = create<CustomCategoryStore>((set) => ({
  list: [],
  loading: false,

  load: async () => {
    set({ loading: true })
    const rows = await db.customCategories.orderBy('createdAt').reverse().toArray()
    set({ list: rows, loading: false })
  },

  create: async (name, prompt, desc) => {
    const now = Date.now()
    const id = await db.customCategories.add({
      name,
      prompt,
      desc: desc || '',
      createdAt: now,
      updatedAt: now,
    })
    set((s) => ({ list: [{ id: id as number, name, prompt, desc: desc || '', createdAt: now, updatedAt: now }, ...s.list] }))
    return id as number
  },

  update: async (id, data) => {
    const patch = { ...data, updatedAt: Date.now() }
    await db.customCategories.update(id, patch)
    set((s) => ({ list: s.list.map((c) => (c.id === id ? { ...c, ...patch } : c)) }))
  },

  remove: async (id) => {
    await db.customCategories.delete(id)
    set((s) => ({ list: s.list.filter((c) => c.id !== id) }))
  },
}))
