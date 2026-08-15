import { useEffect, useState, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { SlidersHorizontal, Pencil, Check, X } from 'lucide-react'
import GlobalTopBar from '../components/layout/GlobalTopBar'
import EntryAnimation from '../components/effects/EntryAnimation'
import type { EntryVariant } from '../components/effects/EntryAnimation'
import EssaySidebar from '../components/essay/EssaySidebar'
import CommandPanel from '../components/essay/CommandPanel'
import BodyPanel from '../components/essay/BodyPanel'
import CommandDock from '../components/essay/CommandDock'
import PoetryBrush from '../components/poetry/PoetryBrush'
import EssayBookmark from '../components/essay/EssayBookmark'
import ScriptScroll from '../components/script/ScriptScroll'
import InspirationBubble from '../components/custom/InspirationBubble'
import { useEssayWorkStore, type SaveStatus } from '../stores/essay-work'
import { useCategoryStore } from '../stores/category'
import { exportMarkdown, exportWechat, exportDoc, exportPdf } from '../lib/essay/essay-export'

export default function EssayWorkspacePage() {
  const { workId } = useParams<{ workId: string }>()
  const navigate = useNavigate()
  const { current, loadCurrent, remove, updateMeta } = useEssayWorkStore()
  const saveStatus = useEssayWorkStore((s) => s.saveStatus)
  const flushNow = useEssayWorkStore((s) => s.flushNow)
  const listSnapshots = useEssayWorkStore((s) => s.listSnapshots)
  const restoreSnapshot = useEssayWorkStore((s) => s.restoreSnapshot)
  const setActive = useCategoryStore((s) => s.setActive)
  const [showExport, setShowExport] = useState(false)
  const [showHistory, setShowHistory] = useState(false)
  const [exportMsg, setExportMsg] = useState<string | null>(null)
  // 左侧设定栏折叠状态
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [dockExpanded, setDockExpanded] = useState(false)
  // 标题行内编辑
  const [editingTitle, setEditingTitle] = useState(false)
  const [titleDraft, setTitleDraft] = useState('')
  const titleInputRef = useRef<HTMLInputElement | null>(null)

  const startEditTitle = () => {
    if (!current) return
    setTitleDraft(current.title)
    setEditingTitle(true)
  }
  const commitTitle = async () => {
    if (!current?.id) { setEditingTitle(false); return }
    const t = titleDraft.trim()
    if (t && t !== current.title) {
      try {
        await updateMeta(current.id, { title: t })
      } catch {
        alert('保存标题失败，可能是存储空间不足，请重试。')
      }
    }
    setEditingTitle(false)
  }
  const cancelEditTitle = () => setEditingTitle(false)

  // 进入编辑态时自动聚焦
  useEffect(() => {
    if (editingTitle && titleInputRef.current) {
      titleInputRef.current.focus()
      titleInputRef.current.select()
    }
  }, [editingTitle])

  const handleExport = async (fmt: 'md' | 'wechat' | 'doc' | 'pdf') => {
    if (!current) return
    setShowExport(false)
    // 导出前先 flush
    if (current.id) await flushNow(current.id)
    try {
      if (fmt === 'md') exportMarkdown(current)
      else if (fmt === 'doc') exportDoc(current)
      else if (fmt === 'pdf') exportPdf(current)
      else if (fmt === 'wechat') {
        const ok = await exportWechat(current)
        setExportMsg(ok ? '已复制到剪贴板，粘贴到微信公众号编辑器即可' : '复制失败，请手动复制')
        if (ok) setTimeout(() => setExportMsg(null), 3000)
      }
    } catch (e) {
      setExportMsg(`导出失败：${(e as Error).message}`)
      setTimeout(() => setExportMsg(null), 3000)
    }
  }

  useEffect(() => {
    const id = Number(workId)
    if (!Number.isFinite(id) || id <= 0) {
      navigate('/')
      return
    }
    loadCurrent(id)
  }, [workId, loadCurrent, navigate])

  // 同步顶栏激活大类（让顶栏 tab 高亮对应文体）
  useEffect(() => {
    if (current?.category) setActive(current.category as any)
  }, [current?.category, setActive])

  // 自定义分类不做过场动画：消费掉待播标志，避免泄漏到下一个页面
  // （否则退出自定义作品时，下一个页面的进场动画会误播，看起来像退场动画）
  useEffect(() => {
    if (current?.category === 'custom') window.__entryPlay = false
  }, [current?.category])

  if (!current) {
    return (
      <div className="min-h-screen bg-bg-base">
        <GlobalTopBar />
        <div className="p-8 text-sm text-text-muted">作品加载中…</div>
      </div>
    )
  }

  const handleDelete = async () => {
    if (!current.id) return
    if (!confirm(`确定删除《${current.title}》？此操作不可撤销。`)) return
    await remove(current.id)
    navigate('/')
  }

  // 进场动画变体：按文体映射（散文=书封翻开、剧本=幕布拉开、诗歌=毛笔落下）。
  // 自定义分类不做过场动画，直接进。
  const entryVariant: EntryVariant | null = current.category === 'essay' ? 'book'
    : current.category === 'script' ? 'curtain'
    : current.category === 'poetry' ? 'brush'
    : null

  // 页面主体（自定义分类直接渲染，不包 EntryAnimation）
  const pageBody = (
    <div className="h-screen bg-bg-base flex flex-col overflow-hidden">
      <GlobalTopBar />

      {/* 作品标题栏（固定，不滚动） */}
      <div className="flex-shrink-0 border-b border-border px-6 py-2 flex items-center justify-between bg-bg-base z-20">
        <div className="flex items-baseline gap-3">
          {editingTitle ? (
            <div className="flex items-center gap-1">
              <input
                ref={titleInputRef}
                value={titleDraft}
                onChange={(e) => setTitleDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') { e.preventDefault(); commitTitle() }
                  else if (e.key === 'Escape') { e.preventDefault(); cancelEditTitle() }
                }}
                className="text-base font-medium text-text-primary bg-bg-elevated border border-accent rounded px-1.5 py-0.5 outline-none"
                style={{ fontFamily: 'var(--font-serif)', minWidth: 120 }}
              />
              <button onClick={commitTitle} title="确认" className="text-accent hover:bg-bg-hover rounded p-1">
                <Check className="w-3.5 h-3.5" />
              </button>
              <button onClick={cancelEditTitle} title="取消" className="text-text-muted hover:bg-bg-hover rounded p-1">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1 group">
              <h1 className="text-base font-medium text-text-primary" style={{ fontFamily: 'var(--font-serif)' }}>
                {current.title}
              </h1>
              <button
                onClick={startEditTitle}
                title="编辑标题"
                className="text-text-muted hover:text-accent opacity-0 group-hover:opacity-100 transition-opacity p-0.5"
              >
                <Pencil className="w-3 h-3" />
              </button>
            </div>
          )}
          <span className="text-[10px] text-text-muted uppercase tracking-wider">{current.category}</span>
        </div>
        <div className="flex items-center gap-3">
          {/* 保存状态提示 */}
          <SaveStatusBadge status={saveStatus} />
          {/* 手动保存按钮 */}
          <button
            onClick={() => current.id && flushNow(current.id)}
            disabled={saveStatus !== 'dirty' || !current.id}
            className="px-3 py-1 text-xs rounded-lg border border-border text-text-secondary hover:text-text-primary hover:bg-bg-hover disabled:opacity-40 transition-colors"
          >
            保存
          </button>
          {/* 导出 */}
          <div className="relative">
            <button
              onClick={() => setShowExport((v) => !v)}
              className="px-3 py-1 text-xs rounded-lg border border-border text-text-secondary hover:text-text-primary hover:bg-bg-hover transition-colors"
            >
              导出 ▾
            </button>
            {showExport && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setShowExport(false)} />
                <div className="absolute right-0 top-full mt-1 z-20 bg-bg-elevated border border-border rounded-lg shadow-lg py-1 min-w-[180px]">
                  <ExportItem onClick={() => handleExport('md')}>Markdown (.md)</ExportItem>
                  <ExportItem onClick={() => handleExport('wechat')}>微信富文本（复制）</ExportItem>
                  <ExportItem onClick={() => handleExport('doc')}>Word (.doc)</ExportItem>
                  <ExportItem onClick={() => handleExport('pdf')}>PDF（打印）</ExportItem>
                </div>
              </>
            )}
          </div>
          {exportMsg && (
            <span className="text-[10px] text-accent">{exportMsg}</span>
          )}
          <button
            onClick={() => setShowHistory(true)}
            className="text-xs text-text-muted hover:text-accent transition-colors"
            title="查看版本历史"
          >
            历史
          </button>
          <button
            onClick={handleDelete}
            className="text-xs text-text-muted hover:text-error transition-colors"
          >
            删除
          </button>
        </div>
      </div>

      {/* 根据文体选择不同布局 + 右侧命令坞 */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {current.category === 'essay' && (
          /* 散文：书籍单页布局 */
          <div className="layout-book flex-1">
            <CollapsibleSidebar
              collapsed={sidebarCollapsed}
              onToggle={() => setSidebarCollapsed(v => !v)}
              defaultWidth={240}
              className="book-notes"
            >
              <EssaySidebar workId={current.id!} category={current.category} />
            </CollapsibleSidebar>
            <div className="book-page flex-1">
              <BodyPanel workId={current.id!} category={current.category} dockExpanded={dockExpanded}
                toolbarSlot={
                  <EssayBookmark expanded={dockExpanded} onToggle={() => setDockExpanded(v => !v)} />
                }
              />
            </div>
          </div>
        )}

        {current.category === 'script' && (
          /* 剧本：舞台幕布布局 */
          <div className="layout-stage flex-1">
            <CollapsibleSidebar
              collapsed={sidebarCollapsed}
              onToggle={() => setSidebarCollapsed(v => !v)}
              defaultWidth={220}
              className="stage-left"
            >
              <EssaySidebar workId={current.id!} category={current.category} />
            </CollapsibleSidebar>
            <div className="stage-center flex-1">
              <BodyPanel workId={current.id!} category={current.category} dockExpanded={dockExpanded}
                toolbarSlot={
                  <ScriptScroll expanded={dockExpanded} onToggle={() => setDockExpanded(v => !v)} />
                }
              />
            </div>
          </div>
        )}

        {current.category === 'poetry' && (
          /* 诗歌：宣纸卷轴布局 */
          <div className="layout-scroll flex-1">
            <CollapsibleSidebar
              collapsed={sidebarCollapsed}
              onToggle={() => setSidebarCollapsed(v => !v)}
              defaultWidth={200}
              className="scroll-quill"
            >
              <EssaySidebar workId={current.id!} category={current.category} />
            </CollapsibleSidebar>
            <div className="scroll-paper flex-1">
              <span className="scroll-paper-curl-top" />
              <span className="scroll-paper-curl-bottom" />
              <BodyPanel workId={current.id!} category={current.category} dockExpanded={dockExpanded}
                toolbarSlot={
                  <PoetryBrush expanded={dockExpanded} onToggle={() => setDockExpanded(v => !v)} />
                }
              />
            </div>
          </div>
        )}

        {current.category === 'custom' && (
          /* 自定义：可折叠侧边栏 + 正文 */
          <div className="flex-1 flex min-h-0">
            <CollapsibleSidebar
              collapsed={sidebarCollapsed}
              onToggle={() => setSidebarCollapsed(v => !v)}
              defaultWidth={256}
              className="flex-shrink-0 border-r border-border bg-bg-surface overflow-auto"
              inlineStyle={{ padding: sidebarCollapsed ? 0 : 16 }}
            >
              <EssaySidebar workId={current.id!} category={current.category} />
            </CollapsibleSidebar>
            <div className="flex-1 relative min-w-0 flex flex-col">
              <BodyPanel workId={current.id!} category={current.category} dockExpanded={dockExpanded}
                toolbarSlot={
                  <InspirationBubble expanded={dockExpanded} onToggle={() => setDockExpanded(v => !v)} />
                }
              />
            </div>
          </div>
        )}

        {/* 右侧命令坞：固定竖向面板，不浮动。收起 48px 窄条，展开 360px 侧栏 */}
        <CommandDock
          variant={current.category === 'essay' ? 'note'
            : current.category === 'script' ? 'curtain'
            : current.category === 'poetry' ? 'brush'
            : 'panel'}
          expanded={dockExpanded}
          onToggle={() => setDockExpanded(v => !v)}
          title={current.category === 'essay' ? '写作Agent'
            : current.category === 'script' ? '剧本Agent'
            : current.category === 'poetry' ? '灵感Agent'
            : '命令Agent'}
        >
          <CommandPanel workId={current.id!} />
        </CommandDock>
      </div>

      {/* 版本历史浮层 */}
      {showHistory && (
        <HistoryPanel
          workId={current.id!}
          onClose={() => setShowHistory(false)}
          listSnapshots={listSnapshots}
          restoreSnapshot={restoreSnapshot}
        />
      )}
    </div>
  )

  // 自定义分类直接进（无过场动画），其余文体套进场动画
  return entryVariant
    ? <EntryAnimation variant={entryVariant}>{pageBody}</EntryAnimation>
    : pageBody
}

