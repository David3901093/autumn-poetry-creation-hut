import { streamChat, type AICallMeta } from '../ai/client'
import { useAIConfigStore } from '../../stores/ai-config'
import { useAppSettingsStore, DEFAULT_DIALECTIC_PRINCIPLES } from '../../stores/app-settings'
import { db } from '../db/schema'
import type { EssayConfig, EssayMessage } from '../types/essay'
import {
  PROJECT_CONSTITUTION,
  DIALECTIC_PRINCIPLE_HINTS,
  buildSystemPrompt,
} from './constitution'
import type { ChatMessage } from '../types'

/** styles.json 里的一项 */
export interface StyleDef {
  id: string
  name: string
  sentenceBase?: string
  promptHint: string
  /** 适用的大类（essay/script/poetry）；空数组或缺失表示全适用 */
  applicableTo?: string[]
}

// 直接 import styles.json（Vite 构建时打包，避免运行时 fetch 的 base 路径 404 问题）
import stylesData from '../../../styles.json'
const _allStyles: StyleDef[] = (stylesData.styles as StyleDef[]) ?? []

/** 获取所有形态（同步，不再需要 async/await） */
export function loadStyles(): StyleDef[] {
  return _allStyles
}

/** 异步版（保留以兼容现有 await 调用点） */
export async function loadStylesAsync(): Promise<StyleDef[]> {
  return _allStyles
}

export function getStyleById(styles: StyleDef[], id: string): StyleDef | undefined {
  return styles.find((s) => s.id === id)
}

/**
 * 装配 system prompt（宪法 + 形态 + 项目设定 + 作者文风画像）。
 * 根据用户在 app-settings 里的开关决定是否注入宪法、勾选哪些子原则。
 * 同时读取第一份已启用的用户文风画像并注入,让散文/剧本/诗歌生成也贴合作者个人笔触。
 */
export async function assembleSystem(opts: {
  style?: StyleDef
  config: EssayConfig | null
}): Promise<string> {
  const appSettings = useAppSettingsStore.getState()
  const dialecticOn = appSettings.dialecticEnabled
  const chosenPrinciples = appSettings.dialecticPrinciples.length
    ? appSettings.dialecticPrinciples
    : DEFAULT_DIALECTIC_PRINCIPLES

  // 宪法 = 全局原则 + 勾选的子原则提示
  let constitution = ''
  if (dialecticOn) {
    const hints = chosenPrinciples
      .map((p) => DIALECTIC_PRINCIPLE_HINTS[p])
      .filter(Boolean)
      .join('\n')
    constitution = `${PROJECT_CONSTITUTION}\n\n【已启用思辨角度】\n${hints}`
  } else {
    constitution = '思辨引导已关闭。按用户指令直接写作，不主动加入思辨。'
  }

  // FB-5:读取第一份已启用的文风画像,注入 system prompt
  let styleProfileBlock = ''
  try {
    const profile = await db.userStyleProfiles.orderBy('createdAt').last().then(last =>
      last && last.enabled && last.profile.trim() ? last : undefined,
    )
    if (profile) {
      styleProfileBlock = `【作者文风画像】\n这是该作者本人一贯的写作风格,在保持用户指定形态的前提下,尽可能贴近这些习惯:\n${profile.profile.trim()}`
    }
  } catch (_e) {
    // 读取文风画像失败不影响主流程
  }

  return buildSystemPrompt({
    constitution,
    styleBase: opts.style?.sentenceBase,
    styleHint: opts.style?.promptHint ?? '按用户选定的形态写作。',
    topic: opts.config?.topic,
    coreQuestion: opts.config?.coreQuestion,
    stance: opts.config?.stance,
    projectDirective: opts.config?.projectDirective,
  })
    + (styleProfileBlock ? `\n\n${styleProfileBlock}` : '')
    + buildWritingStyleBlock()
}

/**
 * 从 app-settings 读取「写作风格提示词」，拼成【写作风格指令】段。
 * 供散文/剧本/诗歌/自定义正文生成与小秋共用。
 */
export function buildWritingStyleBlock(): string {
  try {
    const style = (useAppSettingsStore.getState().writingStyle ?? '').trim()
    if (!style) return ''
    return `\n\n【写作风格指令】\n用户在设置中自定义了写作风格提示词,请在所有生成内容中严格遵循这段描述（句式、节奏、用词、语感、禁忌等）。这是用户个人的文风偏好,优先级高于形态默认设定:\n${style}`
  } catch {
    return ''
  }
}

/**
 * 把历史消息 + 当前用户输入装配成 ChatMessage[]。
 * - system：上面的 system prompt
 * - 正文上下文：把当前正文（最近一段）作为 assistant 上下文，让 AI 知道写到哪了
 * - 历史命令区对话：最近 N 轮（用户/AI 交替）
 * - 当前用户输入
 */
function assembleMessages(opts: {
  system: string
  history: EssayMessage[]
  bodyContext: string
  userInput: string
}): ChatMessage[] {
  const msgs: ChatMessage[] = [{ role: 'system', content: opts.system }]

  // 正文上下文（如果非空）--用自然语言注入，不用方括号标签（避免 AI 模仿标签格式）
  if (opts.bodyContext.trim()) {
    msgs.push({
      role: 'assistant',
      content: opts.bodyContext.trim(),
    })
    msgs.push({
      role: 'system',
      content: '上面是你之前已写出的正文。接下来用户会给指令，你的回复直接续写/改写正文内容本身，不要带任何标签、前言或解释。',
    })
  }

  // 历史命令区对话（最近 6 条）--assistant 历史直接用纯内容，不加任何标签
  // （之前加【草稿】等标签会让 AI 模仿，导致输出带元话语）
  const recent = opts.history.slice(-6)
  for (const m of recent) {
    if (m.type === 'user') {
      msgs.push({ role: 'user', content: m.content })
    } else {
      // 直接用内容，不加标签
      msgs.push({ role: 'assistant', content: m.content })
    }
  }

  msgs.push({ role: 'user', content: opts.userInput })
  return msgs
}

