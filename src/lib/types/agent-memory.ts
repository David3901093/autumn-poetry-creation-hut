/**
 * 小秋长期记忆（FB-Agent · 长期记忆）
 *
 * 一条记忆 = 一个跨会话稳定、可复用、值得记住的用户信息点。
 * 例如：用户偏好肃杀的秋意、不喜欢甜腻、长期想写"武则天"题材、达成过"主角不 redemption"的共识。
 *
 * 生命周期：
 * - 写：小秋在对话中自己判断「这条该记住」时输出 [REMEMBER]；用户也可在记忆面板手动增。
 * - 读：每次 driveAgent 前按 score 排序取 Top N 注入 prompt（见 memory-api.ts）。
 * - 删：用户在记忆面板手动删；不自动物理遗忘，只靠 score 衰减影响是否被注入。
 *
 * 表登记在 PROJECT_TABLES(agentMemories, owner:'global', exportable:false)。
 * 不登记 FIELD_REGISTRY（不经 adopt 写）、不登记 CONTEXT_SOURCES（agent 自己注入，不走 assembleContext）。
 */

/** 记忆范围：本期只实现 global（跨项目，关于用户本人）；project 字段预留 */
export type MemoryScope = 'global' | 'project'

/** 记忆类型 */
export type MemoryKind = 'preference' | 'fact' | 'consensus' | 'todo' | 'style'

/** 记忆来源：AI 自动写 还是 用户手动加 */
export type MemorySource = 'ai' | 'user'

/** 一条长期记忆 */
export interface AgentMemory {
  id?: number
  /** 范围：global = 跨项目共享；project = 绑单个作品（本期未启用） */
  scope: MemoryScope
  /** scope=project 时绑的作品 id；global 时为 null */
  projectId?: number | null
  /** 分类，便于 UI 分组展示 */
  kind: MemoryKind
  /** 记忆正文（一句话或一小段，给人看 + 给 AI 读） */
  content: string
  /** 重要度 1-5：5 = 核心禁忌/核心偏好；1 = 顺嘴一提 */
  important: number
  /** 来源：AI 自动写 还是 用户手动加 */
  source: MemorySource
  createdAt: number
  /** 最近一次被注入 prompt 的时间（用于新鲜度衰减） */
  lastUsedAt: number
  /** 累计被注入 prompt 的次数 */
  hitCount: number
}

/** kind 的中文标签，给 UI 用 */
export const MEMORY_KIND_LABEL: Record<MemoryKind, string> = {
  preference: '偏好',
  fact: '事实',
  consensus: '共识',
  todo: '待办',
  style: '文风',
}

/** 校验 important 是否在合法区间 */
export function clampImportant(n: unknown): number {
  const v = typeof n === 'number' && !Number.isNaN(n) ? n : 3
  return Math.max(1, Math.min(5, Math.round(v)))
}

/** 校验 kind 是否合法，否则降级 preference */
export function normalizeKind(k: unknown): MemoryKind {
  const valid: MemoryKind[] = ['preference', 'fact', 'consensus', 'todo', 'style']
  return valid.includes(k as MemoryKind) ? (k as MemoryKind) : 'preference'
}
