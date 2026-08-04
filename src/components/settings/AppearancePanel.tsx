import { useEffect } from 'react'
import {
  useAppearanceStore,
  applyAppearance,
  FONT_OPTIONS, FONT_SIZE_OPTIONS, LINE_HEIGHT_OPTIONS, READING_WIDTH_OPTIONS,
} from '../../stores/appearance'
import { useAppSettingsStore, DEFAULT_DIALECTIC_PRINCIPLES } from '../../stores/app-settings'

/**
 * 外观设置面板：字体 / 字号 / 行高 / 阅读宽度。
 * 所有改动通过 applyAppearance 实时生效（改 CSS 变量），无需刷新。
 */
export default function AppearancePanel() {
  const s = useAppearanceStore()

  // 任意外观项变化，重新应用到 :root
  useEffect(() => {
    applyAppearance()
  }, [s.font, s.fontSize, s.lineHeight, s.readingWidth])

  return (
    <div className="space-y-8">
      <div>
        <h3 className="text-text-primary font-medium mb-1" style={{ fontFamily: 'var(--font-serif)', fontSize: 18 }}>
          外观
        </h3>
        <p className="text-text-muted text-xs">字体、字号、行高、阅读宽度。所有改动实时生效。</p>
      </div>

      {/* 字体 */}
      <Field label="字体" hint="影响界面与正文。若本机未安装所选字体，会回退到相近字体。">
        <div className="flex flex-wrap gap-2">
          {FONT_OPTIONS.map((o) => (
            <Chip key={o.value} active={s.font === o.value} onClick={() => s.setFont(o.value)}
              style={{ fontFamily: o.stack }}>
              {o.label}
            </Chip>
          ))}
        </div>
      </Field>

      {/* 字号 */}
      <Field label="字号">
        <div className="flex gap-2">
          {FONT_SIZE_OPTIONS.map((o) => (
            <Chip key={o.value} active={s.fontSize === o.value} onClick={() => s.setFontSize(o.value)}>
              {o.label}
            </Chip>
          ))}
        </div>
      </Field>

      {/* 行高 */}
      <Field label="行高">
        <div className="flex gap-2">
          {LINE_HEIGHT_OPTIONS.map((o) => (
            <Chip key={o.value} active={s.lineHeight === o.value} onClick={() => s.setLineHeight(o.value)}>
              {o.label}
            </Chip>
          ))}
        </div>
      </Field>

      {/* 阅读宽度 */}
      <Field label="阅读宽度" hint="正文区域的水平宽度（散文/小说正文区生效，阶段 3 后可见）">
        <div className="flex gap-2">
          {READING_WIDTH_OPTIONS.map((o) => (
            <Chip key={o.value} active={s.readingWidth === o.value} onClick={() => s.setReadingWidth(o.value)}>
              {o.label}
            </Chip>
          ))}
        </div>
      </Field>

      {/* ── 思辨引导 ── */}
      <DialecticSection />

      {/* ── ZCode 模式 ── */}
      <ZCodeSection />

      {/* ── Agent 模式 ── */}
      <AgentSection />
    </div>
  )
}

/** 单个字段：标签 + 提示 + 内容 */
function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-2">
        <span className="text-text-secondary text-sm font-medium">{label}</span>
        {hint && <p className="text-text-muted text-xs mt-0.5">{hint}</p>}
      </div>
      {children}
    </div>
  )
}

/** 可选 chip 按钮 */
function Chip({ active, onClick, children, style }: {
  active: boolean
  onClick: () => void
  children: React.ReactNode
  style?: React.CSSProperties
}) {
  return (
    <button
      onClick={onClick}
      style={style}
      className={[
        'px-3 py-1.5 rounded-lg text-sm border transition-colors',
        active
          ? 'border-accent bg-accent-soft text-accent font-medium'
          : 'border-border text-text-secondary hover:text-text-primary hover:bg-bg-hover',
      ].join(' ')}
    >
      {children}
    </button>
  )
}

