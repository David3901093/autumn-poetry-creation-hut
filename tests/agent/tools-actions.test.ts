/**
 * 新增"动手改项目"工具集测试（7 个新工具）。
 *
 * 覆盖：
 * - parseToolCalls 识别 7 个新标记（行内式 + 闭合式）
 * - hasToolCalls 对每个新标记返回 true
 * - executeTool 写类工具：成功返回 ok:true + ✓；上下文缺失返回 ok:false + ✗
 * - executeTool 读类工具：返回格式化文本
 * - parseNewPayload 容错（JSON / 纯文本 / 缺字段）
 * - 真实 fake-indexeddb 验证落库（rename 后 db 里标题确实变了）
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { db } from '../../src/lib/db/schema'
import { parseToolCalls, executeTool, hasToolCalls, parseNewPayload } from '../../src/lib/agent/tools'
import type { ToolContext } from '../../src/lib/agent/tools'
import { useEssayWorkStore } from '../../src/stores/essay-work'
import { useEssayConfigStore } from '../../src/stores/essay-config'
import { useInspirationStore } from '../../src/stores/inspiration'

/** 造一篇散文作品并 setCurrent，返回 id。写类工具测试的通用前置。 */
async function seedEssay(title = '测试作品'): Promise<number> {
  const id = await useEssayWorkStore.getState().create({
    category: 'essay',
    title,
    styleId: 'monologue',
  })
  await useEssayWorkStore.getState().loadCurrent(id)
  return id
}

/** 造一个灵感沙龙会话并 setCurrent，返回 id */
async function seedInspirationSession(title = '测试会话'): Promise<number> {
  const id = await useInspirationStore.getState().createSession()
  if (title) await useInspirationStore.getState().renameSession(id, title)
  return id
}

describe('新增工具集 · 解析与识别', () => {
  describe('parseToolCalls', () => {
    it('识别行内式 [RENAME: x]', () => {
      const { calls, cleanText } = parseToolCalls('好的[RENAME: 新标题]')
      const c = calls.find((x) => x.type === 'rename')
      expect(c).toBeDefined()
      expect(c!.param).toBe('新标题')
      expect(cleanText).not.toContain('[RENAME')
    })

    it('识别行内式 [COREQ: x] [TOPIC: x] [OUTLINE: x] [NOTE: x]', () => {
      const text = '[COREQ: 何为秋][TOPIC: 秋思][OUTLINE: 一二三][NOTE: 想法]'
      const { calls } = parseToolCalls(text)
      expect(calls.find((c) => c.type === 'coreq')?.param).toBe('何为秋')
      expect(calls.find((c) => c.type === 'topic')?.param).toBe('秋思')
      expect(calls.find((c) => c.type === 'outline')?.param).toBe('一二三')
      expect(calls.find((c) => c.type === 'note')?.param).toBe('想法')
    })

    it('识别闭合式 [NEW]{json}[/NEW]', () => {
      const text = '[NEW]{"category":"essay","title":"秋赋"}[/NEW]'
      const { calls, cleanText } = parseToolCalls(text)
      const c = calls.find((x) => x.type === 'new')
      expect(c).toBeDefined()
      expect(c!.param).toContain('秋赋')
      expect(cleanText).not.toContain('[NEW')
    })

    it('识别 [NEW] 漏闭合', () => {
      const text = '[NEW]{"title":"x"}'
      const { calls } = parseToolCalls(text)
      expect(calls.some((c) => c.type === 'new')).toBe(true)
    })

    it('识别 [READ: config]', () => {
      const text = '[READ: config]'
      const { calls, cleanText } = parseToolCalls(text)
      expect(calls.find((c) => c.type === 'read')?.param).toBe('config')
      expect(cleanText).not.toContain('[READ')
    })

    it('空参数的行内工具被丢弃', () => {
      const { calls } = parseToolCalls('[RENAME: ]')
      expect(calls.some((c) => c.type === 'rename')).toBe(false)
    })
  })

  describe('hasToolCalls', () => {
    it('7 个新标记都返回 true', () => {
      expect(hasToolCalls('[RENAME: x]')).toBe(true)
      expect(hasToolCalls('[COREQ: x]')).toBe(true)
      expect(hasToolCalls('[TOPIC: x]')).toBe(true)
      expect(hasToolCalls('[OUTLINE: x]')).toBe(true)
      expect(hasToolCalls('[NOTE: x]')).toBe(true)
      expect(hasToolCalls('[NEW]{}[/NEW]')).toBe(true)
      expect(hasToolCalls('[READ: config]')).toBe(true)
    })
  })
})

describe('parseNewPayload 容错', () => {
  it('合法 JSON 解析全部字段', () => {
    const p = parseNewPayload(JSON.stringify({ category: 'poetry', title: '秋诗', styleId: 'poem-modern' }))
    expect(p.category).toBe('poetry')
    expect(p.title).toBe('秋诗')
    expect(p.styleId).toBe('poem-modern')
  })

  it('纯文本兜底为 essay 标题', () => {
    const p = parseNewPayload('秋天的怀念')
    expect(p.category).toBe('essay')
    expect(p.title).toBe('秋天的怀念')
    expect(p.styleId).toBeUndefined()
  })

  it('非法 category 降级 essay', () => {
    const p = parseNewPayload(JSON.stringify({ category: 'xxx', title: 'y' }))
    expect(p.category).toBe('essay')
  })
})

