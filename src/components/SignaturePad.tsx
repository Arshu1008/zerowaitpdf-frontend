import { useEffect, useRef, useState } from 'react'

/** Draw / type / upload a signature; resolves to a transparent PNG File. */
export default function SignaturePad({ onDone }: { onDone: (file: File, previewUrl: string) => void }) {
  const [mode, setMode] = useState<'draw' | 'type' | 'upload'>('draw')
  const [typed, setTyped] = useState('')
  const [empty, setEmpty] = useState(true)
  const [err, setErr] = useState<string | null>(null)
  const cv = useRef<HTMLCanvasElement>(null)
  const drawing = useRef(false)

  useEffect(() => {
    const c = cv.current
    if (!c || mode !== 'draw') return
    const ctx = c.getContext('2d')!
    ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#111'
  }, [mode])

  const pos = (e: React.PointerEvent) => {
    const r = cv.current!.getBoundingClientRect()
    return [((e.clientX - r.left) / r.width) * cv.current!.width, ((e.clientY - r.top) / r.height) * cv.current!.height]
  }
  const down = (e: React.PointerEvent) => {
    drawing.current = true; cv.current!.setPointerCapture(e.pointerId)
    const ctx = cv.current!.getContext('2d')!; const [x, y] = pos(e); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 0.1, y + 0.1); ctx.stroke(); setEmpty(false)
  }
  const move = (e: React.PointerEvent) => { if (!drawing.current) return; const ctx = cv.current!.getContext('2d')!; const [x, y] = pos(e); ctx.lineTo(x, y); ctx.stroke() }
  const clear = () => { const c = cv.current; if (c) c.getContext('2d')!.clearRect(0, 0, c.width, c.height); setEmpty(true) }

  /** Crop to the drawn pixels so the placed box hugs the signature. */
  const finish = (c: HTMLCanvasElement) => {
    const ctx = c.getContext('2d')!
    const d = ctx.getImageData(0, 0, c.width, c.height).data
    let x0 = c.width, y0 = c.height, x1 = 0, y1 = 0
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 8) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y) }
    if (x1 <= x0) { setErr('Nothing to use yet.'); return }
    const out = document.createElement('canvas'); const pad = 6
    out.width = x1 - x0 + pad * 2; out.height = y1 - y0 + pad * 2
    out.getContext('2d')!.drawImage(c, x0, y0, x1 - x0, y1 - y0, pad, pad, x1 - x0, y1 - y0)
    out.toBlob((b) => b && onDone(new File([b], 'signature.png', { type: 'image/png' }), out.toDataURL()), 'image/png')
  }

  const useTyped = () => {
    if (!typed.trim()) return setErr('Type your name first.')
    const c = document.createElement('canvas'); c.width = 900; c.height = 260
    const ctx = c.getContext('2d')!; ctx.fillStyle = '#111'; ctx.font = 'italic 110px "Brush Script MT","Segoe Script","Snell Roundhand",cursive'; ctx.textBaseline = 'middle'
    ctx.fillText(typed.slice(0, 30), 20, 130); finish(c)
  }
  const pickUpload = (f: File | undefined) => {
    if (!f) return
    if (!['image/png', 'image/jpeg'].includes(f.type) || f.size > 5 * 1048576) return setErr('Use a PNG or JPG under 5 MB.')
    onDone(f, URL.createObjectURL(f))
  }
  return (
    <div className="sigpad" data-testid="signature-pad">
      <div className="chips" role="tablist" aria-label="Signature method">
        {(['draw', 'type', 'upload'] as const).map((m) => <button key={m} role="tab" aria-selected={mode === m} className={`chip ${mode === m ? 'on' : ''}`} onClick={() => { setMode(m); setErr(null) }}>{m === 'draw' ? 'Draw' : m === 'type' ? 'Type' : 'Upload'}</button>)}
      </div>
      {mode === 'draw' && (
        <>
          <canvas ref={cv} width={600} height={180} className="sigcanvas" aria-label="Signature drawing area" onPointerDown={down} onPointerMove={move} onPointerUp={() => (drawing.current = false)} />
          <div className="row gap"><button className="btn ghost" onClick={clear}>Clear</button><button className="btn primary" disabled={empty} onClick={() => finish(cv.current!)}>Use signature</button></div>
        </>
      )}
      {mode === 'type' && (
        <>
          <input aria-label="Type your name" value={typed} maxLength={30} onChange={(e) => setTyped(e.target.value)} placeholder="Your name" />
          <div className="sigtyped">{typed || 'Your name'}</div>
          <button className="btn primary" onClick={useTyped}>Use signature</button>
        </>
      )}
      {mode === 'upload' && <input type="file" accept="image/png,image/jpeg" aria-label="Upload signature image" onChange={(e) => pickUpload(e.target.files?.[0])} />}
      {err && <p className="err" role="alert">{err}</p>}
    </div>
  )
}
