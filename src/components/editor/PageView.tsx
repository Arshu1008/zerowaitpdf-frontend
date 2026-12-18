import { memo, useRef, type CSSProperties, type ReactNode } from 'react'
import type { TextLine } from '../../api'
import { CHECK_PTS, CROSS_STROKES, FONT_CSS, bbox, isRectItem, type Handle, type Item, type Mode, type Pt } from './model'

export type ImgInfo = { url: string; w: number; h: number }

type Props = {
  page: number; W: number; H: number; dispW: number
  items: Item[]; draft: Item | null; selId: number | null; editingId: number | null
  tool: string; mode: Mode; src: string | null; lines: TextLine[] | null; imgs: Record<number, ImgInfo>
  hostRef: (page: number, el: HTMLDivElement | null) => void
  onPageDown: (page: number, p: Pt, e: React.PointerEvent) => void
  onPageMove: (page: number, p: Pt, e: React.PointerEvent) => void
  onPageUp: (page: number, e: React.PointerEvent) => void
  onItemDown: (it: Item, p: Pt, e: React.PointerEvent) => void
  onHandleDown: (it: Item, h: Handle, p: Pt, e: React.PointerEvent) => void
  onItemEdit: (it: Item) => void
  onLineClick: (page: number, line: TextLine) => void
  onEditText: (id: number, text: string) => void
  onEditEnd: (id: number) => void
  floating: (it: Item, k: number) => ReactNode
}

const HANDLES: Handle[] = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w']

