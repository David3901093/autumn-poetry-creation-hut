/** Role classification (v3 §2.1 — extended with npc / extra) */
export type CharacterRole =
  | 'protagonist'    // protagonist
  | 'antagonist'     // antagonist
  | 'supporting'     // key supporting role
  | 'minor'          // minor character
  | 'npc'            // NPC (compact list display)
  | 'extra'          // extra (table row: name/debut/chapter/role/ending)

/** Screen-time weight (R1: orthogonal to alignment) */
export type CharacterRoleWeight = 'main' | 'secondary' | 'npc' | 'extra'

/** Alignment grid: moral axis */
export type CharacterMoralAxis = 'good' | 'neutral' | 'evil'

/** Alignment grid: order axis */
export type CharacterOrderAxis = 'lawful' | 'neutral' | 'chaotic'

/** Legacy binary alignment, kept only for backward compatibility. New code uses moralAxis/orderAxis. */
export type CharacterAlignment = 'good' | 'evil'

/** Character */
export interface Character {
  id?: number
  projectId: number
  name: string
  /** Compatibility field: always derived from roleWeight + moralAxis, no longer an independent input. */
  role: CharacterRole
  roleWeight: CharacterRoleWeight
  moralAxis: CharacterMoralAxis
  orderAxis: CharacterOrderAxis
  /** @deprecated Legacy binary alignment. New code uses moralAxis/orderAxis. */
  alignment?: CharacterAlignment
  shortDescription: string   // one-line summary
  appearance: string         // appearance
  personality: string        // personality
  background: string         // background story
  motivation: string         // motivation
  abilities: string          // abilities
  relationships: string      // relationship description (JSON string)
  arc: string                // character arc / growth line

  // ── AI review / writing insight extended fields (consistency-review / writer-insight) ──
  psychologicalProfile?: string   // psychological profile
  portraitDetail?: string         // portrait sketch
  demeanorDescription?: string    // demeanor description

  // ── v3 §2.1 new fields: extra character cards ───────────────────────────────
  /** Permanent location / starting location */
  location?: string
  /** First appearance (chapter number or free text) */
  firstAppearance?: string
  /** Role played in the story (v3 §2.1 table row field) */
  storyRole?: string
  /** Ending trajectory */
  ending?: string

  // ── Phase G2 new fields ──
  /** First appearance chapter ID */
  firstAppearChapterId?: number | null
  /** Active chapter range (e.g. "1-30, 45-60") */
  activeChapterRange?: string
  /** Exit / death chapter ID */
  exitChapterId?: number | null

  // ── Phase 25.4 multi-world ──
  /** Home world group ID (null = protagonist / cross-world character) */
  homeWorldGroupId?: number | null
  /** Whether a cross-world character (protagonist, system spirit, etc.) */
  isCrossWorld?: boolean

  createdAt: number
  updatedAt: number
}

// (Faction interface removed in C2 / DB v29: factions merged into codex entries.)
