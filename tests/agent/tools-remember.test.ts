/**
 * [REMEMBER] 工具解析与执行测试。
 *
 * 覆盖：
 * - parseToolCalls 识别 [REMEMBER]{json}[/REMEMBER] 和漏闭合
 * - executeTool({type:'remember'}) 返回正确结构
 * - hasToolCalls 对 [REMEMBER] 返回 true
 * - executeTool 触发 appendMemory（用真实 fake-indexeddb 验证落库）
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { db } from '../../src/lib/db/schema'
import { parseToolCalls, executeTool, hasToolCalls } from '../../src/lib/agent/tools'
import { loadMemoriesForPrompt } from '../../src/lib/agent/memory-api'

describe('[REMEMBER] 工具', () => {
  beforeEach(async () => { await db.delete(); await db.open() })
  afterEach(async () => { db.close() })

  describe('parseToolCalls', () => {
    it('识别闭合的 [REMEMBER]{json}[/REMEMBER]', () => {
      const text = '好的。[REMEMBER]{"content":"偏好肃杀","kind":"preference","important":4}[/REMEMBER]'
      const { calls, cleanText } = parseToolCalls(text)
      const rememberCalls = calls.filter((c) => c.type === 'remember')
      expect(rememberCalls).toHaveLength(1)
      expect(rememberCalls[0].param).toContain('偏好肃杀')
      // 标记被剔除
      expect(cleanText).not.toContain('[REMEMBER]')
      expect(cleanText).toContain('好的')
    })

    it('识别漏闭合的 [REMEMBER]', () => {
      const text = '[REMEMBER] 用户喜欢秋天'
      const { calls } = parseToolCalls(text)
      const rememberCalls = calls.filter((c) => c.type === 'remember')
      expect(rememberCalls).toHaveLength(1)
      expect(rememberCalls[0].param).toBe('用户喜欢秋天')
    })

    it('纯文本内容的 [REMEMBER] 也能解析', () => {
      const text = '[REMEMBER]记一下：用户不喜欢甜腻文风[/REMEMBER]'
      const { calls } = parseToolCalls(text)
      expect(calls.some((c) => c.type === 'remember')).toBe(true)
    })

    it('和其他工具标记可共存', () => {
      const text = '[THINK]我在想[/THINK][REMEMBER]{"content":"x"}[/REMEMBER]'
      const { calls } = parseToolCalls(text)
      expect(calls.some((c) => c.type === 'think')).toBe(true)
      expect(calls.some((c) => c.type === 'remember')).toBe(true)
    })
  })

  describe('hasToolCalls', () => {
    it('对 [REMEMBER] 返回 true', () => {
      expect(hasToolCalls('[REMEMBER]{"content":"x"}[/REMEMBER]')).toBe(true)
      expect(hasToolCalls('[REMEMBER] x')).toBe(true)
    })

    it('无任何工具标记返回 false', () => {
      expect(hasToolCalls('一段普通文字')).toBe(false)
    })
  })

  describe('executeTool · remember', () => {
    it('返回正确的 display 和 result，且 display 含 🧠', async () => {
      const result = await executeTool({
        type: 'remember',
        param: JSON.stringify({ content: '偏好肃杀秋意', kind: 'preference', important: 4 }),
        raw: '[REMEMBER]...[/REMEMBER]',
      })
      expect(result.type).toBe('remember')
      expect(result.display).toContain('🧠')
      expect(result.display).toContain('偏好肃杀秋意')
      expect(result.result).toContain('长期记忆')
    })

    it('触发 appendMemory 落库（fire-and-forget 后等一拍）', async () => {
      await executeTool({
        type: 'remember',
        param: JSON.stringify({ content: '偏好肃杀秋意', important: 4 }),
        raw: '[REMEMBER]...[/REMEMBER]',
      })
      // fire-and-forget，等 microtask + 一小段 db 写入
      await new Promise((r) => setTimeout(r, 50))
      const rows = await loadMemoriesForPrompt('global')
      expect(rows.length).toBeGreaterThanOrEqual(1)
      expect(rows.some((r) => r.content === '偏好肃杀秋意')).toBe(true)
    })

    it('落库的记忆 source 是 ai', async () => {
      await executeTool({
        type: 'remember',
        param: JSON.stringify({ content: '测试来源' }),
        raw: '[REMEMBER]...[/REMEMBER]',
      })
      await new Promise((r) => setTimeout(r, 50))
      const rows = await loadMemoriesForPrompt('global')
      const row = rows.find((r) => r.content === '测试来源')
      expect(row?.source).toBe('ai')
    })

    it('空内容不落库，display 提示为空', async () => {
      const result = await executeTool({
        type: 'remember',
        param: '',
        raw: '[REMEMBER][/REMEMBER]',
      })
      expect(result.display).toContain('空')
    })

    it('纯文本 param 也能落库（容错降级）', async () => {
      await executeTool({
        type: 'remember',
        param: '用户长期想写武则天题材',
        raw: '[REMEMBER]...[/REMEMBER]',
      })
      await new Promise((r) => setTimeout(r, 50))
      const rows = await loadMemoriesForPrompt('global')
      expect(rows.some((r) => r.content === '用户长期想写武则天题材')).toBe(true)
    })
  })
})
