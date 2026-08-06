import type { AIConfig, ChatMessage } from '../types'
import { AIError } from '../types'
import { createLog, updateLog, type TokenUsage } from './logger'
import { recordUsage } from './usage-log'
import { trimMessagesToFit } from './context-budget'

/** 调用元信息（用于消耗统计分类） */
export interface AICallMeta {
  /** 消耗类型标识（moduleKey 或显式 category，如 'chapter.content'） */
  category?: string
  projectId?: number | null
}

/** 可变容器，streamChat 写入 usage，调用方读取 */
export interface StreamResult {
  usage?: TokenUsage
}

/**
 * 根据 provider 构造请求 URL 和 headers
 */
function buildRequest(config: AIConfig, messages: ChatMessage[], stream: boolean, meta?: AICallMeta) {
  // 标准化 baseUrl：去除尾部斜杠
  const baseUrl = config.baseUrl.replace(/\/+$/, '')

  // 基础请求体：所有 provider 都需要的字段
  const body: Record<string, unknown> = {
    model: config.model,
    messages,
    stream,
  }

  // 流式请求时要求返回 token 用量
  // stream_options 仅 OpenAI / DeepSeek / Qwen 等兼容 provider 支持
  // 智谱 GLM / 文心 / Poe / Gemini 等不支持，传了会报参数错误
  const NO_STREAM_OPTIONS: Set<string> = new Set(['glm', 'wenxin', 'poe', 'gemini', 'ollama'])
  if (stream && !NO_STREAM_OPTIONS.has(config.provider)) {
    body.stream_options = { include_usage: true }
  }

  // Poe 官方文档明确只需 model + messages，不要传额外参数
  // （Claude 模型在 Poe 上自动启用 thinking，传 max_tokens/temperature 会冲突报 400）
  if (config.provider === 'poe') {
    // Poe: 不传额外参数
  } else if (config.provider === 'deepseek') {
    const isThinkingModel = config.model.includes('v4-pro')
    if (isThinkingModel) {
      body.thinking = { type: 'enabled' }
      body.reasoning_effort = 'high'
    } else {
      if (config.temperature !== undefined) body.temperature = config.temperature
    }
    // maxTokens > 0 才传，0 = 不限制（由模型自身决定）
    if (config.maxTokens && config.maxTokens > 0) body.max_tokens = config.maxTokens
  } else if (config.provider === 'glm') {
    // 智谱 GLM：temperature 范围 (0, 1]，超出会报 1210
    if (config.temperature !== undefined) {
      body.temperature = Math.min(Math.max(config.temperature, 0.01), 1.0)
    }
    if (config.maxTokens && config.maxTokens > 0) body.max_tokens = config.maxTokens

    // 思考模式开关：GLM-4.5+/4.6/4.7/5.2 默认开启"自适应思考"，
    // 对结构化抽取类任务（文档解析、参考分析、工作流）纯属浪费 token——
    // 思考链常占输出 token 的 50%+，且模型会在思考里纠结"文档为何被截断"。
    // 这类任务目标明确，直接关掉思考：更快、更省 token、正文仍在 message.content。
    // 创作类任务（chapter.content 等）不在此列，保持模型默认行为。
    const STRUCTURAL_CATEGORIES = ['import.', 'reference.', 'workflow.']
    const isStructural = !!meta?.category &&
      STRUCTURAL_CATEGORIES.some((p) => meta.category!.startsWith(p))
    if (isStructural) {
      body.thinking = { type: 'disabled' }
    }
  } else {
    if (config.temperature !== undefined) body.temperature = config.temperature
    // maxTokens > 0 才传，0 = 不限制（由模型自身决定）
    if (config.maxTokens && config.maxTokens > 0) body.max_tokens = config.maxTokens
  }

  return {
    url: `${baseUrl}/chat/completions`,
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${config.apiKey}`,
    },
    body: JSON.stringify(body),
  }
}

/**
 * 统一的流式聊天接口
 * 使用 AsyncGenerator 逐块 yield 文本内容
 */
export async function* streamChat(
  messages: ChatMessage[],
  config: AIConfig,
  signal?: AbortSignal,
  result?: StreamResult,
  meta?: AICallMeta,
  options?: { contentOnly?: boolean },
): AsyncGenerator<string> {
  const contentOnly = options?.contentOnly ?? false
  const trimmed = trimMessagesToFit(messages, config.provider, config.model, config.maxTokens, config.contextWindow)
  if (trimmed.trimmed) {
    console.warn(`[AI] request messages trimmed to fit context window: ${trimmed.totalInputTokens}/${trimmed.inputBudget} tokens`)
  }
  const req = buildRequest(config, trimmed.messages, true, meta)

  const log = createLog({
    type: 'stream',
    provider: config.provider,
    url: req.url,
    model: config.model,
    status: 'pending',
  })

  const startTime = Date.now()

  try {
    // 自动重试：遇到 429（频率限制）/ 500 / 502 / 503（服务不可用）时，最多重试 2 次
    let response: Response | null = null
    const MAX_RETRIES = 2
    for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
      response = await fetch(req.url, {
        method: 'POST',
        headers: req.headers,
        body: req.body,
        signal,
      })

      if (response.ok) break

      // 429/500/502/503 可重试（服务端临时抖动或限流，重试通常能恢复）
      const RETRYABLE = new Set([429, 500, 502, 503])
      if (RETRYABLE.has(response!.status) && attempt < MAX_RETRIES) {
        const wait = (attempt + 1) * 2000 // 2s, 4s
        console.warn(`[AI] HTTP ${response!.status}，${wait / 1000}s 后重试（${attempt + 1}/${MAX_RETRIES}）`)
        await new Promise(r => setTimeout(r, wait))
        continue
      }

      break
    }

    if (!response!.ok) {
      const errorText = await response!.text()
      const duration = Date.now() - startTime
      updateLog(log.id, { status: 'error', statusCode: response!.status, duration, errorMessage: errorText.slice(0, 200) })
      throw new AIError(response!.status, errorText)
    }

    // response.body 为 null 的兜底：某些代理/网关在异常时返回 200 但无 body，
    // 直接 getReader() 会崩。抛可读错误让上层 formatAIError 转成中文提示。
    if (!response!.body) {
      const duration = Date.now() - startTime
      updateLog(log.id, { status: 'error', statusCode: response!.status, duration, errorMessage: 'response body is null' })
      throw new AIError(response!.status, 'AI 服务返回了空的响应体（可能是网关/代理截断），请重试。')
    }

    const reader = response!.body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''
    let usage: TokenUsage | undefined

    while (true) {
      const { done, value } = await reader.read()
      if (done) break

      buffer += decoder.decode(value, { stream: true })
      const lines = buffer.split('\n')
      buffer = lines.pop() || ''

      for (const line of lines) {
        if (line.startsWith('data: ')) {
          const data = line.slice(6).trim()
          if (data === '[DONE]') {
            const logUpdate: Record<string, unknown> = { status: 'success', statusCode: response!.status, duration: Date.now() - startTime }
            if (usage) logUpdate.usage = usage
            if (result && usage) result.usage = usage
            updateLog(log.id, logUpdate)
            if (usage) void recordUsage({ projectId: meta?.projectId ?? null, timestamp: Date.now(), category: meta?.category ?? '', model: config.model, inputTokens: usage.inputTokens, outputTokens: usage.outputTokens })
            return
          }
          try {
            const json = JSON.parse(data)
            // 兼容思考/推理模型（deepseek-v4-pro / GLM-4.6 thinking / Qwen3 thinking /
            // DeepSeek-R1 等）：正文常出现在 delta.reasoning_content，content 为空。
            // 优先取 content，取不到再回退 reasoning_content，避免流式输出整体为空。
            const delta = json.choices?.[0]?.delta
            // contentOnly=true 时只取 content（用于灵感沙龙等场景，
            // 思考链 reasoning_content 不显示给用户）；
            // 默认 false 时回退到 reasoning_content（散文等思考模型场景）。
            const content = contentOnly ? delta?.content : (delta?.content || delta?.reasoning_content)
            if (content) yield content
            // 提取 token 用量（通常在最后一个 chunk 中）
            if (json.usage) {
              usage = {
                inputTokens: json.usage.prompt_tokens ?? 0,
                outputTokens: json.usage.completion_tokens ?? 0,
                totalTokens: json.usage.total_tokens ?? 0,
              }
            }
          } catch {
            // 忽略解析错误
          }
        }
      }
    }

    const logUpdate: Record<string, unknown> = { status: 'success', statusCode: response!.status, duration: Date.now() - startTime }
    if (usage) logUpdate.usage = usage
    if (result && usage) result.usage = usage
    updateLog(log.id, logUpdate)
    if (usage) void recordUsage({ projectId: meta?.projectId ?? null, timestamp: Date.now(), category: meta?.category ?? '', model: config.model, inputTokens: usage.inputTokens, outputTokens: usage.outputTokens })
  } catch (err) {
    if (err instanceof AIError) throw err
    const duration = Date.now() - startTime
    updateLog(log.id, { status: 'error', duration, errorMessage: (err as Error).message })
    throw err
  }
}

/**
 * 非流式聊天（用于简单调用如测试连接）
 */
export async function chat(
  messages: ChatMessage[],
  config: AIConfig,
  meta?: AICallMeta,
  signal?: AbortSignal,
): Promise<string> {
  const trimmed = trimMessagesToFit(messages, config.provider, config.model, config.maxTokens, config.contextWindow)
  if (trimmed.trimmed) {
    console.warn(`[AI] request messages trimmed to fit context window: ${trimmed.totalInputTokens}/${trimmed.inputBudget} tokens`)
  }
  const req = buildRequest(config, trimmed.messages, false, meta)

  const response = await fetch(req.url, {
    method: 'POST',
    headers: req.headers,
    body: req.body,
    signal,
  })

  if (!response.ok) {
    const errorText = await response.text()
    throw new AIError(response!.status, errorText)
  }

  // 用 text() 再 JSON.parse 代替 json()：若 body 已被上游（拦截器/polyfill）消费，
  // text() 抛出的 TypeError 会带可读信息；若是合法 body，则等价于 json()。
  // 这样能避免 "body stream already read" 在这里变成不可解释的空响应。
  let json: any
  try {
    const raw = await response.text()
    if (!raw) {
      // HTTP 200 但 body 完全为空：通常是网关/代理截断，或上游连接中断。
      // 不能静默兜底成 {}（会导致下游 extractJSON 收到空串），必须明确报错。
      throw new AIError(
        response.status,
        `AI 服务返回了 HTTP ${response.status}，但响应体为空。` +
        `常见原因：网关/代理截断、连接被中断、或服务端异常。请重试。`,
      )
    }
    json = JSON.parse(raw)
  } catch (e) {
    if (e instanceof AIError) throw e
    throw new AIError(
      response.status,
      `读取/解析响应体失败：${(e as Error).message}。` +
      `若你启用了 fetch 拦截器/调试探针，请先关闭它（它会二次读取 response body）。`,
    )
  }
  if (json.usage) {
    void recordUsage({
      projectId: meta?.projectId ?? null,
      timestamp: Date.now(),
      category: meta?.category ?? '',
      model: config.model,
      inputTokens: json.usage.prompt_tokens ?? 0,
      outputTokens: json.usage.completion_tokens ?? 0,
    })
  }
  // 兼容思考/推理模型：正文常在 message.reasoning_content（content 为空）。
  // 优先 content，回退 reasoning_content；两者皆空时再返回 ''。
  // 注：reasoning_content 可能含思考链前缀，但导入解析等场景只关心最终正文，
  // 上游 extractJSON 会从中提取 JSON，无需在此清洗。
  const msg = json.choices?.[0]?.message
  return msg?.content || msg?.reasoning_content || ''
}
