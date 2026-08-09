/**
 * Phase 4C · 三位一致性审查面板（ConsistencyReviewPanel）adapter
 *
 * 三个审查维度：
 * - 人物一致性：行为/语言/心理 vs. 心理画像 + 性格 + 背景
 * - 环境一致性：场景描写/时空/细节 vs. 环境设定
 * - 情节一致性：因果/时间线/伏笔 vs. 大纲 + 故事线
 */

import type { ChatMessage } from '../types'
import { usePromptStore } from '../../stores/prompt'
import { renderPrompt } from './prompt-engine'
import { useWorldviewStore } from '../../stores/worldview'
import { useCharacterStore } from '../../stores/character'
import { useOutlineStore } from '../../stores/outline'
import { useForeshadowStore } from '../../stores/foreshadow'
import { useStoryArcStore } from '../../stores/story-arc'
import { buildCodexContext } from './codex-context'
import { buildWorldRulesContext } from './world-rules-manifest'
import type { Character } from '../types'

// ── 类型 ────────────────────────────────────────────────────────────────

export type ReviewDimension = 'character' | 'environment' | 'plot'
export type ReviewSeverity = 'critical' | 'warning' | 'info'

export interface ConsistencyIssue {
  /** 审查维度 */
  dimension: ReviewDimension
  /** 严重程度 */
  severity: ReviewSeverity
  /** 问题描述 */
  description: string
  /** 涉及原文引用 */
  quote?: string
  /** 修订建议 */
  suggestion: string
  /** 关联角色/元素（可选） */
  entity?: string
}

export interface ConsistencyReport {
  summary: string
  score: number          // 0-100
  dimensions: {
    character: { score: number; issues: ConsistencyIssue[] }
    environment: { score: number; issues: ConsistencyIssue[] }
    plot: { score: number; issues: ConsistencyIssue[] }
  }
}

// ── 构建上下文 ───────────────────────────────────────────────────────────

function buildCharacterDimensionsContext(characters: Character[]): string {
  return characters
    .filter(c => c.roleWeight === 'main' || c.roleWeight === 'secondary')
    .map(c => {
      const lines = [`【${c.name}】`]
      if (c.psychologicalProfile) lines.push(`  心理画像：${c.psychologicalProfile}`)
      if (c.portraitDetail) lines.push(`  肖像速写：${c.portraitDetail}`)
      if (c.demeanorDescription) lines.push(`  神态举止：${c.demeanorDescription}`)
      if (c.personality) lines.push(`  性格：${c.personality}`)
      if (c.background) lines.push(`  背景：${c.background}`)
      if (c.motivation) lines.push(`  动机：${c.motivation}`)
      return lines.join('\n')
    })
    .join('\n\n')
}

function buildOutlineContext(): string {
  const nodes = useOutlineStore.getState().nodes
  const topLevel = nodes.filter(n => n.parentId === null).sort((a, b) => a.order - b.order)
  if (topLevel.length === 0) return ''

  const lines: string[] = []
  for (const vol of topLevel) {
    lines.push(`卷：${vol.title}${vol.summary ? ` — ${vol.summary.slice(0, 100)}` : ''}`)
    const children = nodes.filter(n => n.parentId === vol.id).sort((a, b) => a.order - b.order)
    for (const ch of children.slice(0, 8)) {
      lines.push(`  - ${ch.title}${ch.summary ? `：${ch.summary.slice(0, 60)}` : ''}`)
    }
    if (children.length > 8) lines.push(`  - ... 共 ${children.length} 章`)
  }
  return lines.join('\n')
}

function buildForeshadowContext(): string {
  const foreshadows = useForeshadowStore.getState().foreshadows
  const open = foreshadows.filter(f => f.status !== 'resolved' && f.status !== 'planned')
  if (open.length === 0) return ''

  return open.map(f => `- ${f.name}（${f.type}）：${(f.description || '').slice(0, 80)}`).join('\n')
}

function buildStoryArcContext(): string {
  const arcs = useStoryArcStore.getState().arcs
  if (arcs.length === 0) return ''
  return arcs.map(a => `- ${a.name}（${a.type}）：${(a.description || '').slice(0, 100)}`).join('\n')
}

// ── 构建 Prompt ─────────────────────────────────────────────────────────

export async function buildConsistencyReviewPrompt(
  projectId: number,
  chapterTitle: string,
  chapterContent: string,
): Promise<ChatMessage[]> {
  const { worldview } = useWorldviewStore.getState()
  const characters = useCharacterStore.getState().characters
  const codexCtx = await buildCodexContext(projectId, null)
  const worldRulesContext = await buildWorldRulesContext(projectId)

  const worldContextParts: string[] = []
  if (worldview?.summary) worldContextParts.push(worldview.summary)
  if (codexCtx) worldContextParts.push(codexCtx)
  if (worldRulesContext) worldContextParts.push(worldRulesContext)

  const outlineContext = buildOutlineContext()
  const foreshadowContext = buildForeshadowContext()
  const arcContext = buildStoryArcContext()
  const characterDims = buildCharacterDimensionsContext(characters)

  const tpl = usePromptStore.getState().getActive('review.consistency')
  const { messages } = renderPrompt(tpl, {
    chapterTitle: chapterTitle || '（无标题）',
    chapterContent: chapterContent.slice(-4000),
    worldContext: worldContextParts.join('\n\n') || '',
    characterDimensions: characterDims || '（暂无角色三维度设定）',
    outlineContext: outlineContext || '（暂无大纲）',
    foreshadowContext: foreshadowContext || '（暂无伏笔）',
    arcContext: arcContext || '（暂无故事线）',
  })

  return messages
}

// ── 解析输出 ─────────────────────────────────────────────────────────────

export function parseConsistencyReport(output: string): ConsistencyReport | null {
  const jsonMatch = output.match(/```(?:json)?\s*\n?([\s\S]*?)```/)
  const jsonStr = jsonMatch ? jsonMatch[1].trim() : output.trim()

  try {
    const parsed = JSON.parse(jsonStr)
    if (!parsed || typeof parsed !== 'object') return null

    const report: ConsistencyReport = {
      summary: String(parsed.summary || ''),
      score: Number(parsed.score) || 0,
      dimensions: {
        character: {
          score: Number(parsed.dimensions?.character?.score ?? 0),
          issues: (parsed.dimensions?.character?.issues ?? []).map((i: Record<string, unknown>) => ({
            dimension: 'character',
            severity: (i.severity as ReviewSeverity) || 'info',
            description: String(i.description || ''),
            quote: String(i.quote || ''),
            suggestion: String(i.suggestion || ''),
            entity: String(i.entity || ''),
          })),
        },
        environment: {
          score: Number(parsed.dimensions?.environment?.score ?? 0),
          issues: (parsed.dimensions?.environment?.issues ?? []).map((i: Record<string, unknown>) => ({
            dimension: 'environment',
            severity: (i.severity as ReviewSeverity) || 'info',
            description: String(i.description || ''),
            quote: String(i.quote || ''),
            suggestion: String(i.suggestion || ''),
            entity: String(i.entity || ''),
          })),
        },
        plot: {
          score: Number(parsed.dimensions?.plot?.score ?? 0),
          issues: (parsed.dimensions?.plot?.issues ?? []).map((i: Record<string, unknown>) => ({
            dimension: 'plot',
            severity: (i.severity as ReviewSeverity) || 'info',
            description: String(i.description || ''),
            quote: String(i.quote || ''),
            suggestion: String(i.suggestion || ''),
            entity: String(i.entity || ''),
          })),
        },
      },
    }
    return report
  } catch {
    return null
  }
}