/** 可折叠侧边栏：展开时显示完整内容，折叠时缩成 48px 入口条 */
function CollapsibleSidebar({
  collapsed,
  onToggle,
  defaultWidth,
  className = '',
  children,
  inlineStyle,
}: {
  collapsed: boolean
  onToggle: () => void
  defaultWidth: number
  className?: string
  children: React.ReactNode
  inlineStyle?: React.CSSProperties
}) {
  return (
    <div
      className={`sidebar-collapsible ${collapsed ? 'collapsed' : ''} ${className}`}
      style={{
        width: collapsed ? 56 : defaultWidth,
        flexShrink: 0,
        ...inlineStyle,
      }}
    >
      <div className="sidebar-inner" style={{ opacity: collapsed ? 0 : 1 }}>
        {children}
      </div>
      <button
        type="button"
        className="sidebar-collapse-btn"
        onClick={onToggle}
        title={collapsed ? '展开设定栏' : '折叠设定栏'}
      >
        {collapsed ? '▸' : '▾'}
      </button>
      {collapsed && (
        <div className="sidebar-expand-hint" onClick={onToggle}>
          <SlidersHorizontal size={18} className="sidebar-expand-icon" />
        </div>
      )}
    </div>
  )
}

/** 保存状态小徽章 */
function SaveStatusBadge({ status }: { status: SaveStatus }) {
  const map: Record<SaveStatus, { text: string; cls: string }> = {
    idle: { text: '', cls: 'text-text-muted' },
    dirty: { text: '未保存', cls: 'text-warning' },
    saving: { text: '保存中…', cls: 'text-text-muted' },
    saved: { text: '已保存', cls: 'text-success' },
  }
  const { text, cls } = map[status]
  if (!text) return null
  return <span className={`text-[10px] ${cls}`}>{text}</span>
}

