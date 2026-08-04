/**
 * Agent 工具执行器。
 *
 * 解析 AI 输出里的工具调用标记，执行对应工具，返回结果。
 * 工具调用用 prompt 约定式（[SEARCH:xxx] [QUOTE:xxx]）。
 */

import { searchClassics, getClassic, formatClassicsResults } from './classics'

/** 工具调用类型 */
export type ToolCallType = 'plan' | 'search' | 'quote' | 'check' | 'think'

/** 解析出的一次工具调用 */
export interface ToolCall {
  type: ToolCallType
  /** search 时是关键词，quote 时是篇名，plan/check 时是完整内容 */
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
    default:
      return { type: 'check', result: '', display: '' }
  }
}

/**
 * 判断 AI 输出是否包含工具调用。
 */
export function hasToolCalls(text: string): boolean {
  return /\[PLAN\]|\[SEARCH:|\[QUOTE:|\[CHECK\]|\[THINK\]/i.test(text)
}
