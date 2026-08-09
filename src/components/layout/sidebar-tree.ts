import type { ComponentType } from 'react'
import {
  FileText, Library, Globe, Mountain, Users2, Sparkles,
  UserCircle, UsersRound, User, Footprints, Network,
  Ruler, BookOpen, FilePen, Eye,
  FileCog, History, Upload, Download, Settings,
  Map, ClipboardList, GitBranch, Clock, MapPin, Scale,
  Drama, Package, CalendarClock, ScanSearch, Coins, Feather,
} from 'lucide-react'

/**
 * Sidebar module IDs starting from Phase 4.
 * Each leaf = one panel. Placeholder leaves are also registered here.
 */
export type SidebarModule =
  // Project info
  | 'info'
  | 'references'
  | 'inspiration'              // Phase 26.4 — inspiration reverse-engineering

  // Settings library
  | 'world-overview'        // Phase 25.4 — world overview (multi-world)
  | 'world-rules'           // Phase 32 — reality vs fantasy
  | 'worldview-origin'      // placeholder (P5)
  | 'worldview-natural'     // placeholder (P5)
  | 'worldview-humanity'    // placeholder (P6)
  | 'story-design'          // = old story-core
  | 'characters'            // character generation
  | 'characters-main'       // main characters
  | 'characters-minor'      // placeholder (P7)
  | 'characters-npc'        // placeholder (P7)
  | 'characters-extra'      // placeholder (P7)
  | 'relations'             // relationship network
  | 'geography'             // geography (legacy)
  | 'locations'             // key locations (Phase 25.3)
  | 'history'               // historical timeline
  // standalone 'codex' sidebar entry removed in C4: entries edited inline in natural/humanity panels

  // Writing area
  | 'rules'
  | 'outline'
  | 'detailed-outline'      // detailed outline: scene-level chapter breakdown
  | 'character-driven-plot'  // Phase 26.3 — character-driven plot
  | 'chapters-list'         // placeholder (P8)
  | 'editor'
  | 'foreshadow'
  | 'style-learning'        // FB-5 adaptive style learning

  // Master studies (top-level)
  | 'master-studies'

  // Prompt library (top-level)
  | 'prompts'

  // Settings area
  | 'version-history'       // placeholder (P9)
  | 'help'                // help panel
  | 'import-doc'            // placeholder (P10)
  | 'export'                // = DataManagementPanel (export entry)
  | 'usage-stats'           // = UsageStatsPage (AI consumption stats)
  | 'settings'              // = AIConfigPanel
  | 'data-management'       // data management

  // State table (A1)
  | 'state-table'

  // Inventory (Phase 25.5.2-b)
  | 'inventory'

  // Story timeline (Phase 25.5.2-a)
  | 'story-timeline'

  // Scene verification (Phase 27.2a)
  | 'scene-verify'

  // Global story arc (Phase B)
  | 'story-arc'

  // World map (Phase 20)
  | 'world-map'
  // legacy aliases: routes still compatible but no longer appear in sidebar
  | 'power-system'
  | 'story-core' | 'backup'

// ── 树节点 ────────────────────────────────────────────────────────────

export interface TreeLeaf {
  kind: 'leaf'
  id: SidebarModule
  label: string
  icon: ComponentType<{ className?: string }>
}

export interface TreeBranch {
  kind: 'branch'
  /** Collapse state key, must be unique */
  branchId: string
  label: string
  icon?: ComponentType<{ className?: string }>
  children: TreeNode[]
}

export type TreeNode = TreeLeaf | TreeBranch

export interface TreeSection {
  /** Section identifier; top-level sections may also be direct leaves (e.g. prompt library) */
  sectionId: string
  label: string
  icon?: ComponentType<{ className?: string }>
  /** Top-level direct leaf (prompt library) — single click enters the panel */
  rootLeaf?: TreeLeaf
  /** Otherwise has tree structure */
  children?: TreeNode[]
}

