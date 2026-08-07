/**
 * Agent 工具执行器。
 *
 * 解析 AI 输出里的工具调用标记，执行对应工具，返回结果。
 * 工具调用用 prompt 约定式（[SEARCH:xxx] [QUOTE:xxx]）。
 *
 * ⚠️ 架构铁律:不切 function calling,保持文本标记兼容全部 17 provider。
 * 稳定性靠解析层容错保证(见 parseAskPayload)。
 */

import { searchClassics, getClassic, formatClassicsResults } from './classics'
import { parseRememberPayload, appendMemory, loadMemoriesForPrompt } from './memory-api'
import { useEssayWorkStore } from '../../stores/essay-work'
import { useEssayConfigStore } from '../../stores/essay-config'
import { useInspirationStore } from '../../stores/inspiration'
import type { EssayCategory } from '../types/essay'

/** 工具调用类型 */
export type ToolCallType =
  | 'plan' | 'search' | 'quote' | 'check' | 'think' | 'ask' | 'remember'
  | 'rename' | 'coreq' | 'topic' | 'outline' | 'note' | 'new' | 'read'

/**
 * 工具执行上下文。executeTool 的第二个参数。
 * 由 agent-runner 从 AgentRunOptions.context 透传，AgentAssistant 在创建 runner 时填入。
 * 写类工具（rename/coreq/...）靠它知道"当前作品 id / 当前会话 id / 跳转函数"。
 */
export interface ToolContext {
  /** 当前散文作品 id（在 /essay/:id 页面时非空） */
  essayWorkId?: number | null
  /** 当前灵感沙龙会话 id（在 /inspiration 页面时非空） */
  inspirationSessionId?: number | null
  /** 路由跳转函数（[NEW] 工具创建作品后跳转用） */
  navigate?: (path: string) => void
}

/** [ASK] 反问的选项条目 */
export interface QuestionOption {
  label: string
  note?: string
}

/** [ASK] 反问的结构化 payload */
export interface QuestionPayload {
  /** 反问的引导语 */
  prompt: string
  /** 可选的候选答案;空数组表示纯开放性反问 */
  options: QuestionOption[]
  /** 是否允许用户不选选项、自行输入回答 */
  allowCustom: boolean
}

/** 解析出的一次工具调用 */
export interface ToolCall {
  type: ToolCallType
  /** search 时是关键词，quote 时是篇名，plan/check/think 时是完整内容，ask 时是 JSON 字符串 */
  param: string
  /** 在原文中的原始匹配（用于从输出中剔除） */
  raw: string
}

/** 工具执行结果 */
export interface ToolResult {
  type: ToolCallType
  /** 执行结果文本（回传给 AI 的） */
  result: string
  /** 给用户看的简短描述（显示在命令区） */
  display: string
  /** 成败标记：true=成功 / false=失败 / undefined=中性（如 search 只读） */
  ok?: boolean
}

/**
 * 从 [ASK] 标记内容里解析出 QuestionPayload，容错优先。
 *
 * 容错策略（任意一步失败都降级为纯文本反问，不抛错）：
 * 1. 内容当 JSON.parse；失败 -> 整段当作 prompt 文本，options 置空。
 * 2. options 不是数组 -> 置空。
 * 3. option 缺 label -> 用空串；note 缺失 -> undefined。
 * 4. prompt 不是字符串 -> 用 JSON.stringify 兜底或空串。
 */
export function parseAskPayload(raw: string): QuestionPayload {
  const text = raw.trim()
  let obj: Record<string, unknown> = {}
  try {
    obj = JSON.parse(text)
  } catch {
    // 降级：整段当作纯文本反问
    return { prompt: text || '（请回答）', options: [], allowCustom: true }
  }
  const prompt = typeof obj.prompt === 'string' ? obj.prompt : (text || '')
  const rawOptions = Array.isArray(obj.options) ? obj.options : []
  const options: QuestionOption[] = rawOptions
    .filter((o): o is Record<string, unknown> => !!o && typeof o === 'object')
    .map((o) => ({
      label: typeof o.label === 'string' ? o.label : '',
      note: typeof o.note === 'string' ? o.note : undefined,
    }))
    .filter((o) => o.label.length > 0) // 丢弃空 label 的废项
  const allowCustom = typeof obj.allowCustom === 'boolean' ? obj.allowCustom : true
  return { prompt: prompt || '（请回答）', options, allowCustom }
}

