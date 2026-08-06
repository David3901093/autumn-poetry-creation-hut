/**
 * 面向用户展示的文本清洗：剔除 AI 输出里所有"源码级"残留，
 * 只留自然语言文字。供灵感沙龙的思考卡片与流式正文共用。
 *
 * 清洗目标：
 * 1. 工具调用标记：[PLAN]...[/PLAN] [SEARCH: x] [QUOTE: x] [CHECK]...[/CHECK]
 *    [THINK]...[/THINK] [ASK]...[/ASK]（含漏闭合的残体）
 * 2. 工具结果回传串：[工具结果：search "xxx"] ...
 * 3. JSON 结构：{ "prompt": "...", "options": [...] } 这类反问 payload 原文
 * 4. emoji 前缀：🔍 💭 📋 📖 ✓ ✅ ❓（executeTool 的 display 带这些前缀）
 * 5. 多余空白与 -> 箭头噪音
 */

/** 剥掉行首的 emoji 前缀（如「🔍 搜索典籍…」->「搜索典籍…」） */
const EMOJI_PREFIX = /^[🔍💭📋📖✓✅❓\s]+/

/** 匹配所有需要整体剔除的标记块/残留串 */
const MARKER_PATTERNS: RegExp[] = [
  // 闭合标记块
  /\[PLAN\][\s\S]*?\[\/PLAN\]/gi,
  /\[CHECK\][\s\S]*?\[\/CHECK\]/gi,
  /\[THINK\][\s\S]*?\[\/THINK\]/gi,
  /\[ASK\][\s\S]*?\[\/ASK\]/gi,
  // 漏闭合残体：[PLAN] / [CHECK] / [THINK] / [ASK] 后到行尾或下个 [ 前
  /\[PLAN\][ \t]*[^\n\[]*/gi,
  /\[CHECK\][ \t]*[^\n\[]*/gi,
  /\[THINK\][ \t]*[^\n\[]*/gi,
  /\[ASK\][ \t]*[^\n\[]*/gi,
  // 单行标记
  /\[SEARCH:\s*[^\]]*\]/gi,
  /\[QUOTE:\s*[^\]]*\]/gi,
  // 工具结果回传串
  /\[工具结果[：:].*?\]/gi,
  // 裸 JSON 对象/数组块（反问 payload 残留）--保守起见只删以 { 或 [ 开头、
  // 含 prompt/options/label/note 等键的 JSON 片段
  /\{[\s\S]*?"(?:prompt|options|label|note|allowCustom)"[\s\S]*?\}/gi,
]

/**
 * 把含源码残留的文本清洗成纯自然语言。
 * 返回多段文字用换行连接，已去多余空行与首尾空白。
 */
export function cleanDisplayText(text: string): string {
  let s = text
  for (const re of MARKER_PATTERNS) {
    s = s.replace(re, '')
  }
  // 按行处理：剥 emoji 前缀、去纯符号行
  const lines = s
    .split('\n')
    .map((ln) => ln.replace(EMOJI_PREFIX, '').trim())
    .filter((ln) => ln.length > 0)
  return lines.join('\n').trim()
}

// ──────────────────────────────────────────────────────────────
// 流式增量清洗（轻量、保守，保证文字只增不减）
// ──────────────────────────────────────────────────────────────

/**
 * 仅删除"确定完整"的标记，绝不碰未闭合的标记块。
 *
 * 流式过程中对累积文本调用本函数：已闭合的 [PLAN]...[/PLAN] 等会被整体删掉，
 * 但 `[THINK]还没闭合` 这种半截标记会原样保留（不误删后面的正文）。
 * 等到闭合标签 `[/THINK]` 到达后，下一次调用才会把整块删掉。
 *
 * 这样保证：流式显示的文字只增不减，不会出现"打到一半被抹除"。
 * 完整清洗（含漏闭合兜底、JSON、emoji 前缀）留给存库时的 cleanDisplayText。
 *
 * 安全删除项：
 * - 已闭合标记块：[PLAN]...[/PLAN] [CHECK]...[/CHECK] [THINK]...[/THINK] [ASK]...[/ASK]
 * - 单行完整标记：[SEARCH: x] [QUOTE: x]
 * - 工具结果回传串：[工具结果：...]
 */
const SAFE_CLOSED_PATTERNS: RegExp[] = [
  /\[PLAN\][\s\S]*?\[\/PLAN\]/gi,
  /\[CHECK\][\s\S]*?\[\/CHECK\]/gi,
  /\[THINK\][\s\S]*?\[\/THINK\]/gi,
  /\[ASK\][\s\S]*?\[\/ASK\]/gi,
]
const SAFE_INLINE_PATTERNS: RegExp[] = [
  /\[SEARCH:\s*[^\]]*\]/gi,
  /\[QUOTE:\s*[^\]]*\]/gi,
  /\[工具结果[：:].*?\]/gi,
]

export function cleanStreamChunk(text: string): string {
  let s = text
  for (const re of SAFE_CLOSED_PATTERNS) {
    s = s.replace(re, '')
  }
  for (const re of SAFE_INLINE_PATTERNS) {
    s = s.replace(re, '')
  }
  return s.trim()
}
