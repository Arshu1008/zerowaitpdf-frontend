import { useEffect, useRef, useState } from 'react'
import { previewTool } from '../api'

/** Runs the real tool on one page on the server and shows the result (debounced, cancels stale requests). */
export default function LivePreview({ tool, fileId, imageIds, options, page, password, disabled }: {
  tool: string; fileId: string; imageIds: string[]; options: Record<string, unknown>; page: number; password?: string; disabled?: boolean
}) {
  const [src, setSrc] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const key = JSON.stringify([options, imageIds, page])
  const last = useRef<string | null>(null)

  useEffect(() => {
    if (disabled) return
    const ctrl = new AbortController()
    setLoading(true)
    const t = setTimeout(() => {
      previewTool(tool, fileId, imageIds, password ? { ...options, password } : options, page, ctrl.signal)
        .then((url) => { if (last.current) URL.revokeObjectURL(last.current); last.current = url; setSrc(url); setErr(null) })
        .catch((e: Error) => { if (e.name !== 'AbortError') setErr(e.message) })
        .finally(() => !ctrl.signal.aborted && setLoading(false))
    }, 450)
    return () => { clearTimeout(t); ctrl.abort() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tool, fileId, key, password, disabled])

  useEffect(() => () => { if (last.current) URL.revokeObjectURL(last.current) }, [])
  if (disabled) return null
  return (
    <div className="live-preview" aria-live="polite">
      <h2>Preview <span className="muted">(page {page})</span></h2>
      {err ? <p className="muted" data-testid="preview-msg">Preview unavailable: {err}</p> : src ? <img src={src} alt={`Preview of page ${page}`} className={loading ? 'dim' : ''} data-testid="live-preview" /> : <p className="muted">Generating preview…</p>}
    </div>
  )
}