/** 导出菜单项 */
function ExportItem({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className="block w-full text-left px-3 py-1.5 text-xs text-text-secondary hover:text-text-primary hover:bg-bg-hover transition-colors"
    >
      {children}
    </button>
  )
}

/** 版本历史面板 */
function HistoryPanel({ workId, onClose, listSnapshots, restoreSnapshot }: {
  workId: number
  onClose: () => void
  listSnapshots: (workId: number) => Promise<{ id: number; body: string; source: string; createdAt: number }[]>
  restoreSnapshot: (workId: number, snapshotId: number) => Promise<void>
}) {
  const [snapshots, setSnapshots] = useState<{ id: number; body: string; source: string; createdAt: number }[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    listSnapshots(workId).then((rows) => { setSnapshots(rows); setLoading(false) })
  }, [workId])

  const handleRestore = async (snapshotId: number) => {
    if (!confirm('恢复到这个版本？当前正文会先存一个快照（可以再恢复回来）。')) return
    await restoreSnapshot(workId, snapshotId)
    onClose()
  }

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div className="bg-bg-surface border border-border rounded-2xl w-full max-w-lg max-h-[70vh] flex flex-col overflow-hidden" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 py-3 border-b border-border">
          <h3 className="text-sm font-medium text-text-primary" style={{ fontFamily: 'var(--font-serif)' }}>版本历史</h3>
          <button onClick={onClose} className="text-text-muted hover:text-text-primary text-xs">关闭</button>
        </div>
        <div className="flex-1 overflow-auto p-4">
          {loading ? (
            <div className="text-center py-8 text-text-muted text-sm">加载中…</div>
          ) : snapshots.length === 0 ? (
            <div className="text-center py-8 text-text-muted text-sm">暂无历史版本</div>
          ) : (
            <div className="space-y-2">
              {snapshots.map((snap, i) => (
                <div key={snap.id} className="p-3 rounded-lg border border-border bg-bg-elevated">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs text-text-secondary">
                      v{snapshots.length - i} · {snap.source === 'insert' ? '插入正文' : snap.source === 'edit' ? '编辑保存' : '恢复点'}
                    </span>
                    <span className="text-[10px] text-text-muted">
                      {new Date(snap.createdAt).toLocaleString('zh-CN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <p className="text-xs text-text-muted line-clamp-2" style={{ fontFamily: 'var(--font-serif)' }}>
                    {snap.body.slice(0, 100)}…
                  </p>
                  <button
                    onClick={() => handleRestore(snap.id)}
                    className="mt-1.5 text-[10px] px-2 py-0.5 rounded border border-accent text-accent hover:bg-accent-soft transition-colors"
                  >
                    恢复此版本
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