/**
 * 从 [NEW] 标记内容里解析出新建作品参数，容错优先（仿 parseRememberPayload）。
 * 期望 JSON：{ category, title, styleId? }
 * 失败则尝试把整段当 title，category 降级 essay。
 */
export interface ParsedNewPayload {
  category: EssayCategory
  title: string
  styleId?: string
}

export function parseNewPayload(raw: string): ParsedNewPayload {
  const text = (raw ?? '').trim()
  let obj: Record<string, unknown> = {}
  let parsed = false
  try {
    obj = JSON.parse(text)
    parsed = typeof obj === 'object' && obj !== null
  } catch {
    parsed = false
  }
  if (!parsed) {
    // 纯文本兜底：整段当标题
    return { category: 'essay', title: text }
  }
  // JSON 解析成功：title 必须是字符串，缺/空则视为无效（不让 JSON 文本当标题兜底）
  const title = typeof obj.title === 'string' ? obj.title.trim() : ''
  const rawCat = typeof obj.category === 'string' ? obj.category : 'essay'
  const category: EssayCategory = ['essay', 'script', 'poetry', 'custom'].includes(rawCat)
    ? (rawCat as EssayCategory)
    : 'essay'
  const styleId = typeof obj.styleId === 'string' && obj.styleId ? obj.styleId : undefined
  return { category, title, styleId }
}

/**
 * 从 AI 输出文本中解析出工具调用。
 * 返回所有找到的工具调用 + 剔除工具标记后的纯文本。
 */
