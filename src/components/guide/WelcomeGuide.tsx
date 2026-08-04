/**
 * 新手引导组件 — 首次使用时展示分步引导
 * 步骤：1.欢迎 → 2.配置AI → 3.创建项目 → 4.功能导览
 * 使用 localStorage 记录是否已完成引导
 */
import { useState, useEffect } from 'react'

const GUIDE_KEY = 'autumn_guide_completed'

interface Props {
  onGoSettings?: () => void
  onDismiss?: () => void
}

const STEPS = [
  {
    title: '欢迎来到 秋天的怀念文创小助手',
    content: [
      '这是一款 AI 辅助的多文体创作工坊——不止写小说，还写散文、剧本、诗歌，以及你自己定义的任何文体。',
      '核心特色三件事：① 多文体一站式 ② 人机命令式共创（你掌节奏） ③ 思辨性引导（不只生成，更帮你深挖）。',
      '数据默认存在浏览器本地，无需注册账号；启用 AI 或云备份时，相关内容会发送到你配置的第三方服务。',
    ],
    tip: '创作自由度极高——内置文体只是种子，你可以自由扩展、自定义任何创作类型。',
  },
  {
    title: '特色一：多文体一站式',
    content: [
      '顶部全局栏一键切换五大类：',
    ],
    steps: [
      '📖 小说 — 长篇叙事，含世界观/角色/章节/伏笔等完整创作模块',
      '📝 散文 — 双视角对白、内心独白、第三方评论、人物评传、书信体等多种形态',
      '🎭 剧本 — 场景说明、人物表、对白、动作指示',
      '🌹 诗歌 — 现代诗、古体诗、词的句式与格律',
      '⚙ 自定义 — 你定义类别名 + 提示词，造任何文体（赋、演讲稿、书评……）',
    ],
    tip: '所有文体共享同一套「命令区 + 正文区」工作台，只是笔法规则不同。',
  },
  {
    title: '特色二：命令式共创',
    content: [
      '不是「AI 一股脑堆出一大段，你审稿」——而是你和 AI 一段一段共写，节奏由你掌控。',
      '工作台分两区：',
      '左侧「命令区」—— 你输入指令（写一段/改一下/给思路），AI 在下方堆叠输出每段都带 [插入] 按钮。',
      '右侧「正文区」—— 你点 [插入] 才进正文；不点就只是讨论。正文区可直接编辑，也能切预览。',
    ],
    steps: [
      '你输入「写武则天驯马那段」→ AI 写一段 → 你认可点 [插入] → 进正文',
      '卡壳了输入「给思路」→ AI 给方向（不写正文）→ 你选一个 → AI 按这个写',
      '想自己写两句 → 直接在命令区输入 → 点 [插入] → 进正文',
      '说「停」就停，说「改」就改——AI 永远等你指令，不会主动堆输出',
    ],
    tip: '人是主导，AI 是应答式补足——这是和别的 AI 写作工具最大的不同。',
  },
  {
    title: '特色三：思辨性引导',
    content: [
      '这是本项目的灵魂。AI 不只是写字，还会帮你深挖——求真、补足认知盲区、给不同视角、现代回望。',
      '举例子：你写舜禅让给禹，AI 会主动引《竹书纪年》对照（"舜囚尧"），让你看到同一事件的不同史源；写武则天评价，AI 会追问"欧阳修为何这样评价"——联系宋明理学和评价者立场。',
      '但有边界，不是阴谋论：',
    ],
    steps: [
      '铁证如山则不质疑（武则天确称帝，有实物证据，直接陈述）',
      '不下绝对结论——给多方观点，留判断给你和读者',
      '思辨融入正文叙述，不用生硬反问句（"是 A 还是 B？"那种）',
      '议题无争议时不必强行思辨',
    ],
    tip: '思辨原则可在设置里开关；每个作品也能填「项目设定词」聚焦思辨方向。',
  },
  {
    title: '最后一步：配置 AI',
    content: [
      '使用 AI 功能前，需要先配置 API 密钥。进入「设置」页面，选择服务商，填入 API Key 和模型名称，点击测试连接。',
      '推荐三种方案（按需选择）：',
      '① ZCode 套餐 — 本应用内置的增强模式，开启后由 ZCode 直接生成，不消耗 API token。优点：零 token 成本、不踩 API 配置坑；缺点：每次需手动切窗口敲命令，节奏稍慢。适合想省钱、不急的用户。',
      '② DeepSeek API — 性价比之王（约 ¥1/百万 token）。优点：便宜、OpenAI 兼容最干净、长文写作友好；缺点：需自行注册充值、消耗 token。适合重度长篇写作。',
      '③ 火山引擎（豆包）套餐 — 国内大厂稳定。优点：服务稳定、模型选择多、订阅套餐可用；缺点：订阅套餐额度限特定场景（如 Coding Plan 不能挪用），需另充按量 token；浏览器直连有 CORS，必须走代理（/doubao-proxy/api/v3 + 接入点 ID）。',
    ],
    tip: '💡 遇到 CORS 错误？DeepSeek/GLM 一般允许浏览器直连；豆包/部分服务需在设置中走代理（开发环境）或用中转 API 地址。',
  },
  {
    title: '进阶：Agent 模式',
    content: [
      '在设置里开启 Agent 模式后，AI 会成为真正的智能体：',
      '自主规划步骤——先规划"查史料→分析→写作→自查"，再一步步执行；',
      '查典籍库——用 [SEARCH: 关键词] 或 [QUOTE: 篇名] 搜索内置 50 篇经典（诗经、楚辞、史记、唐诗、宋词、古文、哲学），引用准确原文；',
      '展示思考过程——用 [THINK] 标记展示每步推理，你能看到 AI 在想什么；',
      '自查思辨边界——写完后自动检查是否误质疑铁证、是否下绝对结论、是否思辨过度。',
      '右下角的助手按钮随时可点开对话，它会根据你当前在写什么主动给出建议。',
    ],
    tip: 'Agent 模式消耗更多 token（多轮调用），但产出质量更高（有准确引用、有规划、有自查）。按需开关。',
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
