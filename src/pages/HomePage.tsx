import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { X, ChevronDown } from 'lucide-react'
import { useProjectStore } from '../stores/project'
import { useEssayWorkStore } from '../stores/essay-work'
import { useEssayConfigStore } from '../stores/essay-config'
import { useCustomCategoryStore } from '../stores/custom-category'
import { useCategoryStore, CATEGORY_OPTIONS } from '../stores/category'
import WelcomeGuide from '../components/guide/WelcomeGuide'
import GlobalTopBar from '../components/layout/GlobalTopBar'
import EntryAnimation from '../components/effects/EntryAnimation'
import SceneObject from '../components/effects/SceneObject'
import {
  isFSASupported, pickFolder, ensureFolderPermission, readStoryforgeBackups,
} from '../lib/storage/folder-backup'
import { importProjectJSON } from '../lib/export/json-export'
import {
  GENRE_OPTIONS, PROJECT_STATUS_LABELS,
  type ProjectStatus, type CreateProjectInput,
} from '../lib/types'

// 按 group 分组
const GENRE_GROUPS = Array.from(
  GENRE_OPTIONS.reduce((map, opt) => {
    if (!map.has(opt.group)) map.set(opt.group, [])
    map.get(opt.group)!.push(opt)
    return map
  }, new Map<string, typeof GENRE_OPTIONS[number][]>())
)

const STATUS_OPTIONS: { value: ProjectStatus; label: string }[] = [
  { value: 'drafting',  label: '构思中' },
  { value: 'ongoing',   label: '连载中' },
  { value: 'paused',    label: '暂停' },
  { value: 'completed', label: '已完结' },
]

const EMPTY_FORM = {
  name: '',
  genre: '',
  genres: [] as string[],
  status: 'drafting' as ProjectStatus,
  description: '',
  targetWordCount: 500000,
}

// 取书名首字作为大字标识
function getGlyph(name: string) {
  return name.replace(/[《》【】「」\s]/g, '').charAt(0) || '书'
}

// 获取字数友好展示
function formatWords(words: number) {
  if (words >= 10000) return `${(words / 10000).toFixed(1)} 万`
  return `${words.toLocaleString()}`
}

