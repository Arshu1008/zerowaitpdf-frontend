import { useEffect, useRef, useState } from 'react'
import { renderBlob } from '../../api'
import type { PanelCtx } from './types'

/** Visual crop: page image with a draggable overlay; values stay in sync with the numeric fields (points). */
export default function CropPanel({ files, info, values, setValues, password, setBlock }: PanelCtx) {
  const [src, setSrc] = useState<string | null>(null)
  const box = useRef<HTMLDivElement>(null)
  const t = info?.thumbs[0]
  const W = t?.w ?? 0, H = t?.h ?? 0
  const fid = files[0]?.id
  useEffect(() => {
    let url: string | null = null
    if (fid) renderBlob(fid, 1, 700, password).then((u) => { url = u; setSrc(u) }, () => setSrc(null))
    return () => { if (url) URL.revokeObjectURL(url) }
  }, [fid, password])
  const m = { top: Number(values.top) || 0, right: Number(values.right) || 0, bottom: Number(values.bottom) || 0, left: Number(values.left) || 0 }
  const bad = W > 0 && (m.left + m.right >= W - 10 || m.top + m.bottom >= H - 10)
  useEffect(() => setBlock(bad ? 'The crop leaves no page area.' : null), [bad, setBlock])
  if (!t) return null
  const pct = (v: number, d: number) => `${Math.min(100, (v / d) * 100)}%`
  const drag = (edge: 'top' | 'right' | 'bottom' | 'left') => (e: React.PointerEvent) => {
    e.preventDefault()
    const el = box.current!
    const r = el.getBoundingClientRect()
    const move = (ev: PointerEvent) => {
      const x = ((ev.clientX - r.left) / r.width) * W, y = ((ev.clientY - r.top) / r.height) * H
      const v = edge === 'left' ? x : edge === 'right' ? W - x : edge === 'top' ? y : H - y
      setValues({ ...values, [edge]: String(Math.max(0, Math.round(v))) })
    }
    const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up) }
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up)
  }
  return (
    <div className="options" data-testid="crop-panel">
      <h2>Crop area <span className="muted">(page 1, {Math.round(W)} × {Math.round(H)} pt)</span></h2>
      <div className="cropbox" ref={box} style={{ aspectRatio: `${W} / ${H}` }}>
        {src && <img src={src} alt="Page 1" draggable={false} />}
        <div className="shade" style={{ inset: 0, clipPath: `polygon(0 0,100% 0,100% 100%,0 100%,0 0,${pct(m.left, W)} ${pct(m.top, H)},${pct(m.left, W)} calc(100% - ${pct(m.bottom, H)}),calc(100% - ${pct(m.right, W)}) calc(100% - ${pct(m.bottom, H)}),calc(100% - ${pct(m.right, W)}) ${pct(m.top, H)},${pct(m.left, W)} ${pct(m.top, H)})` }} />
        {(['top', 'right', 'bottom', 'left'] as const).map((e) => (
          <div key={e} role="slider" tabIndex={0} aria-label={`${e} crop`} aria-valuenow={m[e]} className={`handle ${e}`} onPointerDown={drag(e)}
            style={{ [e]: pct(m[e], e === 'top' || e === 'bottom' ? H : W) }}
            onKeyDown={(k) => { const d = k.key === 'ArrowUp' || k.key === 'ArrowLeft' ? -5 : k.key === 'ArrowDown' || k.key === 'ArrowRight' ? 5 : 0; if (d) setValues({ ...values, [e]: String(Math.max(0, m[e] + (e === 'top' || e === 'left' ? -d : d))) }) }} />
        ))}
      </div>
      <p className="fineprint">Drag the edges, or use the fields below. The same crop is applied to every page.</p>
    </div>
  )
}
