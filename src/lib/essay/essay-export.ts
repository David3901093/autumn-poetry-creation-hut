/**
 * 散文导出 -- 4 种格式。
 *
 * - MD：直接下载 .md 文件
 * - 微信富文本：用 Clipboard API 写富文本 HTML 到剪贴板（粘贴到公众号编辑器保留格式）
 * - DOC：HTML 包成 .doc（Word 能打开，不需要 npm 包）
 * - PDF：用浏览器原生 print（@media print CSS 控制）
 */
import type { EssayWork } from '../types/essay'

/** 文件名安全化 */
function safeFilename(name: string): string {
  return name.replace(/[/\\?%*:|"<>]/g, '-').trim() || '未命名'
}

/** 触发下载 */
function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** 组装带标题的完整 md 内容 */
function buildFullMd(work: EssayWork): string {
  const parts: string[] = []
  parts.push(`# ${work.title}`)
  parts.push('')
  parts.push(work.body || '（正文为空）')
  return parts.join('\n')
}

/** 极简 markdown -> HTML（用于微信/DOC/PDF） */
function mdToHtml(md: string): string {
  const lines = md.split('\n')
  const htmlParts: string[] = []
  let para: string[] = []

  const flushPara = () => {
    if (para.length === 0) return
    const html = para.join(' ')
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.+?)\*/g, '<em>$1</em>')
      .replace(/`(.+?)`/g, '<code>$1</code>')
    htmlParts.push(`<p>${html}</p>`)
    para = []
  }

  for (const raw of lines) {
    const line = raw.trimEnd()
    if (!line.trim()) { flushPara(); continue }
    if (line.startsWith('### ')) { flushPara(); htmlParts.push(`<h3>${line.slice(4)}</h3>`); continue }
    if (line.startsWith('## ')) { flushPara(); htmlParts.push(`<h2>${line.slice(3)}</h2>`); continue }
    if (line.startsWith('# ')) { flushPara(); htmlParts.push(`<h1>${line.slice(2)}</h1>`); continue }
    if (line === '---' || line === '***') { flushPara(); htmlParts.push('<hr>'); continue }
    if (line.startsWith('> ')) { flushPara(); htmlParts.push(`<blockquote>${line.slice(2)}</blockquote>`); continue }
    para.push(line)
  }
  flushPara()
  return htmlParts.join('\n')
}

// ──────────────────────────────────────────────────────────────
// 1. MD 导出
// ──────────────────────────────────────────────────────────────
export function exportMarkdown(work: EssayWork): void {
  const md = buildFullMd(work)
  const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' })
  triggerDownload(blob, `${safeFilename(work.title)}.md`)
}

// ──────────────────────────────────────────────────────────────
// 2. 微信富文本（复制到剪贴板）
// ──────────────────────────────────────────────────────────────
export async function exportWechat(work: EssayWork): Promise<boolean> {
  const md = buildFullMd(work)
  const bodyHtml = mdToHtml(md)

  // 微信公众号编辑器兼容的内联样式 HTML
  // 微信不支持外部 CSS，必须内联；段落用 section 包裹更稳
  const sectionStyle = 'margin: 0 0 1em 0; line-height: 1.75; font-size: 16px; color: #333;'
  const titleStyle = 'font-size: 22px; font-weight: bold; margin: 0 0 1.5em 0; text-align: center; color: #111;'
  const h2Style = 'font-size: 18px; font-weight: bold; margin: 1.5em 0 0.8em 0; color: #222;'
  const h3Style = 'font-size: 16px; font-weight: bold; margin: 1.2em 0 0.6em 0; color: #333;'
  const blockquoteStyle = 'border-left: 3px solid #ccc; padding-left: 12px; margin: 1em 0; color: #666; font-style: italic;'
  const hrStyle = 'border: none; border-top: 1px solid #ddd; margin: 1.5em 0;'

  const styledHtml = bodyHtml
    .replace(/<h1>/g, `<h1 style="${titleStyle}">`)
    .replace(/<h2>/g, `<h2 style="${h2Style}">`)
    .replace(/<h3>/g, `<h3 style="${h3Style}">`)
    .replace(/<blockquote>/g, `<blockquote style="${blockquoteStyle}">`)
    .replace(/<hr>/g, `<hr style="${hrStyle}">`)
    .replace(/<p>/g, `<section style="${sectionStyle}">`)
    .replace(/<\/p>/g, '</section>')

  try {
    // Clipboard API 写富文本
    const blob = new Blob([styledHtml], { type: 'text/html' })
    const clipboardItem = new ClipboardItem({
      'text/html': blob,
      'text/plain': new Blob([md], { type: 'text/plain' }),
    })
    await navigator.clipboard.write([clipboardItem])
    return true
  } catch (e) {
    // 降级：用 execCommand
    try {
      const ta = document.createElement('textarea')
      ta.value = md
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      document.body.removeChild(ta)
      return true
    } catch {
      return false
    }
  }
}

