/**
 * 题材元数据 — Phase E1
 *
 * 每个题材的结构化元信息：反模式、节奏策略、典型结构。
 * 用于 AI 生成时注入额外约束。
 */

export interface GenreMetadata {
  id: string
  label: string
  emoji: string
  description: string
  /** AI 应避免的套路 */
  antiPatterns: string[]
  /** 节奏策略 */
  pacingStrategy: string
  /** 典型结构（用于大纲生成参考） */
  typicalStructure: { title: string; description: string }[]
}

export const GENRE_METADATA: GenreMetadata[] = [
  // ── 现实主义 ──
  {
    id: 'realism',
    label: '现实主义',
    emoji: '🌃',
    description: '日常感、内心戏与时代切片，注重细节真实与人物复杂性',
    antiPatterns: [
      '避免脱离现实的巧合推动剧情',
      '避免说教性过强的全知叙述',
      '避免人物行为不符合社会背景与阶层逻辑',
      '避免忽视细节真实感，用形容词代替描写',
      '避免"爽文式"逆袭，人物命运须有内在逻辑',
    ],
    pacingStrategy: '整体平稳推进，关键节点适度加速，用日常细节积蓄情感张力，拒绝无意义的情节加速',
    typicalStructure: [
      { title: '日常', description: '建立人物的日常生活、社会关系与困境' },
      { title: '变化', description: '打破平衡的事件，推动人物做出选择' },
      { title: '挣扎', description: '矛盾深化，内心与外部冲突交织' },
      { title: '蜕变', description: '人物在困境中成长或妥协，结局未必圆满' },
    ],
  },
  {
    id: 'criticism',
    label: '批判现实',
    emoji: '⚡',
    description: '以文学为镜，揭示社会矛盾与人性困境',
    antiPatterns: [
      '避免口号式批判取代文学描写',
      '避免人物沦为议题的传声筒',
      '避免只有揭露没有深度的人文关怀',
    ],
    pacingStrategy: '以事件为切入点，层层剥开社会结构，人物命运与时代背景相互映照',
    typicalStructure: [
      { title: '呈现', description: '展示日常中的异常，揭示问题切口' },
      { title: '深入', description: '多方视角揭示问题根源' },
      { title: '冲突', description: '个体与结构的正面碰撞' },
      { title: '回响', description: '问题未必解决，但留下思考空间' },
    ],
  },
  {
    id: 'everyday',
    label: '日常叙事',
    emoji: '🍵',
    description: '聚焦琐碎日常，以小见大，追求语言的精确与克制',
    antiPatterns: [
      '避免日常变成流水账',
      '避免强行制造戏剧冲突',
      '避免忽视日常中的诗意与荒诞',
    ],
    pacingStrategy: '极简节奏，靠细节密度与语言质地而非事件密度驱动阅读',
    typicalStructure: [
      { title: '切片', description: '选取生活的一个横截面' },
      { title: '渗透', description: '在日常表象下渗透情感暗流' },
      { title: '涟漪', description: '微小事件引发连锁反应' },
      { title: '余韵', description: '开放式收束，留白给读者' },
    ],
  },
  {
    id: 'social',
    label: '社会问题',
    emoji: '🏛️',
    description: '聚焦某一社会议题，多角度呈现群体困境',
    antiPatterns: [
      '避免单一视角的片面化',
      '避免用数据/报告式语言替代文学叙事',
      '避免人物沦为议题符号',
    ],
    pacingStrategy: '从个体故事切入，逐步扩展到群体图景，节奏由内向外扩散',
    typicalStructure: [
      { title: '个案', description: '以某个人物的遭遇为入口' },
      { title: '群像', description: '展开更多人的处境，形成群像' },
      { title: '结构性', description: '揭示个体困境背后的结构性原因' },
      { title: '无解', description: '不强行给出解决方案，呈现复杂性的真相' },
    ],
  },
  // ── 历史 ──
  {
    id: 'historical',
    label: '历史文学',
    emoji: '📜',
    description: '以史实或考据为基础，重构特定历史时期的社会与人性',
    antiPatterns: [
      '避免严重违背历史常识（非架空时）',
      '避免用现代思维与话语直接套用于古人',
      '避免人物脸谱化，帝王将相须有其复杂动机',
      '避免历史沦为情节背景板而非参与叙事',
    ],
    pacingStrategy: '大事件为节奏锚点，以日常生活细节还原历史质感，避免朝堂戏脸谱化',
    typicalStructure: [
      { title: '入局', description: '特定历史节点切入，人物进入历史洪流' },
      { title: '沉浮', description: '历史事件推演，人物在时代中做出选择' },
      { title: '转折', description: '历史变局，命运分岔' },
      { title: '余响', description: '时代落幕后的个体命运回响' },
    ],
  },
  {
    id: 'biography',
    label: '传记小说',
    emoji: '🖋️',
    description: '以真实人物为原型，结合文学想象，还原一个人的完整生命',
    antiPatterns: [
      '避免传记变成履历罗列',
      '避免为美化原型而删除矛盾面',
      '避免过度虚构偏离人物真实气质',
    ],
    pacingStrategy: '以人生阶段为节奏单元，注重关键抉择时刻的深度刻画',
    typicalStructure: [
      { title: '少年', description: '原生家庭、教育、人格形成期' },
      { title: '中年', description: '事业与抉择、高峰与危机' },
      { title: '暮年', description: '回望与和解，未竟之事' },
      { title: '评价', description: '历史与自我评价的落差' },
    ],
  },
  // ── 时代 ──
  {
    id: 'revolution',
    label: '革命文学',
    emoji: '🔥',
    description: '以革命与变革时代为背景，关注理想、牺牲与人性',
    antiPatterns: [
      '避免概念化叙事取代人物描写',
      '避免英雄形象完美无瑕',
      '避免忽视革命中普通个体的代价',
    ],
    pacingStrategy: '以历史进程为外在线，以人物内心成长为内在线，双线交织',
    typicalStructure: [
      { title: '觉醒', description: '时代背景下人物的思想转变' },
      { title: '投身', description: '加入变革洪流，付出代价' },
      { title: '考验', description: '理想与现实的冲突，信仰的动摇与坚守' },
      { title: '代价', description: '变革的完成与个人的牺牲或失落' },
    ],
  },
  {
    id: 'epoch',
    label: '时代变迁',
    emoji: '📅',
    description: '以几代人的视角呈现一个时代的起落',
    antiPatterns: [
      '避免沦为编年体流水账',
      '避免每代人物设定雷同',
      '避免时代只有宏大叙事，没有日常生活',
    ],
    pacingStrategy: '以代际更替为节奏单元，每代人有独立的故事弧线，同时形成整体对照',
    typicalStructure: [
      { title: '旧世', description: '旧秩序的日常生活与裂痕' },
      { title: '裂变', description: '时代巨变，老一代与新一代的分歧' },
      { title: '新生', description: '新一代在废墟上建立新生活' },
      { title: '循环', description: '历史以不同面貌重现，留下思考' },
    ],
  },
  // ── 乡土 / 家族 ──
  {
    id: 'rural',
    label: '乡土文学',
    emoji: '🌾',
    description: '乡土中国的风土人情、传统与现代的碰撞',
    antiPatterns: [
      '避免将乡村浪漫化或妖魔化',
      '避免人物沦为地方符号',
      '避免方言/民俗堆砌而无实质叙事功能',
    ],
    pacingStrategy: '以节气/农事/节庆为时间节奏，日常密度高，重大事件克制处理',
    typicalStructure: [
      { title: '土地', description: '土地、家族、习俗的日常图景' },
      { title: '进城', description: '青年离乡，城乡碰撞' },
      { title: '断裂', description: '传统瓦解，代际冲突' },
      { title: '回望', description: '回不去的故乡，或新的融合' },
    ],
  },
  {
    id: 'family',
    label: '家族史诗',
    emoji: '👨‍👩‍👧‍👦',
    description: '以家族为轴心，跨越数代呈现兴衰史',
    antiPatterns: [
      '避免每个角色都成为主角争夺笔墨',
      '避免家族史沦为族谱式罗列',
      '避免只有宏大叙事，没有具体场景',
    ],
    pacingStrategy: '以家族重大事件（婚丧嫁娶、分家、迁徙）为节奏节点，日常细节填充其间',
    typicalStructure: [
      { title: '奠基', description: '第一代创业，家族规则与价值观确立' },
      { title: '鼎盛', description: '第二代扩展，内部矛盾初显' },
      { title: '裂变', description: '第三代分崩，新旧观念激烈冲突' },
      { title: '余烬', description: '家族式微或转型，个体寻找新出路' },
    ],
  },
  // ── 先锋 / 实验 ──
  {
    id: 'avantgarde',
    label: '先锋小说',
    emoji: '🔮',
    description: '打破传统叙事，探索语言与结构的可能性',
    antiPatterns: [
      '避免形式实验取代思想深度',
      '避免为陌生化而陌生化，丧失可读性',
      '避免忽视人物情感作为叙事根基',
    ],
    pacingStrategy: '节奏由形式实验主导，可非线性，但须有内在逻辑与情感线索贯穿',
    typicalStructure: [
      { title: '解构', description: '对传统叙事模式的颠覆与质疑' },
      { title: '重组', description: '以新形式重新讲述一个核心故事' },
      { title: '消解', description: '意义在语言游戏中不断延宕' },
      { title: '重构', description: '在废墟上重建新的理解方式' },
    ],
  },
  {
    id: 'streamofconsciousness',
    label: '意识流',
    emoji: '💭',
    description: '以人物意识流动为叙事主线，模糊内心与外部边界',
    antiPatterns: [
      '避免意识流变成无序的心理独白',
      '避免完全抛弃场景与人物关系',
      '避免时间跳跃毫无信号，读者完全迷失',
    ],
    pacingStrategy: '以意识流动的节奏替代事件节奏，用意象与联想建立内在时间线',
    typicalStructure: [
      { title: '触发', description: '某个感官或记忆触发意识流动' },
      { title: '漫游', description: '意识在过去/现在/想象中自由穿行' },
      { title: '聚焦', description: '意识流归拢到一个核心领悟' },
      { title: '回归', description: '回到外部世界，但已不同' },
    ],
  },
  {
    id: 'postmodern',
    label: '后现代',
    emoji: '🎭',
    description: '反讽、拼贴、元叙事，质疑宏大叙事与确定性',
    antiPatterns: [
      '避免反讽变成单纯的戏谑',
      '避免元叙事技巧喧宾夺主',
      '避免消解一切而没有任何立场',
    ],
    pacingStrategy: '多层叙事交织，节奏由叙事层次的切换而非事件推进',
    typicalStructure: [
      { title: '叙事', description: '表面故事展开，暗含不稳定信号' },
      { title: '裂缝', description: '叙事逻辑出现断裂，读者被迫反思' },
      { title: '解构', description: '暴露叙事建构过程本身' },
      { title: '悬置', description: '不提供最终答案，意义悬置' },
    ],
  },
  // ── 女性 ──
  {
    id: 'feminine',
    label: '女性写作',
    emoji: '🌸',
    description: '以女性经验与视角为核心的叙事，关注身体、欲望与权力',
    antiPatterns: [
      '避免将女性经验窄化为情感/婚姻',
      '避免自我东方主义式迎合外部凝视',
      '避免人物只有性别标签而无个体复杂性',
    ],
    pacingStrategy: '以女性主体意识的发展为节奏线索，内在成长重于外部事件',
    typicalStructure: [
      { title: '被定义', description: '在社会性别角色中的日常' },
      { title: '觉察', description: '开始审视自身处境与情感' },
      { title: '挣脱', description: '主动选择，付出代价' },
      { title: '自立', description: '建立独立的主体身份，不必完美' },
    ],
  },
  // ── 心理 / 寓言 ──
  {
    id: 'psychological',
    label: '心理小说',
    emoji: '🧠',
    description: '深入人物内心，以心理冲突为主要叙事动力',
    antiPatterns: [
      '避免心理描写变成标签式贴标签',
      '避免内心独白与行为严重脱节',
      '避免精神分析术语直接入文',
    ],
    pacingStrategy: '以心理变化的微妙阶段为节奏，外部事件为心理展开提供触发点',
    typicalStructure: [
      { title: '表象', description: '人物表面的正常生活' },
      { title: '裂痕', description: '内心的矛盾开始浮现' },
      { title: '深渊', description: '心理冲突的全面爆发' },
      { title: '整合', description: '与自我达成某种和解或接受' },
    ],
  },
  {
    id: 'allegory',
    label: '寓言小说',
    emoji: '🦊',
    description: '以象征与隐喻讲述故事，表层叙事与深层寓意并存',
    antiPatterns: [
      '避免寓意过于直白，丧失文学性',
      '避免表层故事无法独立成立',
      '避免每个细节都强行赋予象征意义',
    ],
    pacingStrategy: '表层故事与深层寓意双线并行，节奏由表层故事驱动，寓意逐步浮现',
    typicalStructure: [
      { title: '寓言起点', description: '一个看似平常的起始情境' },
      { title: '象征层', description: '表层事件开始映射更深层意义' },
      { title: '揭示', description: '寓言的寓意在关键节点显露' },
      { title: '回响', description: '寓意在读者心中持续发酵' },
    ],
  },
  {
    id: 'existential',
    label: '存在主义',
    emoji: '🌀',
    description: '追问存在的意义、自由与荒诞、个体的孤独与选择',
    antiPatterns: [
      '避免哲学宣言替代文学叙事',
      '避免人物沦为哲学命题的载体',
      '避免结尾强行给出答案',
    ],
    pacingStrategy: '节奏由人物的存在困境推进，外部事件是内心追问的引信',
    typicalStructure: [
      { title: '庸常', description: '人物在庸常生活中隐约感到荒诞' },
      { title: '觉醒', description: '存在困境被某个事件尖锐化' },
      { title: '抉择', description: '面对自由选择及其重负' },
      { title: '承担', description: '在无意义中主动创造意义' },
    ],
  },
  {
    id: 'surrealism',
    label: '魔幻现实',
    emoji: '🪞',
    description: '在日常现实中自然融入超现实元素，不打破叙事逻辑',
    antiPatterns: [
      '避免魔幻元素脱离现实土壤',
      '避免为奇观而奇观',
      '避免魔幻与现实界限过于清晰（应浑然一体）',
    ],
    pacingStrategy: '现实与魔幻的边界模糊，节奏由现实生活的逻辑推进，魔幻自然嵌入',
    typicalStructure: [
      { title: '现实', description: '建立具体的现实世界' },
      { title: '渗透', description: '超现实元素自然渗入日常生活' },
      { title: '共生', description: '现实与魔幻形成新的叙事常态' },
      { title: '余音', description: '魔幻退去，现实已被永久改变' },
    ],
  },
  // ── 推理（严肃向） ──
  {
    id: 'detection',
    label: '侦探推理',
    emoji: '🔍',
    description: '逻辑推理、信息控制、伏笔精密回收',
    antiPatterns: [
      '避免凶手身份过早暴露',
      '避免线索出现但不回收',
      '避免超自然/巧合代替逻辑推理',
      '避免侦探角色全知全能',
    ],
    pacingStrategy: '节奏由松到紧，前 1/3 铺设谜面与误导，中段反转，尾段加速揭示',
    typicalStructure: [
      { title: '谜面', description: '案件发生、角色登场、表面线索展示' },
      { title: '调查', description: '深入挖掘、嫌疑人盘查、伏笔布局' },
      { title: '误导', description: '假象破灭、新线索出现、视角反转' },
      { title: '真相', description: '逻辑推演、揭开谜底、收束伏笔' },
    ],
  },
  {
    id: 'suspense',
    label: '悬疑文学',
    emoji: '🌑',
    description: '氛围营造、心理悬疑、不可靠叙事',
    antiPatterns: [
      '避免悬念靠拖沓维持而非内在张力',
      '避免惊悚元素堆砌替代心理深度',
      '避免结局机械降神',
    ],
    pacingStrategy: '以信息差制造紧张感，逐步缩小安全空间，真相揭示在最后一刻',
    typicalStructure: [
      { title: '不安', description: '日常中的异常信号，不安感萌芽' },
      { title: '深入', description: '追查真相，危险逐步逼近' },
      { title: '反转', description: '信任崩塌，新的谜团出现' },
      { title: '揭露', description: '真相揭示，但余留不安' },
    ],
  },
]

/**
 * 根据题材 ID 获取元数据
 */
export function getGenreMetadata(genreId: string): GenreMetadata | undefined {
  return GENRE_METADATA.find(g => g.id === genreId)
}

/**
 * 构建题材约束上下文（注入 AI prompt）
 */
export function buildGenreConstraintContext(genreId: string): string {
  const meta = getGenreMetadata(genreId)
  if (!meta) return ''

  const parts: string[] = [`【题材约束：${meta.label}】`]

  if (meta.antiPatterns.length > 0) {
    parts.push(`反模式（请避免）：${meta.antiPatterns.join('；')}`)
  }
  if (meta.pacingStrategy) {
    parts.push(`节奏策略：${meta.pacingStrategy}`)
  }

  return parts.join('\n')
}
