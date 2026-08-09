import type { PromptVariableContext } from '../types'

/**
 * 实时预览用的样例变量字典。
 *
 * 覆盖 Phase 1 全部 13 条系统模板用到的所有变量。
 * 让用户在编辑模板时能即时看到"如果实战这模板长这样"。
 *
 * 条件块变量（isSummary / hasNoForeshadows）默认空字符串 → 条件块默认隐藏。
 */
export const PREVIEW_VARS: PromptVariableContext = {
  // 项目级
  projectName: '示例小说·尘雪长歌',
  genres: '现实主义 / 历史文学',
  description: '一个普通人在时代洪流中，于沉默与选择之间寻找自我的故事',
  // 世界观
  worldOrigin: '晚清民初，新旧交替，传统秩序崩塌，西学东渐，众生浮沉...',
  naturalEnv: '江南水乡与北方平原，四季分明，江河纵横',
  humanityEnv: '士绅阶层与市井平民并存，新旧思潮碰撞，礼法与自由并存',
  worldContext: '【世界观摘要】这是一个处于剧变时代的乡土中国，新旧文化交汇，人物在时代洪流中寻求出路。',
  existingWorldview: '已有：地理 — 江南水乡与北方平原；社会 — 传统宗族与新兴学堂并存。',
  // 故事
  storyCore: '【故事核心】一位乡村教师在动荡年代中守护学生，面对信仰与生存的抉择，最终在沉默中领悟生命的意义。',
  // 角色
  characters: '沈砚之（主角）：性格沉静内敛，执教三十载，内心藏着对时代的追问。\n柳婉清（女主）：新式学堂学生，理想主义，渴望走出乡土。',
  existingCharacters: '沈砚之（主角）、柳婉清（学生）',
  characterName: '沈砚之',
  characterInfo: '主角，乡村教师，沉默寡言，内心敏感而坚定',
  // 创作规则
  rules: '风格：沉静克制，白描为主；节奏：以日常细节积蓄情感张力，拒绝无意义的情节加速',
  // 大纲
  volumeTitle: '第一卷 · 微雨初歇',
  volumeSummary: '沈砚之回到故乡执教，在与村民、学生的日常交往中，逐渐察觉时代的暗流涌动。',
  prevVolumeSummary: '（这是第一卷）',
  targetWordCount: 300000,
  estimatedVolumes: 3,
  // 章节
  chapterTitle: '第一章 · 归途',
  chapterSummary: '沈砚之在深秋的雨夜回到阔别十年的故乡，发现学堂已破败不堪，村中老人寥寥无几。',
  previousChapterEnding: '他推开那扇吱呀作响的木门，屋里透出一丝陈旧的气息。',
  existingContent: '沈砚之站在学堂门口，望着屋檐上积满的青苔，忽然想起十年前离开时，这里还坐满了孩子的读书声。\n他深吸一口气，迈步走了进去。',
  // 编辑/润色
  text: '沈砚之放下书，望着窗外的雨，久久未动。',
  instruction: '增加环境描写和心理独白，体现人物内心的孤独感',
  // 伏笔
  existingForeshadows: '【已有】老照片 — 在第二章主角整理旧物时发现，回收点在第三卷。',
  hasNoForeshadows: '',
  // 概念地图
  overview: '江南水乡与北方平原，主要城镇依运河与铁路分布。',
  locationList: '- 青溪镇（town）：主角故乡，运河沿岸小城镇\n- 苏州城（city）：区域中心城市\n- 文澜书院（institution）：当地唯一的新式学堂',
  locationNames: '青溪镇, 苏州城, 文澜书院, 梅村, 石塘湾',
  locationTypes: 'town, city, institution',
  imageStyle: 'ink wash painting style ancient China map, muted tones, hand-drawn parchment',
  // 通用
  dimension: '地理环境',
  userHint: '风格偏向悬疑',
  // 条件标志（默认空，预览不展示对应分支；用户可改样例字典查看分支）
  isSummary: '',
}