/**
 * 清洗 AI 输出 -- 剔除元话语/前言/思考过程，只留散文正文。
 *
 * 这是不依赖模型自觉的硬保障。即使 system prompt 约束不住，
 * 这层清洗也会把"好的，我来为你写…"这类内容剔掉。
 */
export function cleanOutput(raw: string): string {
  let text = raw

  // 1. 剔除 <thinking>...</thinking>、<reasoning>...</reasoning> 等思考链标记
  text = text.replace(/<(thinking|reasoning|thought|analysis)[\s\S]*?<\/\1>/gi, '')

  // 1b. 剔除"编号思考块"--AI 把分析过程编成 1. 2. 3. 输出
  // 特征：开头若干行以"数字. "开头，含 **加粗标题**，直到正文开始
  // 策略：找最后一个"数字. "编号行，从它之后截取
  const lines = text.split('\n')
  // 检测编号行：1. / 2. / **1.** / 1. **xxx** 等
  const numLineRe = /^\s*(\d{1,2})\.\s+/ // "1. " 开头
  let lastNumIdx = -1
  let numCount = 0
  for (let i = 0; i < lines.length; i++) {
    if (numLineRe.test(lines[i].trim())) {
      lastNumIdx = i
      numCount++
    }
  }
  // 如果有 >= 3 个编号行，且它们集中在前半部分，认定是思考块，从最后一个编号行之后截取
  if (numCount >= 3 && lastNumIdx >= 0 && lastNumIdx < lines.length - 1) {
    // 从 lastNumIdx+1 开始找第一个非空行
    let cutStart = lastNumIdx + 1
    while (cutStart < lines.length && !lines[cutStart].trim()) cutStart++
    if (cutStart < lines.length) {
      text = lines.slice(cutStart).join('\n')
    }
  }

  // 2. 剔除开头的元话语（前几行如果是"好的/以下是/让我/我来"等，整行删掉）
  const lines2 = text.split('\n')
  const metaPatterns = [
    /^(好的|没问题|当然|行|可以|Sure|OK|Okay)[，,。!！\s]/i,
    /^(以下是|下面是|这是|我来|让我|我将|我会|为你|给您)[，,。!！\s]/i,
    /^(根据|按照|基于|参考)你(的)?(要求|指令|提示|需求)/i,
    /^(这段|这篇|以下)(文字|内容|段落|散文)?(写的是|描述了|讲述了|关于)/i,
    /^(希望|相信|这段|这篇)(能|可以|对你|给你)/i,
    /^【?(草稿|改稿|思辨|正文|内容|输出)】?[:：]/i,
    // 思考块残留的标题行（**xxx** 单独成行）
    /^\*{1,2}[^*]{2,30}\*{1,2}[:：]?$/i,
    // "（停顿。换气。另一个声音切入）"这类舞台指示保留--这是正文不是元话语
  ]
  // 从开头连续剔除元话语行，直到遇到正文
  let startIdx = 0
  while (startIdx < lines2.length) {
    const line = lines2[startIdx].trim()
    if (!line) { startIdx++; continue }
    if (metaPatterns.some((p) => p.test(line))) {
      startIdx++
      continue
    }
    break
  }
  if (startIdx > 0 && startIdx < lines2.length) {
    text = lines2.slice(startIdx).join('\n')
  } else if (startIdx >= lines2.length) {
    text = raw
  }

  // 3. 剔除末尾的元话语（如"希望你喜欢""如果需要修改请告诉我"）
  const endPatterns = [
    /^(希望|相信|如果|若|需要|想要|欢迎)(你|您)?(喜欢|满意|修改|调整|补充)/i,
    /^(请|欢迎)(告诉我|随时|联系)/i,
  ]
  const endLines = text.split('\n')
  let endIdx = endLines.length - 1
  while (endIdx >= 0) {
    const line = endLines[endIdx].trim()
    if (!line) { endIdx--; continue }
    if (endPatterns.some((p) => p.test(line))) {
      endIdx--
      continue
    }
    break
  }
  if (endIdx < endLines.length - 1) {
    text = endLines.slice(0, endIdx + 1).join('\n')
  }

  // 4. 剔除代码块标记（```）
  text = text.replace(/```[\w]*\n?/g, '')

  return text.trim()
}

/**
 * 流式生成一段。
 * yield 出每个 chunk（字符串），调用方累积显示。
 */
export async function* generateEssayStream(opts: {
  style?: StyleDef
  config: EssayConfig | null
  history: EssayMessage[]
  bodyContext: string
  userInput: string
  signal?: AbortSignal
  meta?: AICallMeta
}): AsyncGenerator<string> {
  const aiConfig = useAIConfigStore.getState().config
  if (!aiConfig.apiKey) throw new Error('未配置 AI API Key，请先到设置页配置。')

  const system = await assembleSystem({ style: opts.style, config: opts.config })
  const messages = assembleMessages({
    system,
    history: opts.history,
    bodyContext: opts.bodyContext,
    userInput: opts.userInput,
  })

  yield* streamChat(messages, aiConfig, opts.signal, undefined, opts.meta, { contentOnly: true })
}