// ── Data ─────────────────────────────────────────────────────────────

const leaf = (id: SidebarModule, label: string, icon: ComponentType<{ className?: string }>): TreeLeaf =>
  ({ kind: 'leaf', id, label, icon })

export const NAV_TREE: TreeSection[] = [
  {
    sectionId: 'project',
    label: '著作信息',
    children: [
      leaf('info',         '项目概况', FileText),
      leaf('inspiration',  '灵感反推', Sparkles),
      leaf('references',   '项目参考', Library),
    ],
  },
  {
    sectionId: 'lib',
    label: '设定库',
    children: [
      leaf('world-overview', '世界总览', Globe),
      {
        kind: 'branch',
        branchId: 'lib.worldview',
        label: '世界观',
        icon: Globe,
        children: [
          leaf('world-rules',        '真实与幻想', Scale),
          leaf('worldview-origin',   '世界起源', Sparkles),
          leaf('worldview-natural',  '自然环境', Mountain),
          leaf('worldview-humanity', '人文环境', Users2),
          leaf('history',            '历史年表', Clock),
          leaf('world-map',          '世界地图', Map),
        ],
      },
      leaf('story-design', '故事设计', BookOpen),
      {
        kind: 'branch',
        branchId: 'lib.characters',
        label: '角色设计',
        icon: UsersRound,
        children: [
          leaf('characters',         '角色生成', UserCircle),
          leaf('characters-main',    '主要角色', UserCircle),
          leaf('characters-minor',   '次要角色', User),
          leaf('characters-npc',     'NPC',      UsersRound),
          leaf('characters-extra',   '路人',     Footprints),
          leaf('relations',          '关系网',   Network),
        ],
      },
    ],
  },
  {
    sectionId: 'create',
    label: '创作区',
    children: [
      leaf('rules',            '创作规则', Ruler),
      leaf('outline',          '大纲',     BookOpen),
      leaf('detailed-outline',   '细纲',     ClipboardList),
      leaf('character-driven-plot', '角色驱动', Drama),
      leaf('story-arc',        '故事线',   GitBranch),
      leaf('chapters-list',    '章节',     FilePen),
      leaf('foreshadow',       '伏笔',     Eye),
      leaf('style-learning',   '文风学习', Feather),
      leaf('locations',        '重要地点', MapPin),
      leaf('state-table',      '状态表',   ClipboardList),
      leaf('inventory',        '物品栏',   Package),
      leaf('story-timeline',   '故事年表', CalendarClock),
      leaf('scene-verify',     '场景考证', ScanSearch),
    ],
  },
  // 作品学习已整合进「项目参考 → 深度分析」tab（Phase 20）
  {
    sectionId: 'prompts',
    label: '提示词库',
    icon: FileCog,
    rootLeaf: leaf('prompts', '提示词库', FileCog),
  },
  {
    sectionId: 'system',
    label: '设置区',
    children: [
      leaf('version-history',  '版本历史', History),
      leaf('help',             '使用帮助', BookOpen),
      leaf('import-doc',       '导入',     Upload),
      leaf('export',           '导出',     Download),
      leaf('usage-stats',      '消耗统计', Coins),
      leaf('settings',         '设置',     Settings),
    ],
  },
]

// ── 工具 ─────────────────────────────────────────────────────────────

/** 找到包含某 module 的所有 branch 的 branchId 链（用于默认展开） */
export function getBranchChain(target: SidebarModule): string[] {
  const chain: string[] = []
  function walk(nodes: TreeNode[], path: string[]): boolean {
    for (const n of nodes) {
      if (n.kind === 'leaf' && n.id === target) {
        chain.push(...path)
        return true
      }
      if (n.kind === 'branch' && walk(n.children, [...path, n.branchId])) {
        return true
      }
    }
    return false
  }
  for (const sec of NAV_TREE) {
    if (sec.children && walk(sec.children, [])) break
    if (sec.rootLeaf?.id === target) break
  }
  return chain
}
