/**
 * Phase 4C · 灵感提示面板（WriterInsightPanel）
 *
 * 写作卡壳时，AI 基于当前文本 + 角色三维度 + 故事核心生成 3-5 条方向性建议。
 * 只提供"方向"，不生成完整段落。
 */

import { useState, useCallback, useRef } from 'react'
import { Lightbulb, Sparkles, Loader2, AlertCircle, ArrowRight, ChevronDown, ChevronUp } from 'lucide-react'
import { useAIStream } from '../../hooks/useAIStream'
import { createAISessionKey } from '../../stores/ai-generation-session'
import { useChapterStore } from '../../stores/chapter'
import { useWorldviewStore } from '../../stores/worldview'
import { buildWriterInsightPrompt, parseInsightOutput, type InsightSuggestion } from '../../lib/ai/writer-insight'
import type { Project } from '../../lib/types'

const DIMENSION_LABELS: Record<InsightSuggestion['dimension'], string> = {
  psychology: '心理描写',
  portrait: '肖像/环境',
  demeanor: '神态/动作',
  environment: '环境氛围',
  plot: '情节推进',
}

const PRIORITY_COLORS: Record<InsightSuggestion['priority'], string> = {
  high: 'border-red-400/40 bg-red-500/5',
  medium: 'border-amber-400/40 bg-amber-500/5',
  low: 'border-green-400/40 bg-green-500/5',
}

const PRIORITY_BADGE: Record<InsightSuggestion['priority'], string> = {
  high: 'bg-red-400/20 text-red-300',
  medium: 'bg-amber-400/20 text-amber-300',
  low: 'bg-green-400/20 text-green-300',
}

interface Props {
  project: Project
}

export default function WriterInsightPanel({ project }: Props) {
  const projectId = project.id!
  const projectName = project.name || '作品'
  const currentChapter = useChapterStore(s => s.currentChapter)
  const worldview = useWorldviewStore(s => s.worldview)
  const ai = useAIStream(createAISessionKey(projectId, 'writer.insight'))

  const [stuckNote, setStuckNote] = useState('')
  const [suggestions, setSuggestions] = useState<InsightSuggestion[]>([])
  const [expandedIdx, setExpandedIdx] = useState<number | null>(null)
  const stuckRef = useRef<HTMLTextAreaElement>(null)

  const chapterTitle = currentChapter?.title || '（当前章节）'
  const chapterSummary = currentChapter?.summary || (worldview?.summary || '')
  const currentText = currentChapter?.content || ''

  const handleGenerate = useCallback(async () => {
    setSuggestions([])
    setExpandedIdx(null)
    try {
      const messages = await buildWriterInsightPrompt(
        projectId,
        projectName,
        chapterTitle,
        chapterSummary,
        currentText,
        stuckNote || undefined,
      )
      console.log('[WriterInsight] 开始生成灵感提示')
      const raw = await ai.start(messages, undefined, { category: 'insight.writer', projectId })
      const results = parseInsightOutput(raw)
      if (results.length > 0) {
        setSuggestions(results)
        console.log(`[WriterInsight] 获得 ${results.length} 条建议`)
      } else {
        console.warn('[WriterInsight] AI 返回空建议')
      }
    } catch (err) {
      console.error('[WriterInsight] 生成失败:', err)
    }
  }, [projectId, projectName, chapterTitle, chapterSummary, currentText, stuckNote, ai])

  const toggleExpand = (idx: number) => {
    setExpandedIdx(expandedIdx === idx ? null : idx)
  }

  return (
    <div className="h-full flex flex-col bg-bg-elevated/50 p-4 gap-4 overflow-y-auto">
      <div className="flex items-center gap-2 pb-2 border-b border-border/50">
        <Lightbulb className="w-5 h-5 text-amber-400" />
        <h2 className="text-lg font-semibold text-text-primary">灵感提示</h2>
        <span className="text-xs text-text-muted px-2 py-0.5 rounded-full bg-bg-base">
          卡壳时用
        </span>
      </div>

      <div className="bg-bg-base rounded-lg p-4 border border-border/50">
        <label className="text-sm text-text-muted block mb-2">
          描述你的卡壳点（可选）
        </label>
        <textarea
          ref={stuckRef}
          value={stuckNote}
          onChange={(e) => setStuckNote(e.target.value)}
          placeholder="例如：这里人物该说什么？场景切换太生硬。情绪不够真实。"
          className="w-full h-20 bg-bg-elevated border border-border/60 rounded-md px-3 py-2 text-sm text-text-primary resize-none focus:outline-none focus:ring-2 focus:ring-amber-400/30 focus:border-amber-400/50"
        />
        <div className="flex items-center gap-2 mt-3">
          <button
            onClick={handleGenerate}
            disabled={ai.isStreaming}
            className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-amber-500/80 to-orange-500/80 text-white text-sm font-medium rounded-md hover:from-amber-500 hover:to-orange-500 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {ai.isStreaming ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            {ai.isStreaming ? '思考中…' : '生成灵感提示'}
          </button>
          <span className="text-xs text-text-muted">
            基于当前章节 + 角色三维度 + 故事核心
          </span>
        </div>
      </div>

      {ai.error && (
        <div className="flex items-start gap-2 p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-sm text-red-300">
          <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
          <span>{ai.error}</span>
        </div>
      )}

      <div className="flex-1 flex flex-col gap-3">
        {suggestions.length === 0 && !ai.isStreaming && (
          <div className="flex-1 flex flex-col items-center justify-center gap-3 text-text-muted text-sm">
            <Lightbulb className="w-10 h-10 opacity-20" />
            <p>点击上方按钮，AI 将基于你的创作上下文</p>
            <p>生成 3-5 条方向性建议</p>
          </div>
        )}

        {suggestions.map((s, idx) => (
          <div
            key={idx}
            className={`rounded-lg border ${PRIORITY_COLORS[s.priority]} p-3 transition-all cursor-pointer hover:border-amber-400/60`}
            onClick={() => toggleExpand(idx)}
          >
            <div className="flex items-start gap-2">
              <ArrowRight className="w-4 h-4 text-amber-400 mt-0.5 flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-text-primary">
                    {s.title}
                  </span>
                  <span className={`text-xs px-1.5 py-0.5 rounded ${PRIORITY_BADGE[s.priority]}`}>
                    {s.priority === 'high' ? '高' : s.priority === 'medium' ? '中' : '低'}
                  </span>
                  <span className="text-xs text-text-muted px-1.5 py-0.5 rounded bg-bg-base">
                    {DIMENSION_LABELS[s.dimension]}
                  </span>
                </div>
                <p className="text-sm text-text-secondary mt-1 line-clamp-1">
                  {s.description}
                </p>
              </div>
              {expandedIdx === idx ? (
                <ChevronUp className="w-4 h-4 text-text-muted flex-shrink-0" />
              ) : (
                <ChevronDown className="w-4 h-4 text-text-muted flex-shrink-0" />
              )}
            </div>
            {expandedIdx === idx && (
              <div className="mt-3 pt-3 border-t border-border/30 text-sm text-text-secondary leading-relaxed">
                <p><strong className="text-text-primary">建议详情：</strong></p>
                <p className="mt-1">{s.description}</p>
                <p className="mt-2 text-xs text-text-muted">
                  维度：{DIMENSION_LABELS[s.dimension]} · 优先级：{s.priority === 'high' ? '高' : s.priority === 'medium' ? '中' : '低'}
                </p>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}