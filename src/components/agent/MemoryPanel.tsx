/**
 * 小秋长期记忆管理面板。
 *
 * 从 AgentAssistant 标题栏的 🧠 按钮触发（panelOpen）。
 * 功能：列表展示 / 新增 / 编辑 / 删除 / 清空全部。
 * 数据走 useAgentMemoryStore（直接 db + refresh）。
 */
import { useEffect, useState } from 'react'
import { useAgentMemoryStore } from '../../stores/agent-memory'
import { MEMORY_KIND_LABEL } from '../../lib/types/agent-memory'
import type { MemoryKind } from '../../lib/types/agent-memory'

const KIND_OPTIONS: MemoryKind[] = ['preference', 'fact', 'consensus', 'todo', 'style']

function stars(important: number): string {
  return '★'.repeat(important) + '☆'.repeat(Math.max(0, 5 - important))
}

function timeAgo(ts: number): string {
  const days = Math.floor((Date.now() - ts) / 86_400_000)
  if (days <= 0) return '今天'
  if (days === 1) return '昨天'
  if (days < 30) return `${days} 天前`
  if (days < 365) return `${Math.floor(days / 30)} 个月前`
  return `${Math.floor(days / 365)} 年前`
}

interface EditState {
  id: number | null // null = 新增
  content: string
  kind: MemoryKind
  important: number
}

