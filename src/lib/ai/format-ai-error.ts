import { AIError } from '../types'

/**
 * 根据 HTTP 状态码和英文错误信息，返回中文解释。
 *
 * 单一事实源：覆盖 401/402/403/404/429/500/502/503 以及一批英文关键词
 * （余额不足 / rate limit / context length / quota / timeout 等）。
 * 返回空串表示未命中任何已知模式，调用方应给兜底文案。
 */
export function getChineseExplanation(status: number, msg: string): string {
  const lower = msg.toLowerCase()

  // 按 HTTP 状态码
  if (status === 401) return 'API Key 无效或已过期'
  if (status === 402) return '账户余额不足，请充值后使用'
  if (status === 403) return 'API Key 权限不足，无权访问该模型'
  if (status === 404) return 'API 地址或模型名称错误，请检查 Base URL 和模型名'
  if (status === 429) return '请求频率超限，请稍后再试'
  if (status === 500) return '服务器内部错误，请稍后重试'
  if (status === 502) return '网关错误，服务暂时不可用'
  if (status === 503) return '服务暂时不可用，可能正在维护'

  // 按错误信息关键词匹配
  if (lower.includes('insufficient balance') || lower.includes('insufficient_balance'))
    return '账户余额不足，请充值'
  if (lower.includes('invalid api key') || lower.includes('invalid_api_key'))
    return 'API Key 无效，请检查是否填写正确'
  if (lower.includes('authentication') || lower.includes('unauthorized'))
    return '认证失败，API Key 无效或已过期'
  if (lower.includes('rate limit') || lower.includes('rate_limit'))
    return '请求频率超限，请稍后再试'
  if (lower.includes('model not found') || lower.includes('model_not_found'))
    return '模型不存在，请检查模型名称是否正确'
  if (lower.includes('context length') || lower.includes('context_length'))
    return '输入内容超过模型最大上下文长度'
  if (lower.includes('quota exceeded') || lower.includes('quota_exceeded'))
    return '配额已用完'
  if (lower.includes('server error') || lower.includes('internal error'))
    return '服务器内部错误'
  if (lower.includes('timeout'))
    return '请求超时'
  if (lower.includes('bad request'))
    return '请求格式错误，请检查参数'
  if (lower.includes('not found'))
    return '接口不存在，请检查 Base URL'
  if (lower.includes('permission denied'))
    return '权限不足'
  if (lower.includes('billing') || lower.includes('payment'))
    return '账单/付款问题，请检查账户'
  if (lower.includes('overloaded') || lower.includes('capacity'))
    return '服务过载，请稍后重试'
  if (lower.includes('thinking') && lower.includes('budget'))
    return '思考模式参数冲突，请不要手动传 thinking 相关参数'

  return ''
}

/**
 * 把任意错误归一化成对用户友好的中文提示。
 *
 * 分三类处理：
 * 1. AIError：读 status/body，走 getChineseExplanation；命中则返回中文，未命中则给
 *    带 status 码的兜底。
 * 2. 网络错误（TypeError: Failed to fetch / Load failed / NetworkRequestFailed）：
 *    返回"网络连接失败"提示。
 * 3. 其他：取 message，空则兜底"生成失败"。
 *
 * 调用方只需：`setError(formatAIError(e))`，不必再单独判断 AbortError
 * （AbortError 应由调用方先过滤，本函数不处理它）。
 */
export function formatAIError(e: unknown): string {
  // 1. AIError：服务端返回的 HTTP 错误
  if (e instanceof AIError) {
    const cn = getChineseExplanation(e.status, e.body)
    if (cn) return cn
    // 未命中字典：给带状态码的兜底
    return `AI 服务返回错误（${e.status}），请稍后重试`
  }

  const msg = e instanceof Error ? e.message : String(e)

  // 2. 网络错误：fetch 直接 reject（断网 / DNS / CORS / 代理失败）
  //    各浏览器 message 不一致，统一识别
  const lower = msg.toLowerCase()
  if (
    e instanceof TypeError ||
    lower.includes('failed to fetch') ||
    lower.includes('load failed') ||
    lower.includes('networkerror') ||
    lower.includes('network request failed')
  ) {
    return '网络连接失败，请检查网络是否正常，或在设置中尝试切换本地代理'
  }

  // 3. 其他：尝试关键词兜底（比如某些 provider 把错误塞在 200 响应体里抛普通 Error）
  const cn = getChineseExplanation(0, msg)
  if (cn) return cn

  return msg || '生成失败，请重试'
}
