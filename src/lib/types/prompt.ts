/**
 * Prompt template system type definitions
 *
 * Phase 1 scope: sink hardcoded prompts into IndexedDB.
 * See docs/09-REDESIGN-INTEGRATION-PLAN.md ch.3 and
 *      docs/playbooks/PHASE-01-prompt-infrastructure.md
 */

/** Prompt module identifier — full set used in Phase 1 */
export type PromptModuleKey =
  // Worldview
  | 'worldview.dimension'
  // Characters
  | 'character.generate'
  | 'character.dimension'
  | 'character.supplement'
  // Outline
  | 'outline.volume'
  | 'outline.chapter'
  // Chapter body
  | 'chapter.content'
  | 'chapter.continue'
  | 'chapter.polish'
  | 'chapter.expand'
  | 'chapter.de-ai'
  // Foreshadow
  | 'foreshadow.generate'
  // Geography / concept map
  | 'geography.concept-map'
  | 'geography.image-map-prompt'
  // —— Future phases ——
  | 'worldview.generate'
  | 'story.generate'
  | 'rules.generate'
  | 'detail.scene'
  | 'import.parse-character'
  | 'import.parse-worldview'
  | 'import.parse-outline'
  | 'import.parse-all'
  | 'import.parse-chunk'
  | 'import.merge-characters'
  // —— Phase 30.2 relationship extraction ——
  | 'relation.extract'
  // —— Phase 26.3 character-driven plot ——
  | 'plot.character-driven'
  // —— Phase 26.4 inspiration reverse-engineering ——
  | 'inspiration.reverse'
  | 'inspiration.reverse.multiworld'
  // —— Phase 25.4 multi-world ——
  | 'world-group.suggest'
  | 'world-group.expand'
  // —— Phase 25.5.2-b inventory ——
  | 'inventory.extract'
  // —— C-1/C-2 codex splitting ——
  | 'codex.extract'
  // —— C-6 key location extraction ——
  | 'location.extract'
  | 'codex.extract'
  | 'location.extract'
  // —— Phase 25.5.2-a story timeline ——
  | 'story-timeline.extract'
  // —— Phase 27.2a scene verification ——
  | 'scene.verify'
  // —— H1.5 history timeline dual agent ——
  | 'history.consult'
  | 'history.storm'
  // —— FB-5 adaptive style learning ——
  | 'style.learn'
  // —— Consistency review / writing insight ——
  | 'review.consistency'
  | 'insight.writer'

/** Template parameter definitions (Phase 12) */
export interface PromptParameter {
  /** Inserted as {{key}} in template; usesXxx for conditional blocks */
  key: string
  /** UI display name */
  label: string
  /** Type: select dropdown / slider / number / text / boolean toggle */
  type: 'select' | 'slider' | 'number' | 'text' | 'boolean'
  /** Options for select type (label equals value) */
  options?: string[]
  /** Slider/number range */
  min?: number
  max?: number
  step?: number
  /** Slider-only: dynamically takes the currently selected model's max output (converted to chars), overriding max. Used for word-count sliders. */
  maxFromModelOutput?: boolean
  /** Default value (determined by type) */
  default: string | number | boolean
  /** Short description (hover or subtitle display) */
  description?: string
  /** Whether user can disable (if disabled, not passed to AI; maps to {{#if usesXxx}} conditional) */
  optional?: boolean
}

/** Single example (added in Phase 12, UI enabled in P15) */
export interface PromptExample {
  id: string
  text: string
  /** 1-5 rating; user-marked good/bad degree */
  rating?: number
  source: 'system' | 'ai-generated' | 'user-marked'
  /** Note */
  note?: string
  createdAt: number
}

/** Prompt template table row */
export interface PromptTemplate {
  id?: number
  scope: 'system' | 'user'
  moduleKey: PromptModuleKey
  promptType: string
  name: string
  description: string
  systemPrompt: string
  userPromptTemplate: string
  variables: string[]
  modelOverride?: {
    temperature?: number
    maxTokens?: number
  }
  parentId?: number
  isActive: boolean

  // ── Phase 12 new fields (all optional, backward-compatible) ───────────────────────
  /** Marked as "default recommendation" — UI badge */
  isDefault?: boolean
  /** Genre pack membership (e.g. ['xuanhuan'] ['yanqing']); empty = generic */
  genres?: string[]
  /** Template parameters (sliders / options / numbers, etc.) */
  parameters?: PromptParameter[]
  /** Good/bad examples (few-shot, UI enabled in P15) */
  examples?: {
    good?: PromptExample[]
    bad?: PromptExample[]
  }
  /** Length mode marker (short / medium / long) — affects default params */
  lengthMode?: 'short' | 'medium' | 'long'

  createdAt: number
  updatedAt: number
}

/** Variable dictionary passed at render time — all possible fields listed at once */
export interface PromptVariableContext {
  // Project-level
  projectName?: string
  genres?: string
  description?: string
  // Worldview
  worldOrigin?: string
  naturalEnv?: string
  humanityEnv?: string
  worldContext?: string
  existingWorldview?: string
  // Story
  storyCore?: string
  // Characters
  characters?: string
  existingCharacters?: string
  characterName?: string
  characterInfo?: string
  // Writing rules
  rules?: string
  // Outline
  volumeTitle?: string
  volumeSummary?: string
  prevVolumeSummary?: string
  targetWordCount?: number
  estimatedVolumes?: number | string
  // Chapter
  chapterTitle?: string
  chapterSummary?: string
  previousChapterEnding?: string
  existingContent?: string
  // Edit/polish
  text?: string
  instruction?: string
  // Foreshadow
  existingForeshadows?: string
  // Concept map
  overview?: string
  locationList?: string
  locationNames?: string
  locationTypes?: string
  imageStyle?: string
  // General
  dimension?: string
  categoryName?: string
  fieldSchema?: string
  existingEntries?: string
  supplementTags?: string
  sourceText?: string
  allowedTags?: string
  knownItemNames?: string
  userHint?: string
  // Fallback (any custom key)
  [extra: string]: string | number | undefined
}
