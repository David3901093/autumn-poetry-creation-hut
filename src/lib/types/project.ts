/** 写作状态 */
export type ProjectStatus = 'drafting' | 'ongoing' | 'paused' | 'completed'

/** 项目状态标签 */
export const PROJECT_STATUS_LABELS: Record<ProjectStatus, string> = {
  drafting:  '构思中',
  ongoing:   '连载中',
  paused:    '暂停',
  completed: '已完结',
}

/**
 * 严肃文学流派标签（多选字符串）
 * 参考茅盾文学奖、鲁迅文学奖、纯文学出版界的常用分类
 * 覆盖现实主义 / 历史 / 革命 / 乡土 / 家族 / 先锋 / 女性 / 心理 / 寓言 / 实验
 */
export const GENRE_OPTIONS = [
  // 现实主义
  { group: '现实主义', value: 'realism',            label: '现实主义' },
  { group: '现实主义', value: 'criticism',          label: '批判现实' },
  { group: '现实主义', value: 'everyday',           label: '日常叙事' },
  { group: '现实主义', value: 'social',             label: '社会问题' },
  // 历史文学
  { group: '历史', value: 'historical',             label: '历史文学' },
  { group: '历史', value: 'biography',              label: '传记小说' },
  { group: '历史', value: 'archaeology',            label: '考据小说' },
  // 革命 / 时代
  { group: '时代', value: 'revolution',             label: '革命文学' },
  { group: '时代', value: 'reform',                 label: '改革文学' },
  { group: '时代', value: 'epoch',                  label: '时代变迁' },
  // 乡土 / 家族
  { group: '乡土', value: 'rural',                  label: '乡土文学' },
  { group: '乡土', value: 'family',                 label: '家族史诗' },
  { group: '乡土', value: 'local',                  label: '地方志' },
  // 先锋 / 实验
  { group: '先锋', value: 'avantgarde',             label: '先锋小说' },
  { group: '先锋', value: 'experimental',           label: '实验叙事' },
  { group: '先锋', value: 'postmodern',             label: '后现代' },
  { group: '先锋', value: 'streamofconsciousness',  label: '意识流' },
  // 女性
  { group: '女性', value: 'feminine',               label: '女性写作' },
  { group: '女性', value: 'gender',                 label: '性别叙事' },
  // 心理 / 寓言
  { group: '心理', value: 'psychological',          label: '心理小说' },
  { group: '心理', value: 'allegory',               label: '寓言小说' },
  { group: '心理', value: 'existential',            label: '存在主义' },
  { group: '心理', value: 'surrealism',             label: '魔幻现实' },
  // 推理 / 悬疑（严肃向）
  { group: '推理', value: 'detection',              label: '侦探推理' },
  { group: '推理', value: 'suspense',               label: '悬疑文学' },
  // 其他
  { group: '其他', value: 'other',                  label: '其他' },
] as const

/** 旧的单选类型（保留兼容性） */
export type NovelGenre = string

/** 创作模式 */
export type CreativeMode = 'literary' | 'genre' | 'historical'

/** 项目 */
export interface Project {
  id?: number
  name: string
  /** 兼容旧数据的单选流派（保留此字段避免旧代码报错，值始终有效） */
  genre: string
  /** 多选流派标签 */
  genres: string[]
  /** 用户在 GENRE_OPTIONS 之外自定义的流派标签（v3 §2.2，多选时显示在最末） */
  customGenre?: string
  /** 写作状态 */
  status: ProjectStatus
  description: string
  targetWordCount: number  // 目标字数
  /** 当前已写字数（v3 §2.2 状态栏，由 chapter 字数累加得到） */
  currentWordCount?: number
  /** 封面图（base64 或 object URL） */
  coverImage?: string

  // ── Phase E 新字段 ──
  /** 写作风格预设 ID */
  writingStyleId?: string
  /** 创作方法论 ID */
  methodologyId?: string

  // ── PHASE-H4 新字段 ──
  /** 创作模式：literary=严肃文学模式，genre=通俗文学模式，historical=历史/考证模式 */
  creativeMode?: CreativeMode

  // ── Phase 25.4 多世界 ──
  /** 是否启用多世界模式（默认 false） */
  enableMultiWorld?: boolean

  createdAt: number        // timestamp
  updatedAt: number        // timestamp
}

/** 创建项目入参 */
export type CreateProjectInput = Omit<Project, 'id' | 'createdAt' | 'updatedAt'>

/** 将旧数据迁移：确保 genres[]、status、genre 字段始终有效 */
export function migrateGenre(p: Project): Project {
  const genres = p.genres && p.genres.length > 0
    ? p.genres
    : p.genre ? [p.genre] : ['other']
  const genre = p.genre || (genres[0] ?? 'other')
  return { ...p, genre, genres, status: p.status ?? 'drafting' }
}
