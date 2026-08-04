/**
 * 内置典籍库 -- Agent 工具的数据源。
 *
 * 50 篇精选经典古文/诗词，每篇含关键段落（非全文，控制体积）。
 * 按分类索引，支持关键词搜索。
 *
 * 用动态 import 按需加载（不进主 bundle）：
 *   const { searchClassics } = await import('./classics')
 */

export interface ClassicEntry {
  id: string
  title: string
  author: string
  dynasty: string
  category: 'shijing' | 'chuci' | 'shichuan' | 'tangshi' | 'songci' | 'guwen' | 'zhexue'
  /** 原文节选（关键段落） */
  text: string
  /** 简要注释 */
  note?: string
}

export const CATEGORY_LABELS: Record<string, string> = {
  shijing: '诗经',
  chuci: '楚辞',
  shichuan: '史传',
  tangshi: '唐诗',
  songci: '宋词',
  guwen: '古文',
  zhexue: '哲学',
}

const CLASSICS: ClassicEntry[] = [
  // ── 诗经 ──
  { id: 'sj-guanju', title: '关雎', author: '佚名', dynasty: '周', category: 'shijing',
    text: '关关雎鸠，在河之洲。窈窕淑女，君子好逑。参差荇菜，左右流之。窈窕淑女，寤寐求之。求之不得，寤寐思服。悠哉悠哉，辗转反侧。',
    note: '诗经·国风·周南第一篇，爱情诗之祖。' },
  { id: 'sj-jianjia', title: '蒹葭', author: '佚名', dynasty: '周', category: 'shijing',
    text: '蒹葭苍苍，白露为霜。所谓伊人，在水一方。溯洄从之，道阻且长。溯游从之，宛在水中央。',
    note: '诗经·国风·秦风，追寻理想之人的意象。' },
  { id: 'sj-shujian', title: '黍离', author: '佚名', dynasty: '周', category: 'shijing',
    text: '彼黍离离，彼稷之苗。行迈靡靡，中心摇摇。知我者，谓我心忧；不知我者，谓我何求。悠悠苍天，此何人哉！',
    note: '诗经·国风·王风，亡国之痛的经典表达。' },
  { id: 'sj-caiwei', title: '采薇', author: '佚名', dynasty: '周', category: 'shijing',
    text: '昔我往矣，杨柳依依。今我来思，雨雪霏霏。行道迟迟，载渴载饥。我心伤悲，莫知我哀！',
    note: '诗经·小雅，戍卒归乡之悲，千古名句。' },

  // ── 楚辞 ──
  { id: 'cc-liwen', title: '离骚（节选）', author: '屈原', dynasty: '战国', category: 'chuci',
    text: '长太息以掩涕兮，哀民生之多艰。亦余心之所善兮，虽九死其犹未悔。路漫漫其修远兮，吾将上下而求索。',
    note: '屈原代表作，中国浪漫主义文学源头。' },
  { id: 'cc-tianwen', title: '天问（节选）', author: '屈原', dynasty: '战国', category: 'chuci',
    text: '遂古之初，谁传道之？上下未形，何由考之？冥昭瞢暗，谁能极之？冯翼惟像，何以识之？',
    note: '屈原对天地万物的追问，哲思之祖。' },

  // ── 史传 ──
  { id: 'sc-xiangyu', title: '史记·项羽本纪（节选）', author: '司马迁', dynasty: '汉', category: 'shichuan',
    text: '项羽已杀卿子冠军，威震楚国，名闻诸侯。…沛公左司马曹无伤言之项羽曰："沛公欲王关中，使子婴为相，珍宝尽有之。"项羽大怒，曰："旦日飨士卒，为击破沛公军！"',
    note: '鸿门宴前因，项羽性格的关键转折。' },
  { id: 'sc-lianpo', title: '史记·廉颇蔺相如列传（节选）', author: '司马迁', dynasty: '汉', category: 'shichuan',
    text: '相如视秦王无意偿赵城，乃前曰："璧有瑕，请指示王。"王授璧，相如因持璧却立，倚柱，怒发上冲冠。…相如持其璧睨柱，欲以击柱。',
    note: '完璧归赵，蔺相如智勇双全。' },
  { id: 'sc-wuzi', title: '史记·孙子吴起列传（节选）', author: '司马迁', dynasty: '汉', category: 'shichuan',
    text: '孙子武者，齐人也。以兵法见于吴王阖庐。阖庐曰："子之十三篇，吾尽观之矣，可以小试勒兵乎？"',
    note: '孙武见吴王，兵法之祖的出场。' },
  { id: 'zz-bnijia', title: '竹书纪年·舜囚尧', author: '佚名', dynasty: '战国', category: 'shichuan',
    text: '昔尧德衰，为舜所囚。舜囚尧，复偃塞丹朱，使不与父相见也。',
    note: '与《史记》禅让说对立的记载，权力斗争视角。' },

  // ── 唐诗 ──
  { id: 'ts-jingyesi', title: '静夜思', author: '李白', dynasty: '唐', category: 'tangshi',
    text: '床前明月光，疑是地上霜。举头望明月，低头思故乡。' },
  { id: 'ts-jiangjinjiu', title: '将进酒', author: '李白', dynasty: '唐', category: 'tangshi',
    text: '君不见黄河之水天上来，奔流到海不复回。君不见高堂明镜悲白发，朝如青丝暮成雪。人生得意须尽欢，莫使金樽空对月。天生我材必有用，千金散尽还复来。',
    note: '李白豪放诗代表，人生哲思。' },
  { id: 'ts-shuhuai', title: '蜀相', author: '杜甫', dynasty: '唐', category: 'tangshi',
    text: '丞相祠堂何处寻，锦官城外柏森森。映阶碧草自春色，隔叶黄鹂空好音。三顾频烦天下计，两朝开济老臣心。出师未捷身先死，长使英雄泪满襟。',
    note: '杜甫咏诸葛亮，千古名篇。' },
  { id: 'ts-chunwang', title: '春望', author: '杜甫', dynasty: '唐', category: 'tangshi',
    text: '国破山河在，城春草木深。感时花溅泪，恨别鸟惊心。烽火连三月，家书抵万金。白头搔更短，浑欲不胜簪。',
    note: '安史之乱中杜甫忧国之作。' },
  { id: 'ts-dengao', title: '登高', author: '杜甫', dynasty: '唐', category: 'tangshi',
    text: '风急天高猿啸哀，渚清沙白鸟飞回。无边落木萧萧下，不尽长江滚滚来。万里悲秋常作客，百年多病独登台。艰难苦恨繁霜鬓，潦倒新停浊酒杯。',
    note: '杜甫七律之冠，悲秋名篇。' },
  { id: 'ts-pipa', title: '琵琶行（节选）', author: '白居易', dynasty: '唐', category: 'tangshi',
    text: '大弦嘈嘈如急雨，小弦切切如私语。嘈嘈切切错杂弹，大珠小珠落玉盘。…同是天涯沦落人，相逢何必曾相识！',
    note: '白居易贬谪江州时作，音乐描写巅峰。' },
  { id: 'ts-changhen', title: '长恨歌（节选）', author: '白居易', dynasty: '唐', category: 'tangshi',
    text: '汉皇重色思倾国，御宇多年求不得。杨家有女初长成，养在深闺人未识。天生丽质难自弃，一朝选在君王侧。回眸一笑百媚生，六宫粉黛无颜色。',
    note: '唐玄宗与杨贵妃，爱情悲剧叙事诗。' },
  { id: 'ts-wuyi', title: '乌衣巷', author: '刘禹锡', dynasty: '唐', category: 'tangshi',
    text: '朱雀桥边野草花，乌衣巷口夕阳斜。旧时王谢堂前燕，飞入寻常百姓家。',
    note: '怀古名篇，盛衰无常。' },
  { id: 'ts-chai tou', title: '钗头凤', author: '陆游', dynasty: '宋', category: 'tangshi',
    text: '红酥手，黄縢酒，满城春色宫墙柳。东风恶，欢情薄。一怀愁绪，几年离索。错、错、错。',
    note: '陆游与唐婉的悲剧爱情。' },

  // ── 宋词 ──
  { id: 'sc-nianjiao', title: '念奴娇·赤壁怀古', author: '苏轼', dynasty: '宋', category: 'songci',
    text: '大江东去，浪淘尽，千古风流人物。故垒西边，人道是，三国周郎赤壁。乱石穿空，惊涛拍岸，卷起千堆雪。江山如画，一时多少豪杰。',
    note: '苏轼贬黄州时作，豪放词代表。' },
  { id: 'sc-shui', title: '水调歌头·明月几时有', author: '苏轼', dynasty: '宋', category: 'songci',
    text: '明月几时有？把酒问青天。不知天上宫阙，今夕是何年。…人有悲欢离合，月有阴晴圆缺，此事古难全。但愿人长久，千里共婵娟。',
    note: '苏轼中秋怀子由，千古绝唱。' },
  { id: 'sc-jiangzi', title: '江城子·密州出猎', author: '苏轼', dynasty: '宋', category: 'songci',
    text: '老夫聊发少年狂，左牵黄，右擎苍，锦帽貂裘，千骑卷平冈。为报倾城随太守，亲射虎，看孙郎。',
    note: '苏轼豪放词，壮志未酬。' },
  { id: 'sc-shengsheng', title: '声声慢', author: '李清照', dynasty: '宋', category: 'songci',
    text: '寻寻觅觅，冷冷清清，凄凄惨惨戚戚。乍暖还寒时候，最难将息。三杯两盏淡酒，怎敌他、晚来风急？雁过也，正伤心，却是旧时相识。',
    note: '李清照晚年国破家亡后作，婉约词巅峰。' },
  { id: 'sc-manjiang', title: '满江红', author: '岳飞', dynasty: '宋', category: 'songci',
    text: '怒发冲冠，凭栏处、潇潇雨歇。抬望眼，仰天长啸，壮怀激烈。三十功名尘与土，八千里路云和月。莫等闲，白了少年头，空悲切！',
    note: '岳飞抗金壮志，爱国词代表。' },
  { id: 'sc-puzhao', title: '破阵子·为陈同甫赋壮词以寄之', author: '辛弃疾', dynasty: '宋', category: 'songci',
    text: '醉里挑灯看剑，梦回吹角连营。八百里分麾下炙，五十弦翻塞外声，沙场秋点兵。…了却君王天下事，赢得生前身后名。可怜白发生！',
    note: '辛弃疾壮志难酬，豪放词代表。' },
  { id: 'sc-qingyu', title: '青玉案·元夕', author: '辛弃疾', dynasty: '宋', category: 'songci',
    text: '东风夜放花千树，更吹落、星如雨。宝马雕车香满路。凤箫声动，玉壶光转，一夜鱼龙舞。…众里寻他千百度，蓦然回首，那人却在，灯火阑珊处。',
    note: '辛弃疾婉约一面，意境深远。' },

  // ── 古文 ──
  { id: 'gw-changjiang', title: '出师表（节选）', author: '诸葛亮', dynasty: '三国', category: 'guwen',
    text: '先帝创业未半而中道崩殂，今天下三分，益州疲弊，此诚危急存亡之秋也。然侍卫之臣不懈于内，忠志之士忘身于外者，盖追先帝之殊遇，欲报之于陛下也。',
    note: '诸葛亮北伐前上表，忠臣之心。' },
  { id: 'gw-lanting', title: '兰亭集序（节选）', author: '王羲之', dynasty: '晋', category: 'guwen',
    text: '永和九年，岁在癸丑，暮春之初，会于会稽山阴之兰亭，修禊事也。群贤毕至，少长咸集。…仰观宇宙之大，俯察品类之盛，所以游目骋怀，足以极视听之娱，信可乐也。',
    note: '王羲之书法与文章双绝，生死感悟。' },
  { id: 'gw-tengwang', title: '滕王阁序（节选）', author: '王勃', dynasty: '唐', category: 'guwen',
    text: '落霞与孤鹜齐飞，秋水共长天一色。渔舟唱晚，响穷彭蠡之滨；雁阵惊寒，声断衡阳之浦。',
    note: '王勃骈文巅峰，千古名句。' },
  { id: 'gw-shima', title: '师说（节选）', author: '韩愈', dynasty: '唐', category: 'guwen',
    text: '古之学者必有师。师者，所以传道受业解惑也。人非生而知之者，孰能无惑？惑而不从师，其为惑也，终不解矣。',
    note: '韩愈古文运动代表作，尊师重道。' },
  { id: 'gw-zhangzhong', title: '张中丞传后叙（节选）', author: '韩愈', dynasty: '唐', category: 'guwen',
    text: '巡就戮时，颜色不乱，阳阳如平常。远，宽厚长者，貌如其心。',
    note: '韩愈论赞笔法代表，安史之乱中张巡守睢阳。' },
  { id: 'gw-fanzeng', title: '范增论（节选）', author: '苏轼', dynasty: '宋', category: 'guwen',
    text: '增之去，善矣。不去，羽必杀增。独恨其不早尔。',
    note: '苏轼史论代表，论范增之去留。' },
  { id: 'gw-zuiweng', title: '醉翁亭记（节选）', author: '欧阳修', dynasty: '宋', category: 'guwen',
    text: '醉翁之意不在酒，在乎山水之间也。山水之乐，得之心而寓之酒也。',
    note: '欧阳修贬滁州时作，寄情山水。' },
  { id: 'gw-chibi', title: '前赤壁赋（节选）', author: '苏轼', dynasty: '宋', category: 'guwen',
    text: '壬戌之秋，七月既望，苏子与客泛舟游于赤壁之下。清风徐来，水波不兴。举酒属客，诵明月之诗，歌窈窕之章。…哀吾生之须臾，羡长江之无穷。挟飞仙以遨游，抱明月而长终。',
    note: '苏轼贬黄州时作，宇宙人生哲思。' },
  { id: 'gw-houci', title: '后赤壁赋（节选）', author: '苏轼', dynasty: '宋', category: 'guwen',
    text: '山高月小，水落石出。曾日月之几何，而江山不可复识矣。',
    note: '苏轼赤壁二赋之一，意境苍凉。' },
  { id: 'gw-liulou', title: '岳阳楼记（节选）', author: '范仲淹', dynasty: '宋', category: 'guwen',
    text: '不以物喜，不以己悲。居庙堂之高则忧其民，处江湖之远则忧其君。是进亦忧，退亦忧。然则何时而乐耶？其必曰：先天下之忧而忧，后天下之乐而乐乎！',
    note: '范仲淹政治抱负的名言。' },
  { id: 'gw-aiguo', title: '指南录后序（节选）', author: '文天祥', dynasty: '宋', category: 'guwen',
    text: '人生自古谁无死，留取丹心照汗青。',
    note: '文天祥就义前绝笔，气节之诗。' },

  // ── 哲学 ──
  { id: 'zx-daxue', title: '大学（节选）', author: '曾子', dynasty: '春秋', category: 'zhexue',
    text: '大学之道，在明明德，在亲民，在止于至善。知止而后有定，定而后能静，静而后能安，安而后能虑，虑而后能得。',
    note: '四书之首，修身治学之纲。' },
  { id: 'zx-zhongyong', title: '中庸（节选）', author: '子思', dynasty: '战国', category: 'zhexue',
    text: '天命之谓性，率性之谓道，修道之谓教。道也者，不可须臾离也，可离非道也。',
    note: '四书之一，中庸之道。' },
  { id: 'zx-lunyu-xue', title: '论语·学而（节选）', author: '孔子', dynasty: '春秋', category: 'zhexue',
    text: '子曰：学而时习之，不亦说乎？有朋自远方来，不亦乐乎？人不知而不愠，不亦君子乎？',
    note: '论语开篇，学习与修身。' },
  { id: 'zx-lunyu-wei', title: '论语·为政（节选）', author: '孔子', dynasty: '春秋', category: 'zhexue',
    text: '子曰：为政以德，譬如北辰，居其所而众星共之。…子曰：温故而知新，可以为师矣。',
    note: '论语论政与学习。' },
  { id: 'zx-mengzi-sheng', title: '孟子·生于忧患（节选）', author: '孟子', dynasty: '战国', category: 'zhexue',
    text: '故天将降大任于是人也，必先苦其心志，劳其筋骨，饿其体肤，空乏其身，行拂乱其所为，所以动心忍性，曾益其所不能。',
    note: '孟子论逆境成才，千古名段。' },
  { id: 'zx-zhuangzi-xiaoyao', title: '庄子·逍遥游（节选）', author: '庄子', dynasty: '战国', category: 'zhexue',
    text: '北冥有鱼，其名为鲲。鲲之大，不知其几千里也。化而为鸟，其名为鹏。鹏之背，不知其几千里也。怒而飞，其翼若垂天之云。',
    note: '庄子开篇，逍遥境界之喻。' },
  { id: 'zx-zhuangzi-qi', title: '庄子·齐物论（节选）', author: '庄子', dynasty: '战国', category: 'zhexue',
    text: '天地与我并生，而万物与我为一。',
    note: '庄子齐物思想，万物平等。' },
  { id: 'zx-daodejing-1', title: '道德经·第一章', author: '老子', dynasty: '春秋', category: 'zhexue',
    text: '道可道，非常道。名可名，非常名。无名天地之始，有名万物之母。故常无欲以观其妙，常有欲以观其徼。',
    note: '老子开篇，道之本质。' },
  { id: 'zx-daodejing-8', title: '道德经·第八章', author: '老子', dynasty: '春秋', category: 'zhexue',
    text: '上善若水。水善利万物而不争，处众人之所恶，故几于道。',
    note: '老子论水的品德。' },
  { id: 'zx-sunzi-shi', title: '孙子兵法·始计篇（节选）', author: '孙武', dynasty: '春秋', category: 'zhexue',
    text: '兵者，国之大事，死生之地，存亡之道，不可不察也。故经之以五事，校之以计，而索其情：一曰道，二曰天，三曰地，四曰将，五曰法。',
    note: '孙子兵法开篇，兵学之纲。' },
  { id: 'zx-hanfei', title: '韩非子·五蠹（节选）', author: '韩非', dynasty: '战国', category: 'zhexue',
    text: '儒以文乱法，侠以武犯禁，而人主兼礼之，此所以乱也。',
    note: '韩非子法家思想，论五类危害国家之人。' },
  { id: 'zx-xunzi', title: '荀子·劝学（节选）', author: '荀子', dynasty: '战国', category: 'zhexue',
    text: '君子曰：学不可以已。青，取之于蓝而青于蓝；冰，水为之而寒于水。',
    note: '荀子论学习，千古劝学名篇。' },
  { id: 'zx-zhanguoce', title: '战国策·邹忌讽齐王纳谏', author: '刘向编', dynasty: '汉', category: 'zhexue',
    text: '邹忌修八尺有余，而形貌昳丽。朝服衣冠，窥镜，谓其妻曰："我孰与城北徐公美？"',
    note: '战国策名篇，纳谏与自知。' },
  { id: 'zx-zuo', title: '左传·曹刿论战', author: '左丘明', dynasty: '春秋', category: 'zhexue',
    text: '肉食者鄙，未能远谋。…一鼓作气，再而衰，三而竭。彼竭我盈，故克之。',
    note: '左传名篇，论战争士气。' },
]

