import { useState, useEffect, useMemo, useRef } from 'react'
import { Sparkles, Brain, Loader2, Check, AlertCircle, Power, Info } from 'lucide-react'
import { useChapterStore } from '../../stores/chapter'
import { useUserStyleStore } from '../../stores/user-style'
import { useAIConfigStore } from '../../stores/ai-config'
import { buildStyleLearnPrompt } from '../../lib/ai/adapters/style-adapter'
import { chat } from '../../lib/ai/client'
import type { Project, Chapter, ChapterStatus } from '../../lib/types'

interface Props {
  project: Project
}

/** 可作为文风语料的章节状态:用户亲手打磨过的 */
const CORPUS_STATUSES: ChapterStatus[] = ['revised', 'polished', 'final']
const STATUS_LABEL: Record<string, string> = { revised: '已修改', polished: '已润色', final: '定稿' }
/** 每章取样上限(控 token) */
const PER_CHAPTER_CHARS = 3000
/** 总取样硬上限(约 5000–8000 汉字,避免超长 prompt 浪费 token 且模型遗忘早期样本) */
const MAX_TOTAL_CHARS = 8000
/** 候选章节过多时,最多取近 12 章作为默认选中(兼顾近期权重与 token 预算) */
const DEFAULT_MAX_SELECTED = 12

