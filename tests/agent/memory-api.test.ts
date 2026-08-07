/**
 * 小秋长期记忆 API 测试。
 *
 * 覆盖：
 * - appendMemory + loadMemoriesForPrompt 往返
 * - scoreOf 排序：important 高的排前、新鲜的排前、常命中的排前
 * - formatMemoryBlock：空数组返回 ''、超条数上限截断 Top N、格式正确
 * - parseRememberPayload：JSON / 纯文本 / 缺字段 三种容错
 * - bumpMemoryHit：更新 lastUsedAt + hitCount
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { db } from '../../src/lib/db/schema'
import {
  appendMemory,
  loadMemoriesForPrompt,
  formatMemoryBlock,
  scoreOf,
  bumpMemoryHit,
  parseRememberPayload,
} from '../../src/lib/agent/memory-api'
import type { AgentMemory } from '../../src/lib/types/agent-memory'

describe('小秋长期记忆 · memory-api', () => {
  beforeEach(async () => { await db.delete(); await db.open() })
  afterEach(async () => { db.close() })

  describe('appendMemory + loadMemoriesForPrompt 往返', () => {
    it('写入一条后能按 global 范围读回', async () => {
      const id = await appendMemory({ content: '偏好肃杀秋意', kind: 'preference', important: 4 })
      expect(typeof id).toBe('number')
      const rows = await loadMemoriesForPrompt('global')
      expect(rows).toHaveLength(1)
      expect(rows[0].content).toBe('偏好肃杀秋意')
      expect(rows[0].kind).toBe('preference')
      expect(rows[0].important).toBe(4)
      expect(rows[0].source).toBe('ai') // 默认 ai
      expect(rows[0].scope).toBe('global')
      expect(rows[0].hitCount).toBe(0)
    })

    it('空内容抛错', async () => {
      await expect(appendMemory({ content: '   ' })).rejects.toThrow()
      await expect(appendMemory({ content: '' })).rejects.toThrow()
    })

    it('important 越界被 clamp 到 1-5', async () => {
      await appendMemory({ content: '太高', important: 99 })
      await appendMemory({ content: '太低', important: -3 })
      const rows = await loadMemoriesForPrompt('global')
      const imps = rows.map((r) => r.important).sort()
      expect(imps).toEqual([1, 5])
    })

    it('非法 kind 降级为 preference', async () => {
      await appendMemory({ content: 'x', kind: '不存在的kind' as never })
      const rows = await loadMemoriesForPrompt('global')
      expect(rows[0].kind).toBe('preference')
    })
  })

  describe('scoreOf 排序', () => {
    const now = Date.now()
    const base = (over: Partial<AgentMemory>): AgentMemory => ({
      id: undefined,
      scope: 'global',
      projectId: null,
      kind: 'preference',
      content: 'x',
      important: 3,
      source: 'ai',
      createdAt: now,
      lastUsedAt: now,
      hitCount: 0,
      ...over,
    })

    it('important 高的排前', () => {
      const a = base({ important: 5 })
      const b = base({ important: 1 })
      expect(scoreOf(a, now)).toBeGreaterThan(scoreOf(b, now))
    })

    it('新鲜的排前（同等 important 下）', () => {
      const fresh = base({ important: 3, lastUsedAt: now })
      const old = base({ important: 3, lastUsedAt: now - 20 * 86_400_000 }) // 20 天前
      expect(scoreOf(fresh, now)).toBeGreaterThan(scoreOf(old, now))
    })

    it('常命中的排前（同等 important + 同样新鲜下）', () => {
      const used = base({ important: 3, hitCount: 10 })
      const unused = base({ important: 3, hitCount: 0 })
      expect(scoreOf(used, now)).toBeGreaterThan(scoreOf(unused, now))
    })

    it('loadMemoriesForPrompt 按 score 降序返回', async () => {
      await appendMemory({ content: '低重要', important: 1 })
      await appendMemory({ content: '高重要', important: 5 })
      await appendMemory({ content: '中重要', important: 3 })
      const rows = await loadMemoriesForPrompt('global')
      expect(rows.map((r) => r.content)).toEqual(['高重要', '中重要', '低重要'])
    })
  })

  describe('formatMemoryBlock', () => {
    const makeRow = (content: string, important = 3): AgentMemory => ({
      scope: 'global', projectId: null, kind: 'preference', content,
      important, source: 'ai', createdAt: 1, lastUsedAt: 1, hitCount: 0,
    })

    it('空数组返回空串', () => {
      expect(formatMemoryBlock([])).toBe('')
    })

    it('非空数组包含标题段和每条记忆', () => {
      const block = formatMemoryBlock([makeRow('偏好肃杀', 4)])
      expect(block).toContain('【关于这位用户的长期记忆】')
      expect(block).toContain('偏好肃杀')
      expect(block).toContain('★') // 星级
      expect(block).toContain('偏好') // kind 标签
    })

    it('超过 12 条只取 Top 12（按调用方排序，这里原样前 12）', () => {
      const rows = Array.from({ length: 20 }, (_, i) => makeRow(`记忆${i}`, 3))
      const block = formatMemoryBlock(rows)
      // 数条目符号 "-" 的数量 = 标题段后的记忆行数
      const lineCount = block.split('\n').filter((l) => l.startsWith('- ')).length
      expect(lineCount).toBe(12)
    })
  })

  describe('parseRememberPayload 容错', () => {
    it('合法 JSON：解析所有字段', () => {
      const p = parseRememberPayload(JSON.stringify({
        content: '偏好肃杀秋意', kind: 'preference', important: 4,
      }))
      expect(p.content).toBe('偏好肃杀秋意')
      expect(p.kind).toBe('preference')
      expect(p.important).toBe(4)
      expect(p.scope).toBe('global')
    })

    it('纯文本兜底：整段当 content，默认值', () => {
      const p = parseRememberPayload('用户喜欢秋天')
      expect(p.content).toBe('用户喜欢秋天')
      expect(p.kind).toBe('preference')
      expect(p.important).toBe(3)
      expect(p.scope).toBe('global')
    })

    it('JSON 缺 content：用原始文本兜底', () => {
      const p = parseRememberPayload(JSON.stringify({ kind: 'fact' }))
      // content 缺，降级为原始 JSON 文本
      expect(p.content.length).toBeGreaterThan(0)
      expect(p.kind).toBe('fact')
    })

    it('空串返回空 content', () => {
      const p = parseRememberPayload('')
      expect(p.content).toBe('')
    })

    it('important 非法被 clamp', () => {
      const p = parseRememberPayload(JSON.stringify({ content: 'x', important: 'abc' }))
      expect(p.important).toBe(3)
    })

    it('kind 非法降级 preference', () => {
      const p = parseRememberPayload(JSON.stringify({ content: 'x', kind: 'xxx' }))
      expect(p.kind).toBe('preference')
    })
  })

  describe('bumpMemoryHit', () => {
    it('更新 lastUsedAt 和 hitCount', async () => {
      const id = await appendMemory({ content: 'x', important: 3 })
      const before = (await db.agentMemories.get(id))!
      expect(before.hitCount).toBe(0)

      const fixedNow = before.createdAt + 1000
      await bumpMemoryHit([id], fixedNow)

      const after = (await db.agentMemories.get(id))!
      expect(after.hitCount).toBe(1)
      expect(after.lastUsedAt).toBe(fixedNow)
    })

    it('多次 bump 累加 hitCount', async () => {
      const id = await appendMemory({ content: 'x' })
      await bumpMemoryHit([id])
      await bumpMemoryHit([id])
      await bumpMemoryHit([id])
      const row = (await db.agentMemories.get(id))!
      expect(row.hitCount).toBe(3)
    })

    it('空数组不抛错', async () => {
      await expect(bumpMemoryHit([])).resolves.toBeUndefined()
    })

    it('不存在的 id 静默跳过', async () => {
      await expect(bumpMemoryHit([99999])).resolves.toBeUndefined()
    })
  })
})
