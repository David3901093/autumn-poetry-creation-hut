import { create } from 'zustand'
import { db } from '../lib/db/schema'
import type { InspirationSession, InspirationMessage } from '../lib/types/essay'

interface InspirationStore {
  /** 所有会话（最近在前，用于"最近会话"下拉） */
  sessions: InspirationSession[]
  /** 当前会话 */
  current: InspirationSession | null
  /** 当前会话的消息流 */
  messages: InspirationMessage[]
  loading: boolean

  loadSessions: () => Promise<void>
  loadSession: (id: number) => Promise<void>
  createSession: () => Promise<number>
  renameSession: (id: number, title: string) => Promise<void>
  removeSession: (id: number) => Promise<void>
  addMessage: (sessionId: number, role: 'user' | 'assistant', content: string) => Promise<number>
  /** 编辑某条消息内容，并删除它之后的所有消息（用于用户重新编辑问题） */
  editMessageAndTruncate: (messageId: number, newContent: string) => Promise<void>
  saveOutline: (sessionId: number, outline: string) => Promise<void>
  setCurrent: (s: InspirationSession | null) => void
}

export const useInspirationStore = create<InspirationStore>((set, get) => ({
  sessions: [],
  current: null,
  messages: [],
  loading: false,

  loadSessions: async () => {
    set({ loading: true })
    // 自动清理空会话（没消息也没大纲的）—— 修复之前 bug 产生的残留
    const allSessions = await db.inspirationSessions.toArray()
    const emptyIds: number[] = []
    for (const s of allSessions) {
      if (s.outline) continue // 有大纲的不算空
      const msgCount = await db.inspirationMessages.where('sessionId').equals(s.id!).count()
      if (msgCount === 0) emptyIds.push(s.id!)
    }
    if (emptyIds.length > 0) {
      await db.inspirationSessions.bulkDelete(emptyIds)
    }
    const rows = await db.inspirationSessions.orderBy('updatedAt').reverse().toArray()
    set({ sessions: rows, loading: false })
  },

  loadSession: async (id) => {
    const session = await db.inspirationSessions.get(id)
    const msgs = await db.inspirationMessages.where('sessionId').equals(id).sortBy('seq')
    set({ current: session ?? null, messages: msgs })
  },

  createSession: async () => {
    // 创建新会话前，如果当前会话是空的（没消息也没大纲），先删掉它
    // 避免产生大量空会话（之前的 bug 残留 + 用户新建但没说话就离开）
    const { current, messages } = get()
    if (current?.id && messages.length === 0 && !current.outline) {
      await db.inspirationSessions.delete(current.id)
      set((s) => ({
        sessions: s.sessions.filter((x) => x.id !== current.id),
        current: null,
      }))
    }

    const now = Date.now()
    const id = await db.inspirationSessions.add({
      title: '新会话',
      outline: '',
      createdAt: now,
      updatedAt: now,
    })
    set({ current: { id: id as number, title: '新会话', outline: '', createdAt: now, updatedAt: now }, messages: [] })
    return id as number
  },

  renameSession: async (id, title) => {
    await db.inspirationSessions.update(id, { title, updatedAt: Date.now() })
    set((s) => ({
      current: s.current?.id === id ? { ...s.current, title } : s.current,
      sessions: s.sessions.map((x) => (x.id === id ? { ...x, title } : x)),
    }))
  },

  removeSession: async (id) => {
    await db.transaction('rw', db.inspirationSessions, db.inspirationMessages, async () => {
      await db.inspirationMessages.where('sessionId').equals(id).delete()
      await db.inspirationSessions.delete(id)
    })
    set((s) => ({
      sessions: s.sessions.filter((x) => x.id !== id),
      current: s.current?.id === id ? null : s.current,
      messages: s.current?.id === id ? [] : s.messages,
    }))
  },

  addMessage: async (sessionId, role, content) => {
    const existing = await db.inspirationMessages.where('sessionId').equals(sessionId).toArray()
    const maxSeq = existing.reduce((m, x) => Math.max(m, x.seq), 0)
    const msg: InspirationMessage = {
      sessionId,
      seq: maxSeq + 1,
      role,
      content,
      createdAt: Date.now(),
    }
    const id = (await db.inspirationMessages.add(msg)) as number
    // 更新 session.updatedAt；首次 assistant 回复后自动改标题
    const patch: Partial<InspirationSession> = { updatedAt: Date.now() }
    // 第一条用户消息作为标题候选
    if (role === 'user' && maxSeq === 0) {
      patch.title = content.slice(0, 30) + (content.length > 30 ? '…' : '')
    }
    await db.inspirationSessions.update(sessionId, patch)
    set((s) => ({
      messages: [...s.messages, { ...msg, id }],
      current: s.current?.id === sessionId ? { ...s.current, ...patch } : s.current,
    }))
    return id
  },

  editMessageAndTruncate: async (messageId, newContent) => {
    // 找到这条消息
    const msg = await db.inspirationMessages.get(messageId)
    if (!msg) return
    // 更新内容
    await db.inspirationMessages.update(messageId, { content: newContent })
    // 删除它之后的所有消息（seq 大于它的同会话消息）
    const later = await db.inspirationMessages
      .where('sessionId').equals(msg.sessionId)
      .and((x) => x.seq > msg.seq)
      .primaryKeys()
    if (later.length > 0) {
      await db.inspirationMessages.bulkDelete(later)
    }
    // 重新加载消息
    const msgs = await db.inspirationMessages.where('sessionId').equals(msg.sessionId).sortBy('seq')
    set({ messages: msgs })
  },

  saveOutline: async (sessionId, outline) => {
    await db.inspirationSessions.update(sessionId, { outline, updatedAt: Date.now() })
    set((s) => ({
      current: s.current?.id === sessionId ? { ...s.current, outline } : s.current,
      sessions: s.sessions.map((x) => (x.id === sessionId ? { ...x, outline } : x)),
    }))
  },

  setCurrent: (s) => set({ current: s }),
}))
