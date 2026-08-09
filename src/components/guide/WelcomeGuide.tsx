/**
 * Welcome guide component — step-by-step walkthrough on first use
 * Steps: 1. Welcome → 2. Configure AI → 3. Create project → 4. Tour
 * Uses localStorage to track completion
 */
import { useState, useEffect } from 'react'

const GUIDE_KEY = 'autumn_guide_completed'

interface Props {
  onGoSettings?: () => void
  onDismiss?: () => void
}

const STEPS = [
  {
    title: '秋天的怀念 · 多文体 AI 创作工坊',
    content: [
      '一款 AI 辅助的多文体创作工坊：小说、散文、剧本、诗歌、自定义文体，全在一个工作台里。',
      '核心理念：你掌节奏，AI 做应答式补足——你说写啥，AI 才写；不说不写。',
      '数据默认存在浏览器本地，无需注册；用 AI 或云备份时才需要配置外部服务。',
    ],
    tip: '内置文体只是种子，你可以自定义任何创作类型。',
  },
  {
    title: '开始创作：三步走',
    content: [
      '工作台分左右两区——左侧命令区，右侧正文区：',
    ],
    steps: [
      '① 点「新建」创建项目，选文体（小说/散文/剧本/诗歌/自定义），起个名',
      '② 在左侧命令区输入指令，比如「写第一段」或「先写大纲」',
      '③ AI 输出每段带 [插入] 按钮，点一下才进正文；不点就只是讨论',
    ],
    tip: '想停就说「停」，想改就说「改」——AI 永远等你指令，不会主动堆输出。',
  },
  {
    title: '更多功能 · 自己去探索',
    content: [
      '工作台侧边栏藏着大量工具，按创作阶段排列：',
    ],
    steps: [
      '📐 大纲 → 角色 → 场景 → 史料 → 伏笔 → 章节写作，一条流水线',
      '🧠 思辨：写历史题材时，AI 自动引对照史料、给多方视角',
      '🔧 需要 AI 的话，去「设置」页填 API Key（推荐 DeepSeek，性价比高）',
    ],
    tip: '首次使用不必配 AI——纯本地模式就能写。用到再说。',
  },
]

export default function WelcomeGuide({ onGoSettings, onDismiss }: Props) {
  const [visible, setVisible] = useState(false)
  const [step, setStep] = useState(0)

  useEffect(() => {
    try {
      const completed = localStorage.getItem(GUIDE_KEY)
      if (!completed) {
        setVisible(true)
        console.log('[WelcomeGuide] 首次访问，展示引导')
      }
    } catch (err) {
      console.error('[WelcomeGuide] 读取引导状态失败:', err)
    }
  }, [])

  const handleComplete = () => {
    try {
      localStorage.setItem(GUIDE_KEY, String(Date.now()))
      console.log('[WelcomeGuide] 引导完成')
    } catch (err) {
      console.error('[WelcomeGuide] 写入引导状态失败:', err)
    }
    setVisible(false)
    onDismiss?.()
  }

  const handleSkip = () => {
    handleComplete()
  }

  if (!visible) return null

  const current = STEPS[step]
  const isLast = step === STEPS.length - 1

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-[100] p-4 animate-in fade-in duration-200"
      onClick={e => e.target === e.currentTarget && handleSkip()}>
      <div className="bg-bg-surface border border-border rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl">
        {/* 进度条 */}
        <div className="h-1 bg-bg-elevated">
          <div
            className="h-full bg-accent transition-all duration-300"
            style={{ width: `${((step + 1) / STEPS.length) * 100}%` }}
          />
        </div>

        {/* 头部 */}
        <div className="px-6 pt-6 pb-2 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div>
              <h2 className="text-lg font-bold text-text-primary">{current.title}</h2>
              <span className="text-[10px] text-text-muted">
                {step + 1} / {STEPS.length}
              </span>
            </div>
          </div>
          <button onClick={handleSkip}
            className="px-2 py-1 rounded-lg text-xs text-text-muted hover:text-text-primary hover:bg-bg-hover transition-colors"
            title="跳过引导">
            关闭
          </button>
        </div>

        {/* 内容 */}
        <div className="px-6 py-4 space-y-3 min-h-[200px]">
          {current.content.map((text, idx) => (
            <p key={idx} className="text-sm text-text-secondary leading-relaxed">{text}</p>
          ))}

          {current.steps && (
            <ol className="space-y-1.5 pl-1">
              {current.steps.map((s, idx) => (
                <li key={idx} className="flex items-start gap-2 text-sm text-text-secondary">
                  <span className="flex-shrink-0 w-5 h-5 rounded-full bg-accent/15 text-accent text-[10px] flex items-center justify-center mt-0.5 font-bold">
                    {idx + 1}
                  </span>
                  {s}
                </li>
              ))}
            </ol>
          )}

          {current.tip && (
            <div className="mt-3 p-3 bg-warning/5 border border-warning/20 rounded-lg text-xs text-warning">
              💡 {current.tip}
            </div>
          )}
        </div>

        {/* 底部按钮 */}
        <div className="px-6 py-4 border-t border-border flex items-center justify-between">
          <button
            onClick={handleSkip}
            className="text-xs text-text-muted hover:text-text-primary transition-colors"
          >
            跳过引导
          </button>
          <div className="flex gap-2">
            {step > 0 && (
              <button
                onClick={() => setStep(step - 1)}
                className="px-3 py-1.5 text-sm text-text-secondary hover:text-text-primary rounded-lg hover:bg-bg-hover transition-colors"
              >
                上一步
              </button>
            )}
            {isLast && onGoSettings && (
              <button
                onClick={() => { handleComplete(); onGoSettings() }}
                className="px-3 py-1.5 text-sm bg-accent-soft text-accent rounded-lg hover:bg-accent/20 transition-colors"
              >
                前往设置
              </button>
            )}
            <button
              onClick={() => isLast ? handleComplete() : setStep(step + 1)}
              className="px-4 py-1.5 text-sm bg-accent text-white rounded-lg hover:bg-accent-hover transition-colors font-medium"
            >
              {isLast ? '开始创作' : '下一步'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

/** 重置引导状态（供设置页面使用） */
export function resetWelcomeGuide() {
  try {
    localStorage.removeItem(GUIDE_KEY)
    console.log('[WelcomeGuide] 引导状态已重置')
  } catch (err) {
    console.error('[WelcomeGuide] 重置失败:', err)
  }
}

/** 检查是否已完成引导 */
export function isGuideCompleted(): boolean {
  try {
    return !!localStorage.getItem(GUIDE_KEY)
  } catch {
    return false
  }
}
