/**
 * Agent Runner -- Agent 循环核心。
 *
 * 接收用户指令 + 上下文，通过多轮 AI 调用 + 工具执行，
 * 最终产出正文内容。
 *
 * 流程：
 * 1. 调 AI（带 Agent system prompt）
 * 2. 解析输出里的工具调用标记
 * 3. 如果有工具调用 -> 执行工具 -> 把结果拼回 messages -> 回到步骤 1
 * 4. 如果没有工具调用（或达到最大轮次）-> 输出最终正文
 *
 * 中间步骤（规划/工具调用/自查）通过 onStep 回调通知 UI，
 * 最终正文通过 AsyncGenerator yield。
 */

import { streamChat, type AICallMeta } from '../ai/client'
import { useAIConfigStore } from '../../stores/ai-config'
import type { ChatMessage } from '../types'
import { parseToolCalls, executeTool, hasToolCalls, type ToolResult } from './tools'

export interface AgentStep {
  /** 工具调用的显示信息（给用户看的） */
  display: string
  /** 工具执行结果（给 AI 看的） */
  result?: string
}

export interface AgentRunOptions {
  systemPrompt: string
  history: ChatMessage[]
  userInput: string
  bodyContext?: string
  signal?: AbortSignal
  meta?: AICallMeta
  /** 最大工具调用轮次（防死循环） */
  maxRounds?: number
  /** 中间步骤回调（通知 UI 显示工具调用过程） */
  onStep?: (step: AgentStep) => void
}

/** 最大轮次默认值 */
const DEFAULT_MAX_ROUNDS = 5

/**
 * Agent 运行主函数。
 *
 * 返回 AsyncGenerator<string>，yield 最终正文内容（流式）。
 * 中间步骤通过 onStep 回调通知。
 */
export async function* runAgent(opts: AgentRunOptions): AsyncGenerator<string> {
  const aiConfig = useAIConfigStore.getState().config
  if (!aiConfig.apiKey) throw new Error('未配置 AI API Key，请先到设置页配置。')

  const maxRounds = opts.maxRounds ?? DEFAULT_MAX_ROUNDS

  // 构建初始 messages
  const messages: ChatMessage[] = [{ role: 'system', content: opts.systemPrompt }]

  // 正文上下文
  if (opts.bodyContext?.trim()) {
    messages.push({ role: 'assistant', content: opts.bodyContext.trim() })
    messages.push({ role: 'system', content: '上面是你之前已写出的正文。接下来用户会给指令，你的回复直接续写/改写正文内容本身。' })
  }

  // 历史
  for (const m of opts.history) {
    messages.push(m)
  }

  // 当前用户输入
  messages.push({ role: 'user', content: opts.userInput })

  // Agent 循环
  for (let round = 0; round < maxRounds; round++) {
    // 调 AI（非流式获取完整输出，因为要解析工具调用）
    // 用流式但累积完整文本
    let fullOutput = ''
    for await (const chunk of streamChat(messages, aiConfig, opts.signal, undefined, opts.meta, { contentOnly: true })) {
      fullOutput += chunk
    }

    // 解析工具调用
    const { calls, cleanText } = parseToolCalls(fullOutput)

    // 如果没有工具调用，说明这是最终输出
    if (calls.length === 0 || !hasToolCalls(fullOutput)) {
      yield cleanText
      return
    }

    // 有工具调用：执行每个工具，通知 UI
    // 把 AI 的完整输出（含工具标记）作为 assistant 消息加入 messages
    messages.push({ role: 'assistant', content: fullOutput })

    // 执行工具，把结果作为 user 消息回传
    let toolResultsText = ''
    for (const call of calls) {
      const result: ToolResult = executeTool(call)
      // 通知 UI
      opts.onStep?.({ display: result.display, result: result.result })
      // 拼接工具结果
      toolResultsText += `\n\n[工具结果：${call.type} "${call.param}"]\n${result.result}`
    }

    // 把工具结果回传给 AI
    messages.push({
      role: 'user',
      content: `工具执行结果如下，请基于这些结果继续你的任务：${toolResultsText}`,
    })

    // 如果是最后一轮，强制输出最终正文
    if (round === maxRounds - 1) {
      messages.push({
        role: 'user',
        content: '已达到最大工具调用次数。请现在直接输出最终正文，不要再用工具调用标记。',
      })
    }
  }

  // 如果循环结束还没输出（不应该发生），最后再调一次
  let finalOutput = ''
  for await (const chunk of streamChat(messages, aiConfig, opts.signal, undefined, opts.meta, { contentOnly: true })) {
    finalOutput += chunk
  }
  const { cleanText: finalClean } = parseToolCalls(finalOutput)
  yield finalClean
}

/**
 * 灵感沙龙专用 Agent 运行。
 * 跟散文的区别：不要求 OUTPUT_CONTRACT（沙龙对话可以有结构），
 * 但仍支持工具调用。
 */
export async function* runInspirationAgent(opts: AgentRunOptions): AsyncGenerator<string> {
  yield* runAgent(opts)
}
