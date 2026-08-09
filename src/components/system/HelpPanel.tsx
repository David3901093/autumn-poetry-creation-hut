/**
 * Help panel — settings section
 *
 * Collects advanced content trimmed from welcome guide + frequently-used
 * feature descriptions for on-demand reference, no longer crammed into
 * the first-use onboarding dialog.
 */
import { useState } from 'react'
import { BookOpen } from 'lucide-react'

type SectionId = 'overview' | 'ai' | 'agent' | 'sidebar' | 'commands' | 'data'

interface Section {
  id: SectionId
  label: string
  content: React.ReactNode
}

const SECTIONS: Section[] = [
  {
    id: 'overview',
    label: '概述',
    content: (
      <div className="space-y-3">
        <p className="text-sm text-text-secondary leading-relaxed">
          <strong className="text-text-primary">秋天的怀念</strong> 是一款 AI 辅助的多文体创作工坊。
          核心交互是「命令区 → 正文区」两段式：你在左边输入指令，AI 在左边分段回应，
          你认可了才点 [插入] 进右边正文。不点就只是讨论，正文区内容不受影响。
        </p>
        <div className="grid grid-cols-2 gap-2">
          <div className="p-3 bg-bg-elevated rounded-lg border border-border">
            <p className="text-xs font-semibold text-text-primary">小说</p>
            <p className="text-[11px] text-text-muted mt-1">长篇叙事：世界观 / 角色 / 章节 / 伏笔</p>
          </div>
          <div className="p-3 bg-bg-elevated rounded-lg border border-border">
            <p className="text-xs font-semibold text-text-primary">散文</p>
            <p className="text-[11px] text-text-muted mt-1">对白 / 独白 / 评论 / 评传 / 书信体</p>
          </div>
          <div className="p-3 bg-bg-elevated rounded-lg border border-border">
            <p className="text-xs font-semibold text-text-primary">剧本</p>
            <p className="text-[11px] text-text-muted mt-1">场景说明 / 人物表 / 对白 / 动作指示</p>
          </div>
          <div className="p-3 bg-bg-elevated rounded-lg border border-border">
            <p className="text-xs font-semibold text-text-primary">诗歌</p>
            <p className="text-[11px] text-text-muted mt-1">现代诗 / 古体诗 / 词</p>
          </div>
          <div className="p-3 bg-bg-elevated rounded-lg border border-border col-span-2">
            <p className="text-xs font-semibold text-text-primary">自定义</p>
            <p className="text-[11px] text-text-muted mt-1">赋、演讲稿、书评……你定义文体名 + 提示词，造任何文体</p>
          </div>
        </div>
      </div>
    ),
  },
  {
    id: 'ai',
    label: 'AI 配置方案',
    content: (
      <div className="space-y-3">
        <p className="text-sm text-text-secondary leading-relaxed">
          使用 AI 功能前，去「设置」页填 API Key。三种方案按需选：
        </p>
        <div className="space-y-2.5">
          <div className="p-3 rounded-lg border border-accent/30 bg-accent/5">
            <div className="flex items-center justify-between mb-1.5">
              <p className="text-sm font-semibold text-accent">① 用 ZCode 写（零配置、免费）</p>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-accent/10 text-accent">推荐新手</span>
            </div>
            <p className="text-xs text-text-secondary leading-relaxed">
              <strong>什么是 ZCode：</strong>ZCode 是你在电脑上安装的一个桌面程序（类似微信客户端），
              它内置了 AI 写作能力。你<strong>正在看的这个网页</strong>和 ZCode 是两个独立窗口，但它们共用同一个数据仓库。
            </p>
            <div className="mt-2 p-2 bg-bg-surface/80 rounded border border-border text-[11px] text-text-secondary space-y-1">
              <p className="font-semibold text-text-primary">三个角色的关系：</p>
              <p>🔹 <strong>ZCode 桌面程序</strong> = 打字、跟 AI 对话、生成正文的地方</p>
              <p>🔹 <strong>这个网页（文创小助手）</strong> = 存放作品、管理项目、看目录的地方</p>
              <p>🔹 <strong>你的电脑硬盘 / 浏览器 IndexedDB</strong> = 两边共享的数据库</p>
            </div>
            <p className="mt-2 text-xs font-semibold text-text-primary">怎么用：</p>
            <div className="mt-1.5 space-y-1.5 text-[11px] text-text-secondary">
              <p><strong>第 1 步：</strong>同时打开两个窗口——一边是 ZCode 桌面程序，一边是这个网页（浏览器）。</p>
              <p><strong>第 2 步：</strong>在 ZCode 里输入 <code className="px-1 py-0.5 bg-bg-hover rounded text-[10px]">/写</code> 开头的话，例如：</p>
              <p className="pl-4 text-text-muted">
                <code className="px-1 py-0.5 bg-bg-hover rounded text-[10px]">/写 武则天驯马的一段，200 字</code>
              </p>
              <p><strong>第 3 步：</strong>ZCode 会生成正文 → 你复制 → 粘贴到这个网页的「正文区」。</p>
              <p><strong>第 4 步：</strong>回到这个网页点保存，作品就存在项目里了。</p>
            </div>
            <div className="mt-2 p-2 bg-accent/5 border border-accent/20 rounded text-[11px] text-text-secondary">
              <strong>优点：</strong>不用注册任何账号、不用填 API Key、完全免费。<br />
              <strong>缺点：</strong>需要 ZCode + 网页两个窗口来回切换；正文需要手动复制粘贴，不能一键插入。
            </div>
          </div>
          <div className="p-3 rounded-lg border border-border bg-bg-elevated">
            <div className="flex items-center justify-between mb-1.5">
              <p className="text-sm font-semibold text-text-primary">② DeepSeek API</p>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-bg-hover text-text-muted">推荐长期使用</span>
            </div>
            <p className="text-xs text-text-secondary leading-relaxed">
              性价比之王（约 ¥1 / 百万 token）。OpenAI 兼容最干净、长文写作友好。
              需自行注册充值。浏览器可直连（无 CORS）。
            </p>
          </div>
          <div className="p-3 rounded-lg border border-border bg-bg-elevated">
            <div className="flex items-center justify-between mb-1.5">
              <p className="text-sm font-semibold text-text-primary">③ 火山引擎（豆包）</p>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-bg-hover text-text-muted">需代理</span>
            </div>
            <p className="text-xs text-text-secondary leading-relaxed">
              国内大厂，服务稳定。订阅套餐额度限特定场景，需另充按量 token。
              浏览器直连有 CORS，<strong>必须走代理</strong>：
              <code className="ml-1 px-1 py-0.5 bg-bg-hover rounded text-[10px]">/doubao-proxy/api/v3</code>
              + 接入点 ID。
            </p>
          </div>
        </div>
        <div className="mt-3 p-3 bg-warning/5 border border-warning/20 rounded-lg text-xs text-warning">
          💡 <strong>CORS 错误</strong>：DeepSeek / GLM 一般允许浏览器直连；豆包 / 部分服务需在设置中走代理或中转地址。
        </div>
      </div>
    ),
  },
  {
    id: 'agent',
    label: 'Agent 模式',
    content: (
      <div className="space-y-3">
        <p className="text-sm text-text-secondary leading-relaxed">
          在设置里开启 Agent 模式后，AI 从"应答机"升级为"智能体"：
        </p>
        <div className="space-y-2">
          <div className="flex items-start gap-2.5 p-2.5 rounded-lg bg-bg-elevated border border-border">
            <span className="flex-shrink-0 w-5 h-5 rounded-full bg-accent/15 text-accent text-[10px] flex items-center justify-center mt-0.5 font-bold">1</span>
            <div>
              <p className="text-xs font-semibold text-text-primary">自主规划</p>
              <p className="text-[11px] text-text-secondary mt-0.5">先规划"查史料 → 分析 → 写作 → 自查"，再一步步执行</p>
            </div>
          </div>
          <div className="flex items-start gap-2.5 p-2.5 rounded-lg bg-bg-elevated border border-border">
            <span className="flex-shrink-0 w-5 h-5 rounded-full bg-accent/15 text-accent text-[10px] flex items-center justify-center mt-0.5 font-bold">2</span>
            <div>
              <p className="text-xs font-semibold text-text-primary">查典籍库</p>
              <p className="text-[11px] text-text-secondary mt-0.5">
                用 <code className="px-1 py-0.5 bg-bg-hover rounded text-[10px]">[SEARCH: 关键词]</code> 或 <code className="px-1 py-0.5 bg-bg-hover rounded text-[10px]">[QUOTE: 篇名]</code> 搜索内置 50 篇经典（诗经/楚辞/史记/唐诗/宋词/古文/哲学），引用准确原文
              </p>
            </div>
          </div>
          <div className="flex items-start gap-2.5 p-2.5 rounded-lg bg-bg-elevated border border-border">
            <span className="flex-shrink-0 w-5 h-5 rounded-full bg-accent/15 text-accent text-[10px] flex items-center justify-center mt-0.5 font-bold">3</span>
            <div>
              <p className="text-xs font-semibold text-text-primary">展示思考过程</p>
              <p className="text-[11px] text-text-secondary mt-0.5">用 <code className="px-1 py-0.5 bg-bg-hover rounded text-[10px]">[THINK]</code> 标记展示每步推理</p>
            </div>
          </div>
          <div className="flex items-start gap-2.5 p-2.5 rounded-lg bg-bg-elevated border border-border">
            <span className="flex-shrink-0 w-5 h-5 rounded-full bg-accent/15 text-accent text-[10px] flex items-center justify-center mt-0.5 font-bold">4</span>
            <div>
              <p className="text-xs font-semibold text-text-primary">自查思辨边界</p>
              <p className="text-[11px] text-text-secondary mt-0.5">写完后自动检查：是否误质疑铁证、是否下绝对结论、是否思辨过度</p>
            </div>
          </div>
        </div>
        <div className="p-3 bg-info/5 border border-info/20 rounded-lg text-xs text-info">
          ℹ️ Agent 模式消耗更多 token（多轮调用），但产出质量更高（有准确引用、有规划、有自查）。按需开关。
        </div>
      </div>
    ),
  },
  {
    id: 'sidebar',
    label: '侧边栏功能速查',
    content: (
      <div className="space-y-2.5">
        <p className="text-sm text-text-secondary leading-relaxed mb-3">
          创作区分三个阶段的工具，按顺序用：
        </p>
        <div className="space-y-2">
          <div className="p-3 rounded-lg border border-border bg-bg-elevated">
            <p className="text-xs font-semibold text-text-primary flex items-center gap-1.5">
              <span className="w-4 h-4 rounded-full bg-accent/15 text-accent text-[9px] flex items-center justify-center">1</span>
              前期准备
            </p>
            <div className="mt-1.5 grid grid-cols-2 gap-1 text-[11px] text-text-secondary">
              <span>创作规则 — 文体笔法</span>
              <span>大纲 — 章纲概要</span>
              <span>细纲 — 场景级拆解</span>
              <span>角色驱动 — 性格推剧情</span>
              <span>故事线 — 全局脉络</span>
              <span>伏笔 — 伏线管理</span>
            </div>
          </div>
          <div className="p-3 rounded-lg border border-border bg-bg-elevated">
            <p className="text-xs font-semibold text-text-primary flex items-center gap-1.5">
              <span className="w-4 h-4 rounded-full bg-accent/15 text-accent text-[9px] flex items-center justify-center">2</span>
              写作过程
            </p>
            <div className="mt-1.5 grid grid-cols-2 gap-1 text-[11px] text-text-secondary">
              <span>章节 — 逐章写作</span>
              <span>文风学习 — 25 篇语料</span>
              <span>重要地点 — 场景地图</span>
              <span>状态表 — 变量追踪</span>
              <span>物品栏 — 道具管理</span>
              <span>故事年表 — 时间轴</span>
            </div>
          </div>
          <div className="p-3 rounded-lg border border-border bg-bg-elevated">
            <p className="text-xs font-semibold text-text-primary flex items-center gap-1.5">
              <span className="w-4 h-4 rounded-full bg-accent/15 text-accent text-[9px] flex items-center justify-center">3</span>
              核查验证
            </p>
            <div className="mt-1.5 grid grid-cols-2 gap-1 text-[11px] text-text-secondary">
              <span>场景考证 — 细节查证</span>
              <span>项目参考 — 深度分析</span>
              <span>灵感反推 — AI 倒推灵感</span>
              <span>关系网 — 人物关系</span>
            </div>
          </div>
        </div>
      </div>
    ),
  },
  {
    id: 'commands',
    label: '命令区常用指令',
    content: (
      <div className="space-y-3">
        <p className="text-sm text-text-secondary leading-relaxed">
          在命令区可以说人话，也可以用结构化指令。AI 会识别意图。
        </p>
        <div className="space-y-1.5">
          <h4 className="text-xs font-semibold text-text-primary">写作类</h4>
<div className="space-y-1 pl-3">
              {codeBlock('"写第 3 段：武则天驯马"')}
              {codeBlock('"写一段清晨的景象，慢节奏，2000 字"')}
              {codeBlock('"续写" / "接着写"')}
            </div>
            <h4 className="text-xs font-semibold text-text-primary">思路类</h4>
            <div className="space-y-1 pl-3">
              {codeBlock('"给思路" — 只给方向，不写正文')}
              {codeBlock('"换个角度" — 换视角重写')}
              {codeBlock('"列大纲" — 先给结构再填肉')}
            </div>
            <h4 className="text-xs font-semibold text-text-primary">修改类</h4>
            <div className="space-y-1 pl-3">
              {codeBlock('"改一下：语气太生硬"')}
              {codeBlock('"删掉最后一段"')}
              {codeBlock('"重写" / "再试一版"')}
            </div>
            <h4 className="text-xs font-semibold text-text-primary">控制类</h4>
            <div className="space-y-1 pl-3">
              {codeBlock('"停" — 暂停生成')}
              {codeBlock('"查一下 [关键词]" — Agent 模式下查典籍')}
            </div>
        </div>
      </div>
    ),
  },
  {
    id: 'data',
    label: '数据与隐私',
    content: (
      <div className="space-y-3">
        <div className="p-3 rounded-lg border border-border bg-bg-elevated">
          <p className="text-xs font-semibold text-text-primary mb-1">存储位置</p>
          <p className="text-[11px] text-text-secondary leading-relaxed">
            所有创作数据存储在<strong>浏览器本地 IndexedDB</strong>，不会上传到任何服务器。
            清除浏览器数据会丢失作品，建议定期备份。
          </p>
        </div>
        <div className="p-3 rounded-lg border border-border bg-bg-elevated">
          <p className="text-xs font-semibold text-text-primary mb-1">何时会发送数据到外部</p>
          <p className="text-[11px] text-text-secondary leading-relaxed">
            只有在你<strong>主动调用 AI 功能</strong>或<strong>启用云备份</strong>时，
            对应内容才会发送到你配置的第三方服务（DeepSeek / 豆包 / GitHub Gist 等）。
            纯本地模式下数据永不离开你的设备。
          </p>
        </div>
        <div className="p-3 rounded-lg border border-border bg-bg-elevated">
          <p className="text-xs font-semibold text-text-primary mb-1">备份方式</p>
          <p className="text-[11px] text-text-secondary leading-relaxed">
            设置区 → 数据管理：支持本地导出 / 文件夹自动备份 / GitHub Gist 云同步。
            默认每 5 分钟自动备份一次（本地）。
          </p>
        </div>
      </div>
    ),
  },
]

