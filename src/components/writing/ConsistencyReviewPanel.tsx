/**
 * Phase 4C · 三位一致性审查面板（ConsistencyReviewPanel）
 *
 * 对当前章节进行三个维度的自动审查：
 * - 人物一致性：行为/语言/心理 vs. 心理画像 + 性格 + 背景
 * - 环境一致性：场景描写/时空/细节 vs. 环境设定
 * - 情节一致性：因果/时间线/伏笔 vs. 大纲 + 故事线
 */

import { useState, useCallback } from 'react'
import { ShieldCheck, Loader2, AlertCircle, Star, ChevronDown, ChevronUp, MessageSquare } from 'lucide-react'
import { useAIStream } from '../../hooks/useAIStream'
import { createAISessionKey } from '../../stores/ai-generation-session'
import { useChapterStore } from '../../stores/chapter'
import {
  buildConsistencyReviewPrompt,
  parseConsistencyReport,
  type ConsistencyReport,
  type ConsistencyIssue,
  type ReviewDimension,
  type ReviewSeverity,
} from '../../lib/ai/consistency-review'
import type { Project } from '../../lib/types'

const DIMENSION_META: Record<ReviewDimension, { label: string; icon: string; color: string }> = {
  character: { label: '人物一致性', icon: '👤', color: 'text-purple-400' },
  environment: { label: '环境一致性', icon: '🏞️', color: 'text-emerald-400' },
  plot: { label: '情节一致性', icon: '📖', color: 'text-blue-400' },
}

const SEVERITY_META: Record<ReviewSeverity, { label: string; color: string; bg: string }> = {
  critical: { label: '严重', color: 'text-red-400', bg: 'bg-red-500/10 border-red-500/30' },
  warning: { label: '警告', color: 'text-amber-400', bg: 'bg-amber-500/10 border-amber-500/30' },
  info: { label: '提示', color: 'text-blue-400', bg: 'bg-blue-500/10 border-blue-500/30' },
}

const SCORE_COLOR = (score: number): string => {
  if (score >= 80) return 'text-emerald-400'
  if (score >= 60) return 'text-amber-400'
  return 'text-red-400'
}

interface Props {
  project: Project
}

