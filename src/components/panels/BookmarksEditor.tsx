import { useEffect, useRef, useState } from 'react'
import type { PanelCtx } from './types'

type Row = { id: number; title: string; page: number; level: number }

export default function BookmarksEditor({ info, setExtra, setBlock }: PanelCtx) {
  const total = info?.pages ?? 0
  const id = useRef(0)
  const [rows, setRows] = useState<Row[]>([])
  const [clear, setClear] = useState(false)
  const loaded = useRef(false)
  useEffect(() => {
    if (info && !loaded.current) { loaded.current = true; setRows(info.outline.map((o) => ({ id: ++id.current, title: o.title, page: o.page, level: o.level }))) }
  }, [info])
  const err = (() => {
    if (clear) return null
    if (!rows.length) return 'Add at least one bookmark.'
    if (rows.some((r) => !r.title.trim())) return 'Every bookmark needs a title.'
    if (rows.some((r) => r.page < 1 || r.page > total)) return `Pages must be between 1 and ${total}.`
    if (rows[0].level !== 1) return 'The first bookmark must be at level 1.'
    if (rows.some((r, i) => i > 0 && r.level > rows[i - 1].level + 1)) return 'A bookmark can only be one level deeper than the one before it.'
    return null
  })()
  useEffect(() => { setExtra(clear ? { clear: true, bookmarks: [] } : { bookmarks: rows.map(({ title, page, level }) => ({ title, page, level })) }); setBlock(err) }, [rows, clear, err, setExtra, setBlock])
  const up = (i: number, p: Partial<Row>) => setRows(rows.map((r, k) => (k === i ? { ...r, ...p } : r)))
  if (!info) return null
  return (
    <div className="options" data-testid="bookmarks-editor">
      <div className="row gap between wrap">
        <h2>Bookmarks <span className="muted">({rows.length})</span></h2>
        <label className="inline"><input type="checkbox" checked={clear} onChange={(e) => setClear(e.target.checked)} /> Remove all bookmarks</label>
      </div>
      {!clear && (
        <>
          <ul className="bmlist">
            {rows.map((r, i) => (
              <li key={r.id} style={{ paddingLeft: (r.level - 1) * 20 }}>
                <input aria-label={`Bookmark ${i + 1} title`} value={r.title} placeholder="Title" onChange={(e) => up(i, { title: e.target.value })} />
                <input aria-label={`Bookmark ${i + 1} page`} type="number" min={1} max={total} value={r.page} onChange={(e) => up(i, { page: Number(e.target.value) })} />
                <button aria-label={`Indent bookmark ${i + 1}`} onClick={() => up(i, { level: Math.min(10, r.level + 1) })}>→</button>
                <button aria-label={`Outdent bookmark ${i + 1}`} onClick={() => up(i, { level: Math.max(1, r.level - 1) })}>←</button>
                <button aria-label={`Delete bookmark ${i + 1}`} onClick={() => setRows(rows.filter((_, k) => k !== i))}>✕</button>
              </li>
            ))}
          </ul>
          <button className="btn ghost" onClick={() => setRows([...rows, { id: ++id.current, title: '', page: 1, level: rows.length ? rows[rows.length - 1].level : 1 }])}>+ Add bookmark</button>
          {err && <p className="err" role="alert">{err}</p>}
        </>
      )}
    </div>
  )
}
