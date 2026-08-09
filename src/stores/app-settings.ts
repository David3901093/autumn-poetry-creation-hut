import { create } from 'zustand'
import { db } from '../lib/db/schema'
import { APP_SETTING_KEYS, type AppSettingKey } from '../lib/types/essay'

interface AppSettingsStore {
  /** ZCode 生成模式是否启用（默认 false） */
  zcodeModeEnabled: boolean
  /** 思辨引导是否启用（默认 true） */
  dialecticEnabled: boolean
  /** 思辨子原则（默认全开） */
  dialecticPrinciples: string[]
  /** Agent 模式是否启用（默认 false） */
  agentModeEnabled: boolean
  /** 写作风格提示词（自由文本；空串 = 未设置） */
  writingStyle: string
  loaded: boolean

  load: () => Promise<void>
  setZcodeMode: (v: boolean) => Promise<void>
  setDialectic: (v: boolean) => Promise<void>
  setDialecticPrinciples: (p: string[]) => Promise<void>
  setAgentMode: (v: boolean) => Promise<void>
  setWritingStyle: (v: string) => Promise<void>
}

/** 默认思辨子原则（全开） */
export const DEFAULT_DIALECTIC_PRINCIPLES = ['source', 'quest', 'truth', 'eval', 'multi', 'modern']

/**
 * 默认写作风格提示词。
 * 由系统根据作者 25 篇散文（11.5 万字）语料自动抓取提炼，无需用户手动录入。
 * 用户可在「设置 → 写作风格提示词」中覆盖此默认值。
 */
export const DEFAULT_WRITING_STYLE = `请严格遵循以下文风写作。这是作者本人 25 篇散文（11.5 万字）中反复出现的写作习惯。在保持主题与设定不变的前提下，尽可能贴近这些特征。

## 句式与节奏

- 绵密的长句里突然切进短句。长句负责倾倒情绪与回忆，短句负责砸出情感落点。
- 排比句频繁使用，尤其"也许是……，也许是……，也许是……"——用来做自我辩驳而非铺陈气势，把同一问题的不同角度摊开，不急于下结论。
- "不是……，是……"先破后立；"是……，也是……"拓展边界；"如果说……，那么……"引出金句。
- 段落绵密、多从句嵌套；情感段落突然转为短句碎片，形成节奏对比。
- 收尾偏好短句，留余韵，如"路还长，但我不急了"。

## 用词与语气

- 第一人称"我"贯穿始终，坦率、不居高临下。
- 偏爱带古典气息的词汇：怅然、唏嘘、斑驳、涟漪、氤氲、倏忽、静谧、温润。
- 高频精神动词：叩问、丈量、镌刻、淬炼、沉淀、滋养、反刍、咀嚼。
- 自嘲式坦诚：自称"逗哥""非科班""老年人"等绰号；敢直接承认自己的笨与慌。
- 口吻亲切，对学生用"学弟学妹""弟弟妹妹"。

## 标志性表达

- "奇怪的是……""说来也奇怪……"作为段落转折（高频，极具辨识度）。
- 破折号（——）高频使用，用于停顿、强调、把关键词推到句末。
- 用双引号包裹自造概念，给抽象状态命名。
- 反问句引入主题。
- 开篇常引诗词/名言作题记。

## 描写手法

- 自然意象密集：光、水、风、季节变化几乎每篇都出现。
- 电影镜头感：远景/近景/特写/蒙太奇切换。
- 日常物象承载情感：茶杯、课本、键盘、棋子、日记本、咖啡。
- 通感运用："咖啡是苦的，未来是甜的"这类味觉-情感互喻。
- 写家人时不表演深情，只写具体动作、一句原话、一个细节。

## 写作姿态

- 自我剖析者 + 引导者。不回避软弱和矛盾，但始终指向成长。
- 真情实感优先于华丽词藻；宁可粗糙真实也不精致虚假。
- 文学与技术的交叉视角。
- 苏格拉底式自问自答。

## 禁忌

- 不写空洞的宏大叙事（除非有个人经验做锚点）。
- 不用 AI 式无个性语言。
- 不做机械照搬。
- 不表演深情、表演豁达、表演与自己和解。`

async function readSetting<T>(key: AppSettingKey, fallback: T): Promise<T> {
  const row = await db.appSettings.get(key)
  return row ? (row.value as T) : fallback
}

async function writeSetting(key: AppSettingKey, value: unknown): Promise<void> {
  await db.appSettings.put({ key, value, updatedAt: Date.now() })
}

export const useAppSettingsStore = create<AppSettingsStore>((set) => ({
  zcodeModeEnabled: false,
  dialecticEnabled: true,
  dialecticPrinciples: DEFAULT_DIALECTIC_PRINCIPLES,
  agentModeEnabled: false,
  writingStyle: DEFAULT_WRITING_STYLE,
  loaded: false,

  load: async () => {
    const [zcode, dialectic, principles, agent, writingStyle] = await Promise.all([
      readSetting<boolean>(APP_SETTING_KEYS.zcodeModeEnabled, false),
      readSetting<boolean>(APP_SETTING_KEYS.dialecticEnabled, true),
      readSetting<string[]>(APP_SETTING_KEYS.dialecticPrinciples, DEFAULT_DIALECTIC_PRINCIPLES),
      readSetting<boolean>(APP_SETTING_KEYS.agentModeEnabled, false),
      readSetting<string>(APP_SETTING_KEYS.writingStyle, DEFAULT_WRITING_STYLE),
    ])
    set({
      zcodeModeEnabled: zcode,
      dialecticEnabled: dialectic,
      dialecticPrinciples: principles,
      agentModeEnabled: agent,
      writingStyle: writingStyle ?? '',
      loaded: true,
    })
  },

  setZcodeMode: async (v) => {
    await writeSetting(APP_SETTING_KEYS.zcodeModeEnabled, v)
    set({ zcodeModeEnabled: v })
  },

  setDialectic: async (v) => {
    await writeSetting(APP_SETTING_KEYS.dialecticEnabled, v)
    set({ dialecticEnabled: v })
  },

  setDialecticPrinciples: async (p) => {
    await writeSetting(APP_SETTING_KEYS.dialecticPrinciples, p)
    set({ dialecticPrinciples: p })
  },

  setAgentMode: async (v) => {
    await writeSetting(APP_SETTING_KEYS.agentModeEnabled, v)
    set({ agentModeEnabled: v })
  },

  setWritingStyle: async (v) => {
    await writeSetting(APP_SETTING_KEYS.writingStyle, v)
    set({ writingStyle: v })
  },
}))
