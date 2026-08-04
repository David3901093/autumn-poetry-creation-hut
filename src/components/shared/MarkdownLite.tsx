/**
 * 极简 markdown 渲染（纯 React，无第三方依赖）。
 * 处理：段落、加粗、斜体、标题、分隔线、引用、列表、代码。
 *
 * 用于散文正文预览 + 灵感沙龙对话渲染。
 * 不引第三方库（react-markdown/markdown-it），保持轻量。
 * 如需更复杂渲染（表格/嵌套列表/语法高亮），后续替换为 react-markdown。
 */

export function MarkdownLite({ text }: { text: string }) {
  const lines = text.split('\n')
  const blocks: React.ReactNode[] = []
  let para: string[] = []
  let list: string[] = []
  let key = 0

  const flushPara = () => {
    flushList()
    if (para.length === 0) return
    const html = para.join(' ')
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.+?)\*/g, '<em>$1</em>')
      .replace(/`(.+?)`/g, '<code>$1</code>')
    blocks.push(<p key={key++} dangerouslySetInnerHTML={{ __html: html }} />)
    para = []
  }

  const flushList = () => {
    if (list.length === 0) return
    blocks.push(
      <ul key={key++}>
        {list.map((item, i) => (
          <li key={i} dangerouslySetInnerHTML={{
            __html: item
              .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
              .replace(/\*(.+?)\*/g, '<em>$1</em>')
              .replace(/`(.+?)`/g, '<code>$1</code>')
          }} />
        ))}
      </ul>
    )
    list = []
  }

  for (const raw of lines) {
    const line = raw.trimEnd()
    if (!line.trim()) { flushPara(); continue }
    // 标题
    if (line.startsWith('#### ')) { flushPara(); blocks.push(<h4 key={key++}>{line.slice(5)}</h4>); continue }
    if (line.startsWith('### ')) { flushPara(); blocks.push(<h3 key={key++}>{inlineFmt(line.slice(4))}</h3>); continue }
    if (line.startsWith('## ')) { flushPara(); blocks.push(<h2 key={key++}>{inlineFmt(line.slice(3))}</h2>); continue }
    if (line.startsWith('# ')) { flushPara(); blocks.push(<h1 key={key++}>{inlineFmt(line.slice(2))}</h1>); continue }
    // 分隔线
    if (line === '---' || line === '***') { flushPara(); blocks.push(<hr key={key++} className="sf-rule" />); continue }
    // 剧本对白（人名：对白 / 人名：（动作）对白）
    const dialogueMatch = line.match(/^(\s{0,2})([^\s:：]{2,8})[：:]\s*(.*)$/)
    if (dialogueMatch && !line.startsWith('##') && !line.startsWith('#')) {
      flushPara()
      blocks.push(
        <p key={key++} style={{ textIndent: 0 }}>
          <span className="script-dialogue-name">{dialogueMatch[2]}</span>
          <span style={{ color: 'var(--text-muted)' }}>：{dialogueMatch[3]}</span>
        </p>
      )
      continue
    }
    // 剧本动作指示（（xxx）或（xxx））
    const actionMatch = line.match(/^\s*[（(]([^）)]+)[）)]\s*$/)
    if (actionMatch) {
      flushPara()
      blocks.push(<p key={key++} className="script-action-note" style={{ textIndent: 0 }}>（{actionMatch[1]}）</p>)
      continue
    }
    // 引用
    if (line.startsWith('> ')) { flushPara(); blocks.push(<blockquote key={key++}>{inlineFmt(line.slice(2))}</blockquote>); continue }
    // 列表项（- / * / 数字. ）
    const ulMatch = line.match(/^\s*[-*]\s+(.+)/)
    if (ulMatch) { para = []; list.push(ulMatch[1]); continue }
    const olMatch = line.match(/^\s*\d+\.\s+(.+)/)
    if (olMatch) { para = []; list.push(olMatch[1]); continue }
    // 普通段落
    list = []
    para.push(line)
  }
  flushPara()

  if (blocks.length === 0) {
    return <span>{text}</span>
  }
  return <>{blocks}</>
}

/** 行内格式化（加粗/斜体/代码），返回 React 节点 */
function inlineFmt(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g)
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={i}>{part.slice(2, -2)}</strong>
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return <em key={i}>{part.slice(1, -1)}</em>
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return <code key={i}>{part.slice(1, -1)}</code>
    }
    return <span key={i}>{part}</span>
  })
}
