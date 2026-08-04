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
  loaded: boolean

  load: () => Promise<void>
  setZcodeMode: (v: boolean) => Promise<void>
  setDialectic: (v: boolean) => Promise<void>
  setDialecticPrinciples: (p: string[]) => Promise<void>
  setAgentMode: (v: boolean) => Promise<void>
}

/** 默认思辨子原则（全开） */
export const DEFAULT_DIALECTIC_PRINCIPLES = ['source', 'quest', 'truth', 'eval', 'multi', 'modern']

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
  loaded: false,

  load: async () => {
    const [zcode, dialectic, principles, agent] = await Promise.all([
      readSetting<boolean>(APP_SETTING_KEYS.zcodeModeEnabled, false),
      readSetting<boolean>(APP_SETTING_KEYS.dialecticEnabled, true),
      readSetting<string[]>(APP_SETTING_KEYS.dialecticPrinciples, DEFAULT_DIALECTIC_PRINCIPLES),
      readSetting<boolean>(APP_SETTING_KEYS.agentModeEnabled, false),
    ])
    set({ zcodeModeEnabled: zcode, dialecticEnabled: dialectic, dialecticPrinciples: principles, agentModeEnabled: agent, loaded: true })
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
}))
