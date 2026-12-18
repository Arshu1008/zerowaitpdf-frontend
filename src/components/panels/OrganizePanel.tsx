import { useEffect, useRef, useState } from 'react'
import type { PanelCtx } from './types'

type Op = { uid: number; page: number; rotate: number }

/** Thumbnail organizer: drag to reorder, rotate, duplicate, delete, undo/redo. Emits `ops` for the backend. */
export default function OrganizePanel({ info, loadMore, setExtra, setBlock, busy }: PanelCtx) {
  const total = info?.pages ?? 0
  const uid = useRef(0)
  const mk = (page: number, rotate = 0): Op => ({ uid: ++uid.current, page, rotate })
  const [ops, setOps] = useState<Op[]>([])
  const [past, setPast] = useState<Op[][]>([])
  const [future, setFuture] = useState<Op[][]>([])
  const drag = useRef<number | null>(null)

  useEffect(() => { if (total) { setOps(Array.from({ length: total }, (_, i) => mk(i + 1))); setPast([]); setFuture([]) } }, [total]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    setExtra({ ops: ops.map((o) => ({ page: o.page, rotate: o.rotate })) })
    setBlock(total && ops.length === 0 ? 'Keep at least one page.' : null)
  }, [ops, total, setExtra, setBlock])

  const commit = (next: Op[]) => { setPast((p) => [...p, ops]); setFuture([]); setOps(next) }
  const undo = () => { if (!past.length) return; setFuture((f) => [ops, ...f]); setOps(past[past.length - 1]); setPast(past.slice(0, -1)) }
  const redo = () => { if (!future.length) return; setPast((p) => [...p, ops]); setOps(future[0]); setFuture(future.slice(1)) }
  const reset = () => commit(Array.from({ length: total }, (_, i) => mk(i + 1)))
  const rotate = (i: number, d: number) => commit(ops.map((o, k) => (k === i ? { ...o, rotate: (o.rotate + d + 360) % 360 } : o)))
  const del = (i: number) => commit(ops.filter((_, k) => k !== i))
  const dup = (i: number) => commit([...ops.slice(0, i + 1), mk(ops[i].page, ops[i].rotate), ...ops.slice(i + 1)])
  const drop = (to: number) => {
    const from = drag.current
    drag.current = null
    if (from === null || from === to) return
    const n = [...ops]; const [m] = n.splice(from, 1); n.splice(to, 0, m); commit(n)
  }
  const move = (i: number, d: number) => { const j = i + d; if (j < 0 || j >= ops.length) return; const n = [...ops]; [n[i], n[j]] = [n[j], n[i]]; commit(n) }
  if (!info) return null
  const thumb = (p: number) => info.thumbs.find((t) => t.n === p)
  return (
    <div className="options" data-testid="organize">
      <div className="row gap between wrap">
        <h2>Pages <span className="muted">({ops.length})</span></h2>
        <div className="row gap">
          <button className="btn ghost" onClick={undo} disabled={!past.length || busy}>Undo</button>
          <button className="btn ghost" onClick={redo} disabled={!future.length || busy}>Redo</button>
          <button className="btn ghost" onClick={reset} disabled={busy}>Reset</button>
        </div>
      </div>
      <p className="fineprint">Drag pages to reorder, or use the arrows. Duplicates and deletions apply to the saved file only.</p>
      <ul className="pgrid">
        {ops.map((o, i) => {
          const t = thumb(o.page)
          return (
            <li key={o.uid} className="pg" draggable={!busy} onDragStart={() => (drag.current = i)} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); drop(i) }}>
              <div className="pgbtn" style={{ cursor: 'grab' }}>
                {t ? <img src={t.thumb} alt={`Page ${o.page}`} draggable={false} style={{ aspectRatio: `${t.w} / ${t.h}`, transform: `rotate(${o.rotate}deg)` }} /> : <div className="ph">p.{o.page}</div>}
                <span className="pgn">{o.page}</span>
              </div>
              <div className="pgtools">
                <button aria-label={`Move page ${o.page} earlier`} onClick={() => move(i, -1)} disabled={i === 0}>←</button>
                <button aria-label={`Rotate page ${o.page} left`} onClick={() => rotate(i, -90)}>↺</button>
                <button aria-label={`Rotate page ${o.page} right`} onClick={() => rotate(i, 90)}>↻</button>
                <button aria-label={`Duplicate page ${o.page}`} onClick={() => dup(i)}>⧉</button>
                <button aria-label={`Delete page ${o.page}`} onClick={() => del(i)}>🗑</button>
                <button aria-label={`Move page ${o.page} later`} onClick={() => move(i, 1)} disabled={i === ops.length - 1}>→</button>
              </div>
            </li>
          )
        })}
      </ul>
      {info.has_more && <div className="center"><button className="btn ghost" onClick={loadMore}>Load thumbnails for more pages</button></div>}
    </div>
  )
}
