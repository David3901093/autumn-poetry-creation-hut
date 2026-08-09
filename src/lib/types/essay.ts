/**
 * 散文模块的类型定义。
 *
 * 散文/剧本/诗歌/自定义共用同一套表（essayWorks/essayConfigs/essayMessages），
 * 用 category 字段区分文体；customCategories 存自定义类别；appSettings 存全局开关。
 */

/** 作品大类（与 stores/category.ts 的 Category 对齐） */
export type EssayCategory = 'essay' | 'script' | 'poetry' | 'custom'

/**
 * 散文作品（也用于剧本/诗歌/自定义）。
 * 主表：标题、形态、正文、元数据。
 */
export interface EssayWork {
  id?: number
  /** 大类。essay=散文 / script=剧本 / poetry=诗歌 / custom=自定义 */
  category: EssayCategory
  /** 若 category=custom，对应 customCategories.id；否则 null */
  customCategoryId?: number | null
  title: string
  /** 形态 id（dual-voice/monologue/third-party/evaluation/letter/script/poem/...）
   *  自定义类别时可为空字符串，由类别提示词覆盖 */
  styleId: string
  /** 正文（markdown，逐段累积） */
  body: string
  createdAt: number
  updatedAt: number
}

/**
 * 作品配置档案（每个作品一份）。
 * 思辨引导的项目设定词、核心问题、生成模式等。
 */
export interface EssayConfig {
  id?: number
  workId: number
  /** 核心问题（贯穿全文的主轴；可选，由交互引导提炼） */
  coreQuestion?: string
  /** 项目设定词（用户填的思辨聚焦点，如"重点对比《史记》与《竹书纪年》"） */
  projectDirective?: string
  /** 主题（一句话） */
  topic?: string
  /** 立场（可选，如"同情与批判并重"） */
  stance?: string
  /** 篇幅偏好：short/medium/long */
  lengthPref?: 'short' | 'medium' | 'long'
  /** 生成模式：api=走 API（默认）/ zcode=走 ZCode 桥 */
  genMode?: 'api' | 'zcode'
  /** 节奏：step=逐段确认 / outline=先大纲后全文 / direct=一键直出 */
  rhythm?: 'step' | 'outline' | 'direct'
  updatedAt: number
}

/** 命令区消息类型 */
export type EssayMessageType = 'user' | 'draft' | 'revision' | 'idea' | 'question'

/**
 * 命令区一条消息。
 * - user：用户输入的指令
 * - draft：AI 写的草稿段（带 [插入] 按钮，正文候选）
 * - revision：AI 的改稿段（带 [插入]，替换某段）
 * - idea：AI 的思辨/方向（不进正文，纯讨论）
 * - question：AI 的苏格拉底式反问（带选项，等用户回答；回答后标记 answered）
 */
export interface EssayMessage {
  id?: number
  workId: number
  /** 单调递增序号，用于排序和"最近 N 轮"折叠 */
  seq: number
  type: EssayMessageType
  content: string
  /** draft/revision 时，标记是否已被用户 [插入] 进正文 */
  inserted?: boolean
  /** revision 时，标记替换的目标段索引（正文段落数组下标） */
  replaceTarget?: number
  /** question 时，结构化反问 payload（选项等），供 UI 渲染 */
  questionData?: import('../agent/tools').QuestionPayload
  /** question 时，标记用户是否已回答 */
  answered?: boolean
  createdAt: number
}

/**
 * 自定义类别。
 * 用户造的创作类型（赋/演讲稿/书评...），含提示词。
 */
export interface CustomCategory {
  id?: number
  name: string
  /** 类别专属提示词（覆盖默认 system prompt） */
  prompt: string
  /** 简短描述 */
  desc?: string
  createdAt: number
  updatedAt: number
}

/** 全局应用设置（key-value 单表） */
export interface AppSetting {
  key: string
  value: unknown
  updatedAt: number
}

/** 已知的 appSettings key */
export const APP_SETTING_KEYS = {
  /** ZCode 生成模式是否启用（默认 false） */
  zcodeModeEnabled: 'zcodeModeEnabled',
  /** 思辨引导是否启用（默认 true） */
  dialecticEnabled: 'dialecticEnabled',
  /** 思辨引导子原则勾选（数组：source/quest/truth/eval/multi/modern） */
  dialecticPrinciples: 'dialecticPrinciples',
  /** Agent 模式是否启用（默认 false）-- AI 能自主规划/查典籍/自查 */
  agentModeEnabled: 'agentModeEnabled',
  /** 写作风格提示词（自由文本，粘贴或 .txt 上传）。注入所有 AI 输出的 system prompt */
  writingStyle: 'writingStyle',
} as const

export type AppSettingKey = typeof APP_SETTING_KEYS[keyof typeof APP_SETTING_KEYS]

// ──────────────────────────────────────────────────────────────
// 灵感沙龙（全局独立模块，不绑作品）
// ──────────────────────────────────────────────────────────────

/** 散文作品快照（版本历史） */
export interface EssaySnapshot {
  id?: number
  workId: number
  /** 快照时的正文内容 */
  body: string
  /** 快照来源：insert=插入正文时 / edit=手动编辑后 / restore=恢复时 */
  source: 'insert' | 'edit' | 'restore'
  createdAt: number
}

/** 灵感沙龙会话 */
export interface InspirationSession {
  id?: number
  /** 会话标题（首次对话后自动生成，或用户编辑） */
  title: string
  /** 生成的大纲（markdown，用户点"生成大纲"后填充） */
  outline: string
  createdAt: number
  updatedAt: number
}

/** 灵感沙龙对话消息 */
export interface InspirationMessage {
  id?: number
  sessionId: number
  /** 单调递增序号 */
  seq: number
  /** role: user 用户 / assistant AI */
  role: 'user' | 'assistant'
  content: string
  createdAt: number
}