export default function MemoryPanel() {
  const { memories, loading, panelOpen, refresh, add, update, remove, clearAll, setPanelOpen } = useAgentMemoryStore()
  const [edit, setEdit] = useState<EditState | null>(null)
  const [confirmClear, setConfirmClear] = useState(false)

  useEffect(() => {
    if (panelOpen) {
      void refresh()
      setEdit(null)
      setConfirmClear(false)
    }
  }, [panelOpen, refresh])

  if (!panelOpen) return null

  const startAdd = () => setEdit({ id: null, content: '', kind: 'preference', important: 3 })
  const startEdit = (m: typeof memories[number]) => setEdit({
    id: m.id ?? null,
    content: m.content,
    kind: m.kind,
    important: m.important,
  })

  const save = async () => {
    if (!edit || !edit.content.trim()) return
    if (edit.id == null) {
      await add({ content: edit.content, kind: edit.kind, important: edit.important, source: 'user' })
    } else {
      await update(edit.id, { content: edit.content, kind: edit.kind, important: edit.important })
    }
    setEdit(null)
  }

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center"
      style={{ background: 'rgba(0,0,0,0.4)' }}
      onClick={() => setPanelOpen(false)}
    >
      <div
        className="bg-bg-surface border border-border rounded-2xl shadow-2xl flex flex-col"
        style={{ width: 'min(560px, 92vw)', maxHeight: '80vh' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* 标题栏 */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-border">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-text-primary">🧠 小秋的长期记忆</span>
            <span className="text-[10px] text-text-muted">
              {memories.length} 条 · 小秋在对话时会参考这些
            </span>
          </div>
          <button
            onClick={() => setPanelOpen(false)}
            className="text-text-muted hover:text-text-primary text-sm"
          >
            ✕
          </button>
        </div>

        {/* 内容区 */}
        <div className="flex-1 overflow-auto p-3 min-h-0">
          {loading && <div className="text-xs text-text-muted text-center py-4">加载中…</div>}

          {!loading && memories.length === 0 && !edit && (
            <div className="text-center py-8 text-text-muted text-xs space-y-1">
              <div className="text-2xl">🧠</div>
              <div>小秋还没有关于你的长期记忆。</div>
              <div>在对话中告诉它你的偏好/计划，它会主动用 [REMEMBER] 记下来；</div>
              <div>你也可以在这里手动添加。</div>
              <button
                onClick={startAdd}
                className="mt-3 px-3 py-1 text-xs bg-accent text-white rounded-lg"
              >
                + 手动添加一条
              </button>
            </div>
          )}

          {/* 列表 */}
          {!loading && memories.length > 0 && (
            <div className="space-y-2">
              {memories.map((m) => (
                <div key={m.id} className="p-2.5 rounded-lg bg-bg-elevated border border-border/50">
                  {edit?.id === m.id ? (
                    /* 编辑态 */
                    <EditForm
                      edit={edit!}
                      onChange={setEdit}
                      onSave={save}
                      onCancel={() => setEdit(null)}
                    />
                  ) : (
                    /* 展示态 */
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 text-[10px]">
                          <span className="px-1.5 py-0.5 rounded bg-accent-soft text-text-primary">
                            {MEMORY_KIND_LABEL[m.kind]}
                          </span>
                          <span className="text-accent">{stars(m.important)}</span>
                          <span className="text-text-muted">
                            {m.source === 'ai' ? '🤖 小秋记的' : '✍️ 你加的'}
                          </span>
                          <span className="text-text-muted">· {timeAgo(m.createdAt)}</span>
                          {m.hitCount > 0 && (
                            <span className="text-text-muted">· 用过 {m.hitCount} 次</span>
                          )}
                        </div>
                        <div className="flex gap-1">
                          <button
                            onClick={() => startEdit(m)}
                            className="text-[10px] text-text-muted hover:text-text-primary px-1"
                          >
                            编辑
                          </button>
                          <button
                            onClick={() => m.id != null && remove(m.id)}
                            className="text-[10px] text-text-muted hover:text-red-500 px-1"
                          >
                            删除
                          </button>
                        </div>
                      </div>
                      <div className="text-xs text-text-secondary">{m.content}</div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* 新增表单（独立于列表） */}
          {edit && edit.id === null && (
            <div className="mt-2 p-2.5 rounded-lg bg-bg-elevated border border-accent/30">
              <EditForm
                edit={edit}
                onChange={setEdit}
                onSave={save}
                onCancel={() => setEdit(null)}
              />
            </div>
          )}
        </div>

        {/* 底部操作栏 */}
        {memories.length > 0 && (
          <div className="flex items-center justify-between px-3 py-2 border-t border-border">
            <button
              onClick={startAdd}
              className="text-xs px-2.5 py-1 bg-accent text-white rounded-lg"
            >
              + 新增
            </button>
            {confirmClear ? (
              <div className="flex items-center gap-2">
                <span className="text-[10px] text-text-muted">确认清空全部记忆？</span>
                <button
                  onClick={async () => { await clearAll(); setConfirmClear(false) }}
                  className="text-[10px] px-2 py-0.5 bg-red-500 text-white rounded"
                >
                  确认清空
                </button>
                <button
                  onClick={() => setConfirmClear(false)}
                  className="text-[10px] px-2 py-0.5 text-text-muted"
                >
                  取消
                </button>
              </div>
            ) : (
              <button
                onClick={() => setConfirmClear(true)}
                className="text-[10px] text-text-muted hover:text-red-500"
              >
                清空全部
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

/** 编辑/新增共用表单 */
function EditForm(props: {
  edit: EditState
  onChange: (e: EditState) => void
  onSave: () => void
  onCancel: () => void
}) {
  const { edit, onChange, onSave, onCancel } = props
  return (
    <div className="space-y-1.5">
      <textarea
        value={edit.content}
        onChange={(e) => onChange({ ...edit, content: e.target.value })}
        placeholder="一条记忆（例如：用户偏好肃杀的秋意，不喜欢甜腻）"
        rows={2}
        className="w-full px-2 py-1 text-xs bg-bg-surface border border-border rounded text-text-primary outline-none focus:border-accent resize-none"
        autoFocus
      />
      <div className="flex items-center gap-2">
        <select
          value={edit.kind}
          onChange={(e) => onChange({ ...edit, kind: e.target.value as MemoryKind })}
          className="text-[10px] px-1.5 py-0.5 bg-bg-surface border border-border rounded text-text-primary"
        >
          {KIND_OPTIONS.map((k) => (
            <option key={k} value={k}>{MEMORY_KIND_LABEL[k]}</option>
          ))}
        </select>
        <div className="flex items-center gap-1">
          <span className="text-[10px] text-text-muted">重要度</span>
          <input
            type="range"
            min={1}
            max={5}
            value={edit.important}
            onChange={(e) => onChange({ ...edit, important: Number(e.target.value) })}
            className="w-20"
          />
          <span className="text-[10px] text-accent">{stars(edit.important)}</span>
        </div>
      </div>
      <div className="flex gap-1.5 justify-end">
        <button
          onClick={onCancel}
          className="text-[10px] px-2 py-0.5 text-text-muted hover:text-text-primary"
        >
          取消
        </button>
        <button
          onClick={onSave}
          disabled={!edit.content.trim()}
          className="text-[10px] px-2.5 py-0.5 bg-accent text-white rounded disabled:opacity-40"
        >
          保存
        </button>
      </div>
    </div>
  )
}
