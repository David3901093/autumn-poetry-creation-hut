import { create } from 'zustand'

/**
 * 创作大类。
 * - novel    小说（storyforge 原有功能）
 * - essay    散文
 * - script   剧本
 * - poetry   诗歌
 * - custom   自定义类别
 */
export type Category = 'novel' | 'essay' | 'script' | 'poetry' | 'custom'

export const CATEGORY_OPTIONS: { value: Category; label: string; desc: string; firstNoun: string }[] = [
  { value: 'novel',   label: '小说', desc: '长篇叙事 · 世界观/角色/章节', firstNoun: '部小说' },
  { value: 'essay',   label: '散文', desc: '自由抒写 · 多形态', firstNoun: '篇散文' },
  { value: 'script',  label: '剧本', desc: '场景/人物表/对白', firstNoun: '部剧本' },
  { value: 'poetry',  label: '诗歌', desc: '现代诗/古体/词', firstNoun: '组诗歌' },
  { value: 'custom',  label: '自定义', desc: '用户自定义类别', firstNoun: '部自定义文创' },
]

const STORAGE_KEY = 'autumn-active-category'

interface CategoryStore {
  active: Category
  setActive: (c: Category) => void
}

/**
 * 全局顶栏当前激活的大类。持久化到 localStorage，
 * 用户切一次就记住，下次进来还在那个大类。
 */
export const useCategoryStore = create<CategoryStore>((set) => ({
  active: (localStorage.getItem(STORAGE_KEY) as Category) || 'novel',
  setActive: (c) => {
    localStorage.setItem(STORAGE_KEY, c)
    set({ active: c })
  },
}))