export default function HomePage() {
  const navigate = useNavigate()
  const active = useCategoryStore((s) => s.active)
  const activeMeta = CATEGORY_OPTIONS.find((o) => o.value === active)!
  const { projects, loading, loadProjects, createProject, deleteProject } = useProjectStore()
  // 散文模块（订阅具体字段，避免整个 store 引用变化触发重渲染）
  const essayList = useEssayWorkStore((s) => s.list)
  const essayLoading = useEssayWorkStore((s) => s.loading)
  const essayLoadList = useEssayWorkStore((s) => s.loadList)
  const essayCreate = useEssayWorkStore((s) => s.create)
  const [showCreate, setShowCreate] = useState(false)
  const [form, setForm] = useState({ ...EMPTY_FORM })
  const [showGenreDropdown, setShowGenreDropdown] = useState(false)
  const [deleteConfirm, setDeleteConfirm] = useState<number | null>(null)
  const [restoring, setRestoring] = useState(false)
  const [restoreMsg, setRestoreMsg] = useState<string | null>(null)
  // 散文新建对话框
  const [showEssayCreate, setShowEssayCreate] = useState(false)
  const [essayTitle, setEssayTitle] = useState('')
  // 自定义类别
  const { list: customCats, load: loadCustomCats, create: createCustomCat, remove: removeCustomCat } = useCustomCategoryStore()
  const [showCatCreate, setShowCatCreate] = useState(false)
  const [catForm, setCatForm] = useState({ name: '', prompt: '', desc: '' })
  const [selectedCatId, setSelectedCatId] = useState<number | null>(null)

  useEffect(() => { loadProjects() }, [loadProjects])

  // 加载自定义类别
  useEffect(() => { loadCustomCats() }, [loadCustomCats])

  // 切大类时加载作品列表（非 novel 时都加载散文/自定义作品）
  useEffect(() => {
    if (active !== 'novel') {
      essayLoadList(active as any)
    }
  }, [active, essayLoadList])

  // 从本地文件夹恢复：读回文件夹里所有 storyforge-*.json，各自导入成新项目（不覆盖现有）
  const handleRestoreFromFolder = async () => {
    if (!isFSASupported()) { setRestoreMsg('当前浏览器不支持本地文件夹，请用 Chrome / Edge') ; return }
    const h = await pickFolder()
    if (!h) return
    setRestoring(true); setRestoreMsg('正在读取文件夹…')
    try {
      if (!(await ensureFolderPermission(h, false))) { setRestoreMsg('未获文件夹读取授权'); return }
      const files = await readStoryforgeBackups(h)
      if (files.length === 0) { setRestoreMsg('该文件夹里没找到备份文件'); return }
      let ok = 0
      for (const f of files) {
        try { await importProjectJSON(f.data); ok++ } catch (e) { console.error('[restore] 导入失败', f.name, e) }
      }
      await loadProjects()
      setRestoreMsg(`已从本地文件夹恢复 ${ok}/${files.length} 个项目`)
    } catch (e) {
      setRestoreMsg(`恢复失败：${(e as Error).message}`)
    } finally {
      setRestoring(false)
    }
  }

  const handleCreate = async () => {
    if (!form.name.trim()) return
    const selectedGenres = form.genres.length > 0 ? form.genres : ['other']
    const id = await createProject({
      name: form.name,
      genre: selectedGenres[0],
      genres: selectedGenres,
      status: form.status,
      description: form.description,
      targetWordCount: form.targetWordCount,
    } as CreateProjectInput)
    setShowCreate(false)
    setForm({ ...EMPTY_FORM })
    window.__entryPlay = true
    navigate(`/workspace/${id}`)
  }

  const handleDelete = async (e: React.MouseEvent, id: number) => {
    e.stopPropagation()
    if (deleteConfirm === id) {
      await deleteProject(id)
      setDeleteConfirm(null)
    } else {
      setDeleteConfirm(id)
      // 3 秒后取消
      setTimeout(() => setDeleteConfirm(c => c === id ? null : c), 3000)
    }
  }

  const toggleGenre = (value: string) => {
    setForm(f => ({
      ...f,
      genres: f.genres.includes(value)
        ? f.genres.filter(g => g !== value)
        : [...f.genres, value],
    }))
  }

  const getGenreLabels = (genres: string[]) => {
    if (!genres || genres.length === 0) return '未分类'
    return genres
      .slice(0, 3)
      .map(v => GENRE_OPTIONS.find(o => o.value === v)?.label ?? v)
      .join(' · ') + (genres.length > 3 ? ` +${genres.length - 3}` : '')
  }

  const totalWords = projects.reduce((sum, p) => sum + (p.currentWordCount ?? 0), 0)

  return (
    <EntryAnimation variant="fade">
    <div className="min-h-screen bg-grad-depth relative" onClick={() => setDeleteConfirm(null)}>
      {/* 主题意向体（右上角，仿 .salon-moon 模式） */}
      <SceneObject />
      {/* 新手引导 */}
      <WelcomeGuide onGoSettings={() => navigate('/settings')} />

      {/* ── 全局顶栏（所有页共用，含大类切换） ─────────── */}
      <GlobalTopBar />

      {/* ── 主体 ──────────────────────────────────────── */}
      <main className="max-w-3xl mx-auto px-8 py-12">
        {/* Hero —— 文字随分类自然变化，不做整块切换动画 */}
        <div className="mb-8">
          <div className="sec-eye mb-2">
            {new Date().getFullYear()}年 · 我的{activeMeta.label}作品
          </div>
          <h1
            className="text-text-primary mb-3"
            style={{ fontFamily: 'var(--font-serif)', fontSize: 40, fontWeight: 400, letterSpacing: -0.6, lineHeight: 1.15 }}
          >
            {active === 'novel' && projects.length > 0
              ? <>共有 <em style={{ fontStyle: 'italic', color: 'var(--accent)' }}>{projects.length}</em> 部作品。</>
              : <>开始你的第一<em style={{ fontStyle: 'italic', color: 'var(--accent)' }}>{activeMeta.firstNoun}</em>。</>
            }
          </h1>
          {/* 金色分隔线 */}
          <hr className="sf-rule my-4" />
          <div className="flex items-center justify-between">
            <p className="text-text-secondary text-sm">
              {active === 'novel'
                ? (projects.length > 0
                    ? `${projects.length} 个项目 · 共 ${formatWords(totalWords)} 字`
                    : 'AI 辅助写作工具，从世界观到最终稿')
                : activeMeta.desc
              }
            </p>
            {active === 'novel' && (
              <div className="flex items-center gap-2">
                {isFSASupported() && (
                  <button
                    onClick={handleRestoreFromFolder}
                    disabled={restoring}
                    title="从你之前绑定的本地文件夹里读回备份，导入成项目（不覆盖现有）"
                    className="px-3 py-2 border border-border text-text-secondary rounded-lg hover:bg-bg-hover hover:text-text-primary transition-colors text-sm disabled:opacity-50"
                  >
                    {restoring ? '恢复中…' : '从本地文件夹恢复'}
                  </button>
                )}
                <button
                  onClick={() => setShowCreate(true)}
                  className="px-4 py-2 bg-accent text-white rounded-lg hover:bg-accent-hover transition-colors text-sm font-medium"
                >
                  新建项目
                </button>
              </div>
            )}
            {(active === 'essay' || active === 'script' || active === 'poetry') && (
              <button
                onClick={() => { setEssayTitle(''); setShowEssayCreate(true) }}
                className="px-4 py-2 bg-accent text-white rounded-lg hover:bg-accent-hover transition-colors text-sm font-medium"
              >
                新建{activeMeta.label}
              </button>
            )}
          </div>
          {restoreMsg && (
            <p className="text-xs text-text-muted mt-2 text-right">{restoreMsg}</p>
          )}
        </div>

        {/* ── 列表区（key 随 active 变化，切换分类时重新 mount + 播放入场） ── */}
        <div className="page-list" key={active}>

        {/* ── 非小说大类：散文/剧本/诗歌列表（自定义阶段 5） ── */}
        {(active === 'essay' || active === 'script' || active === 'poetry') && (
          <div>
            {essayLoading ? (
              <div className="py-16 text-center text-text-muted text-sm">加载中…</div>
            ) : essayList.length === 0 ? (
              <div
                className="py-16 text-center border border-dashed border-border rounded-xl cursor-pointer hover:border-accent/50 transition-colors group"
                onClick={() => { setEssayTitle(''); setShowEssayCreate(true) }}
              >
                <p className="text-text-secondary text-sm">创建第一{activeMeta.firstNoun}</p>
              </div>
            ) : (
              essayList.map((w) => (
                <div
                  key={w.id}
                  onClick={() => { window.__entryPlay = true; navigate(`/essay/${w.id}`) }}
                  className="card-3d flex items-center gap-5 p-4 mb-3 cursor-pointer group"
                >
                  <div
                    className="glyph-3d flex-shrink-0"
                    style={{ fontFamily: 'var(--font-serif)', fontSize: 38, fontWeight: 400, width: 48, textAlign: 'center', lineHeight: 1 }}
                  >
                    {(w.title || '?').charAt(0)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <span className="text-text-primary font-medium" style={{ fontFamily: 'var(--font-serif)', fontSize: 17 }}>
                      {w.title}
                    </span>
                    <div className="text-text-muted text-xs mt-0.5">
                      {w.styleId || '未指定形态'} · {new Date(w.updatedAt).toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' })}
                    </div>
                  </div>
                  <div className="text-right flex-shrink-0 text-text-muted text-xs">
                    {w.body.trim() ? `${w.body.trim().length} 字` : '空'}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {active === 'custom' && (
          <div>
            {/* 自定义类别列表 */}
            {customCats.length > 0 && (
              <div className="mb-8">
                <div className="sec-eye mb-3">我的类别</div>
                {customCats.map((c) => (
                  <div key={c.id} className="flex items-center gap-4 py-4 border-b border-border group">
                    <div
                      className="flex-shrink-0 text-text-muted group-hover:text-accent transition-colors"
                      style={{ fontFamily: 'var(--font-serif)', fontSize: 28, fontWeight: 400, width: 40, textAlign: 'center' }}
                    >
                      {(c.name || '?').charAt(0)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <span className="text-text-primary font-medium" style={{ fontFamily: 'var(--font-serif)', fontSize: 16 }}>
                        {c.name}
                      </span>
                      {c.desc && <p className="text-text-muted text-xs mt-0.5 truncate">{c.desc}</p>}
                    </div>
                    <button
                      onClick={() => { setEssayTitle(''); setSelectedCatId(c.id!); setShowEssayCreate(true) }}
                      className="text-xs px-3 py-1 rounded-lg bg-accent text-white hover:bg-accent-hover transition-colors opacity-0 group-hover:opacity-100"
                    >
                      新建作品
                    </button>
                    <button
                      onClick={() => { if (confirm(`删除类别「${c.name}」？该类别下的作品不会被删除。`)) removeCustomCat(c.id!) }}
                      className="text-xs text-text-muted hover:text-error px-1"
                      title="删除类别"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* 新建类别 */}
            <div
              className="py-10 text-center border border-dashed border-border rounded-xl cursor-pointer hover:border-accent/50 transition-colors"
              onClick={() => { setCatForm({ name: '', prompt: '', desc: '' }); setShowCatCreate(true) }}
            >
              <p className="text-text-secondary text-sm">+ 新建自定义类别</p>
              <p className="text-text-muted text-xs mt-1">填名字 + 提示词，造任何文体（赋、演讲稿、书评……）</p>
            </div>

            {/* 自定义类别下的作品列表 */}
            {customCats.length > 0 && (
              <div className="mt-8">
                <div className="sec-eye mb-3">自定义作品</div>
                {essayList.filter((w) => w.category === 'custom').length === 0 ? (
                  <p className="text-text-muted text-xs py-4">还没有自定义作品。选择一个类别，点「新建作品」开始。</p>
                ) : (
                  essayList.filter((w) => w.category === 'custom').map((w) => (
                    <div
                      key={w.id}
                      onClick={() => { window.__entryPlay = true; navigate(`/essay/${w.id}`) }}
                      className="bookshelf-card flex items-center gap-5 py-5 border-b border-border cursor-pointer group transition-all hover:rounded-lg hover:border-transparent hover:bg-bg-hover"
                      style={{ marginLeft: -8, marginRight: -8, paddingLeft: 16, paddingRight: 8 }}
                    >
                      <div className="flex-shrink-0 text-text-muted group-hover:text-accent transition-colors" style={{ fontFamily: 'var(--font-serif)', fontSize: 34, fontWeight: 400, width: 44, textAlign: 'center', lineHeight: 1 }}>
                        {(w.title || '?').charAt(0)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <span className="text-text-primary font-medium" style={{ fontFamily: 'var(--font-serif)', fontSize: 17 }}>{w.title}</span>
                        <div className="text-text-muted text-xs mt-0.5">
                          {w.body.trim() ? `${w.body.trim().length} 字` : '空'} · {new Date(w.updatedAt).toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' })}
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        )}

        {/* ── 项目列表（仅小说大类显示） ──────────────── */}
        {active === 'novel' && (
        <div>
          {loading ? (
            <div className="py-16 text-center text-text-muted text-sm">加载中…</div>
          ) : projects.length === 0 ? (
            <div
              className="py-16 text-center border border-dashed border-border rounded-xl cursor-pointer hover:border-accent/50 transition-colors group"
              onClick={() => setShowCreate(true)}
            >
              <div className="text-text-muted group-hover:text-accent transition-colors"
                   style={{ fontFamily: 'var(--font-serif)', fontSize: 40, fontWeight: 400, marginBottom: 8 }}>
                ＋
              </div>
              <p className="text-text-secondary text-sm">创建第一个项目</p>
            </div>
          ) : (
            <>
              {projects.map((project) => {
                const glyph = getGlyph(project.name)
                const genres = project.genres?.length ? project.genres : project.genre ? [project.genre] : ['other']
                const isDeleting = deleteConfirm === project.id
                return (
                  <div
                    key={project.id}
                    onClick={() => { window.__entryPlay = true; navigate(`/workspace/${project.id}`) }}
                    className="card-3d flex items-center gap-5 p-4 mb-3 cursor-pointer group"
                  >
                    {/* 首字大字 · 渐变填充 + 发光 */}
                    <div
                      className="glyph-3d flex-shrink-0"
                      style={{ fontFamily: 'var(--font-serif)', fontSize: 38, fontWeight: 400, width: 48, textAlign: 'center', lineHeight: 1 }}
                    >
                      {glyph}
                    </div>

                    {/* 主信息 */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5">
                        <span
                          className="text-text-primary font-medium"
                          style={{ fontFamily: 'var(--font-serif)', fontSize: 17 }}
                        >
                          {project.name}
                        </span>
                        {project.status && project.status !== 'drafting' && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded border border-border text-text-muted">
                            {PROJECT_STATUS_LABELS[project.status]}
                          </span>
                        )}
                      </div>
                      <div className="text-text-muted text-xs">
                        {genres.slice(0, 2).map(g => GENRE_OPTIONS.find(o => o.value === g)?.label ?? g).join(' · ')}
                        {project.description && <> · <span className="truncate">{project.description.slice(0, 30)}</span></>}
                      </div>
                    </div>

                    {/* 字数 */}
                    <div className="text-right flex-shrink-0">
                      <div
                        className="text-text-primary"
                        style={{ fontFamily: 'var(--font-mono)', fontSize: 15, fontFeatureSettings: '"tnum"' }}
                      >
                        {formatWords(project.currentWordCount ?? 0)} 字
                      </div>
                      <div className="text-text-muted text-xs mt-0.5">
                        {new Date(project.updatedAt).toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' })}
                      </div>
                    </div>

                    {/* 删除按钮 */}
                    <button
                      onClick={(e) => handleDelete(e, project.id!)}
                      className={`flex-shrink-0 px-2.5 py-1 rounded text-xs transition-all ${
                        isDeleting
                          ? 'bg-error/20 text-error opacity-100'
                          : 'opacity-0 group-hover:opacity-100 text-text-muted hover:text-error'
                      }`}
                      title={isDeleting ? '再次点击确认删除' : '删除'}
                    >
                      {isDeleting ? '确认' : '删除'}
                    </button>

                    <span className="flex-shrink-0 text-text-muted opacity-0 group-hover:opacity-100 ml-2 select-none" style={{ fontFamily: 'var(--font-mono)' }}>→</span>
                  </div>
                )
              })}

              {/* 新建行 */}
              <div
                className="flex items-center gap-5 py-4 text-text-muted cursor-pointer group hover:text-accent transition-colors"
                onClick={() => setShowCreate(true)}
              >
                <div className="w-11 h-8 flex items-center justify-center border border-dashed border-border rounded group-hover:border-accent transition-colors" style={{ fontSize: 18 }}>
                  +
                </div>
                <span className="text-sm">新建项目</span>
              </div>
            </>
          )}
        </div>
        )}
        </div>
      </main>

      {/* ── 新建自定义类别对话框 ──── */}
      {showCatCreate && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4" onClick={() => setShowCatCreate(false)}>
          <div className="bg-bg-surface border border-border rounded-2xl w-full max-w-lg p-6" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-base font-semibold text-text-primary mb-4" style={{ fontFamily: 'var(--font-serif)' }}>新建自定义类别</h3>
            <input
              type="text" autoFocus
              value={catForm.name}
              onChange={(e) => setCatForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="类别名称（如：演讲稿 / 书评 / 赋）"
              className="w-full px-3 py-2 mb-3 text-sm bg-bg-elevated border border-border rounded-lg text-text-primary focus:outline-none focus:border-accent"
            />
            <textarea
              value={catForm.prompt}
              onChange={(e) => setCatForm((f) => ({ ...f, prompt: e.target.value }))}
              placeholder="提示词：告诉 AI 这个文体该怎么写。如「你是演讲稿写手，正式场合，逻辑清晰，有感染力」"
              rows={4}
              className="w-full px-3 py-2 mb-3 text-sm bg-bg-elevated border border-border rounded-lg text-text-primary focus:outline-none focus:border-accent resize-none"
            />
            <input
              type="text"
              value={catForm.desc}
              onChange={(e) => setCatForm((f) => ({ ...f, desc: e.target.value }))}
              placeholder="简短描述（可选）"
              className="w-full px-3 py-2 mb-4 text-sm bg-bg-elevated border border-border rounded-lg text-text-primary focus:outline-none focus:border-accent"
            />
            <div className="flex justify-end gap-2">
              <button onClick={() => setShowCatCreate(false)} className="px-3 py-1.5 text-sm text-text-secondary hover:text-text-primary">取消</button>
              <button
                disabled={!catForm.name.trim() || !catForm.prompt.trim()}
                onClick={async () => {
                  await createCustomCat(catForm.name.trim(), catForm.prompt.trim(), catForm.desc.trim())
                  setShowCatCreate(false)
                }}
                className="px-4 py-1.5 text-sm bg-accent text-white rounded-lg hover:bg-accent-hover disabled:opacity-40 font-medium"
              >
                创建
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── 新建散文/剧本/诗歌对话框 ──── */}
      {showEssayCreate && (
        <div
          className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4"
          onClick={() => setShowEssayCreate(false)}
        >
          <div
            className="bg-bg-surface border border-border rounded-2xl w-full max-w-md p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-semibold text-text-primary mb-4" style={{ fontFamily: 'var(--font-serif)' }}>
              新建{activeMeta.label}
            </h3>
            {/* 自定义类别时显示类别选择下拉 */}
            {active === 'custom' && (
              <select
                value={selectedCatId ?? ''}
                onChange={(e) => setSelectedCatId(e.target.value ? Number(e.target.value) : null)}
                className="w-full px-3 py-2 mb-3 text-sm bg-bg-elevated border border-border rounded-lg text-text-primary focus:outline-none focus:border-accent"
              >
                <option value="">（选择类别）</option>
                {customCats.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            )}
            <input
              type="text"
              autoFocus
              value={essayTitle}
              onChange={(e) => setEssayTitle(e.target.value)}
              onKeyDown={async (e) => {
                if (e.key === 'Enter' && essayTitle.trim() && !(active === 'custom' && !selectedCatId)) {
                  let customCatId: number | null = null
                  let projectDirective = ''
                  if (active === 'custom' && selectedCatId) {
                    const cat = customCats.find((c) => c.id === selectedCatId)
                    if (cat) { customCatId = cat.id!; projectDirective = cat.prompt }
                  }
                  const id = await essayCreate({
                    category: active as any,
                    customCategoryId: customCatId,
                    title: essayTitle.trim(),
                    styleId: active === 'script' ? 'script' : active === 'poetry' ? 'poem-modern' : '',
                  })
                  if (projectDirective) {
                    await useEssayConfigStore.getState().save(id, { projectDirective })
                  }
                  setShowEssayCreate(false)
                  setSelectedCatId(null)
                  window.__entryPlay = true
                  navigate(`/essay/${id}`)
                }
              }}
              placeholder={`给这${activeMeta.firstNoun}起个名字…`}
              className="w-full px-3 py-2 mb-4 text-sm bg-bg-elevated border border-border rounded-lg text-text-primary focus:outline-none focus:border-accent"
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setShowEssayCreate(false)}
                className="px-3 py-1.5 text-sm text-text-secondary hover:text-text-primary"
              >
                取消
              </button>
              <button
                disabled={!essayTitle.trim() || (active === 'custom' && !selectedCatId)}
                onClick={async () => {
                  // 自定义类别：用用户选的类别
                  let customCatId: number | null = null
                  let projectDirective = ''
                  if (active === 'custom' && selectedCatId) {
                    const cat = customCats.find((c) => c.id === selectedCatId)
                    if (cat) {
                      customCatId = cat.id!
                      projectDirective = cat.prompt
                    }
                  }
                  const id = await essayCreate({
                    category: active as any,
                    customCategoryId: customCatId,
                    title: essayTitle.trim(),
                    styleId: active === 'script' ? 'script' : active === 'poetry' ? 'poem-modern' : '',
                  })
                  // 自定义类别：把提示词写进 projectDirective
                  if (projectDirective) {
                    await useEssayConfigStore.getState().save(id, { projectDirective })
                  }
                  setShowEssayCreate(false)
                  setSelectedCatId(null)
                  window.__entryPlay = true
                  navigate(`/essay/${id}`)
                }}
                className="px-4 py-1.5 text-sm bg-accent text-white rounded-lg hover:bg-accent-hover disabled:opacity-40 font-medium"
              >
                创建
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── 创建项目对话框 ──── */}
      {showCreate && (
        <div
          className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4"
          onClick={() => setShowCreate(false)}
        >
          <div
            className="bg-bg-surface border border-border rounded-2xl p-6 w-full max-w-md max-h-[90vh] overflow-y-auto"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-5">
              <h3
                className="text-text-primary"
                style={{ fontFamily: 'var(--font-serif)', fontSize: 22, fontWeight: 400, letterSpacing: -0.3 }}
              >
                新建项目
              </h3>
              <button onClick={() => setShowCreate(false)} className="p-1 text-text-muted hover:text-text-primary rounded">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4">
              {/* 书名 */}
              <div>
                <label className="block text-xs text-text-secondary mb-1.5">项目名称 *</label>
                <input
                  type="text"
                  value={form.name}
                  onChange={e => setForm({ ...form, name: e.target.value })}
                  onKeyDown={e => e.key === 'Enter' && handleCreate()}
                  placeholder="如：《剑出山门》"
                  className="w-full px-3 py-2 bg-bg-base border border-border rounded-lg text-text-primary placeholder-text-muted focus:outline-none focus:border-accent transition-colors text-sm"
                  autoFocus
                />
              </div>

              {/* 流派（多选） */}
              <div>
                <label className="block text-xs text-text-secondary mb-1.5">
                  流派
                  {form.genres.length > 0 && <span className="ml-1.5 text-accent">已选 {form.genres.length}</span>}
                </label>
                {form.genres.length > 0 && (
                  <div className="flex flex-wrap gap-1 mb-2">
                    {form.genres.map(g => {
                      const opt = GENRE_OPTIONS.find(o => o.value === g)
                      return (
                        <span key={g} className="flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-accent/10 text-accent border border-accent/20">
                          {opt?.label ?? g}
                          <button onClick={() => toggleGenre(g)} className="hover:text-error"><X className="w-2.5 h-2.5" /></button>
                        </span>
                      )
                    })}
                  </div>
                )}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setShowGenreDropdown(!showGenreDropdown)}
                    className="w-full flex items-center justify-between px-3 py-2 bg-bg-base border border-border rounded-lg text-sm text-text-secondary hover:border-accent/50 focus:outline-none transition-colors"
                  >
                    <span>{form.genres.length > 0 ? getGenreLabels(form.genres) : '选择流派…'}</span>
                    <ChevronDown className={`w-4 h-4 transition-transform ${showGenreDropdown ? 'rotate-180' : ''}`} />
                  </button>
                  {showGenreDropdown && (
                    <div className="absolute top-full left-0 right-0 mt-1 bg-bg-surface border border-border rounded-lg shadow-lg z-30 max-h-60 overflow-y-auto">
                      {GENRE_GROUPS.map(([group, opts]) => (
                        <div key={group}>
                          <div className="px-3 py-1.5 text-[10px] font-semibold text-text-muted uppercase tracking-wider bg-bg-elevated border-b border-border/50">{group}</div>
                          <div className="flex flex-wrap gap-1 p-2">
                            {opts.map(opt => (
                              <button
                                key={opt.value}
                                type="button"
                                onClick={() => toggleGenre(opt.value)}
                                className={`text-xs px-2 py-1 rounded transition-colors ${
                                  form.genres.includes(opt.value)
                                    ? 'bg-accent text-white'
                                    : 'bg-bg-base text-text-secondary hover:bg-bg-hover'
                                }`}
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* 写作状态 */}
              <div>
                <label className="block text-xs text-text-secondary mb-1.5">写作状态</label>
                <div className="flex gap-2 flex-wrap">
                  {STATUS_OPTIONS.map(opt => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setForm(f => ({ ...f, status: opt.value }))}
                      className={`px-3 py-1.5 rounded-lg text-xs transition-colors border ${
                        form.status === opt.value
                          ? 'bg-accent/10 text-accent border-accent/40'
                          : 'border-border text-text-muted hover:border-border-hover'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* 简介 */}
              <div>
                <label className="block text-xs text-text-secondary mb-1.5">简介</label>
                <textarea
                  value={form.description}
                  onChange={e => setForm({ ...form, description: e.target.value })}
                  placeholder="一句话描述你的故事…"
                  rows={2}
                  className="w-full px-3 py-2 bg-bg-base border border-border rounded-lg text-text-primary placeholder-text-muted focus:outline-none focus:border-accent transition-colors resize-none text-sm"
                />
              </div>

              {/* 目标字数 */}
              <div>
                <label className="block text-xs text-text-secondary mb-1.5">
                  目标字数：{(form.targetWordCount / 10000).toFixed(0)} 万字
                </label>
                <input
                  type="range" min={100000} max={5000000} step={100000}
                  value={form.targetWordCount}
                  onChange={e => setForm({ ...form, targetWordCount: Number(e.target.value) })}
                  className="w-full accent-accent"
                />
                <div className="flex justify-between text-[10px] text-text-muted mt-0.5">
                  <span>10万</span><span>100万</span><span>300万</span>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-3 mt-6">
              <button
                onClick={() => setShowCreate(false)}
                className="px-4 py-2 text-text-secondary hover:text-text-primary rounded-lg hover:bg-bg-hover transition-colors text-sm"
              >
                取消
              </button>
              <button
                onClick={handleCreate}
                disabled={!form.name.trim()}
                className="px-5 py-2 bg-accent text-white rounded-lg hover:bg-accent-hover disabled:opacity-40 disabled:cursor-not-allowed transition-colors font-medium text-sm"
              >
                创建
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
    </EntryAnimation>
  )
}
