/**
 * 一致性矛盾检测 -- 轻量版(风险触发用)。
 *
 * 复用 review-adapter 的 5 维度(逻辑/人物/世界观/伏笔/节奏)和 ReviewIssue 结构,
 * 但更轻:只查"新文本 vs 已有项目设定"的矛盾点,不要 overallScore、不要总体建议,
 * severity 限 warning|critical。
 *
 * 用途:创作编辑器 generate/continue 后,非阻塞地跑一次,发现 critical 矛盾时提醒用户。
 * 这是"风险触发"--平时不打扰,检测到矛盾才主动冒出来。
 */
import type { ChatMessage } from '../types'
import type { ReviewIssue } from '../ai/adapters/review-adapter'

/** 矛盾检测结果:只保留 warning 及以上的 issues,不要评分和总体建议 */
export interface ConsistencyCheckResult {
  issues: ReviewIssue[]
}

/**
 * 构建矛盾检测的 prompt。
 * 比 buildReviewPrompt 更聚焦:只问"新文本与已有设定有没有冲突",不问节奏/可读性。
 */
export function buildConsistencyCheckPrompt(
  newText: string,
  chapterTitle: string,
  projectContext: string,
): ChatMessage[] {
  const systemPrompt = `你是一位严谨的连贯性编辑。请检查"新写的正文"与"已有的项目设定"之间是否存在矛盾或冲突。

只关注【矛盾/冲突】,不关注文笔、节奏、可读性。检查维度：

1. **逻辑一致性**（logic）：新文本里的位置移动、时间线、因果关系是否与已有正文/设定冲突
2. **人物行为一致性**（character）：人物性格、动机、关系是否与已有设定矛盾
3. **世界观一致性**（worldview）：是否违反已设定的世界规则
4. **伏笔衔接**（foreshadow）：本章涉及的伏笔是否与已有状态冲突

输出严格 JSON，不要加 markdown 代码块：
{
  "issues": [
    {
      "dimension": "logic|character|worldview|foreshadow",
      "severity": "warning|critical",
      "description": "矛盾点描述",
      "quote": "新文本里的相关片段（可选，最多30字）",
      "suggestion": "如何解决这个矛盾"
    }
  ]
}

重要：只报告 warning 和 critical 级别的矛盾。没有矛盾就返回 {"issues": []}。
- critical：硬伤,直接违反已有设定(如人物A已死亡却再次出场、地点与设定矛盾)
- warning：潜在冲突,需要作者确认(如时间线模糊、人物行为偏离但可解释)`

  const parts: string[] = [
    `【章节标题】${chapterTitle}`,
    `【新写的正文】\n${newText.slice(0, 4000)}`,
  ]
  if (projectContext) {
    parts.push(`【已有项目设定(人物/世界观/伏笔/前文等)】\n${projectContext.slice(0, 3000)}`)
  }

  return [
    { role: 'system', content: systemPrompt },
    { role: 'user', content: parts.join('\n\n') + '\n\n请检查矛盾：' },
  ]
}

/**
 * 解析矛盾检测结果。
 * 容错:JSON 解析失败或字段缺失时返回空 issues(不阻断流程)。
 */
export function parseConsistencyCheckResult(raw: string): ConsistencyCheckResult {
  const trimmed = raw.trim()
  let jsonStr = trimmed

  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/)
  if (fenceMatch) jsonStr = fenceMatch[1].trim()

  const objStart = jsonStr.indexOf('{')
  const objEnd = jsonStr.lastIndexOf('}')
  if (objStart === -1 || objEnd === -1) return { issues: [] }

  try {
    const parsed = JSON.parse(jsonStr.slice(objStart, objEnd + 1))
    const rawIssues = Array.isArray(parsed.issues) ? parsed.issues : []
    // 只保留 warning/critical,过滤掉 info 和非法项
    const issues: ReviewIssue[] = rawIssues
      .filter((i: unknown): i is Record<string, unknown> => !!i && typeof i === 'object')
      .filter((i: Record<string, unknown>) => i.severity === 'warning' || i.severity === 'critical')
      .map((i: Record<string, unknown>) => ({
        dimension: (typeof i.dimension === 'string' ? i.dimension : 'logic') as ReviewIssue['dimension'],
        severity: i.severity as 'warning' | 'critical',
        description: typeof i.description === 'string' ? i.description : '',
        quote: typeof i.quote === 'string' ? i.quote : undefined,
        suggestion: typeof i.suggestion === 'string' ? i.suggestion : '',
      }))
    return { issues }
  } catch {
    return { issues: [] }
  }
}

/** 是否有需要提醒用户的 critical 矛盾 */
export function hasCriticalIssue(result: ConsistencyCheckResult): boolean {
  return result.issues.some((i) => i.severity === 'critical')
}