function codeBlock(children: string) {
  return (
    <code className="block px-2 py-1 bg-bg-hover border border-border rounded text-[11px] text-text-secondary font-mono">
      {children}
    </code>
  )
}

export default function HelpPanel() {
  const [active, setActive] = useState<SectionId>('overview')

  return (
    <div className="h-full flex overflow-hidden">
      {/* 左侧导航 */}
      <div className="w-44 flex-shrink-0 border-r border-border bg-bg-elevated/50 p-3 flex flex-col gap-0.5">
        <div className="flex items-center gap-2 px-2 pb-3 mb-1 border-b border-border">
          <BookOpen className="w-4 h-4 text-accent" />
          <span className="text-sm font-semibold text-text-primary">使用帮助</span>
        </div>
        {SECTIONS.map((s) => (
          <button
            key={s.id}
            onClick={() => setActive(s.id)}
            className={`text-left px-2 py-1.5 rounded-md text-xs transition-colors ${
              active === s.id
                ? 'bg-accent/10 text-accent font-medium'
                : 'text-text-secondary hover:bg-bg-hover hover:text-text-primary'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {/* 右侧内容 */}
      <div className="flex-1 overflow-auto p-6">
        <h2 className="text-base font-bold text-text-primary mb-4">
          {SECTIONS.find(s => s.id === active)?.label}
        </h2>
        <div className="max-w-2xl">
          {SECTIONS.find(s => s.id === active)?.content}
        </div>
      </div>
    </div>
  )
}