/**
 * 关键词搜索典籍库。
 * 返回匹配的条目（标题/作者/原文里包含关键词的）。
 */
export function searchClassics(keyword: string, limit = 5): ClassicEntry[] {
  if (!keyword.trim()) return []
  const kw = keyword.trim().toLowerCase()
  const results = CLASSICS.filter((c) => {
    return c.title.toLowerCase().includes(kw)
      || c.author.toLowerCase().includes(kw)
      || c.text.toLowerCase().includes(kw)
      || (c.note?.toLowerCase().includes(kw) ?? false)
  })
  return results.slice(0, limit)
}

/**
 * 按标题精确/模糊查。
 */
export function getClassic(title: string): ClassicEntry | undefined {
  return CLASSICS.find((c) => c.title === title || c.title.includes(title))
}

/**
 * 按分类列出。
 */
export function listByCategory(category: string): ClassicEntry[] {
  return CLASSICS.filter((c) => c.category === category)
}

/**
 * 获取全部条目（慎用，数据量大）。
 */
export function getAllClassics(): ClassicEntry[] {
  return CLASSICS
}

/**
 * 格式化搜索结果为文本（给 AI 看的）。
 */
export function formatClassicsResults(results: ClassicEntry[]): string {
  if (results.length === 0) return '未找到相关典籍。'
  return results.map((c) => {
    return `【${c.title}】${c.author}·${c.dynasty}\n${c.text}${c.note ? '\n注：' + c.note : ''}`
  }).join('\n\n---\n\n')
}
