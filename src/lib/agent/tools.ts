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
import { parseRememberPayload, appendMemory } from './memory-api'

/** 工具调用类型 */
export type ToolCallType = 'plan' | 'search' | 'quote' | 'check' | 'think' | 'ask' | 'remember'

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
 */
export function executeTool(call: ToolCall): ToolResult {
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
  return /\[PLAN\]|\[SEARCH:|\[QUOTE:|\[CHECK\]|\[THINK\]|\[ASK\]|\[REMEMBER\]/i.test(text)
}
