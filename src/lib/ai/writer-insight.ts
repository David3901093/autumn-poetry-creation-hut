/**
 * Phase 4C · 灵感提示面板（WriterInsightPanel）adapter
 *
 * 写作卡壳时，AI 基于当前文本 + 角色三维度 + 故事核心生成 3-5 条方向性建议。
 * 只提供"方向"（如"此处可描写人物内心矛盾"），不生成完整段落。
 */

import type { ChatMessage } from '../types'
import { usePromptStore } from '../../stores/prompt'
import { renderPrompt } from './prompt-engine'
import { useWorldviewStore } from '../../stores/worldview'
import { useCharacterStore } from '../../stores/character'
import { buildCodexContext } from './codex-context'
import { buildWorldRulesContext } from './world-rules-manifest'
import type { Character } from '../types'

// ── 类型 ────────────────────────────────────────────────────────────────

export interface InsightSuggestion {
  /** 建议方向标题 */
  title: string
  /** 建议详情 */
  description: string
  /** 关联维度：psychology / portrait / demeanor / environment / plot */
  dimension: 'psychology' | 'portrait' | 'demeanor' | 'environment' | 'plot'
  /** 优先级 */
  priority: 'high' | 'medium' | 'low'
}

// ── 构建 Prompt ─────────────────────────────────────────────────────────

function buildCharacterDimensionsContext(characters: Character[]): string {
  const mainChars = characters.filter(c => c.roleWeight === 'main' || c.roleWeight === 'secondary')
  if (mainChars.length === 0) return '（暂无角色三维度设定）'

  return mainChars.map(c => {
    const lines = [`【${c.name}】`]
    if (c.psychologicalProfile) lines.push(`  心理画像：${c.psychologicalProfile}`)
    if (c.portraitDetail) lines.push(`  肖像速写：${c.portraitDetail}`)
    if (c.demeanorDescription) lines.push(`  神态举止：${c.demeanorDescription}`)
    if (c.personality) lines.push(`  性格：${c.personality}`)
    if (c.motivation) lines.push(`  动机：${c.motivation}`)
    return lines.join('\n')
  }).join('\n\n')
}

export async function buildWriterInsightPrompt(
  projectId: number,
  projectName: string,
  /** 当前正在写的章节标题 */
  chapterTitle: string,
  /** 当前章节大纲 */
  chapterSummary: string,
  /** 用户已写的当前段落（尾部 1500 字） */
  currentText: string,
  /** 用户可选的卡壳描述 */
  userStuckNote?: string,
): Promise<ChatMessage[]> {
  const { worldview, storyCore } = useWorldviewStore.getState()
  const characters = useCharacterStore.getState().characters
  const codexCtx = await buildCodexContext(projectId, null)
  const worldRulesContext = await buildWorldRulesContext(projectId)

  const worldContextParts: string[] = []
  if (worldview?.summary) worldContextParts.push(worldview.summary)
  if (codexCtx) worldContextParts.push(codexCtx)
  if (worldRulesContext) worldContextParts.push(worldRulesContext)

  const storyCoreParts: string[] = []
  if (storyCore?.theme) storyCoreParts.push(`主题：${storyCore.theme}`)
  if (storyCore?.centralConflict) storyCoreParts.push(`核心冲突：${storyCore.centralConflict}`)
  if (storyCore?.plotPattern) storyCoreParts.push(`情节模式：${storyCore.plotPattern}`)

  const characterDims = buildCharacterDimensionsContext(characters)

  const tpl = usePromptStore.getState().getActive('insight.writer')
  const { messages } = renderPrompt(tpl, {
    projectName,
    chapterTitle: chapterTitle || '（无标题）',
    chapterSummary: chapterSummary || '（无大纲）',
    currentText: currentText.slice(-1500),
    worldContext: worldContextParts.join('\n\n') || '',
    storyCore: storyCoreParts.join('\n') || '',
    characterDimensions: characterDims,
    userStuckNote: userStuckNote || '',
  })

  return messages
}

// ── 解析输出 ─────────────────────────────────────────────────────────────

export function parseInsightOutput(output: string): InsightSuggestion[] {
  // 尝试从 JSON 代码块中提取
  const jsonMatch = output.match(/```(?:json)?\s*\n?([\s\S]*?)```/)
  const jsonStr = jsonMatch ? jsonMatch[1].trim() : output.trim()

  try {
    const parsed = JSON.parse(jsonStr)
    const arr = Array.isArray(parsed) ? parsed : (parsed.suggestions ?? parsed.insights ?? [])
    if (!Array.isArray(arr)) return []

    return arr
      .map((s: Record<string, unknown>) => ({
        title: String(s.title || s.direction || s.label || ''),
        description: String(s.description || s.detail || s.content || ''),
        dimension: (s.dimension as InsightSuggestion['dimension']) || 'plot',
        priority: (s.priority as InsightSuggestion['priority']) || 'medium',
      }))
      .filter(s => s.title)
      .slice(0, 5)
  } catch {
    return []
  }
}