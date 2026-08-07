import { useState } from 'react'
import GlobalTopBar from '../components/layout/GlobalTopBar'
import EntryAnimation from '../components/effects/EntryAnimation'

/**
 * 古文译注页面。
 *
 * 这是 ZCode 命令 /guwen 的前端入口。
 * 用户输入篇名或粘贴古文 → 提示去 ZCode 执行 /guwen → 轮询 文选/ 目录。
 *
 * 简化版：先做成一个引导页（告诉用户怎么用 /guwen），
 * 后续可以做成完整的轮询 + 译注展示。
 */
export default function GuwenPage() {
  const [input, setInput] = useState('')

  return (
    <EntryAnimation variant="fade">
    <div className="h-screen bg-bg-base flex flex-col overflow-hidden">
      <GlobalTopBar />

      <div className="flex-1 overflow-auto p-8">
        <div className="max-w-2xl mx-auto">
          <h1 className="text-2xl font-medium text-text-primary mb-2" style={{ fontFamily: 'var(--font-serif)' }}>
            古文译注
          </h1>
          <p className="text-sm text-text-secondary mb-6">
            输入古文篇名或粘贴正文，AI 一次性走完通译现代文 → 作者生平 → 思辨评论 → 归档 → 无限问答。
          </p>

          {/* 输入区 */}
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="输入篇名（如：五代史伶官传序）或粘贴古文正文…"
            rows={5}
            className="w-full px-4 py-3 text-sm bg-bg-elevated border border-border rounded-xl text-text-primary resize-none focus:outline-none focus:border-accent mb-4"
          />

          {/* 提示 */}
          <div className="p-4 rounded-xl bg-accent-soft border border-accent/30 mb-6">
            <p className="text-sm text-text-secondary mb-2">
              {input.trim() ? '准备好了。请在 ZCode 执行：' : '输入内容后，在 ZCode 执行：'}
            </p>
            <code className="block px-3 py-2 bg-bg-elevated rounded-lg text-sm text-accent">
              /guwen {input.trim() ? input.trim().slice(0, 30) + (input.length > 30 ? '…' : '') : '<篇名或正文>'}
            </code>
            <p className="text-xs text-text-muted mt-2">
              AI 会通译成现代文、介绍作者背景、给出思辨评论，并归档到 文选/ 目录。
              之后你可以继续问关于这篇古文的翻译问题。
            </p>
          </div>

          {/* 最近译注 */}
          <div className="sec-eye mb-3">已译注的古文</div>
          <div className="py-8 text-center text-text-muted text-xs border border-dashed border-border rounded-xl">
            译注结果会归档到项目的「文选」目录下。<br />
            在 ZCode 执行 /guwen 后，用文件管理器查看 文选/ 目录。
          </div>
        </div>
      </div>
    </div>
    </EntryAnimation>
  )
}
