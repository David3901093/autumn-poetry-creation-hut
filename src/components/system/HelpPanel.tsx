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
          网页本身就是一个完整的创作工具，AI 生成全程在浏览器内完成，不需要其他程序。
          使用 AI 功能前，去「设置」页填 API Key 即可。
          <strong className="text-amber-400">注意：智谱 GLM Coding Plan 套餐不能在网页用，详见方案③。</strong>
        </p>
        <div className="space-y-2.5">
          <div className="p-3 rounded-lg border border-accent/30 bg-accent/5">
            <div className="flex items-center justify-between mb-1.5">
              <p className="text-sm font-semibold text-accent">① 网页内直接生成（按量付费，推荐）</p>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-accent/10 text-accent">内置 · 一键</span>
            </div>
            <p className="text-xs text-text-secondary leading-relaxed">
              在设置里填好<strong>按量付费</strong>的 API Key（DeepSeek / Qwen / 火山豆包 等），
              然后在命令区输入指令、点「发送」，AI 就<strong>在当前页面内</strong>流式生成正文，
              无需切换任何程序，无需复制粘贴。这是网页的<strong>原生功能</strong>。
            </p>
            <div className="mt-2 p-2 bg-accent/5 border border-accent/20 rounded text-[11px] text-text-secondary space-y-0.5">
              <p><strong>步骤：</strong>设置 → AI 配置 → 填 API Key → 回到命令区 → 点「发送」</p>
              <p><strong>优点：</strong>一键生成、流式显示、可插回正文、支持 Agent 模式。</p>
              <p><strong>缺点：</strong>需要按量付费的 API Key（DeepSeek 约 ¥1 / 百万 token，写几百万字才几十块）。</p>
              <p className="text-amber-400"><strong>不是 Coding Plan：</strong>智谱的 Coding Plan 订阅额度只能在 ZCode 等指定客户端用，不能用于网页（详见方案③）。</p>
            </div>
          </div>
          <div className="p-3 rounded-lg border border-border bg-bg-elevated">
            <div className="flex items-center justify-between mb-1.5">
              <p className="text-sm font-semibold text-text-primary">⊙ DeepSeek API</p>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-bg-hover text-text-muted">方案① 的 provider 之一</span>
            </div>
            <p className="text-xs text-text-secondary leading-relaxed">
              性价比之王（约 ¥1 / 百万 token）。OpenAI 兼容最干净、长文写作友好。
              浏览器可直连（无 CORS）。填进设置页即可使用方案①。
            </p>
          </div>
          <div className="p-3 rounded-lg border border-border bg-bg-elevated">
            <div className="flex items-center justify-between mb-1.5">
              <p className="text-sm font-semibold text-text-primary">⊙ 火山引擎（豆包）</p>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-bg-hover text-text-muted">方案① 的 provider 之一</span>
            </div>
            <p className="text-xs text-text-secondary leading-relaxed">
              国内大厂，服务稳定。浏览器直连有 CORS，<strong>必须走代理</strong>：
              <code className="ml-1 px-1 py-0.5 bg-bg-hover rounded text-[10px]">/doubao-proxy/api/v3</code>
              + 接入点 ID。
            </p>
          </div>

          <div className="p-3 rounded-lg border border-amber-500/40 bg-amber-500/5">
            <div className="flex items-center justify-between mb-1.5">
              <p className="text-sm font-semibold text-amber-400">② 智谱 Coding Plan 用户必读</p>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-400">⚠️ 重要政策</span>
            </div>
            <p className="text-xs text-text-secondary leading-relaxed">
              如果你为 ZCode / Claude Code 订阅了<strong>智谱 GLM Coding Plan</strong>（如 ¥4500 套餐），
              请注意：<strong>套餐额度只能在官方指定客户端（ZCode / Claude Code / Cursor / Cline 等）中使用，网页用不了</strong>。
            </p>
            <div className="mt-2 p-2 bg-amber-500/5 border border-amber-500/20 rounded text-[11px] text-text-secondary space-y-0.5">
              <p className="text-amber-300"><strong>为什么：</strong>智谱官方 FAQ 明确——Coding Plan 仅限指定工具环境，在自建应用 / 网站 / SaaS 等场景调用 API，<strong>不可享用套餐额度，按量计费</strong>，会额外扣 API 余额。</p>
              <p><strong>技术 vs 政策：</strong>同一个 API Key 确实能在网页里调通（端点 <code className="px-1 py-0.5 bg-amber-500/10 rounded text-[10px]">/api/paas/v4</code>，小写模型名如 <code className="px-1 py-0.5 bg-amber-500/10 rounded text-[10px]">glm-5.2</code>），但<strong>扣的是按量余额，不是套餐额度</strong>，会额外花钱。</p>
              <p><strong>结论：</strong>想完全不浪费套餐额度，可看<strong>方案 ③ ZCode 桥模式</strong>（高级用法，需自建本地环境）；或接受方案①按量付费，<strong>网页里写作的成本其实很低</strong>（DeepSeek 写 100 万字约 ¥1）。</p>
            </div>
            <div className="mt-2 p-2 bg-bg-surface/80 rounded border border-border text-[11px] text-text-secondary">
              <strong>例外：</strong>如果你另外在智谱平台充值了按量 API 余额（不是 Coding Plan），那网页里可以用 GLM，扣的是那部分余额。Coding Plan 本身只能在指定客户端用。
            </div>
          </div>

          <div className="p-3 rounded-lg border border-accent/40 bg-accent/5">
            <div className="flex items-center justify-between mb-1.5">
              <p className="text-sm font-semibold text-accent">③ ZCode 桥模式（高级 / 开发者自用）</p>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-accent/10 text-accent">不额外花钱</span>
            </div>
            <p className="text-xs text-text-secondary leading-relaxed">
              <strong>ZCode 是另一个独立的桌面程序，不是网页内置的功能。</strong>网页与 ZCode 之间没有直接的程序调用接口，
              只能通过文件系统"桥接"：网页把配置写到硬盘 → 你在 ZCode 里手动执行 <code className="px-1 py-0.5 bg-bg-hover rounded text-[10px]">/写</code> → 网页检测硬盘上的生成结果。
              <strong>这需要两个程序来回切换，但能完全复用 Coding Plan 套餐额度，不额外花钱。</strong>
              适合已经订阅智谱 Coding Plan、且电脑上已装 ZCode 的高级用户——需要自己搭本地环境（拷 skill、配目录、授权文件系统），门槛较高。
            </p>
            <div className="mt-2 p-2 bg-bg-surface/80 rounded border border-border text-[11px] text-text-secondary space-y-1">
              <p className="font-semibold text-text-primary">为什么无法一键：</p>
              <p>🔹 网页运行在浏览器沙箱里，无法直接启动或调用桌面上的 ZCode 程序</p>
              <p>🔹 ZCode 本身不提供 HTTP 接口供网页调用</p>
              <p>🔹 目前唯一的桥接方式是通过 File System Access API 读写共享文件夹</p>
            </div>
            <p className="mt-2 text-xs font-semibold text-text-primary">首次配置（每台电脑各跑一次）：</p>
            <div className="mt-1.5 space-y-1.5 text-[11px] text-text-secondary">
              <p><strong>第 1 步：</strong>项目根目录跑 <code className="px-1 py-0.5 bg-bg-hover rounded text-[10px]">npm run setup:zcode</code>，把 /写 skill 装到全局。</p>
              <p><strong>第 2 步：</strong>创建创作目录 <code className="px-1 py-0.5 bg-bg-hover rounded text-[10px]">D:\秋日创作\</code>（Win）或 <code className="px-1 py-0.5 bg-bg-hover rounded text-[10px]">~/秋日创作/</code>（Mac）。</p>
              <p><strong>第 3 步：</strong>ZCode「打开目录」选这个创作目录作为工作目录。</p>
              <p><strong>第 4 步：</strong>网页设置 → 外观 → 开启「ZCode 生成模式」开关。</p>
            </div>
            <p className="mt-2 text-xs font-semibold text-text-primary">日常使用：</p>
            <div className="mt-1.5 space-y-1.5 text-[11px] text-text-secondary">
              <p><strong>第 5 步：</strong>散文侧栏 → 生成模式 → 选「ZCode 模式」。</p>
              <p><strong>第 6 步：</strong>命令区输入指令并发送 → 浏览器弹窗选创作目录 → 网页写出 <code className="px-1 py-0.5 bg-bg-hover rounded text-[10px]">current-config.json</code>。</p>
              <p><strong>第 7 步：</strong>切到 ZCode，执行 <code className="px-1 py-0.5 bg-bg-hover rounded text-[10px]">/写</code> → ZCode 生成并落盘 <code className="px-1 py-0.5 bg-bg-hover rounded text-[10px]">作品/&lt;标题&gt;.md</code>。</p>
              <p><strong>第 8 步：</strong>切回网页，自动检测生成结果（最长 60 秒）。</p>
            </div>
            <div className="mt-2 p-2 bg-accent/5 border border-accent/20 rounded text-[11px] text-text-secondary">
              <strong>优点：</strong>不额外花钱、完全用 Coding Plan 额度、用 ZCode 的模型质量。<br />
              <strong>缺点：</strong>需要 Chrome/Edge、需要 ZCode 程序、需要手动执行命令、两个窗口切换、不能一键插入。<br />
              <strong>详细文档：</strong>两台电脑切换、故障排查、架构说明见 <code className="px-1 py-0.5 bg-bg-hover rounded text-[10px]">docs/ZCODE-SETUP.md</code>。
            </div>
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