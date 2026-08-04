import type { AIConfig, ChatMessage } from '../../types'
import { usePromptStore } from '../../../stores/prompt'
import { renderPrompt } from '../prompt-engine'

export type ImportParseType = 'character' | 'worldview' | 'outline' | 'all'

/**
 * 针对不同解析类型推荐的 maxTokens 上限。
 *
 * 背景：默认 maxTokens=4096 对整部小说统一解析远远不够——
 * 一部成品长篇的世界观 + 全角色 + 章节大纲，AI 输出 JSON 很容易 8K~16K tokens。
 * 截断后 ```json fence 没关闭，前端 extractJSON 直接报 "Unexpected token"。
 */
export const IMPORT_MAX_TOKENS: Record<ImportParseType, number> = {
  all:       16384, // 统一解析（世界观 + 角色 + 大纲）—— 最吃 tokens
  character:  8192, // 仅角色列表
  worldview:  6144, // 仅世界观 12 个字段
  outline:   10240, // 整部大纲树可能章节很多
}

/** 导入解析时临时覆盖的 AI 配置 */
export function buildImportAIConfigOverride(type: ImportParseType): Partial<AIConfig> {
  return { maxTokens: IMPORT_MAX_TOKENS[type] }
}


const KEY_MAP: Record<ImportParseType,
  'import.parse-character' | 'import.parse-worldview' | 'import.parse-outline' | 'import.parse-all'> = {
  character: 'import.parse-character',
  worldview: 'import.parse-worldview',
  outline:   'import.parse-outline',
  all:       'import.parse-all',
}

/** 构造导入解析提示词 */
export function buildImportParsePrompt(
  type: ImportParseType,
  rawDocument: string,
): ChatMessage[] {
  const tpl = usePromptStore.getState().getActive(KEY_MAP[type])
  // 文档过长会爆 token — 截断到 60000 字（粗估 15K tokens），统一解析经常吃成品小说
  const MAX = type === 'all' ? 60000 : 30000
  const trimmed = rawDocument.length > MAX
    ? rawDocument.slice(0, MAX) + '\n\n...（文档过长，已截断后半部分）'
    : rawDocument
  const { messages } = renderPrompt(tpl, { rawDocument: trimmed })
  return messages
}

/**
 * 从 AI 输出中抽取 JSON（去掉 ```json 包裹）。
 *
 * 兼容流式输出被截断的情况：
 * 1) 优先匹配完整的 ```json ... ``` 代码块；
 * 2) 匹配不到就退化为"找到第一个 ```json 之后的所有内容"（fence 未闭合 = 被截断）；
 * 3) 再退化为从第一个 `{` / `[` 开始截；
 * 4) 解析失败时抛出包含"是否可能被 maxTokens 截断"提示的错误。
 */
