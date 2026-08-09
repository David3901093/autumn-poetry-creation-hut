import { useState, useEffect, useRef } from 'react'
import { useEssayWorkStore } from '../../stores/essay-work'
import { useEssayConfigStore } from '../../stores/essay-config'
import { useAppSettingsStore } from '../../stores/app-settings'
import { loadStyles } from '../../lib/essay/generator'
import { db } from '../../lib/db/schema'
import type { EssayCategory } from '../../lib/types/essay'

interface Props {
  workId: number
  category: EssayCategory
}

/**
 * 散文工作区左侧栏 —— 设定项（全部可选，不强制）。
 * 形态/核心问题/主题/立场/项目设定词。
 */
export default function EssaySidebar({ workId, category }: Props) {
  const work = useEssayWorkStore((s) => s.current)
  const { config, load, save } = useEssayConfigStore()
  useEffect(() => {
    load(workId)
  }, [workId, load])

  // 同步加载所有形态，按大类过滤
  const allStyles = loadStyles()
  const applicableStyles = allStyles.filter((s) => !s.applicableTo || s.applicableTo.includes(category))

  // 查自定义类别名
  const [customCatName, setCustomCatName] = useState('')
  useEffect(() => {
    if (work?.customCategoryId) {
      db.customCategories.get(work.customCategoryId).then((cat) => {
        setCustomCatName(cat?.name ?? '')
      })
    } else {
      setCustomCatName('')
    }
  }, [work?.customCategoryId])

  // 本地草稿（避免每次输入都写库）
  const [draft, setDraft] = useState({
    styleId: '',
    coreQuestion: '',
    topic: '',
    stance: '',
    projectDirective: '',
    genMode: 'api' as 'api' | 'zcode',
  })
  const zcodeModeEnabled = useAppSettingsStore((s) => s.zcodeModeEnabled)
  useEffect(() => {
    if (config) {
      setDraft({
        styleId: work?.styleId ?? '',
        coreQuestion: config.coreQuestion ?? '',
        topic: config.topic ?? '',
        stance: config.stance ?? '',
        projectDirective: config.projectDirective ?? '',
        genMode: (config.genMode ?? 'api') as 'api' | 'zcode',
      })
    }
  }, [config, work?.styleId])

  // 输入时标记 dirty（顶栏能感知"有未保存改动"）
  const markDirty = useEssayWorkStore((s) => s.markDirty)

  // "更多设定"折叠
  const [moreOpen, setMoreOpen] = useState(false)

  // textarea 自适应高度
  const autoResize = (el: HTMLTextAreaElement | null) => {
    if (!el) return
    el.style.height = 'auto'
    el.style.height = Math.min(el.scrollHeight, 400) + 'px'
  }
  // 内容变化时自适应（用 ref 在渲染后触发）
  const coreRef = useRef<HTMLTextAreaElement | null>(null)
  const directiveRef = useRef<HTMLTextAreaElement | null>(null)
  useEffect(() => { autoResize(coreRef.current) }, [draft.coreQuestion])
  useEffect(() => { autoResize(directiveRef.current) }, [draft.projectDirective])
  // 折叠展开时也要触发（展开瞬间 ref 刚挂载）
  useEffect(() => { if (moreOpen) setTimeout(() => autoResize(directiveRef.current), 0) }, [moreOpen])

  // 失焦时保存
  const onBlur = () => {
    save(workId, {
      coreQuestion: draft.coreQuestion,
      topic: draft.topic,
      stance: draft.stance,
      projectDirective: draft.projectDirective,
    })
  }

  return (
    <div className="w-full h-full space-y-3 overflow-auto">
      <div className="sidebar-eye">
        <span className="sidebar-eye-dot" />
        <span className="sidebar-eye-text">设定</span>
        <span className="sidebar-eye-sub">SET · 可选</span>
      </div>

      {/* 小分类（自定义类别不显示下拉，因为类别自带提示词） */}
      {category !== 'custom' ? (
        <Field label="小分类">
          <select
            value={draft.styleId}
            onChange={(e) => { markDirty(); setDraft((d) => ({ ...d, styleId: e.target.value })) }}
            onBlur={() => { onBlur(); useEssayWorkStore.getState().updateMeta(workId, { styleId: draft.styleId }) }}
            className="w-full px-2 py-1.5 text-sm bg-bg-elevated border border-border rounded-lg text-text-primary"
          >
            <option value="">（请选择）</option>
            {applicableStyles.map((s) => (
              <option key={s.id} value={s.id} title={s.promptHint}>{s.name}</option>
            ))}
          </select>
        </Field>
      ) : (
        <Field label="自定义类别">
          <div className="px-2 py-1.5 text-sm bg-bg-elevated border border-border rounded-lg text-text-secondary">
            {customCatName || '未绑定（使用默认写作模式）'}
          </div>
        </Field>
      )}

      <Field label="核心问题" hint="贯穿全文的主轴">
        <textarea
          ref={coreRef}
          value={draft.coreQuestion}
          onChange={(e) => { markDirty(); setDraft((d) => ({ ...d, coreQuestion: e.target.value })); autoResize(e.target) }}
          onBlur={onBlur}
          rows={2}
          placeholder="如：舜是囚禁了尧，还是真禅让？"
          className="w-full px-2 py-1.5 text-sm bg-bg-elevated border border-border rounded-lg text-text-primary resize-none"
          style={{ minHeight: 60 }}
        />
      </Field>

      <Field label="主题">
        <input
          type="text"
          value={draft.topic}
          onChange={(e) => { markDirty(); setDraft((d) => ({ ...d, topic: e.target.value })) }}
          onBlur={onBlur}
          placeholder="一句话主题"
          className="w-full px-2 py-1.5 text-sm bg-bg-elevated border border-border rounded-lg text-text-primary"
        />
      </Field>

      {/* 更多设定（可折叠） */}
      <button
        onClick={() => setMoreOpen((v) => !v)}
        className="text-[10px] text-text-muted hover:text-text-secondary transition-colors w-full text-left"
      >
        {moreOpen ? '▾ 收起更多设定' : '▸ 更多设定（立场/设定词/模式）'}
      </button>

      {moreOpen && (
        <>
          <Field label="立场" hint="可选">
            <input
              type="text"
              value={draft.stance}
              onChange={(e) => { markDirty(); setDraft((d) => ({ ...d, stance: e.target.value })) }}
              onBlur={onBlur}
              placeholder="如：同情与批判并重"
              className="w-full px-2 py-1.5 text-sm bg-bg-elevated border border-border rounded-lg text-text-primary"
            />
          </Field>

          <Field label="项目设定词" hint="思辨聚焦点；从灵感大纲自动填入">
            <textarea
              ref={directiveRef}
              value={draft.projectDirective}
              onChange={(e) => { markDirty(); setDraft((d) => ({ ...d, projectDirective: e.target.value })); autoResize(e.target) }}
              onBlur={onBlur}
              rows={3}
              className="w-full px-2 py-1.5 text-sm bg-bg-elevated border border-border rounded-lg text-text-primary resize-none"
              style={{ minHeight: 80 }}
            />
          </Field>

          {/* 生成模式 */}
          <Field label="生成模式">
            <select
              value={draft.genMode as string}
              onChange={(e) => { markDirty(); const v = e.target.value as 'api' | 'zcode'; setDraft((d) => ({ ...d, genMode: v })); save(workId, { genMode: v }) }}
              className="w-full px-2 py-1.5 text-sm bg-bg-elevated border border-border rounded-lg text-text-primary"
            >
              <option value="api">API 模式（默认，直接生成）</option>
              {zcodeModeEnabled && <option value="zcode">ZCode 桥模式（需手动在 ZCode 中执行 /写，两个程序切换）</option>}
            </select>
          </Field>
        </>
      )}
    </div>
  )
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-xs text-text-secondary mb-1 font-medium">{label}</label>
      {children}
      {hint && <p className="text-[10px] text-text-muted mt-1">{hint}</p>}
    </div>
  )
}