export function parseToolCalls(text: string): { calls: ToolCall[]; cleanText: string } {
  const calls: ToolCall[] = []
  let cleanText = text

  // [PLAN]...[/PLAN]
  const planMatch = text.match(/\[PLAN\]([\s\S]*?)\[\/PLAN\]/i)
  if (planMatch) {
    calls.push({ type: 'plan', param: planMatch[1].trim(), raw: planMatch[0] })
    cleanText = cleanText.replace(planMatch[0], '').trim()
  }

  // [SEARCH: 关键词]
  const searchMatches = [...text.matchAll(/\[SEARCH:\s*(.+?)\]/gi)]
  for (const m of searchMatches) {
    calls.push({ type: 'search', param: m[1].trim(), raw: m[0] })
    cleanText = cleanText.replace(m[0], '').trim()
  }

  // [QUOTE: 篇名]
  const quoteMatches = [...text.matchAll(/\[QUOTE:\s*(.+?)\]/gi)]
  for (const m of quoteMatches) {
    calls.push({ type: 'quote', param: m[1].trim(), raw: m[0] })
    cleanText = cleanText.replace(m[0], '').trim()
  }

  // 行内单行式工具（参数到 ] 为止）：RENAME / COREQ / TOPIC / OUTLINE / NOTE
  const inlineTools: Array<{ type: ToolCallType; re: RegExp }> = [
    { type: 'rename', re: /\[RENAME:\s*(.+?)\]/gi },
    { type: 'coreq', re: /\[COREQ:\s*(.+?)\]/gi },
    { type: 'topic', re: /\[TOPIC:\s*(.+?)\]/gi },
    { type: 'outline', re: /\[OUTLINE:\s*(.+?)\]/gi },
    { type: 'note', re: /\[NOTE:\s*(.+?)\]/gi },
  ]
  for (const { type, re } of inlineTools) {
    for (const m of text.matchAll(re)) {
      const param = m[1].trim()
      if (param) {
        calls.push({ type, param, raw: m[0] })
        cleanText = cleanText.replace(m[0], '').trim()
      }
    }
  }

  // [CHECK]...[/CHECK]
  const checkMatch = text.match(/\[CHECK\]([\s\S]*?)\[\/CHECK\]/i)
  if (checkMatch) {
    calls.push({ type: 'check', param: checkMatch[1].trim(), raw: checkMatch[0] })
    cleanText = cleanText.replace(checkMatch[0], '').trim()
  }

  // [THINK]...[/THINK] -- 可能有多段
  const thinkMatches = [...text.matchAll(/\[THINK\]([\s\S]*?)\[\/THINK\]/gi)]
  for (const m of thinkMatches) {
    calls.push({ type: 'think', param: m[1].trim(), raw: m[0] })
    cleanText = cleanText.replace(m[0], '').trim()
  }

  // [REMEMBER]...[/REMEMBER] -- 写入长期记忆（贪心闭合；漏闭合兜底取到下个标记前）
  const rememberMatch = text.match(/\[REMEMBER\]([\s\S]*?)\[\/REMEMBER\]/i)
  if (rememberMatch) {
    calls.push({ type: 'remember', param: rememberMatch[1].trim(), raw: rememberMatch[0] })
    cleanText = cleanText.replace(rememberMatch[0], '').trim()
  } else {
    // 漏闭合兜底:[REMEMBER] 后取到下一个 [ 标记前 或 行尾
    const openMatch = text.match(/\[REMEMBER\][ \t]*([^\n\[]*)/)
    if (openMatch) {
      const inner = openMatch[1].trim()
      if (inner) {
        calls.push({ type: 'remember', param: inner, raw: openMatch[0] })
        cleanText = cleanText.replace(openMatch[0], '').trim()
      }
    }
  }

  // [NEW]{json}[/NEW] -- 新建作品（闭合式 JSON，仿 REMEMBER）
  const newMatch = text.match(/\[NEW\]([\s\S]*?)\[\/NEW\]/i)
  if (newMatch) {
    calls.push({ type: 'new', param: newMatch[1].trim(), raw: newMatch[0] })
    cleanText = cleanText.replace(newMatch[0], '').trim()
  } else {
    const openMatch = text.match(/\[NEW\][ \t]*([^\n\[]*)/)
    if (openMatch) {
      const inner = openMatch[1].trim()
      if (inner) {
        calls.push({ type: 'new', param: inner, raw: openMatch[0] })
        cleanText = cleanText.replace(openMatch[0], '').trim()
      }
    }
  }

  // [READ: 目标] -- 只读查询（目标=config/snapshots/memories）
  const readMatches = [...text.matchAll(/\[READ:\s*(.+?)\]/gi)]
  for (const m of readMatches) {
    calls.push({ type: 'read', param: m[1].trim(), raw: m[0] })
    cleanText = cleanText.replace(m[0], '').trim()
  }

  // [ASK]...[/ASK] -- 反问(只取第一个;一轮一个反问足够)
  // 优先贪心匹配闭合;漏闭合兜底取到行尾/下个标记前
  const askMatch = text.match(/\[ASK\]([\s\S]*?)\[\/ASK\]/i)
  if (askMatch) {
    calls.push({ type: 'ask', param: askMatch[1].trim(), raw: askMatch[0] })
    cleanText = cleanText.replace(askMatch[0], '').trim()
  } else {
    // 漏闭合兜底:[ASK] 后取到下一个 [ 标记前 或 行尾
    const openMatch = text.match(/\[ASK\][ \t]*([^\n\[]*)/)
    if (openMatch) {
      const inner = openMatch[1].trim()
      if (inner) {
        calls.push({ type: 'ask', param: inner, raw: openMatch[0] })
        cleanText = cleanText.replace(openMatch[0], '').trim()
      }
    }
  }

  return { calls, cleanText }
}

/**
 * 执行一次工具调用。
 * 写类工具（rename/coreq/topic/outline/note/new）走 store.getState() + await + try/catch，
 * 如实返回 ok:true/false（业务数据不能 fire-and-forget）。
 * @param ctx 工具执行上下文（当前作品/会话 id、跳转函数）；写类工具靠它定位目标。
 */
export async function executeTool(call: ToolCall, ctx?: ToolContext): Promise<ToolResult> {
  switch (call.type) {
    case 'search': {
      const results = searchClassics(call.param, 5)
      return {
        type: 'search',
        result: formatClassicsResults(results),
        display: `🔍 搜索典籍"${call.param}" -> 找到 ${results.length} 条`,
      }
    }
    case 'quote': {
      const entry = getClassic(call.param)
      if (!entry) {
        return {
          type: 'quote',
          result: `未找到《${call.param}》，请尝试用 [SEARCH: 关键词] 搜索。`,
          display: `📖 查《${call.param}》-> 未找到`,
        }
      }
      return {
        type: 'quote',
        result: `【${entry.title}】${entry.author}·${entry.dynasty}\n${entry.text}${entry.note ? '\n注：' + entry.note : ''}`,
        display: `📖 查《${entry.title}》-> 找到原文`,
      }
    }
    case 'plan': {
      return {
        type: 'plan',
        result: `计划已记录。请按计划执行，每步完成后继续下一步。`,
        display: `📋 规划：\n${call.param}`,
      }
    }
    case 'think': {
      return {
        type: 'think',
        result: `思考过程已记录。`,
        display: `💭 ${call.param}`,
      }
    }
    case 'check': {
      return {
        type: 'check',
        result: `自查完成。如果发现问题请修正后重新输出正文；如果没有问题，输出最终正文。`,
        display: `✓ 自查完成`,
      }
    }
    case 'remember': {
      // 写入长期记忆:解析 JSON/纯文本 -> fire-and-forget 写库(不阻塞主循环)
      // 失败只影响是否真落库,不影响对话流;成功与否都给用户一个反馈气泡。
      const payload = parseRememberPayload(call.param)
      if (payload.content) {
        void appendMemory({
          content: payload.content,
          kind: payload.kind,
          important: payload.important,
          scope: payload.scope,
          source: 'ai',
        }).catch(() => { /* 记忆写失败不阻断对话 */ })
        const preview = payload.content.length > 40 ? payload.content.slice(0, 40) + '…' : payload.content
        return {
          type: 'remember',
          result: `已写入长期记忆（${payload.kind}，重要度 ${payload.important}）。下次对话会自动带上。`,
          display: `🧠 记住：${preview}`,
        }
      }
      return {
        type: 'remember',
        result: `记忆内容为空，未写入。`,
        display: `🧠 记忆内容为空`,
      }
    }
    // ── 写类工具：走 store.getState() + await + try/catch，如实反馈成败 ──
    case 'rename': {
      const id = ctx?.essayWorkId
      if (!id) {
        return { type: 'rename', ok: false, result: '失败：当前不在散文详情页，无法改标题。', display: '✗ 改标题失败（不在散文页）' }
      }
      const title = call.param.trim()
      if (!title) {
        return { type: 'rename', ok: false, result: '失败：新标题不能为空。', display: '✗ 改标题失败（空标题）' }
      }
      try {
        await useEssayWorkStore.getState().updateMeta(id, { title })
        return { type: 'rename', ok: true, result: `已把作品标题改为「${title}」。`, display: `✓ 标题改为「${title}」` }
      } catch (e) {
        return { type: 'rename', ok: false, result: `失败：${(e as Error).message}`, display: `✗ 改标题失败` }
      }
    }
    case 'coreq': {
      const id = ctx?.essayWorkId
      if (!id) {
        return { type: 'coreq', ok: false, result: '失败：当前不在散文详情页，无法改核心问题。', display: '✗ 改核心问题失败（不在散文页）' }
      }
      try {
        await useEssayConfigStore.getState().save(id, { coreQuestion: call.param })
        return { type: 'coreq', ok: true, result: `已更新核心问题。`, display: `✓ 核心问题已更新` }
      } catch (e) {
        return { type: 'coreq', ok: false, result: `失败：${(e as Error).message}`, display: `✗ 改核心问题失败` }
      }
    }
    case 'topic': {
      const id = ctx?.essayWorkId
      if (!id) {
        return { type: 'topic', ok: false, result: '失败：当前不在散文详情页，无法改主题。', display: '✗ 改主题失败（不在散文页）' }
      }
      try {
        await useEssayConfigStore.getState().save(id, { topic: call.param })
        return { type: 'topic', ok: true, result: `已更新主题。`, display: `✓ 主题已更新` }
      } catch (e) {
        return { type: 'topic', ok: false, result: `失败：${(e as Error).message}`, display: `✗ 改主题失败` }
      }
    }
    case 'outline': {
      const sid = ctx?.inspirationSessionId
      if (!sid) {
        return { type: 'outline', ok: false, result: '失败：当前不在灵感沙龙，无法存大纲。', display: '✗ 存大纲失败（不在沙龙）' }
      }
      try {
        await useInspirationStore.getState().saveOutline(sid, call.param)
        return { type: 'outline', ok: true, result: `已把大纲存入当前灵感沙龙会话。`, display: `✓ 大纲已存入沙龙` }
      } catch (e) {
        return { type: 'outline', ok: false, result: `失败：${(e as Error).message}`, display: `✗ 存大纲失败` }
      }
    }
    case 'note': {
      const content = call.param.trim()
      if (!content) {
        return { type: 'note', ok: false, result: '失败：想法内容为空。', display: '✗ 存想法失败（空内容）' }
      }
      try {
        const store = useInspirationStore.getState()
        const sid = await store.createSession()
        await store.addMessage(sid, 'assistant', content)
        return { type: 'note', ok: true, result: `已作为新会话存入灵感沙龙。`, display: `✓ 已存为新沙龙会话` }
      } catch (e) {
        return { type: 'note', ok: false, result: `失败：${(e as Error).message}`, display: `✗ 存想法失败` }
      }
    }
    case 'new': {
      const payload = parseNewPayload(call.param)
      if (!payload.title) {
        return { type: 'new', ok: false, result: '失败：作品标题不能为空。', display: '✗ 新建失败（空标题）' }
      }
      try {
        // 缺省形态：剧本→script / 诗歌→poem-modern / 散文→留空由用户选
        const styleId = payload.styleId
          ?? (payload.category === 'script' ? 'script'
            : payload.category === 'poetry' ? 'poem-modern' : '')
        const id = await useEssayWorkStore.getState().create({
          category: payload.category,
          title: payload.title,
          styleId,
        })
        ctx?.navigate?.(`/essay/${id}`)
        return { type: 'new', ok: true, result: `已创建「${payload.title}」并跳转到编辑页。`, display: `✓ 已创建「${payload.title}」` }
      } catch (e) {
        return { type: 'new', ok: false, result: `失败：${(e as Error).message}`, display: `✗ 新建失败` }
      }
    }
    case 'read': {
      // 只读查询：按目标读 config/snapshots/memories
      const target = call.param.trim().toLowerCase()
      const id = ctx?.essayWorkId
      try {
        if (target === 'memories') {
          const mems = await loadMemoriesForPrompt('global')
          if (!mems.length) return { type: 'read', result: '当前没有任何长期记忆。', display: `📖 读记忆：空` }
          const text = mems.slice(0, 12).map((m) => `- (${m.kind}/${m.important}) ${m.content}`).join('\n')
          return { type: 'read', result: `长期记忆（共 ${mems.length} 条，显示前 12）：\n${text}`, display: `📖 读记忆：${mems.length} 条` }
        }
        if (target === 'snapshots') {
          if (!id) return { type: 'read', result: '当前不在散文详情页，无法读快照。', display: `📖 读快照：不在散文页` }
          const snaps = await useEssayWorkStore.getState().listSnapshots(id)
          if (!snaps.length) return { type: 'read', result: '当前作品没有快照。', display: `📖 读快照：空` }
          const text = snaps.slice(0, 10).map((s) => `- ${new Date(s.createdAt).toLocaleString()} (${s.source}) ${s.body.length}字`).join('\n')
          return { type: 'read', result: `快照（共 ${snaps.length} 条，显示前 10）：\n${text}`, display: `📖 读快照：${snaps.length} 条` }
        }
        // 默认 config
        if (!id) return { type: 'read', result: '当前不在散文详情页，无法读配置。', display: `📖 读配置：不在散文页` }
        await useEssayConfigStore.getState().load(id)
        const cfg = useEssayConfigStore.getState().config
        if (!cfg) return { type: 'read', result: '当前作品没有配置档案。', display: `📖 读配置：空` }
        const parts = [
          cfg.topic ? `主题：${cfg.topic}` : '',
          cfg.coreQuestion ? `核心问题：${cfg.coreQuestion}` : '',
          cfg.stance ? `立场：${cfg.stance}` : '',
          cfg.projectDirective ? `项目设定词：${cfg.projectDirective}` : '',
          `篇幅：${cfg.lengthPref ?? 'medium'} / 节奏：${cfg.rhythm ?? 'step'}`,
        ].filter(Boolean)
        return { type: 'read', result: `当前作品配置：\n${parts.join('\n')}`, display: `📖 读配置：已读取` }
      } catch (e) {
        return { type: 'read', ok: false, result: `失败：${(e as Error).message}`, display: `✗ 读配置失败` }
      }
    }
    case 'ask': {
      // ask 不在工具层执行——信号在 runner 层 yield 给 UI 等人回答
      return {
        type: 'ask',
        result: `已提出反问，等待用户回答。`,
        display: `❓ 提出反问`,
      }
    }
    default:
      return { type: 'check', result: '', display: '' }
  }
}

/**
 * 判断 AI 输出是否包含工具调用。
 */
export function hasToolCalls(text: string): boolean {
  return /\[PLAN\]|\[SEARCH:|\[QUOTE:|\[CHECK\]|\[THINK\]|\[ASK\]|\[REMEMBER\]|\[RENAME:|\[COREQ:|\[TOPIC:|\[OUTLINE:|\[NOTE:|\[NEW\]|\[READ:/i.test(text)
}
