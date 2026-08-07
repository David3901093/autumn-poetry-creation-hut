/**
 * Agent Runner -- Agent 循环核心。
 *
 * 接收用户指令 + 上下文，通过多轮 AI 调用 + 工具执行，
 * 最终产出正文内容。
 *
 * 流程：
 * 1. 调 AI（带 Agent system prompt）
 * 2. 解析输出里的工具调用标记
 * 3. 如果有 [ASK] 反问 -> yield question,暂停等人回答;回答后用 runner.resume(answer) 继续
 * 4. 如果有其它工具调用 -> 执行工具 -> 把结果拼回 messages -> 回到步骤 1
 * 5. 如果没有工具调用（或达到最大轮次）-> 输出最终正文
 *
 * 中间步骤（规划/工具调用/自查）通过 onStep 回调通知 UI，
 * 反问通过 yield { type:'question' } 通知 UI（调用方渲染选项、等用户回答），
 * 最终正文通过 yield { type:'text' } 流式输出。
 *
 * ⚠️ 苏格拉底模式:Agent 默认产出是问题/选项/提醒,不是长文。
 *    长文只在用户拍板"就按 X 写"后才出(见 agent-prompt.ts 的反问能力声明)。
 *
 * 用法:
 *   const runner = createAgentRunner(opts)
 *   for await (const item of runner) {
 *     if (item.type === 'question') {
 *       // 渲染选项,等用户回答
 *       const answer = await askUser(item.payload)
 *       // 把回答喂回,继续
 *       for await (const next of runner.resume(answer)) { ... }
 *     } else {
 *       // item.type === 'text',累积正文
 *       acc += item.text
 *     }
 *   }
 */

import { streamChat, type AICallMeta } from '../ai/client'
import { useAIConfigStore } from '../../stores/ai-config'
import type { ChatMessage } from '../types'
import { parseToolCalls, executeTool, hasToolCalls, parseAskPayload, type ToolResult, type QuestionPayload, type ToolContext } from './tools'

export interface AgentStep {
  /** 工具调用的显示信息（给用户看的） */
  display: string
  /** 工具执行结果（给 AI 看的） */
  result?: string
}

/** Agent yield 的两种形态:text=正文片段(流式);question=反问(暂停等人) */
export type AgentYield =
  | { type: 'text'; text: string }
  | { type: 'question'; payload: QuestionPayload }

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
  /** 工具执行上下文（当前作品/会话 id、跳转函数）；写类工具靠它定位目标 */
  context?: ToolContext
}

/** 最大轮次默认值 */
const DEFAULT_MAX_ROUNDS = 5

/**
 * Agent 运行器--封装可恢复的 Agent 循环。
 *
 * - 用 for-await 遍历 runner 本身,拿到 AgentYield(text/question)
 * - 遇到 question 时,渲染选项等用户回答,再调 runner.resume(answer) 继续
 * - resume 返回一个新的 async generator,继续产出后续 AgentYield
 */
export interface AgentRunner {
  [Symbol.asyncIterator](): AsyncIterator<AgentYield>
  /** 反问暂停后,把用户回答喂回,继续循环。返回新的 async generator。 */
  resume(answer: string): AsyncGenerator<AgentYield>
}

/**
 * 创建一个 Agent 运行器。
 */
export function createAgentRunner(opts: AgentRunOptions): AgentRunner {
  const maxRounds = opts.maxRounds ?? DEFAULT_MAX_ROUNDS

  // 构建初始 messages(一次,resume 时复用)
  const messages: ChatMessage[] = [{ role: 'system', content: opts.systemPrompt }]
  if (opts.bodyContext?.trim()) {
    messages.push({ role: 'assistant', content: opts.bodyContext.trim() })
    messages.push({ role: 'system', content: '上面是你之前已写出的正文。接下来用户会给指令，你的回复直接续写/改写正文内容本身。' })
  }
  for (const m of opts.history) messages.push(m)
  messages.push({ role: 'user', content: opts.userInput })

  // 共享的循环实现:可被初次运行和 resume 复用
  async function* loop(): AsyncGenerator<AgentYield> {
    for (let round = 0; round < maxRounds; round++) {
      let fullOutput = ''
      for await (const chunk of streamChat(messages, aiConfigRef(), opts.signal, undefined, opts.meta, { contentOnly: true })) {
        fullOutput += chunk
      }

      const { calls, cleanText } = parseToolCalls(fullOutput)

      // 先看有没有 ask 反问--有就优先 yield,暂停等人
      const askCall = calls.find((c) => c.type === 'ask')
      if (askCall) {
        const payload = parseAskPayload(askCall.param)
        messages.push({ role: 'assistant', content: fullOutput })
        yield { type: 'question', payload }
        return
      }

      // 没有反问,也没有其它工具调用 -> 最终输出
      if (calls.length === 0 || !hasToolCalls(fullOutput)) {
        yield { type: 'text', text: cleanText }
        return
      }

      // 有其它工具调用:执行,通知 UI,结果回传
      messages.push({ role: 'assistant', content: fullOutput })
      let toolResultsText = ''
      for (const call of calls) {
        const result: ToolResult = await executeTool(call, opts.context)
        opts.onStep?.({ display: result.display, result: result.result })
        toolResultsText += `\n\n[工具结果：${call.type} "${call.param}"]\n${result.result}`
      }
      messages.push({
        role: 'user',
        content: `工具执行结果如下，请基于这些结果继续你的任务：${toolResultsText}`,
      })

      if (round === maxRounds - 1) {
        messages.push({
          role: 'user',
          content: '已达到最大工具调用次数。请现在直接输出最终正文，不要再用工具调用标记。',
        })
      }
    }

    // 循环结束还没输出(兜底)
    let finalOutput = ''
    for await (const chunk of streamChat(messages, aiConfigRef(), opts.signal, undefined, opts.meta, { contentOnly: true })) {
      finalOutput += chunk
    }
    const { cleanText: finalClean } = parseToolCalls(finalOutput)
    yield { type: 'text', text: finalClean }
  }

  // resume:把用户回答 push 进 messages,再跑一次 loop
  async function* resume(answer: string): AsyncGenerator<AgentYield> {
    messages.push({
      role: 'user',
      content: `用户对反问的回答：${answer}\n\n请基于这个回答继续。`,
    })
    yield* loop()
  }

  return {
    [Symbol.asyncIterator]: () => loop()[Symbol.asyncIterator](),
    resume,
  }
}

/** 取当前 AI 配置(每次循环读最新,apiKey 缺失抛错) */
function aiConfigRef() {
  const aiConfig = useAIConfigStore.getState().config
  if (!aiConfig.apiKey) throw new Error('未配置 AI API Key，请先到设置页配置。')
  return aiConfig
}

/**
 * 灵感沙龙专用 Agent 运行(便捷封装)。
 * 跟散文的区别：不要求 OUTPUT_CONTRACT（沙龙对话可以有结构），
 * 但仍支持工具调用与反问。
 */
export function createInspirationAgentRunner(opts: AgentRunOptions): AgentRunner {
  return createAgentRunner(opts)
}