describe('executeTool · 写类工具', () => {
  beforeEach(async () => { await db.delete(); await db.open() })
  afterEach(async () => { db.close() })

  describe('rename', () => {
    it('成功：改标题并落库', async () => {
      const id = await seedEssay('旧标题')
      const ctx: ToolContext = { essayWorkId: id }
      const result = await executeTool({ type: 'rename', param: '新标题', raw: '' }, ctx)
      expect(result.ok).toBe(true)
      expect(result.display).toContain('✓')
      // db 里确实改了
      const row = await db.essayWorks.get(id)
      expect(row?.title).toBe('新标题')
    })

    it('失败：不在散文页（essayWorkId 缺失）', async () => {
      const result = await executeTool({ type: 'rename', param: 'x', raw: '' })
      expect(result.ok).toBe(false)
      expect(result.display).toContain('✗')
    })

    it('失败：空标题', async () => {
      const id = await seedEssay()
      const result = await executeTool({ type: 'rename', param: '   ', raw: '' }, { essayWorkId: id })
      expect(result.ok).toBe(false)
    })
  })

  describe('coreq', () => {
    it('成功：改核心问题', async () => {
      const id = await seedEssay()
      const result = await executeTool({ type: 'coreq', param: '何为秋天', raw: '' }, { essayWorkId: id })
      expect(result.ok).toBe(true)
      const cfg = await db.essayConfigs.where('workId').equals(id).first()
      expect(cfg?.coreQuestion).toBe('何为秋天')
    })

    it('失败：不在散文页', async () => {
      const result = await executeTool({ type: 'coreq', param: 'x', raw: '' })
      expect(result.ok).toBe(false)
    })
  })

  describe('topic', () => {
    it('成功：改主题', async () => {
      const id = await seedEssay()
      const result = await executeTool({ type: 'topic', param: '秋思', raw: '' }, { essayWorkId: id })
      expect(result.ok).toBe(true)
      const cfg = await db.essayConfigs.where('workId').equals(id).first()
      expect(cfg?.topic).toBe('秋思')
    })
  })

  describe('outline', () => {
    it('成功：存大纲到沙龙', async () => {
      const sid = await seedInspirationSession()
      const result = await executeTool({ type: 'outline', param: '一、起\n二、承', raw: '' }, { inspirationSessionId: sid })
      expect(result.ok).toBe(true)
      const sess = await db.inspirationSessions.get(sid)
      expect(sess?.outline).toBe('一、起\n二、承')
    })

    it('失败：不在沙龙', async () => {
      const result = await executeTool({ type: 'outline', param: 'x', raw: '' })
      expect(result.ok).toBe(false)
    })
  })

  describe('note', () => {
    it('成功：存为新会话', async () => {
      const result = await executeTool({ type: 'note', param: '一个关于秋天的灵感', raw: '' })
      expect(result.ok).toBe(true)
      // 验证新建了会话 + 一条 assistant 消息
      const sessions = await db.inspirationSessions.toArray()
      expect(sessions.length).toBeGreaterThanOrEqual(1)
      const msgs = await db.inspirationMessages.toArray()
      expect(msgs.some((m) => m.content === '一个关于秋天的灵感' && m.role === 'assistant')).toBe(true)
    })

    it('失败：空内容', async () => {
      const result = await executeTool({ type: 'note', param: '  ', raw: '' })
      expect(result.ok).toBe(false)
    })
  })

  describe('new', () => {
    it('成功：新建作品并调 navigate', async () => {
      const navigated: string[] = []
      const ctx: ToolContext = { navigate: (p) => { navigated.push(p) } }
      const result = await executeTool(
        { type: 'new', param: JSON.stringify({ category: 'essay', title: '秋赋' }), raw: '' },
        ctx,
      )
      expect(result.ok).toBe(true)
      expect(result.display).toContain('秋赋')
      // navigate 被调，且路径是 /essay/{id}
      expect(navigated.length).toBe(1)
      expect(navigated[0]).toMatch(/^\/essay\/\d+$/)
      // db 里确实创建了
      const works = await db.essayWorks.toArray()
      expect(works.some((w) => w.title === '秋赋')).toBe(true)
    })

    it('失败：空标题', async () => {
      const result = await executeTool({ type: 'new', param: JSON.stringify({ category: 'essay' }), raw: '' })
      expect(result.ok).toBe(false)
    })
  })
})

describe('executeTool · 读类工具 (read)', () => {
  beforeEach(async () => { await db.delete(); await db.open() })
  afterEach(async () => { db.close() })

  it('读 config：有配置时返回格式化文本', async () => {
    const id = await seedEssay()
    await useEssayConfigStore.getState().save(id, { topic: '秋', coreQuestion: '何为秋' })
    const result = await executeTool({ type: 'read', param: 'config', raw: '' }, { essayWorkId: id })
    expect(result.result).toContain('秋')
    expect(result.result).toContain('何为秋')
  })

  it('读 config：不在散文页提示', async () => {
    const result = await executeTool({ type: 'read', param: 'config', raw: '' })
    expect(result.result).toContain('不在散文详情页')
  })

  it('读 snapshots：有快照时列出', async () => {
    const id = await seedEssay()
    await useEssayWorkStore.getState().saveSnapshot(id, '正文一', 'insert')
    const result = await executeTool({ type: 'read', param: 'snapshots', raw: '' }, { essayWorkId: id })
    expect(result.result).toContain('快照')
    expect(result.display).toContain('1')
  })

  it('读 memories：有记忆时列出', async () => {
    // 通过 remember 工具或直接 db 写入一条记忆
    await db.agentMemories.add({
      scope: 'global', projectId: null, kind: 'preference', content: '喜欢肃杀',
      important: 4, source: 'ai', createdAt: Date.now(), lastUsedAt: Date.now(), hitCount: 0,
    })
    const result = await executeTool({ type: 'read', param: 'memories', raw: '' })
    expect(result.result).toContain('喜欢肃杀')
  })

  it('读 memories：空时友好提示', async () => {
    const result = await executeTool({ type: 'read', param: 'memories', raw: '' })
    expect(result.result).toContain('没有')
  })
})
