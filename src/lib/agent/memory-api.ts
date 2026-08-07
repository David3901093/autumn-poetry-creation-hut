/**
 * 小秋长期记忆 —— 纯函数 API 层。
 *
 * 这是 agent 工具层（tools.ts 的 [REMEMBER]）和 prompt 注入层（AgentAssistant.driveAgent）
 * 共用的薄库。直接走 db（fire-and-forget 写、async 读），不挂 Zustand，
 * 因为 agent 工具层用 store 会绕开单向数据流。
 *
 * 评分模型（决定哪些记忆被注入 prompt）：
 *   score = important × 2 + freshness × 0.5 + hitCount × 0.3
 * - important（1-5）权重最大：核心偏好/禁忌优先
 * - freshness（0-30）：越新鲜分越高，30 天内按 (30-距今天数) 给分，超过 30 天归零
 * - hitCount：被注入次数越多，说明越常被用到，轻微加权
 *
 * 不做物理遗忘：低分记忆只是不被注入，仍在库里，用户可在面板看到/手动删。
 */

import { db } from '../db/schema'
import {
  type AgentMemory,
  type MemoryKind,
  type MemoryScope,
  MEMORY_KIND_LABEL,
  clampImportant,
  normalizeKind,
} from '../types/agent-memory'

/** 注入 prompt 的条数上限（避免 prompt 爆炸；800 tokens 预算约够 12 条短记忆） */
const MAX_INJECT_COUNT = 12

/** 写入新记忆的输入（id/hitCount/时间戳由内部填） */
export interface AppendMemoryInput {
  content: string
  kind?: MemoryKind
  important?: number
  scope?: MemoryScope
  projectId?: number | null
  source?: 'ai' | 'user'
}

/** 新鲜度衰减的天花板：超过 30 天的记忆新鲜度归零 */
const FRESHNESS_CEIL_DAYS = 30

/** 计算「距今几天」，永远 ≥ 0 */
function freshnessDays(lastUsedAt: number, now: number = Date.now()): number {
  return Math.max(0, (now - lastUsedAt) / 86_400_000)
}

/**
 * 一条记忆的注入评分。越高越优先注入。
 * 公式：important × 2 + freshness × 0.5 + hitCount × 0.3
 * - important(1-5) 权重最大：核心偏好/禁忌优先
 * - freshness(0-30)：越新鲜分越高。30 天内的记忆按 (30-距今天数) 给分，
 *   超过 30 天的 freshness=0（老旧记忆不再靠新鲜度加分，但仍可能靠 important/hitCount 入选）。
 * - hitCount：被注入次数越多越常被用到，轻微加权。
 */
export function scoreOf(m: AgentMemory, now: number = Date.now()): number {
  const days = freshnessDays(m.lastUsedAt ?? m.createdAt ?? now, now)
  const freshness = Math.max(0, FRESHNESS_CEIL_DAYS - Math.min(days, FRESHNESS_CEIL_DAYS))
  return (m.important ?? 3) * 2 + freshness * 0.5 + (m.hitCount ?? 0) * 0.3
}

/**
 * 读取某个范围（默认 global）的全部记忆，按 score 降序返回。
 * 给 prompt 注入用。
 */
export async function loadMemoriesForPrompt(
  scope: MemoryScope = 'global',
  projectId?: number,
): Promise<AgentMemory[]> {
  let coll = db.agentMemories.where('scope').equals(scope)
  const rows = await coll.toArray()
  // scope=project 时再按 projectId 过滤
  const filtered = scope === 'project' && projectId != null
    ? rows.filter((r) => r.projectId === projectId)
    : rows
  return filtered.sort((a, b) => scoreOf(b) - scoreOf(a))
}