export default function StyleLearningPanel({ project }: Props) {
  const { chapters, loadAll } = useChapterStore()
  const { profile, loadProfile, saveProfile, updateProfileText, setEnabled } = useUserStyleStore()
  const aiConfig = useAIConfigStore(s => s.config)

  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set())
  const [running, setRunning] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const [userHint, setUserHint] = useState('')
  const [elapsed, setElapsed] = useState(0)
  const taRef = useRef<HTMLTextAreaElement>(null)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  useEffect(() => { loadAll(project.id!); loadProfile(project.id!) }, [project.id, loadAll, loadProfile])
  useEffect(() => { setDraft(profile?.profile || '') }, [profile?.profile])

  // 候选语料章节(已修改/已润色/定稿 + 有正文)
  // 按 order 升序排列,最近的章节排在最后(权重最高)
  const candidates = useMemo(
    () => chapters
      .filter(c => CORPUS_STATUSES.includes(c.status) && (c.content?.trim().length ?? 0) > 0)
      .sort((a, b) => a.order - b.order),
    [chapters],
  )

  // 默认选中:候选超过 12 章时只选最近的 12 章(近期写作最能代表当前文风)
  useEffect(() => {
    if (candidates.length === 0) {
      setSelectedIds(new Set())
      return
    }
    const ids = candidates.length <= DEFAULT_MAX_SELECTED
      ? candidates.map(c => c.id!)
      : candidates.slice(-DEFAULT_MAX_SELECTED).map(c => c.id!)
    setSelectedIds(new Set(ids))
  }, [candidates])

  const selected = candidates.filter(c => selectedIds.has(c.id!))
  const sampleWords = selected.reduce((s, c) => s + (c.wordCount || c.content.length), 0)

  const toggle = (id: number) => {
    setSelectedIds(prev => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }

  // 全选 / 全不选
  const selectAll = () => setSelectedIds(new Set(candidates.map(c => c.id!)))
  const selectRecent = () => {
    if (candidates.length === 0) return
    setSelectedIds(new Set(candidates.slice(-DEFAULT_MAX_SELECTED).map(c => c.id!)))
  }

  const buildSamples = (chs: Chapter[]): { samples: string; actualChars: number } => {
    let used = 0
    const parts: string[] = []
    for (let i = 0; i < chs.length; i++) {
      const c = chs[i]
      const body = c.content.trim()
      const remaining = MAX_TOTAL_CHARS - used
      if (remaining <= 0) break
      const take = Math.min(body.length, PER_CHAPTER_CHARS, remaining)
      if (take <= 0) break
      const slice = body.slice(0, take)
      const more = body.length > take ? '\n（……本章节选,后略）' : ''
      parts.push(`【样本 ${i + 1}·${c.title}】\n${slice}${more}`)
      used += take
      if (used >= MAX_TOTAL_CHARS) break
    }
    return { samples: parts.join('\n\n────────\n\n'), actualChars: used }
  }

  const handleLearn = async () => {
    if (selected.length === 0) return
    if (!aiConfig.apiKey && !['ollama', 'custom'].includes(aiConfig.provider)) {
      setError('未配置 API Key,请先到「设置」填好模型与密钥。')
      return
    }
    setRunning(true)
    setError(null)
    setElapsed(0)
    const start = Date.now()
    timerRef.current = setInterval(() => {
      setElapsed(Math.floor((Date.now() - start) / 1000))
    }, 1000)
    try {
      const { samples, actualChars } = buildSamples(selected)
      const messages = buildStyleLearnPrompt(samples, selected.length, actualChars, userHint || undefined)
      const out = await chat(messages, aiConfig, { category: 'style.learn', projectId: project.id! })
      const text = out.trim()
      if (!text) { setError('AI 未返回内容,请重试。'); return }
      await saveProfile(project.id!, {
        profile: text,
        sourceChapterIds: selected.map(c => c.id!),
        sampleCount: selected.length,
        sampleWords: actualChars,
      })
      setElapsed(Math.floor((Date.now() - start) / 1000))
    } catch (e) {
      console.error('[StyleLearning] 学习失败:', e)
      setError(e instanceof Error ? e.message : '学习失败,请重试。')
    } finally {
      setRunning(false)
      if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null }
    }
  }

  const elapsedStr = elapsed > 0 ? `（已用时 ${elapsed} 秒）` : ''

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-3xl mx-auto p-5 space-y-5">
        {/* 标题 */}
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold text-text-primary">
            <Brain className="w-5 h-5 text-accent" /> 文风学习
          </h2>
          <p className="text-xs text-text-muted mt-1">
            让 AI 阅读你已打磨过的章节,总结出你的个人文风画像。开启后,后续章节生成会自动贴合你的笔触。
          </p>
        </div>

        {/* 语料选择 */}
        <div className="bg-bg-surface border border-border rounded-lg p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-text-primary">学习语料</span>
            <span className="text-xs text-text-muted">
              已选 {selected.length} 章 · 约 {sampleWords.toLocaleString()} 字（实际取样上限 {MAX_TOTAL_CHARS.toLocaleString()} 字）
            </span>
          </div>

          {candidates.length === 0 ? (
            <div className="flex items-start gap-2 text-xs text-text-muted bg-bg-base rounded p-3">
              <AlertCircle className="w-4 h-4 text-warning shrink-0 mt-0.5" />
              <span>
                暂无可学习的章节。请先写几章正文,并把它们的状态设为「已修改 / 已润色 / 定稿」
                (这些是你亲手打磨过的内容,最能代表你的文风),再回来学习。
              </span>
            </div>
          ) : (
            <>
              <div className="space-y-1 max-h-56 overflow-y-auto">
                {candidates.map(c => (
                  <label key={c.id} className="flex items-center gap-2 px-2 py-1.5 rounded hover:bg-bg-base cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selectedIds.has(c.id!)}
                      onChange={() => toggle(c.id!)}
                      className="accent-accent"
                    />
                    <span className="text-sm text-text-primary flex-1 truncate">{c.title}</span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-accent/10 text-accent shrink-0">
                      {STATUS_LABEL[c.status] || c.status}
                    </span>
                    <span className="text-[10px] text-text-muted shrink-0">{(c.wordCount || c.content.length).toLocaleString()} 字</span>
                  </label>
                ))}
              </div>

              {candidates.length > DEFAULT_MAX_SELECTED && (
                <div className="flex items-center gap-2 text-[11px] text-text-muted">
                  <button onClick={selectAll} className="underline hover:text-accent">全选({candidates.length})</button>
                  <span>·</span>
                  <button onClick={selectRecent} className="underline hover:text-accent">仅最近 {DEFAULT_MAX_SELECTED} 章</button>
                  <Info className="w-3 h-3 ml-1" />
                  <span>近期写作更能代表当前文风,总取样不超过 {MAX_TOTAL_CHARS.toLocaleString()} 字</span>
                </div>
              )}
            </>
          )}

          {/* 用户补充说明 */}
          <div className="space-y-1.5">
            <label className="text-xs text-text-secondary flex items-center gap-1">
              <span>补充说明</span>
              <span className="text-text-muted">(可选)告诉 AI 你的写作背景或偏好,它会在画像中优先体现</span>
            </label>
            <textarea
              value={userHint}
              onChange={e => setUserHint(e.target.value)}
              rows={3}
              placeholder="例如:我是一名中学语文教师,同时自学编程;喜欢古典诗词;写作风格偏抒情散文,常在个人经历与文学感悟之间切换……"
              className="w-full px-3 py-2 bg-bg-base border border-border rounded text-xs text-text-secondary leading-relaxed resize-y focus:outline-none focus:border-accent"
            />
          </div>

          <button
            onClick={handleLearn}
            disabled={running || selected.length === 0}
            className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-accent text-white rounded-md text-sm font-medium hover:bg-accent-hover disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {running
              ? <><Loader2 className="w-4 h-4 animate-spin" /> 正在学习你的文风…{elapsedStr}</>
              : <><Sparkles className="w-4 h-4" /> {profile ? '重新学习我的文风' : '一键学习我的文风'}</>}
          </button>

          {error && (
            <div className="flex items-start gap-2 text-xs text-error bg-error/10 rounded p-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" /> <span>{error}</span>
            </div>
          )}
        </div>

        {/* 画像展示 + 开关 */}
        {profile && (
          <div className="bg-bg-surface border border-border rounded-lg p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-sm font-medium text-text-primary">
                <Check className="w-4 h-4 text-success" /> 我的文风画像
              </span>
              <button
                onClick={() => setEnabled(!profile.enabled)}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                  profile.enabled ? 'bg-success/15 text-success' : 'bg-text-muted/15 text-text-muted'
                }`}
                title={profile.enabled ? '已开启:生成时注入文风' : '已关闭:生成时不注入'}
              >
                <Power className="w-3.5 h-3.5" /> {profile.enabled ? '注入中' : '已关闭'}
              </button>
            </div>

            <p className="text-[11px] text-text-muted">
              画像基于 {profile.sampleCount} 章、约 {profile.sampleWords.toLocaleString()} 字学习而成。
              下方可手动修改,失焦自动保存。
            </p>

            <textarea
              ref={taRef}
              value={draft}
              onChange={e => setDraft(e.target.value)}
              onBlur={() => { if (draft !== (profile.profile || '')) updateProfileText(draft) }}
              rows={16}
              placeholder="文风画像(可手动编辑,失焦自动保存)"
              className="w-full px-3 py-2 bg-bg-base border border-border rounded text-sm text-text-secondary leading-relaxed resize-y focus:outline-none focus:border-accent font-mono"
            />
          </div>
        )}
      </div>
    </div>
  )
}