function PageViewImpl(p: Props) {
  const el = useRef<HTMLDivElement | null>(null)
  const k = p.dispW / p.W
  const pt = (e: React.PointerEvent): Pt => {
    const r = el.current!.getBoundingClientRect()
    return [((e.clientX - r.left) / r.width) * p.W, ((e.clientY - r.top) / r.height) * p.H]
  }
  const all = [...p.items, ...(p.draft ? [p.draft] : [])]
  const sel = all.find((i) => i.id === p.selId)
  const drawing = p.tool !== 'select' && p.tool !== 'text'
  const style = { width: p.dispW, aspectRatio: `${p.W} / ${p.H}`, '--k': k } as CSSProperties

  const wrapStyle = (it: Item): CSSProperties => {
    const [a, b, c, d] = bbox(it)
    if (it.type === 'text' || it.type === 'date' || it.type === 'note') return { left: a * k, top: b * k }
    return { left: a * k, top: b * k, width: Math.max((c - a) * k, 2), height: Math.max((d - b) * k, 2) }
  }

  return (
    <div
      ref={(n) => { el.current = n; p.hostRef(p.page, n) }}
      className={`epage tool-${p.tool} ${drawing ? 'drawing' : ''}`}
      style={style}
      data-page={p.page}
      onPointerDown={(e) => { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); p.onPageDown(p.page, pt(e), e) }}
      onPointerMove={(e) => p.onPageMove(p.page, pt(e), e)}
      onPointerUp={(e) => p.onPageUp(p.page, e)}
      onPointerCancel={(e) => p.onPageUp(p.page, e)}
    >
      {p.src ? <img src={p.src} alt={`Page ${p.page}`} draggable={false} /> : <div className="epage-ph" aria-label={`Loading page ${p.page}`}><span className="spin" /></div>}
      <svg viewBox={`0 0 ${p.W} ${p.H}`} preserveAspectRatio="none" className="shapes" aria-hidden>
        <defs><marker id={`ah${p.page}`} markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8" fill="none" stroke="context-stroke" /></marker></defs>
        {all.map((it) => {
          const c = it.color ?? '#d92e2e'
          const r = it.rect
          if (it.type === 'rect' && r) return <rect key={it.id} x={r[0]} y={r[1]} width={r[2] - r[0]} height={r[3] - r[1]} fill={it.fill || 'none'} stroke={c} strokeWidth={it.width ?? 2} />
          if (it.type === 'ellipse' && r) return <ellipse key={it.id} cx={(r[0] + r[2]) / 2} cy={(r[1] + r[3]) / 2} rx={(r[2] - r[0]) / 2} ry={(r[3] - r[1]) / 2} fill={it.fill || 'none'} stroke={c} strokeWidth={it.width ?? 2} />
          if (it.type === 'highlight' && r) return <rect key={it.id} x={r[0]} y={r[1]} width={r[2] - r[0]} height={r[3] - r[1]} fill={c} opacity={0.4} />
          if (it.type === 'whiteout' && r) return <rect key={it.id} x={r[0]} y={r[1]} width={r[2] - r[0]} height={r[3] - r[1]} fill="#fff" stroke="#c9ced8" strokeDasharray="3 2" strokeWidth={0.6} />
          if (it.type === 'underline' && r) return <line key={it.id} x1={r[0]} x2={r[2]} y1={r[3]} y2={r[3]} stroke={c} strokeWidth={1.2} />
          if (it.type === 'strike' && r) return <line key={it.id} x1={r[0]} x2={r[2]} y1={(r[1] + r[3]) / 2} y2={(r[1] + r[3]) / 2} stroke={c} strokeWidth={1.2} />
          if ((it.type === 'check' || it.type === 'cross') && r) {
            const strokes = it.type === 'check' ? [CHECK_PTS] : CROSS_STROKES
            return <g key={it.id}>{strokes.map((s, i) => <polyline key={i} fill="none" stroke={c} strokeWidth={it.width ?? 2.5} strokeLinecap="round" strokeLinejoin="round" points={s.map(([a, b]) => `${r[0] + a * (r[2] - r[0])},${r[1] + b * (r[3] - r[1])}`).join(' ')} />)}</g>
          }
          if ((it.type === 'line' || it.type === 'arrow') && it.p1 && it.p2) return <line key={it.id} x1={it.p1[0]} y1={it.p1[1]} x2={it.p2[0]} y2={it.p2[1]} stroke={c} strokeWidth={it.width ?? 2} markerEnd={it.type === 'arrow' ? `url(#ah${p.page})` : undefined} />
          if (it.type === 'ink' && it.points) return <polyline key={it.id} points={it.points.map((q) => q.join(',')).join(' ')} fill="none" stroke={c} strokeWidth={it.width ?? 2} strokeLinecap="round" strokeLinejoin="round" />
          return null
        })}
      </svg>

      {p.tool === 'text' && p.lines?.map((l, i) => (
        <button key={i} type="button" className="tline" aria-label={`Edit text: ${l.text}`}
          style={{ left: l.bbox[0] * k, top: l.bbox[1] * k, width: (l.bbox[2] - l.bbox[0]) * k, height: (l.bbox[3] - l.bbox[1]) * k }}
          onPointerDown={(e) => e.stopPropagation()} onClick={() => p.onLineClick(p.page, l)} />
      ))}

      {all.map((it) => {
        const isSel = it.id === p.selId
        const editing = it.id === p.editingId
        const text = it.type === 'text' || it.type === 'date' || it.type === 'replace_text'
        const fs = (it.size ?? 14) * k
        const font = FONT_CSS[it.font ?? 'helvetica']
        const common: CSSProperties = { fontSize: fs, color: it.color, fontFamily: font, fontWeight: it.bold ? 700 : 400, fontStyle: it.italic ? 'italic' : 'normal', lineHeight: 1.2 }
        let inner: ReactNode = null
        if (editing && text) {
          const lines = (it.text ?? '').split('\n')
          inner = (
            <textarea autoFocus className="inline-edit" aria-label="Edit text" value={it.text ?? ''} rows={lines.length}
              style={{ ...common, width: it.type === 'replace_text' ? Math.max((bbox(it)[2] - bbox(it)[0]) * k + 12, 40) : Math.max(...lines.map((l) => l.length), 3) * fs * 0.62 + 10, background: it.type === 'replace_text' ? '#fff' : 'transparent' }}
              onFocus={(e) => e.currentTarget.select()}
              onChange={(e) => p.onEditText(it.id, e.target.value)} onBlur={() => p.onEditEnd(it.id)}
              onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Escape') (e.target as HTMLElement).blur() }} onPointerDown={(e) => e.stopPropagation()} />
          )
        } else if (text) inner = <span style={{ ...common, whiteSpace: 'pre', background: it.type === 'replace_text' ? '#fff' : undefined }}>{it.text}</span>
        else if ((it.type === 'image' || it.type === 'signature') && p.imgs[it.image!]) inner = <img src={p.imgs[it.image!].url} alt="" draggable={false} />
        else if (it.type === 'note') inner = <span className="notepin" title={it.text}>✎</span>
        else if (p.mode === 'forms') inner = <span className="ftag">{it.name || it.type}</span>
        const rectLike = isRectItem(it, p.mode)
        return (
          <div key={it.id} data-item={it.id}
            className={`eitem t-${it.type} ${isSel ? 'sel' : ''} ${p.mode === 'forms' ? 'form' : ''} ${editing ? 'editing' : ''} ${it.id === p.draft?.id ? 'draft' : ''}`}
            style={wrapStyle(it)}
            onPointerDown={(e) => { if (p.tool !== 'select' || editing) return; e.stopPropagation(); (el.current as HTMLElement).setPointerCapture(e.pointerId); p.onItemDown(it, pt(e), e) }}
            onDoubleClick={() => p.onItemEdit(it)}>
            {inner}
            {isSel && !editing && it.id !== p.draft?.id && rectLike && it.type !== 'replace_text' && HANDLES.map((h) => (
              <span key={h} className={`hnd h-${h}`} role="presentation"
                onPointerDown={(e) => { e.stopPropagation(); (el.current as HTMLElement).setPointerCapture(e.pointerId); p.onHandleDown(it, h, pt(e), e) }} />
            ))}
            {isSel && !editing && it.p1 && it.p2 && (['p1', 'p2'] as const).map((h) => {
              const [a, b, c, d] = bbox(it)
              const q = it[h]!
              return <span key={h} className="hnd line-end" style={{ left: c > a ? `${((q[0] - a) / (c - a)) * 100}%` : 0, top: d > b ? `${((q[1] - b) / (d - b)) * 100}%` : 0 }}
                onPointerDown={(e) => { e.stopPropagation(); (el.current as HTMLElement).setPointerCapture(e.pointerId); p.onHandleDown(it, h, pt(e), e) }} />
            })}
          </div>
        )
      })}
      {sel && !p.editingId && !p.draft && (() => {
        const [a, b, c, d] = bbox(sel)
        const above = b * k > 52
        return <div className="floatbar-pos" style={{ left: Math.min(Math.max(a * k, 0), Math.max(p.dispW - 320, 0)), top: above ? b * k - 50 : d * k + 8 }} onPointerDown={(e) => e.stopPropagation()}>{p.floating(sel, k)}{void c}</div>
      })()}
    </div>
  )
}

export default memo(PageViewImpl)
