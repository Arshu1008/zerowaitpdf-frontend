import { useCallback, useRef, useState } from 'react'
import { removeUpload, uploadFile, type Uploaded } from '../api'
import type { Tool } from '../tools'

export type UploadItem = {
  key: string
  file: File
  status: 'uploading' | 'uploaded' | 'error'
  pct: number
  up?: Uploaded
  error?: string
  abort?: () => void
}

export const MAX_MB = 50
export const fmtSize = (n: number) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`)

const EXT: Record<Tool['accepts'], string[]> = { pdf: ['pdf'], image: ['jpg', 'jpeg', 'png'], word: ['docx', 'doc'], html: ['html', 'htm'] }
export const acceptAttr = (a: Tool['accepts']) => EXT[a].map((e) => `.${e}`).join(',')
const KIND: Record<Tool['accepts'], string> = { pdf: 'PDF', image: 'IMG', word: 'DOC', html: 'HTML' }
export const noun = (a: Tool['accepts']) => ({ pdf: 'PDF', image: 'image', word: 'Word', html: 'HTML' })[a]

/** Validates, uploads once, and reports per-file progress. Used for PDFs and for multi-file image/Word/HTML inputs. */
export function useUploads(accepts: Tool['accepts'], multiple: boolean, max: number) {
  const [items, setItems] = useState<UploadItem[]>([])
  const patch = useCallback((key: string, p: Partial<UploadItem>) => setItems((cur) => cur.map((i) => (i.key === key ? { ...i, ...p } : i))), [])

  const add = useCallback((list: FileList | File[]) => {
    const incoming = Array.from(list)
    const fresh: UploadItem[] = incoming.map((file) => {
      const key = `${file.name}-${file.size}-${Math.random().toString(36).slice(2, 8)}`
      const ext = file.name.toLowerCase().split('.').pop() ?? ''
      let error: string | undefined
      if (!EXT[accepts].includes(ext)) error = `Unsupported file type. Use ${EXT[accepts].map((e) => e.toUpperCase()).join(', ')}.`
      else if (file.size === 0) error = 'This file is empty.'
      else if (file.size > MAX_MB * 1048576) error = `Larger than ${MAX_MB} MB.`
      return { key, file, status: error ? 'error' : 'uploading', pct: 0, error }
    })
    setItems((cur) => {
      const next = multiple ? [...cur, ...fresh].slice(0, max) : fresh.slice(0, 1)
      if (!multiple) cur.forEach((c) => c.up && removeUpload(c.up.id))
      return next
    })
    const kept = multiple ? fresh : fresh.slice(0, 1)
    for (const it of kept.filter((f) => !f.error)) {
      const req = uploadFile(it.file, (pct) => patch(it.key, { pct }))
      patch(it.key, { abort: req.abort })
      req.promise.then((up) => patch(it.key, { status: 'uploaded', pct: 100, up, abort: undefined }), (e: Error) => patch(it.key, { status: 'error', error: e.message, abort: undefined }))
    }
  }, [accepts, multiple, max, patch])

  const remove = useCallback((key: string) => {
    setItems((cur) => {
      const it = cur.find((c) => c.key === key)
      it?.abort?.()
      if (it?.up) removeUpload(it.up.id)
      return cur.filter((c) => c.key !== key)
    })
  }, [])
  const move = useCallback((from: number, to: number) => setItems((cur) => { const n = [...cur]; const [m] = n.splice(from, 1); n.splice(to, 0, m); return n }), [])
  const clear = useCallback(() => setItems((cur) => { cur.forEach((c) => { c.abort?.(); if (c.up) removeUpload(c.up.id) }); return [] }), [])
  return { items, add, remove, move, clear }
}

export function DropZone({ tool, onFiles, label }: { tool: Tool; onFiles: (f: FileList | File[]) => void; label?: string }) {
  const [drag, setDrag] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  return (
    <div
      className={`drop ${drag ? 'over' : ''}`}
      onDragOver={(e) => { e.preventDefault(); setDrag(true) }}
      onDragLeave={() => setDrag(false)}
      onDrop={(e) => { e.preventDefault(); setDrag(false); onFiles(e.dataTransfer.files) }}
    >
      <div className="drop-icon" aria-hidden>⇪</div>
      <button className="btn primary lg" onClick={() => input.current?.click()}>{label ?? `Select ${noun(tool.accepts)} file${tool.multiple ? 's' : ''}`}</button>
      <p className="muted">or drop {tool.multiple ? 'files' : 'a file'} here</p>
      <p className="fineprint">Supported: {tool.formats} · Max {MAX_MB} MB per file</p>
      <input ref={input} type="file" hidden multiple={tool.multiple} accept={acceptAttr(tool.accepts)} data-testid="file-input"
        onChange={(e) => { if (e.target.files) onFiles(e.target.files); e.target.value = '' }} />
    </div>
  )
}

export function FileList({ tool, items, busy, onRemove, onMove, onAdd }: {
  tool: Tool; items: UploadItem[]; busy: boolean; onRemove: (k: string) => void; onMove: (a: number, b: number) => void; onAdd: (f: FileList) => void
}) {
  const dragIndex = useRef<number | null>(null)
  const input = useRef<HTMLInputElement>(null)
  return (
    <>
      <ul className="files" aria-label="Selected files">
        {items.map((it, i) => (
          <li
            key={it.key}
            className={`file ${it.error ? 'bad' : ''}`}
            draggable={tool.multiple && !busy}
            onDragStart={() => (dragIndex.current = i)}
            onDragOver={(e) => tool.multiple && e.preventDefault()}
            onDrop={(e) => { e.preventDefault(); if (dragIndex.current !== null && dragIndex.current !== i) onMove(dragIndex.current, i); dragIndex.current = null }}
          >
            {tool.multiple && <span className="grip" aria-hidden title="Drag to reorder">⋮⋮</span>}
            <span className="badge">{KIND[tool.accepts]}</span>
            <div className="meta">
              <strong title={it.file.name}>{it.file.name}</strong>
              <span className="muted">
                {fmtSize(it.file.size)}
                {it.up?.pages ? ` · ${it.up.pages} page${it.up.pages > 1 ? 's' : ''}` : ''}
                {it.up?.encrypted ? ' · password protected' : ''}
                {it.status === 'uploaded' ? ' · Uploaded' : ''}
              </span>
              {it.status === 'uploading' && (
                <span className="mini" role="progressbar" aria-valuenow={it.pct} aria-valuemin={0} aria-valuemax={100} aria-label={`Uploading ${it.file.name}`}><i style={{ width: `${it.pct}%` }} /></span>
              )}
              {it.error && <span className="err">{it.error}</span>}
            </div>
            {tool.multiple && (
              <span className="reorder">
                <button aria-label={`Move ${it.file.name} up`} disabled={i === 0 || busy} onClick={() => onMove(i, i - 1)}>↑</button>
                <button aria-label={`Move ${it.file.name} down`} disabled={i === items.length - 1 || busy} onClick={() => onMove(i, i + 1)}>↓</button>
              </span>
            )}
            <button className="icon-btn" aria-label={`Remove ${it.file.name}`} disabled={busy} onClick={() => onRemove(it.key)}>✕</button>
          </li>
        ))}
      </ul>
      {tool.multiple && !busy && items.length < tool.max && (
        <>
          <button className="btn ghost" onClick={() => input.current?.click()}>+ Add more files</button>
          <input ref={input} type="file" hidden multiple accept={acceptAttr(tool.accepts)} onChange={(e) => { if (e.target.files) onAdd(e.target.files); e.target.value = '' }} />
        </>
      )}
    </>
  )
}