/**
 * 把记忆列表格式化成 prompt 注入段。空列表返回 ''。
 *
 * 格式：
 *   【关于这位用户的长期记忆】
 *   以下是你跨会话记住的关于这位用户的信息，请自然参考、不要逐条复读：
 *   - (★★★★ 偏好) 用户偏好肃杀的秋意，不喜欢甜腻
 *   - (★★ 事实) 用户长期想写"武则天"题材
 *
 * 超过 MAX_INJECT_COUNT 条时只取 Top N（已按 score 排序）。
 */
export function formatMemoryBlock(mems: AgentMemory[]): string {
  if (!mems.length) return ''
  const top = mems.slice(0, MAX_INJECT_COUNT)
  const lines = top.map((m) => {
    const stars = '★'.repeat(m.important ?? 3) + '☆'.repeat(Math.max(0, 5 - (m.important ?? 3)))
    const kindLabel = MEMORY_KIND_LABEL[normalizeKind(m.kind)] ?? '其它'
    return `- (${stars} ${kindLabel}) ${m.content}`
  })
  return [
    '【关于这位用户的长期记忆】',
    '以下是你跨会话记住的关于这位用户的信息，请自然参考、不要逐条复读：',
    ...lines,
  ].join('\n')
}

/**
 * 写入一条新记忆。返回新 id。
 * 字段容错：content 必填，缺失则抛错；kind/important 走 normalize/clamp。
 */
export async function appendMemory(input: AppendMemoryInput): Promise<number> {
  const content = (input.content ?? '').trim()
  if (!content) throw new Error('记忆内容不能为空')
  const now = Date.now()
  const row: AgentMemory = {
    scope: input.scope ?? 'global',
    projectId: input.projectId ?? null,
    kind: normalizeKind(input.kind),
    content,
    important: clampImportant(input.important),
    source: input.source ?? 'ai',
    createdAt: now,
    lastUsedAt: now,
    hitCount: 0,
  }
  return (await db.agentMemories.add(row)) as number
}

/**
 * 批量更新"被注入命中"：lastUsedAt = now，hitCount += 1。
 * 在 prompt 注入完一批记忆后调用，让下次评分反映"被用过"。
 * 容错：跳过 id 缺失的、不抛错。
 */
export async function bumpMemoryHit(ids: number[], now: number = Date.now()): Promise<void> {
  if (!ids.length) return
  await db.transaction('rw', db.agentMemories, async () => {
    for (const id of ids) {
      if (id == null) continue
      const row = await db.agentMemories.get(id)
      if (!row) continue
      await db.agentMemories.update(id, {
        lastUsedAt: now,
        hitCount: (row.hitCount ?? 0) + 1,
      })
    }
  })
}

/**
 * 从 [REMEMBER] 标记内容里解析出写入参数，容错优先（仿 parseAskPayload）。
 *
 * 容错策略：
 * 1. 当 JSON.parse；成功 -> 取 content/kind/important/scope，字段类型不符走 normalize/clamp。
 * 2. 失败 -> 整段当作 content，kind=preference、important=3、scope=global。
 * 3. content 不是字符串或缺 -> 用原始文本兜底。
 */
export interface ParsedRememberPayload {
  content: string
  kind: MemoryKind
  important: number
  scope: MemoryScope
}

export function parseRememberPayload(raw: string): ParsedRememberPayload {
  const text = (raw ?? '').trim()
  if (!text) {
    return { content: '', kind: 'preference', important: 3, scope: 'global' }
  }
  let obj: Record<string, unknown> = {}
  let parsed = false
  try {
    obj = JSON.parse(text)
    parsed = typeof obj === 'object' && obj !== null
  } catch {
    parsed = false
  }
  if (!parsed) {
    // 纯文本兜底：整段当 content
    return { content: text, kind: 'preference', important: 3, scope: 'global' }
  }
  const content = typeof obj.content === 'string' ? obj.content.trim() : ''
  return {
    content: content || text,
    kind: normalizeKind(obj.kind),
    important: clampImportant(obj.important),
    scope: obj.scope === 'project' ? 'project' : 'global',
  }
}