export function extractJSON(aiOutput: string): unknown {
  const input = aiOutput.trim()

  // 0. 空输出兜底：AI 返回空串通常不是"没按格式输出"，而是上游 body 被吞
  //    （典型：fetch 拦截器/polyfill 二次读取 response body）。
  //    单独抛一句更明确的错误，避免误判成 prompt 问题。
  if (!input) {
    throw new Error(
      'AI 返回的内容为空。常见原因：1) 网络/代理截断了响应；' +
      '2) fetch 拦截器或调试探针二次读取了 response body（如本项目的 LLM 监控探针，请到设置里关闭或已移除）；' +
      '3) 模型未返回任何 content。请重试，若持续为空请检查网络与探针设置。',
    )
  }

  // 1. 完整 fence ```json ... ```
  const fullFence = /```(?:json)?\s*([\s\S]*?)```/i.exec(input)
  if (fullFence) {
    return tryParseWithRepair(fullFence[1].trim())
  }

  // 2. 未闭合 fence —— AI 输出被 maxTokens 截断时常见
  const openFence = /```(?:json)?\s*([\s\S]*)$/i.exec(input)
  if (openFence) {
    return tryParseWithRepair(openFence[1].trim(), true)
  }

  // 3. 直接找 { / [ 起点
  const firstBrace = input.search(/[{[]/)
  if (firstBrace >= 0) {
    return tryParseWithRepair(input.slice(firstBrace), true)
  }

  // 4. 全部失败
  throw new Error('AI 输出里没有找到 JSON 代码块（既没有 ```json 包裹，也没有 { / [ 起点）')
}

/** 尝试解析 JSON，失败时给出更友好的中文提示 */
function tryParseWithRepair(jsonStr: string, mightBeTruncated = false): unknown {
  try {
    return JSON.parse(jsonStr)
  } catch (err) {
    // 修复 1：全角标点 → 半角。
    // 中文 AI 输出 JSON 时常混入全角标点（：，""等），导致 JSON.parse 失败。
    // 只替换"结构标点"（冒号/逗号/引号/括号），不动字符串内容里的中文符号。
    // 注意：必须在字符串字面值之外替换，否则会改坏正文（如把"他说：你好"的：改掉）。
    const normalized = normalizeJsonPunctuation(jsonStr)
    if (normalized !== jsonStr) {
      try {
        const obj = JSON.parse(normalized)
        console.warn('[import] JSON 含全角标点，已自动转半角后解析成功')
        return obj
      } catch { /* 继续走下面的截断修复 */ }
    }

    // 修复 2：被截断的 JSON——从末尾删到最后一个完整字段
    if (mightBeTruncated) {
      // 截断修复前也先做一次全角标点归一化，避免双重故障
      const repairedSource = normalized !== jsonStr ? normalized : jsonStr
      const repaired = repairTruncatedJSON(repairedSource)
      if (repaired) {
        try {
          const obj = JSON.parse(repaired)
          console.warn('[import] JSON 被截断，已自动修复到最后一个完整字段')
          return obj
        } catch { /* 继续抛原始错误 */ }
      }
      throw new Error(
        `AI 输出的 JSON 被截断（${(err as Error).message}）。` +
        `原因通常是 AI 单次输出 token 上限不够——建议：` +
        `1) 缩短上传文档；2) 在设置里把 maxTokens 调到 16384 或更大；3) 改用更强的模型。`,
      )
    }
    throw err
  }
}

/**
 * 把 JSON 文本里的全角结构标点转成半角。
 *
 * 只转换"出现在字符串字面值之外"的标点——靠一个简易状态机跟踪是否在 "..." 内部。
 * 这样既能修 `"personality"："笑里藏刀"` 这种键后的全角冒号，
 * 又不会改坏正文字符串里合法的中文标点（如对话中的全角冒号）。
 *
 * 转换表：
 *   ：→:   ，→,   （→(   ）→)   ［→[   ］→]   ｛→{   ｝→}
 *   “→"   ”→"   ‘→'   ’→'
 */
function normalizeJsonPunctuation(s: string): string {
  let out = ''
  let inStr = false
  let esc = false
  for (let i = 0; i < s.length; i++) {
    const ch = s[i]
    if (esc) { out += ch; esc = false; continue }
    if (ch === '\\') { out += ch; esc = true; continue }
    if (ch === '"') { inStr = !inStr; out += ch; continue }
    if (inStr) {
      // 字符串内部：只把"弯引号"转直引号（AI 偶尔用中文引号包字符串值）
      if (ch === '\u201C' || ch === '\u201D') { out += '"'; continue }
      if (ch === '\u2018' || ch === '\u2019') { out += "'"; continue }
      out += ch
      continue
    }
    // 字符串外部：全角结构标点 → 半角
    switch (ch) {
      case '\uFF1A': out += ':'; break   // ：
      case '\uFF0C': out += ','; break   // ，
      case '\uFF08': out += '('; break   // （
      case '\uFF09': out += ')'; break   // ）
      case '\uFF3B': out += '['; break   // ［
      case '\uFF3D': out += ']'; break   // ］
      case '\uFF5B': out += '{'; break   // ｛
      case '\uFF5D': out += '}'; break   // ｝
      case '\u201C': case '\u201D': out += '"'; break  // “ ”
      default: out += ch
    }
  }
  return out
}

/**
 * 极简 JSON 截断修复：逐字符从后往前吃，直到能 JSON.parse 成功。
 * 对 `{ ..., "arc": "从被迫` 这种被截断在字符串中间的情况，返回 null（交给上层报错）。
 */
function repairTruncatedJSON(s: string): string | null {
  // 去掉尾部的 ``` 残留
  const text = s.replace(/```\s*$/, '').trimEnd()

  // 最多尝试切 10000 字符找最后一个能解析的位置
  const maxTrim = Math.min(10000, text.length)
  for (let trim = 0; trim < maxTrim; trim++) {
    const candidate = text.slice(0, text.length - trim)
    // 找最后的 , 或 { 或 [ 切一下，再补齐括号
    const lastComma = candidate.lastIndexOf(',')
    const lastOpen = Math.max(candidate.lastIndexOf('{'), candidate.lastIndexOf('['))
    const cut = Math.max(lastComma, lastOpen)
    if (cut < 0) continue
    let piece = candidate.slice(0, cut)
    // 统计未关闭的 { [ 然后补上
    piece = closeBrackets(piece)
    try {
      JSON.parse(piece)
      return piece
    } catch {
      continue
    }
  }
  return null
}

/** 给可能的未闭合 JSON 补齐右括号 */
function closeBrackets(s: string): string {
  // 忽略字符串内部的括号
  let inStr = false
  let esc = false
  const stack: string[] = []
  for (const ch of s) {
    if (esc) { esc = false; continue }
    if (ch === '\\') { esc = true; continue }
    if (ch === '"') { inStr = !inStr; continue }
    if (inStr) continue
    if (ch === '{' || ch === '[') stack.push(ch)
    else if (ch === '}' || ch === ']') stack.pop()
  }
  // 如果字符串里还没关闭，先加引号
  let out = s
  if (inStr) out += '"'
  // 按栈倒序补右括号
  while (stack.length) {
    const open = stack.pop()!
    out += open === '{' ? '}' : ']'
  }
  return out
}


// 统一解析结果的 TS 结构移到 ../../types/import-session-data.ts 作为共享类型，
// 避免分块流水线跟本 adapter 循环依赖。这里 re-export 以保持旧 import 路径兼容。
export type { UnifiedParseResult } from '../../types/import-session-data'