export default function ConsistencyReviewPanel({ project }: Props) {
  const projectId = project.id!
  const currentChapter = useChapterStore(s => s.currentChapter)
  const ai = useAIStream(createAISessionKey(projectId, 'consistency.review', currentChapter?.id))

  const [report, setReport] = useState<ConsistencyReport | null>(null)
  const [expandedDim, setExpandedDim] = useState<ReviewDimension | null>(null)
  const [expandedIssue, setExpandedIssue] = useState<string | null>(null)

  const chapterTitle = currentChapter?.title || '（当前章节）'
  const chapterContent = currentChapter?.content || ''

  const handleReview = useCallback(async () => {
    if (!chapterContent) return
    setReport(null)
    setExpandedDim(null)
    setExpandedIssue(null)
    try {
      const messages = await buildConsistencyReviewPrompt(projectId, chapterTitle, chapterContent)
      console.log('[ConsistencyReview] 开始一致性审查:', chapterTitle)
      const raw = await ai.start(messages, undefined, { category: 'review.consistency', projectId })
      const result = parseConsistencyReport(raw)
      if (result) {
        setReport(result)
        console.log(`[ConsistencyReview] 审查完成，总分 ${result.score}`)
      } else {
        console.warn('[ConsistencyReview] 无法解析 AI 输出')
      }
    } catch (err) {
      console.error('[ConsistencyReview] 审查失败:', err)
    }
  }, [projectId, chapterTitle, chapterContent, ai])

  const toggleDim = (dim: ReviewDimension) => {
    setExpandedDim(expandedDim === dim ? null : dim)
  }

  const toggleIssue = (key: string) => {
    setExpandedIssue(expandedIssue === key ? null : key)
  }

  const issueCount = report
    ? Object.values(report.dimensions).reduce((sum, d) => sum + d.issues.length, 0)
    : 0

  return (
    <div className="h-full flex flex-col bg-bg-elevated/50 p-4 gap-4 overflow-y-auto">
      <div className="flex items-center gap-2 pb-2 border-b border-border/50">
        <ShieldCheck className="w-5 h-5 text-emerald-400" />
        <h2 className="text-lg font-semibold text-text-primary">三位一致性审查</h2>
        <span className="text-xs text-text-muted px-2 py-0.5 rounded-full bg-bg-base">
          人物 · 环境 · 情节
        </span>
      </div>

      <div className="bg-bg-base rounded-lg p-4 border border-border/50">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-text-muted">
              审查当前章节：
            </p>
            <p className="text-sm font-medium text-text-primary mt-1">
              {chapterTitle}
            </p>
          </div>
          <button
            onClick={handleReview}
            disabled={ai.isStreaming || !chapterContent}
            className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-emerald-500/80 to-teal-500/80 text-white text-sm font-medium rounded-md hover:from-emerald-500 hover:to-teal-500 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {ai.isStreaming ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <ShieldCheck className="w-4 h-4" />
            )}
            {ai.isStreaming ? '审查中…' : '开始审查'}
          </button>
        </div>
      </div>

      {ai.error && (
        <div className="flex items-start gap-2 p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-sm text-red-300">
          <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
          <span>{ai.error}</span>
        </div>
      )}

      {!report && !ai.isStreaming && (
        <div className="flex-1 flex flex-col items-center justify-center gap-3 text-text-muted text-sm">
          <ShieldCheck className="w-10 h-10 opacity-20" />
          <p>点击上方按钮，AI 将从三个维度</p>
          <p>审查当前章节的一致性</p>
        </div>
      )}

      {report && (
        <>
          <div className="grid grid-cols-3 gap-3">
            <ScoreCard
              label={DIMENSION_META.character.label}
              icon={DIMENSION_META.character.icon}
              score={report.dimensions.character.score}
              color={DIMENSION_META.character.color}
              onClick={() => toggleDim('character')}
              expanded={expandedDim === 'character'}
            />
            <ScoreCard
              label={DIMENSION_META.environment.label}
              icon={DIMENSION_META.environment.icon}
              score={report.dimensions.environment.score}
              color={DIMENSION_META.environment.color}
              onClick={() => toggleDim('environment')}
              expanded={expandedDim === 'environment'}
            />
            <ScoreCard
              label={DIMENSION_META.plot.label}
              icon={DIMENSION_META.plot.icon}
              score={report.dimensions.plot.score}
              color={DIMENSION_META.plot.color}
              onClick={() => toggleDim('plot')}
              expanded={expandedDim === 'plot'}
            />
          </div>

          <div className="flex items-center justify-between bg-bg-base rounded-lg p-3 border border-border/50">
            <span className="text-sm text-text-muted">总体评分</span>
            <div className="flex items-center gap-3">
              <span className={`text-2xl font-bold ${SCORE_COLOR(report.score)}`}>
                {report.score}
              </span>
              <span className="text-xs text-text-muted">/ 100</span>
              <span className="text-sm text-text-secondary ml-4">{report.summary}</span>
            </div>
          </div>

          <div className="text-xs text-text-muted mb-1">
            共发现 <span className="font-medium text-text-primary">{issueCount}</span> 个问题
          </div>

          {(Object.entries(report.dimensions) as [ReviewDimension, { score: number; issues: ConsistencyIssue[] }][])
            .filter(([, d]) => d.issues.length > 0)
            .map(([dim, data]) => (
              <div key={dim} className="bg-bg-base rounded-lg border border-border/50 overflow-hidden">
                <button
                  onClick={() => toggleDim(dim)}
                  className="w-full flex items-center justify-between p-3 hover:bg-bg-elevated/50 transition-colors"
                >
                  <div className="flex items-center gap-2">
                    <span>{DIMENSION_META[dim].icon}</span>
                    <span className="text-sm font-medium text-text-primary">
                      {DIMENSION_META[dim].label}
                    </span>
                    <span className={`text-xs px-1.5 py-0.5 rounded bg-bg-base ${DIMENSION_META[dim].color}`}>
                      {data.issues.length} 项
                    </span>
                  </div>
                  {expandedDim === dim ? (
                    <ChevronUp className="w-4 h-4 text-text-muted" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-text-muted" />
                  )}
                </button>
                {expandedDim === dim && (
                  <div className="border-t border-border/30 px-3 pb-3 space-y-2">
                    {data.issues.map((issue, i) => (
                      <IssueCard
                        key={`${dim}-${i}`}
                        issue={issue}
                        dim={dim}
                        expanded={expandedIssue === `${dim}-${i}`}
                        onToggle={() => toggleIssue(`${dim}-${i}`)}
                      />
                    ))}
                  </div>
                )}
              </div>
            ))}
        </>
      )}
    </div>
  )
}

