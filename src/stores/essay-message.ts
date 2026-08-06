import { create } from 'zustand'
import { db } from '../lib/db/schema'
import type { EssayMessage, EssayMessageType } from '../lib/types/essay'
import type { QuestionPayload } from '../lib/agent/tools'

/** 最近展示多少条（更早的折叠） */
export const VISIBLE_RECENT = 10

interface AddMsgInput {
  workId: number
  type: EssayMessageType
  content: string
  replaceTarget?: number
  /** question 类型:结构化反问 payload */
  questionData?: QuestionPayload
}

interface EssayMessageStore {
  messages: EssayMessage[]
  loading: boolean
  /** 是否展开历史（false=只看最近 N 条，true=全部） */
  historyExpanded: boolean

  load: (workId: number) => Promise<void>
  add: (input: AddMsgInput) => Promise<number>
  markInserted: (id: number) => Promise<void>
  /** 标记 question 消息已回答 */
  markAnswered: (id: number) => Promise<void>
  setHistoryExpanded: (v: boolean) => void
  clear: (workId: number) => Promise<void>
}

export const useEssayMessageStore = create<EssayMessageStore>((set, get) => ({
  messages: [],
  loading: false,
  historyExpanded: false,

  load: async (workId) => {
    set({ loading: true })
    const rows = await db.essayMessages
      .where('workId').equals(workId)
      .sortBy('seq')
    set({ messages: rows, loading: false, historyExpanded: false })
  },

  add: async (input) => {
    const { workId } = input
    // seq 取当前最大 +1
    const existing = await db.essayMessages.where('workId').equals(workId).toArray()
    const maxSeq = existing.reduce((m, x) => Math.max(m, x.seq), 0)
    const msg: EssayMessage = {
      workId,
      seq: maxSeq + 1,
      type: input.type,
      content: input.content,
      replaceTarget: input.replaceTarget,
      questionData: input.questionData,
      createdAt: Date.now(),
    }
    const id = (await db.essayMessages.add(msg)) as number
    set({ messages: [...get().messages, { ...msg, id }] })
    return id
  },

  markInserted: async (id) => {
    await db.essayMessages.update(id, { inserted: true })
    set((s) => ({
      messages: s.messages.map((m) => (m.id === id ? { ...m, inserted: true } : m)),
    }))
  },

  markAnswered: async (id) => {
    await db.essayMessages.update(id, { answered: true })
    set((s) => ({
      messages: s.messages.map((m) => (m.id === id ? { ...m, answered: true } : m)),
    }))
  },

  setHistoryExpanded: (v) => set({ historyExpanded: v }),

  clear: async (workId) => {
    await db.essayMessages.where('workId').equals(workId).delete()
    set({ messages: [] })
  },
}))
