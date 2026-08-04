import { create } from 'zustand'

/**
 * 外观偏好（字体/字号/行高/阅读宽度）。
 * 全部通过 CSS 变量实时生效，存 localStorage。
 */

export interface FontOption {
  value: string
  label: string
  /** 应用到 --font-sans 的实际字体栈 */
  stack: string
  /** 应用到 --font-serif 的实际字体栈（同字体的衬线版，没有则回退默认衬线） */
  serifStack: string
}

/** 可选字体清单。value 存 localStorage。 */
export const FONT_OPTIONS: FontOption[] = [
  {
    value: 'system',
    label: '系统默认',
    stack: '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif',
    serifStack: '"Source Serif 4", "Songti SC", "Noto Serif CJK SC", Georgia, serif',
  },
  {
    value: 'songti',
    label: '思源宋体',
    stack: '"Source Serif 4", "Songti SC", "Noto Serif CJK SC", "Source Han Serif SC", Georgia, serif',
    serifStack: '"Source Serif 4", "Songti SC", "Noto Serif CJK SC", "Source Han Serif SC", Georgia, serif',
  },
  {
    value: 'kaiti',
    label: '霞鹜文楷',
    stack: '"LXGW WenKai", "霞鹜文楷", "Kaiti SC", "STKaiti", "KaiTi", serif',
    serifStack: '"LXGW WenKai", "霞鹜文楷", "Kaiti SC", "STKaiti", "KaiTi", serif',
  },
  {
    value: 'heiti',
    label: '思源黑体',
    stack: '"Source Han Sans SC", "Noto Sans CJK SC", "PingFang SC", "Microsoft YaHei", sans-serif',
    serifStack: '"Source Han Sans SC", "Noto Sans CJK SC", "PingFang SC", "Microsoft YaHei", sans-serif',
  },
  {
    value: 'deng',
    label: '等线',
    stack: '"DengXian", "等线", "Microsoft YaHei", sans-serif',
    serifStack: '"DengXian", "等线", "Microsoft YaHei", sans-serif',
  },
]

export interface SizeOption { value: string; label: string; scale: number }
export const FONT_SIZE_OPTIONS: SizeOption[] = [
  { value: 'sm', label: '小', scale: 0.92 },
  { value: 'md', label: '中', scale: 1.0 },
  { value: 'lg', label: '大', scale: 1.12 },
]

export interface LineHeightOption { value: string; label: string; value_num: number }
export const LINE_HEIGHT_OPTIONS: LineHeightOption[] = [
  { value: 'compact', label: '紧凑', value_num: 1.5 },
  { value: 'normal', label: '适中', value_num: 1.7 },
  { value: 'loose', label: '宽松', value_num: 2.0 },
]

export interface WidthOption { value: string; label: string; width: string }
export const READING_WIDTH_OPTIONS: WidthOption[] = [
  { value: 'narrow', label: '窄', width: '640px' },
  { value: 'medium', label: '中', width: '768px' },
  { value: 'wide', label: '宽', width: '920px' },
]

export interface AppearanceState {
  font: string
  fontSize: string
  lineHeight: string
  readingWidth: string
  setFont: (v: string) => void
  setFontSize: (v: string) => void
  setLineHeight: (v: string) => void
  setReadingWidth: (v: string) => void
}

const FONT_KEY = 'autumn-font'
const FONT_SIZE_KEY = 'autumn-font-size'
const LINE_HEIGHT_KEY = 'autumn-line-height'
const READING_WIDTH_KEY = 'autumn-reading-width'

export const useAppearanceStore = create<AppearanceState>((set) => ({
  font: localStorage.getItem(FONT_KEY) || 'system',
  fontSize: localStorage.getItem(FONT_SIZE_KEY) || 'md',
  lineHeight: localStorage.getItem(LINE_HEIGHT_KEY) || 'normal',
  readingWidth: localStorage.getItem(READING_WIDTH_KEY) || 'medium',
  setFont: (v) => { localStorage.setItem(FONT_KEY, v); set({ font: v }) },
  setFontSize: (v) => { localStorage.setItem(FONT_SIZE_KEY, v); set({ fontSize: v }) },
  setLineHeight: (v) => { localStorage.setItem(LINE_HEIGHT_KEY, v); set({ lineHeight: v }) },
  setReadingWidth: (v) => { localStorage.setItem(READING_WIDTH_KEY, v); set({ readingWidth: v }) },
}))

/**
 * 把当前外观偏好应用到 :root 的 CSS 变量。
 * 启动时调一次（main.tsx），设置页改了再调一次。
 */
export function applyAppearance() {
  const s = useAppearanceStore.getState()
  const root = document.documentElement
  const fontOpt = FONT_OPTIONS.find((o) => o.value === s.font) || FONT_OPTIONS[0]
  const sizeOpt = FONT_SIZE_OPTIONS.find((o) => o.value === s.fontSize) || FONT_SIZE_OPTIONS[1]
  const lhOpt = LINE_HEIGHT_OPTIONS.find((o) => o.value === s.lineHeight) || LINE_HEIGHT_OPTIONS[1]
  const wOpt = READING_WIDTH_OPTIONS.find((o) => o.value === s.readingWidth) || READING_WIDTH_OPTIONS[1]
  root.style.setProperty('--font-sans', fontOpt.stack)
  root.style.setProperty('--font-serif', fontOpt.serifStack)
  root.style.setProperty('--font-scale', String(sizeOpt.scale))
  root.style.setProperty('--line-height-base', String(lhOpt.value_num))
  root.style.setProperty('--reading-width', wOpt.width)
}
