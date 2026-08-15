import { useState, useEffect, useRef, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { useEssayWorkStore } from '../../stores/essay-work'

interface Props {
  workId: number
  category?: string
  /** 工具栏右侧插槽（放文体信物） */
  toolbarSlot?: React.ReactNode
  /** 命令区展开状态：展开时信物左移挂到命令区左缘，避免钉在视口右缘挡住命令区文字 */
  dockExpanded?: boolean
}

/**
 * 正文区 -- 双模式富文本编辑器。
 *
 * - 编辑模式（textarea + markdown 工具栏）：直接写 markdown 语法
 * - 可视化模式（contentEditable + 工具栏）：所见即所得，直接在渲染结果上编辑
 * - Ctrl+/ 切换两种模式
 *
 * 数据始终存 markdown：
 * - 编辑模式：textarea 直接是 markdown
 * - 可视化模式：contentEditable 里是 HTML，保存时转 markdown；加载时 markdown 转 HTML
 */
export default function BodyPanel({ workId, category, toolbarSlot, dockExpanded }: Props) {
  const work = useEssayWorkStore((s) => s.current)

  // 根据文体决定背景 class
  const bgClass = category === 'script' ? 'script-body-bg'
    : category === 'poetry' ? 'poetry-body-bg'
    : 'essay-body-bg'
  const updateBody = useEssayWorkStore((s) => s.updateBody)
  const stageBody = useEssayWorkStore((s) => s.stageBody)
  const [mode, setMode] = useState<'edit' | 'visual'>('edit')
  const [focus, setFocus] = useState(false)
  const [text, setText] = useState(work?.body ?? '')
  const [visualWordCount, setVisualWordCount] = useState(0)
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const editorRef = useRef<HTMLTextAreaElement | null>(null)
  const visualRef = useRef<HTMLDivElement | null>(null)
  const visualInitRef = useRef(false)  // 标记 visual 模式的 innerHTML 是否已初始化（避免 re-render 覆盖用户编辑）
  // 撤销/恢复历史栈（用 ref 避免 re-render 干扰编辑）
  const undoStack = useRef<string[]>([work?.body ?? ''])
  const redoStack = useRef<string[]>([])
  const lastSnapshotTime = useRef(0)

  /** 可视化模式下保存 contentEditable 光标位置（跨 innerHTML 重写恢复用） */
  const saveVisualSelection = useCallback(() => {
    const el = visualRef.current
    const sel = window.getSelection()
    if (!el || !sel || !document.contains(el)) return null
    const range = sel.rangeCount > 0 ? sel.getRangeAt(0) : null
    if (!range) return null
    // 用相对 el 的子节点 + 偏移定位
    const pre = document.createRange()
    pre.selectNodeContents(el)
    pre.setEnd(range.startContainer, range.startOffset)
    const preLen = pre.toString().length
    const total = el.innerText || ''
    return {
      anchorOffset: preLen,
      focusOffset: preLen + (range.toString().length),
      totalLen: total.length,
    }
  }, [])

  /** 可视化模式下恢复 contentEditable 光标位置 */
  const restoreVisualSelection = useCallback((info: { anchorOffset: number; focusOffset: number; totalLen: number } | null) => {
    const el = visualRef.current
    if (!info || !el || !document.contains(el)) return
    requestAnimationFrame(() => {
      if (!el || !document.contains(el)) return
      const sel = window.getSelection()
      if (!sel) return
      const total = el.innerText || ''
      const anchor = Math.min(info.anchorOffset, total.length)
      const focus = Math.min(info.focusOffset, total.length)
      try {
        const range = document.createRange()
        const setPos = (r: Range, offset: number) => {
          let left = offset
          let node: Node | null = el
          outer:
          while (node) {
            const childNodes: NodeListOf<ChildNode> = node.childNodes
            for (let i = 0; i < childNodes.length; i++) {
              const n: ChildNode = childNodes[i]
              if (n.nodeType === 3) { // text
                const len = (n as Text).textContent?.length || 0
                if (left <= len) {
                  r.setStart(n, left)
                  r.setEnd(n, left)
                  return
                }
                left -= len
              } else {
                node = n
                continue outer
              }
            }
            break
          }
          r.setStart(el, Math.min(left, el.childNodes.length))
          r.setEnd(el, Math.min(left, el.childNodes.length))
        }
        setPos(range, anchor)
        const range2 = document.createRange()
        setPos(range2, focus)
        range.setEnd(range2.endContainer, range2.endOffset)
        sel.removeAllRanges()
        sel.addRange(range)
        el.focus()
      } catch {
        // fallback：静默
      }
    })
  }, [])

  /** 把当前文本推入撤销栈（防抖：500ms 内只存一次，避免每个字都存） */
  const pushUndo = (current: string) => {
    const now = Date.now()
    if (now - lastSnapshotTime.current < 500) return
    lastSnapshotTime.current = now
    undoStack.current.push(current)
    if (undoStack.current.length > 100) undoStack.current.shift() // 最多 100 步
    redoStack.current = [] // 新操作清空 redo
  }

  /** 撤销 */
  const doUndo = () => {
    if (undoStack.current.length <= 1) return
    const current = undoStack.current.pop()!
    redoStack.current.push(current)
    const prev = undoStack.current[undoStack.current.length - 1]
    applyText(prev)
  }

  /** 恢复 */
  const doRedo = () => {
    if (redoStack.current.length === 0) return
    const next = redoStack.current.pop()!
    undoStack.current.push(next)
    applyText(next)
  }

  /** 把文本应用到当前模式的编辑器 */
  const applyText = (md: string) => {
    setText(md)
    scheduleSave(md)
    if (mode === 'visual' && visualRef.current) {
      const sel = saveVisualSelection()
      visualRef.current.innerHTML = mdToHtml(md)
      restoreVisualSelection(sel)
    }
  }

  // work 切换时同步（只在 workId 变化时触发，不监听 body 变化--
  // 因为可视化模式编辑时 updateBody 会改 store.body，如果这里也监听 body，
  // 会把 innerHTML 重写一遍，光标就丢了）
  useEffect(() => {
    setText(work?.body ?? '')
    if (visualRef.current && mode === 'visual') {
      visualRef.current.innerHTML = mdToHtml(work?.body ?? '')
      visualInitRef.current = true
    } else {
      visualInitRef.current = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [work?.id])

  // 外部更新 body 时（如命令区插入正文），同步到编辑区和可视化区
  // 用 updatedAt 判断是否是外部更新（不是用户自己编辑触发的）
  const lastBodyUpdate = useRef(0)
  useEffect(() => {
    if (!work?.body) return
    // 如果 work.updatedAt 比上次记录的新，说明有更新发生
    if (work.updatedAt && work.updatedAt !== lastBodyUpdate.current) {
      lastBodyUpdate.current = work.updatedAt
      if (text !== work.body) {
        setText(work.body)
        // ⚠️ 可视化模式下不重写 innerHTML：用户正在编辑 DOM，重写会丢光标
        // 即使 htmlToMd(innerHTML) !== work.body（比如格式归一化导致微差），
        // 也不应覆盖用户刚输入的内容。只在非可视化模式才同步 DOM。
        if (mode !== 'visual' && visualRef.current) {
          visualRef.current.innerHTML = mdToHtml(work.body)
        }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [work?.updatedAt])

  // 切到可视化模式 / 进出专注模式时，初始化 innerHTML（只在未初始化时设，不覆盖用户编辑）
  useEffect(() => {
    if (mode === 'visual' && visualRef.current && !visualInitRef.current) {
      visualRef.current.innerHTML = mdToHtml(text)
      visualInitRef.current = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, focus])

  // Ctrl+/ 切换模式
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      // Ctrl+Z 撤销
      if (e.ctrlKey && !e.shiftKey && e.key === 'z') {
        if (mode === 'edit') { e.preventDefault(); doUndo() }
        // visual 模式让浏览器原生 undo 生效（execCommand('undo')），不拦截
        return
      }
      // Ctrl+Y 或 Ctrl+Shift+Z 恢复
      if ((e.ctrlKey && e.key === 'y') || (e.ctrlKey && e.shiftKey && e.key === 'Z')) {
        if (mode === 'edit') { e.preventDefault(); doRedo() }
        return
      }
      // Ctrl+/ 切换模式
      if (e.ctrlKey && e.key === '/') {
        e.preventDefault()
        setMode((m) => {
          const next = m === 'edit' ? 'visual' : 'edit'
          if (next === 'visual' && visualRef.current) {
            visualRef.current.innerHTML = mdToHtml(text)
          }
          if (next === 'edit' && visualRef.current) {
            const md = htmlToMd(visualRef.current.innerHTML)
            setText(md)
            scheduleSave(md)
          }
          return next
        })
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [text])

  // 防抖写库
  const scheduleSave = useCallback((next: string) => {
    stageBody(next)
    if (saveTimer.current) clearTimeout(saveTimer.current)
    saveTimer.current = setTimeout(() => {
      updateBody(workId, next)
    }, 800)
  }, [stageBody, updateBody, workId])

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const v = e.target.value
    pushUndo(v)
    setText(v)
    scheduleSave(v)
  }

  // 可视化模式内容变化 -- 不调 setText（会触发 re-render 丢光标）
  // 只防抖存库，字数从 DOM 读
  const handleVisualInput = () => {
    if (!visualRef.current) return
    const md = htmlToMd(visualRef.current.innerHTML)
    pushUndo(md)
    // 不 setText！只在 store 层标记 dirty + 防抖写库
    stageBody(md)
    if (saveTimer.current) clearTimeout(saveTimer.current)
    saveTimer.current = setTimeout(() => {
      updateBody(workId, md)
    }, 800)
    // 字数从 DOM 实时读（不经过 state）
    const wc = (visualRef.current.textContent || '').trim().length
    setVisualWordCount(wc)
  }

  // === markdown 工具栏（编辑模式用） ===
  const insertMarkdown = (before: string, after: string = '', placeholder: string = '') => {
    const el = editorRef.current
    if (!el) return
    const start = el.selectionStart
    const end = el.selectionEnd
    const selected = text.slice(start, end) || placeholder
    const insert = before + selected + after
    const next = text.slice(0, start) + insert + text.slice(end)
    setText(next)
    scheduleSave(next)
    requestAnimationFrame(() => {
      el.focus()
      el.setSelectionRange(start + before.length, start + before.length + selected.length)
    })
  }

  const insertLinePrefix = (prefix: string) => {
    const el = editorRef.current
    if (!el) return
    const start = el.selectionStart
    const lineStart = text.lastIndexOf('\n', start - 1) + 1
    const next = text.slice(0, lineStart) + prefix + text.slice(lineStart)
    setText(next)
    scheduleSave(next)
    requestAnimationFrame(() => {
      el.focus()
      el.setSelectionRange(start + prefix.length, start + prefix.length)
    })
  }

  const insertTable = () => {
    const el = editorRef.current
    if (!el) return
    const start = el.selectionStart
    const table = '\n| 列1 | 列2 | 列3 |\n| --- | --- | --- |\n| 内容 | 内容 | 内容 |\n'
    const next = text.slice(0, start) + table + text.slice(start)
    setText(next)
    scheduleSave(next)
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(start + table.length, start + table.length) })
  }

  // === 可视化工具栏（用 execCommand） ===
  const execCmd = (cmd: string, val?: string) => {
    document.execCommand(cmd, false, val)
    visualRef.current?.focus()
    handleVisualInput()
  }

  const wordCount = mode === 'visual' ? visualWordCount : (text.trim() ? text.trim().length : 0)

  /** 根据文体给出封面/卷轴标签 */
  const genreLabel = category === 'script' ? '🎭 剧本'
    : category === 'poetry' ? '🖌 诗歌'
    : '📖 散文'

  return (
    <div className={`flex-1 flex flex-col min-w-0 min-h-0 ${bgClass}`}>
      {/* 顶部 tab：三段式，中间居中，右侧信物用绝对定位锚定右上角
          （不参与 flex 流，避免低缩放比下被 mx-auto 挤出工具栏右边界而被父级 overflow 裁切） */}
      <div className="flex items-center px-4 py-2 border-b border-border relative">
        {/* 左：占位 */}
        <div style={{ width: 20, flexShrink: 0 }} />
        {/* 中：居中内容（不撑满，给右侧信物让位） */}
        <div className="flex items-center gap-3 mx-auto" style={{ flexShrink: 0 }}>
          <span className="text-[10px] text-text-muted font-medium tracking-wider">{genreLabel}</span>
          <div className="flex gap-1">
            <ModeBtn active={mode === 'edit'} onClick={() => {
              if (mode === 'visual' && visualRef.current) {
                const md = htmlToMd(visualRef.current.innerHTML)
                setText(md); scheduleSave(md)
              }
              visualInitRef.current = false
              setMode('edit')
            }}>编辑</ModeBtn>
            <ModeBtn active={mode === 'visual'} onClick={() => {
              if (visualRef.current) {
                visualRef.current.innerHTML = mdToHtml(text)
                visualInitRef.current = true
              }
              setMode('visual')
            }}>可视化</ModeBtn>
          </div>
          <span className="text-xs text-text-muted">{wordCount} 字</span>
          <span className="text-[10px] text-text-muted">Ctrl+/ 切换</span>
          <button
            onClick={() => { visualInitRef.current = false; setFocus(true) }}
            className="text-xs text-text-muted hover:text-accent transition-colors"
            title="进入专注模式（全屏创作）"
          >
            专注
          </button>
        </div>
        {/* 右：信物插槽占位 —— 实际信物通过 portal 渲染到 document.body，
            避免 .book-page 等祖先的 transform(perspective/rotateY) 把 fixed
            降级成相对祖先定位 + 祖先 overflow:hidden 双重裁切（任意缩放比下都失效）。
            这里只留一个不占宽的占位，让中间居中内容不被挤到右边缘。 */}
        <div style={{ width: 0, flexShrink: 0 }} aria-hidden />
        {toolbarSlot && createPortal(
          <div
            className="fixed top-[92px] flex items-center justify-end transition-[right] duration-[280ms] ease-[ease]"
            style={{ zIndex: 35, right: dockExpanded ? 376 : 16 }}
          >
            {toolbarSlot}
          </div>,
          document.body
        )}
      </div>

      {/* 工具栏（顶格，在内容区外面） */}
      {mode === 'edit' && (
        <div className="sticky top-0 z-20 flex flex-wrap gap-1 px-6 py-2 border-b border-border-subtle" style={{ backgroundColor: 'var(--bg-base)' }}>
          <ToolBtn onClick={doUndo} title="撤销 (Ctrl+Z)">↶</ToolBtn>
          <ToolBtn onClick={doRedo} title="恢复 (Ctrl+Y)">↷</ToolBtn>
          <Sep />
          <ToolBtn onClick={() => insertLinePrefix('# ')} title="一级标题">H1</ToolBtn>
          <ToolBtn onClick={() => insertLinePrefix('## ')} title="二级标题">H2</ToolBtn>
          <ToolBtn onClick={() => insertLinePrefix('### ')} title="三级标题">H3</ToolBtn>
          <Sep />
          <ToolBtn onClick={() => insertMarkdown('**', '**', '加粗')} title="加粗" bold>B</ToolBtn>
          <ToolBtn onClick={() => insertMarkdown('*', '*', '斜体')} title="斜体" italic>I</ToolBtn>
          <ToolBtn onClick={() => insertMarkdown('`', '`', '代码')} title="行内代码">{'<>'}</ToolBtn>
          <Sep />
          <ToolBtn onClick={() => insertLinePrefix('> ')} title="引用">"</ToolBtn>
          <ToolBtn onClick={() => insertLinePrefix('- ')} title="无序列表">•</ToolBtn>
          <ToolBtn onClick={() => insertLinePrefix('1. ')} title="有序列表">1.</ToolBtn>
          <Sep />
          <ToolBtn onClick={() => { const next = text + '\n---\n'; setText(next); scheduleSave(next) }} title="分隔线">─</ToolBtn>
          <ToolBtn onClick={insertTable} title="表格">▦</ToolBtn>
        </div>
      )}
      {mode === 'visual' && (
        <div className="sticky top-0 z-20 flex flex-wrap gap-1 px-6 py-2 border-b border-border-subtle" style={{ backgroundColor: 'var(--bg-base)' }}>
          <ToolBtn onClick={() => execCmd('undo')} title="撤销 (Ctrl+Z)">↶</ToolBtn>
          <ToolBtn onClick={() => execCmd('redo')} title="恢复 (Ctrl+Y)">↷</ToolBtn>
          <Sep />
          <ToolBtn onClick={() => execCmd('formatBlock', '<h1>')} title="一级标题">H1</ToolBtn>
          <ToolBtn onClick={() => execCmd('formatBlock', '<h2>')} title="二级标题">H2</ToolBtn>
          <ToolBtn onClick={() => execCmd('formatBlock', '<h3>')} title="三级标题">H3</ToolBtn>
          <ToolBtn onClick={() => execCmd('formatBlock', '<p>')} title="正文">P</ToolBtn>
          <Sep />
          <ToolBtn onClick={() => execCmd('bold')} title="加粗" bold>B</ToolBtn>
          <ToolBtn onClick={() => execCmd('italic')} title="斜体" italic>I</ToolBtn>
          <Sep />
          <ToolBtn onClick={() => execCmd('formatBlock', '<blockquote>')} title="引用">"</ToolBtn>
          <ToolBtn onClick={() => execCmd('insertUnorderedList')} title="无序列表">•</ToolBtn>
          <ToolBtn onClick={() => execCmd('insertOrderedList')} title="有序列表">1.</ToolBtn>
          <Sep />
          <ToolBtn onClick={() => execCmd('insertHorizontalRule')} title="分隔线">─</ToolBtn>
        </div>
      )}

      {/* 内容 */}
      <div className="flex-1 overflow-auto min-h-0" style={{ paddingLeft: 24, paddingRight: 0, paddingTop: 24, paddingBottom: 24 }}>
        {mode === 'edit' ? (
          <>
            <textarea
              ref={editorRef}
              value={text}
              onChange={handleChange}
              onBlur={() => updateBody(workId, text)}
              placeholder="正文将在这里累积。在左侧命令区让 AI 写一段，点 [插入] 即可进入这里。"
              className="w-full h-full bg-transparent text-text-primary resize-none outline-none"
              style={{ fontFamily: 'var(--font-serif)', fontSize: 16, lineHeight: 'var(--line-height-base, 1.7)', paddingRight: 8 }}
            />
          </>
        ) : (
          <>
            <div
              ref={visualRef}
              contentEditable
              suppressContentEditableWarning
              onInput={handleVisualInput}
              onBlur={() => updateBody(workId, text)}
              className="sf-prose w-full min-h-full outline-none"
              style={{ minHeight: '100%', paddingRight: 8 }}
            />
          </>
        )}
      </div>

      {/* 专注模式全屏覆盖层 */}
      {focus && (
        <div className="fixed inset-0 z-50 bg-bg-base flex flex-col">
          <div className="flex items-center justify-between px-6 py-2 border-b border-border">
            <div className="flex gap-1">
              <ModeBtn active={mode === 'edit'} onClick={() => setMode('edit')}>编辑</ModeBtn>
              <ModeBtn active={mode === 'visual'} onClick={() => setMode('visual')}>可视化</ModeBtn>
            </div>
            <div className="flex items-center gap-4">
              <span className="text-xs text-text-muted">{wordCount} 字</span>
              <button
                onClick={() => { visualInitRef.current = false; setFocus(false) }}
                className="text-xs text-text-muted hover:text-accent transition-colors"
                title="退出专注模式"
              >
                退出专注
              </button>
            </div>
          </div>
          <div className="flex-1 overflow-auto p-8">
            {mode === 'edit' ? (
              <textarea
                value={text}
                onChange={handleChange}
                onBlur={() => updateBody(workId, text)}
                autoFocus
                placeholder="专注创作中…"
                className="w-full h-full bg-transparent text-text-primary resize-none outline-none"
                style={{
                  fontFamily: 'var(--font-serif)',
                  fontSize: 18,
                  lineHeight: 'var(--line-height-base, 1.8)',
                  paddingRight: 8,
                }}
              />
            ) : (
              <div
                ref={visualRef}
                contentEditable
                suppressContentEditableWarning
                onInput={handleVisualInput}
                className="sf-prose w-full min-h-full outline-none"
                style={{ paddingRight: 8 }}
              />
            )}
          </div>
        </div>
      )}
    </div>
  )
}

// ── markdown <-> HTML 转换（简易正则版） ──

function mdToHtml(md: string): string {
  const lines = md.split('\n')
  const html: string[] = []
  let para: string[] = []

  const flushPara = () => {
    if (para.length === 0) return
    const h = para.join(' ')
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.+?)\*/g, '<em>$1</em>')
      .replace(/`(.+?)`/g, '<code>$1</code>')
    html.push(`<p>${h}</p>`)
    para = []
  }

  for (const raw of lines) {
    const line = raw.trimEnd()
    if (!line.trim()) { flushPara(); continue }
    if (line.startsWith('### ')) { flushPara(); html.push(`<h3>${inlineFmt(line.slice(4))}</h3>`); continue }
    if (line.startsWith('## ')) { flushPara(); html.push(`<h2>${inlineFmt(line.slice(3))}</h2>`); continue }
    if (line.startsWith('# ')) { flushPara(); html.push(`<h1>${inlineFmt(line.slice(2))}</h1>`); continue }
    if (line === '---' || line === '***') { flushPara(); html.push('<hr>'); continue }
    if (line.startsWith('> ')) { flushPara(); html.push(`<blockquote><p>${inlineFmt(line.slice(2))}</p></blockquote>`); continue }
    if (line.match(/^\s*[-*]\s+/)) { flushPara(); html.push(`<ul><li>${inlineFmt(line.replace(/^\s*[-*]\s+/, ''))}</li></ul>`); continue }
    if (line.match(/^\s*\d+\.\s+/)) { flushPara(); html.push(`<ol><li>${inlineFmt(line.replace(/^\s*\d+\.\s+/, ''))}</li></ol>`); continue }
    // 表格行（简易：原样保留为段落）
    if (line.startsWith('|')) { flushPara(); html.push(`<p>${line}</p>`); continue }
    para.push(line)
  }
  flushPara()
  return html.join('\n')
}

function inlineFmt(text: string): string {
  return text
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/`(.+?)`/g, '<code>$1</code>')
}

function htmlToMd(html: string): string {
  // 用 DOM 解析 HTML
  const div = document.createElement('div')
  div.innerHTML = html
  return domToMd(div).trim()
}

function domToMd(el: Node): string {
  if (el.nodeType === Node.TEXT_NODE) return el.textContent || ''
  if (el.nodeType !== Node.ELEMENT_NODE) return ''

  const tag = (el as Element).tagName.toLowerCase()
  const children = Array.from(el.childNodes).map(domToMd).join('')
  const inner = children.trim()

  switch (tag) {
    case 'h1': return `\n# ${inner}\n`
    case 'h2': return `\n## ${inner}\n`
    case 'h3': return `\n### ${inner}\n`
    case 'h4': return `\n#### ${inner}\n`
    case 'p': return `${inner}\n`
    case 'strong': return `**${inner}**`
    case 'b': return `**${inner}**`
    case 'em': return `*${inner}*`
    case 'i': return `*${inner}*`
    case 'code': return `\`${inner}\``
    case 'blockquote': return `\n> ${inner.replace(/\n/g, '\n> ')}\n`
    case 'ul': return '\n' + Array.from(el.childNodes).map((li) => {
      if ((li as Element).tagName?.toLowerCase() === 'li') return `- ${domToMd(li).trim()}`
      return domToMd(li)
    }).join('\n') + '\n'
    case 'ol': return '\n' + Array.from(el.childNodes).map((li, i) => {
      if ((li as Element).tagName?.toLowerCase() === 'li') return `${i + 1}. ${domToMd(li).trim()}`
      return domToMd(li)
    }).join('\n') + '\n'
    case 'li': return inner
    case 'hr': return '\n---\n'
    case 'br': return '\n'
    case 'div': return children + '\n'
    default: return children
  }
}

// ── 子组件 ──

function ModeBtn({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={[
        'px-3 py-1 text-sm rounded-lg transition-colors',
        active ? 'bg-accent-soft text-accent font-medium' : 'text-text-secondary hover:text-text-primary hover:bg-bg-hover',
      ].join(' ')}
    >
      {children}
    </button>
  )
}

function ToolBtn({ onClick, title, children, bold, italic }: { onClick: () => void; title: string; children: React.ReactNode; bold?: boolean; italic?: boolean }) {
  return (
    <button
      onClick={onClick}
      title={title}
      className={[
        'px-2 py-0.5 text-xs rounded border border-border text-text-secondary hover:text-accent hover:border-accent transition-colors',
        bold ? 'font-bold' : italic ? 'italic' : 'font-medium',
      ].join(' ')}
    >
      {children}
    </button>
  )
}

function Sep() {
  return <span className="text-border mx-0.5">|</span>
}