/** 思辨引导开关 + 子原则勾选 */
function DialecticSection() {
  const { dialecticEnabled, dialecticPrinciples, setDialectic, setDialecticPrinciples, load } = useAppSettingsStore()

  useEffect(() => { load() }, [load])

  const principles: { key: string; label: string; desc: string }[] = [
    { key: 'source', label: '史源对照', desc: '引多源对比' },
    { key: 'quest', label: '常识质疑', desc: '质疑主流定论' },
    { key: 'truth', label: '真相深挖', desc: '追问动机博弈' },
    { key: 'eval', label: '评价解构', desc: '追问评价者立场' },
    { key: 'multi', label: '多维穿梭', desc: '史实/建构/评价三层' },
    { key: 'modern', label: '现代回望', desc: '对今天的意义' },
  ]

  const togglePrinciple = (key: string) => {
    const current = dialecticPrinciples.length ? dialecticPrinciples : DEFAULT_DIALECTIC_PRINCIPLES
    const next = current.includes(key) ? current.filter((p) => p !== key) : [...current, key]
    setDialecticPrinciples(next)
  }

  return (
    <div className="pt-4 border-t border-border">
      <div className="flex items-center justify-between mb-2">
        <div>
          <span className="text-text-secondary text-sm font-medium">思辨引导</span>
          <p className="text-text-muted text-xs mt-0.5">项目灵魂：求真、补足认知、多维穿梭。AI 生成时自动注入。</p>
        </div>
        <button
          onClick={() => setDialectic(!dialecticEnabled)}
          className={[
            'relative w-10 h-5 rounded-full transition-colors',
            dialecticEnabled ? 'bg-accent' : 'bg-border',
          ].join(' ')}
        >
          <span className={[
            'absolute top-0.5 w-4 h-4 rounded-full bg-white transition-transform',
            dialecticEnabled ? 'left-[22px]' : 'left-0.5',
          ].join(' ')} />
        </button>
      </div>
      {dialecticEnabled && (
        <div className="flex flex-wrap gap-2 mt-2">
          {principles.map((p) => {
            const active = (dialecticPrinciples.length ? dialecticPrinciples : DEFAULT_DIALECTIC_PRINCIPLES).includes(p.key)
            return (
              <button
                key={p.key}
                onClick={() => togglePrinciple(p.key)}
                title={p.desc}
                className={[
                  'px-2 py-1 rounded-lg text-xs border transition-colors',
                  active
                    ? 'border-accent bg-accent-soft text-accent'
                    : 'border-border text-text-muted hover:text-text-secondary',
                ].join(' ')}
              >
                {p.label}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

/** ZCode 模式开关 */
function ZCodeSection() {
  const { zcodeModeEnabled, setZcodeMode, load } = useAppSettingsStore()

  useEffect(() => { load() }, [load])

  return (
    <div className="pt-4 border-t border-border">
      <div className="flex items-center justify-between">
        <div>
          <span className="text-text-secondary text-sm font-medium">ZCode 生成模式</span>
          <p className="text-text-muted text-xs mt-0.5">开启后，散文生成可选用 ZCode 模式（不消耗 API token，但需手动在 ZCode 执行 /write）。</p>
        </div>
        <button
          onClick={() => setZcodeMode(!zcodeModeEnabled)}
          className={[
            'relative w-10 h-5 rounded-full transition-colors',
            zcodeModeEnabled ? 'bg-accent' : 'bg-border',
          ].join(' ')}
        >
          <span className={[
            'absolute top-0.5 w-4 h-4 rounded-full bg-white transition-transform',
            zcodeModeEnabled ? 'left-[22px]' : 'left-0.5',
          ].join(' ')} />
        </button>
      </div>
      {zcodeModeEnabled && (
        <p className="text-[10px] text-accent mt-2">
          已开启。在散文工作区的设定栏可选择"生成模式：ZCode"。
        </p>
      )}
    </div>
  )
}

/** Agent 模式开关 */
function AgentSection() {
  const { agentModeEnabled, setAgentMode, load } = useAppSettingsStore()

  useEffect(() => { load() }, [load])

  return (
    <div className="pt-4 border-t border-border">
      <div className="flex items-center justify-between">
        <div>
          <span className="text-text-secondary text-sm font-medium">Agent 模式</span>
          <p className="text-text-muted text-xs mt-0.5">开启后 AI 成为真正的 Agent：自主规划步骤、查内置典籍库引用原文、自查思辨边界。消耗更多 token。</p>
        </div>
        <button
          onClick={() => setAgentMode(!agentModeEnabled)}
          className={[
            'relative w-10 h-5 rounded-full transition-colors',
            agentModeEnabled ? 'bg-accent' : 'bg-border',
          ].join(' ')}
        >
          <span className={[
            'absolute top-0.5 w-4 h-4 rounded-full bg-white transition-transform',
            agentModeEnabled ? 'left-[22px]' : 'left-0.5',
          ].join(' ')} />
        </button>
      </div>
      {agentModeEnabled && (
        <div className="mt-2 p-3 bg-accent-soft/30 rounded-lg text-xs text-text-secondary space-y-1">
          <p>Agent 能力：</p>
          <p>• 规划：先规划步骤再执行</p>
          <p>• 查典籍：[SEARCH: 关键词] / [QUOTE: 篇名] 搜内置 50 篇经典</p>
          <p>• 自查：写完检查思辨边界是否合理</p>
          <p className="text-text-muted">注意：Agent 多轮调用消耗更多 token，且工具调用依赖 AI 遵守格式约定（不 100% 可靠）。</p>
        </div>
      )}
    </div>
  )
}
