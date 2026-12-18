import { useEffect, useMemo } from 'react'
import PageGrid from '../PageGrid'
import { formatRanges, parseRanges } from '../../lib/ranges'
import type { PanelCtx } from './types'

/** Select pages on thumbnails; bound two-way to the tool's `pages` text field. */
export default function PagesPanel({ tool, values, setValues, info, loadMore, setBlock }: PanelCtx) {
  const total = info?.pages ?? 0
  const parsed = useMemo(() => parseRanges(values.pages ?? '', total || 1e9), [values.pages, total])
  const required = tool.fields.find((f) => f.key === 'pages')?.required
  const selected = new Set(parsed.pages)
  useEffect(() => {
    if (parsed.error) setBlock(parsed.error)
    else if (tool.slug === 'delete-pages' && total && parsed.pages.length >= total) setBlock('At least one page must remain.')
    else if (required && !parsed.pages.length) setBlock('Select at least one page.')
    else setBlock(null)
  }, [parsed, required, tool.slug, total, setBlock])
  if (!info) return null
  const toggle = (n: number) => {
    const next = new Set(selected)
    if (next.has(n)) next.delete(n); else next.add(n)
    setValues({ ...values, pages: formatRanges(next) })
  }
  return (
    <div className="options">
      <div className="row gap between wrap">
        <h2>Select pages <span className="muted">({selected.size} of {total})</span></h2>
        <div className="row gap">
          <button className="btn ghost" onClick={() => setValues({ ...values, pages: formatRanges(Array.from({ length: total }, (_, i) => i + 1)) })}>Select all</button>
          <button className="btn ghost" onClick={() => setValues({ ...values, pages: '' })}>Clear</button>
        </div>
      </div>
      {parsed.error && <p className="err" role="alert">{parsed.error}</p>}
      <PageGrid thumbs={info.thumbs} selected={selected} onToggle={toggle} hasMore={info.has_more} onMore={loadMore} />
    </div>
  )
}