// ── 子组件 ────────────────────────────────────────────────────────────────

function ScoreCard({
  label, icon, score, color: _color, onClick, expanded,
}: {
  label: string
  icon: string
  score: number
  color: string
  onClick: () => void
  expanded: boolean
}) {
  return (
    <button
      onClick={onClick}
      className={`flex flex-col items-center gap-1 p-3 bg-bg-base rounded-lg border transition-all ${expanded ? 'border-emerald-400/50 bg-emerald-500/5' : 'border-border/50 hover:border-border'}`}
    >
      <span className="text-lg">{icon}</span>
      <span className="text-xs text-text-muted">{label}</span>
      <span className={`text-xl font-bold ${SCORE_COLOR(score)}`}>{score}</span>
      <span className="text-xs text-text-muted">/ 100</span>
    </button>
  )
}

function IssueCard({
  issue, dim: _dim, expanded, onToggle,
}: {
  issue: ConsistencyIssue
  dim: ReviewDimension
  expanded: boolean
  onToggle: () => void
}) {
  const sev = SEVERITY_META[issue.severity]
  return (
    <div className={`rounded-md border ${sev.bg} p-2.5`}>
      <button
        onClick={onToggle}
        className="w-full flex items-start gap-2"
      >
        <Star className={`w-3.5 h-3.5 mt-0.5 flex-shrink-0 ${sev.color}`} />
        <div className="flex-1 min-w-0 text-left">
          <div className="flex items-center gap-2">
            <span className="text-sm text-text-primary">{issue.description}</span>
            <span className={`text-xs px-1.5 py-0.5 rounded ${sev.color} bg-bg-base`}>
              {sev.label}
            </span>
          </div>
        </div>
        {expanded ? (
          <ChevronUp className="w-3.5 h-3.5 text-text-muted flex-shrink-0 mt-0.5" />
        ) : (
          <ChevronDown className="w-3.5 h-3.5 text-text-muted flex-shrink-0 mt-0.5" />
        )}
      </button>
      {expanded && (
        <div className="mt-2 pt-2 border-t border-border/20 space-y-2 text-xs text-text-secondary">
          {issue.quote && (
            <div className="bg-bg-base rounded p-2 flex gap-2">
              <MessageSquare className="w-3.5 h-3.5 text-text-muted flex-shrink-0 mt-0.5" />
              <span className="italic">{issue.quote}</span>
            </div>
          )}
          <div className="flex gap-2">
            <span className="text-text-muted flex-shrink-0">建议：</span>
            <span>{issue.suggestion}</span>
          </div>
          {issue.entity && (
            <div className="flex gap-2">
              <span className="text-text-muted flex-shrink-0">关联：</span>
              <span>{issue.entity}</span>
            </div>
          )}
        </div>
      )}
    </div>
  )
}