// ──────────────────────────────────────────────────────────────
// 3. DOC 导出（HTML 包成 .doc，Word 能打开）
// ──────────────────────────────────────────────────────────────
export function exportDoc(work: EssayWork): void {
  const md = buildFullMd(work)
  const bodyHtml = mdToHtml(md)
  const docHtml = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:w="urn:schemas-microsoft-com:office:word"
      xmlns="http://www.w3.org/TR/REC-html40">
<head>
<meta charset="utf-8">
<title>${work.title}</title>
<style>
  body { font-family: "SimSun", "宋体", serif; font-size: 12pt; line-height: 1.75; }
  h1 { font-size: 18pt; text-align: center; margin-bottom: 1.5em; }
  h2 { font-size: 14pt; margin-top: 1.5em; }
  h3 { font-size: 12pt; margin-top: 1.2em; }
  p { text-indent: 2em; margin: 0 0 0.8em 0; }
  blockquote { border-left: 3px solid #ccc; padding-left: 12px; color: #666; }
  hr { border: none; border-top: 1px solid #ccc; }
</style>
</head>
<body>
${bodyHtml}
</body>
</html>`
  const blob = new Blob([docHtml], { type: 'application/msword;charset=utf-8' })
  triggerDownload(blob, `${safeFilename(work.title)}.doc`)
}

// ──────────────────────────────────────────────────────────────
// 4. PDF 导出（浏览器原生 print）
// ──────────────────────────────────────────────────────────────
export function exportPdf(work: EssayWork): void {
  const md = buildFullMd(work)
  const bodyHtml = mdToHtml(md)
  const printHtml = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<title>${work.title}</title>
<style>
  body { font-family: "Source Serif 4", "Songti SC", "Noto Serif CJK SC", Georgia, serif; max-width: 768px; margin: 40px auto; padding: 0 20px; color: #222; line-height: 1.8; }
  h1 { font-size: 24px; text-align: center; margin-bottom: 2em; font-weight: 400; }
  h2 { font-size: 18px; margin-top: 1.8em; font-weight: 500; }
  h3 { font-size: 16px; margin-top: 1.4em; font-weight: 500; }
  p { text-indent: 2em; margin: 0 0 1em 0; }
  blockquote { border-left: 3px solid #ccc; padding-left: 14px; color: #666; font-style: italic; }
  hr { border: none; border-top: 1px solid #ddd; margin: 2em 0; }
  @media print {
    body { margin: 0; max-width: none; padding: 20mm 15mm; }
  }
</style>
</head>
<body>
${bodyHtml}
<script>
  window.onload = function() {
    window.print();
    setTimeout(function() { window.close(); }, 500);
  };
</script>
</body>
</html>`
  const w = window.open('', '_blank')
  if (!w) {
    alert('弹出窗口被浏览器拦截，请允许弹窗后再试。')
    return
  }
  w.document.write(printHtml)
  w.document.close()
}
