import { useEffect, useMemo, useState } from 'react'
import { searchPages } from '../../api'
import { parseRanges } from '../../lib/ranges'
import type { PanelCtx } from './types'

type Group = { label: string; pages: string }

function GroupList({ groups, title }: { groups: Group[]; title: string }) {
  return (
    <div className="options" data-testid="split-preview">
      <h2>{title} <span className="muted">({groups.length} file{groups.length === 1 ? '' : 's'})</span></h2>
      <ul className="groups">{groups.slice(0, 100).map((g, i) => <li key={i}><strong>{g.label}</strong><span className="muted">{g.pages}</span></li>)}</ul>
      {groups.length > 100 && <p className="fineprint">Showing the first 100.</p>}
    </div>
  )
}
const span = (a: number, b: number) => (a === b ? `page ${a}` : `pages ${a}–${b}`)

function cuts(total: number, after: number[]): Group[] {
  const pts = [...new Set(after)].filter((p) => p >= 1 && p < total).sort((a, b) => a - b)
  const groups: Group[] = []
  let start = 1
  for (const p of [...pts, total]) { groups.push({ label: `Part ${groups.length + 1}`, pages: span(start, p) }); start = p + 1 }
  return groups
}

export function SplitGroupsPanel({ values, info, setBlock }: PanelCtx) {
  const total = info?.pages ?? 0
  const mode = values.mode ?? 'each'
  const { groups, error } = useMemo(() => {
    if (!total) return { groups: [] as Group[], error: null as string | null }
    if (mode === 'each') return { groups: Array.from({ length: total }, (_, i) => ({ label: `Page ${i + 1}`, pages: span(i + 1, i + 1) })), error: null }
    if (mode === 'groups') {
      const n = Math.max(1, Math.floor(Number(values.n) || 0))
      if (!n) return { groups: [], error: 'Enter how many pages each file should have.' }
      const g: Group[] = []
      for (let s = 1; s <= total; s += n) g.push({ label: `Part ${g.length + 1}`, pages: span(s, Math.min(total, s + n - 1)) })
      return { groups: g, error: null }
    }
    if (mode === 'after') {
      const p = parseRanges(values.after ?? '', total)
      if (p.error) return { groups: [], error: p.error }
      if (!p.pages.length) return { groups: [], error: 'Enter the pages after which to split.' }
      return { groups: cuts(total, p.pages), error: null }
    }
    const parts = (values.ranges ?? '').split(',').map((s) => s.trim()).filter(Boolean)
    if (!parts.length) return { groups: [], error: 'Enter at least one range.' }
    const g: Group[] = []
    for (const part of parts) {
      const p = parseRanges(part, total)
      if (p.error || !p.pages.length) return { groups: [], error: p.error ?? `“${part}” selects no pages.` }
      g.push({ label: `Range ${g.length + 1}`, pages: part })
    }
    return { groups: g, error: null }
  }, [mode, values.n, values.after, values.ranges, total])
  useEffect(() => setBlock(error), [error, setBlock])
  if (!total) return null
  return error ? <p className="err" role="alert">{error}</p> : <GroupList groups={groups} title="Files that will be created" />
}

export function BookmarkSplitPanel({ values, info, setBlock }: PanelCtx) {
  const total = info?.pages ?? 0
  const level = Math.max(1, Number(values.level) || 1)
  const chapters = useMemo(() => {
    const marks = (info?.outline ?? []).filter((o) => o.level <= level && o.page >= 1)
    const g: Group[] = []
    if (marks.length && values.include_front === 'true' && marks[0].page > 1) g.push({ label: 'Front matter', pages: span(1, marks[0].page - 1) })
    marks.forEach((m, i) => {
      const next = marks[i + 1]?.page
      const end = next && next > m.page ? next - 1 : next === m.page ? m.page : total
      g.push({ label: m.title || `Chapter ${i + 1}`, pages: span(m.page, Math.max(m.page, end)) })
    })
    return g
  }, [info, level, total, values.include_front])
  const none = !!info && chapters.length === 0
  useEffect(() => setBlock(none ? 'This PDF has no bookmarks at that level.' : null), [none, setBlock])
  if (!info) return null
  if (none) return <p className="err block" role="alert">No bookmarks were found at level {level} or above. Try a higher level, or add bookmarks with Create Bookmarks.</p>
  return (
    <>
      <details className="options" open><summary><strong>Bookmark tree</strong> <span className="muted">({info.outline.length})</span></summary>
        <ul className="tree">{info.outline.slice(0, 300).map((o, i) => <li key={i} style={{ paddingLeft: (o.level - 1) * 18 }} className={o.level <= level ? '' : 'muted'}>{o.title} <span className="muted">p.{o.page}</span></li>)}</ul>
      </details>
      <GroupList groups={chapters} title="Chapters" />
    </>
  )
}

export function TextSearchPanel({ files, values, password, setBlock }: PanelCtx) {
  const [res, setRes] = useState<{ pages: number[]; total: number } | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const text = (values.text ?? '').trim()
  const fid = files[0]?.id
  useEffect(() => {
    if (!fid || !text) { setRes(null); setErr(null); return }
    const t = setTimeout(() => {
      searchPages(fid, { text, match: values.match, case_sensitive: values.case_sensitive === 'true', ...(password ? { password } : {}) }).then((r) => { setRes(r); setErr(null) }, (e: Error) => { setErr(e.message); setRes(null) })
    }, 350)
    return () => clearTimeout(t)
  }, [fid, text, values.match, values.case_sensitive, password])
  const groups = useMemo(() => {
    if (!res) return []
    const after = values.position === 'after'
    const pts = after ? res.pages : res.pages.map((p) => p - 1)
    return cuts(res.total, pts)
  }, [res, values.position])
  const msg = !text ? 'Enter the text to search for.' : err ?? (res && res.pages.length === 0 ? 'No pages match that text.' : null)
  useEffect(() => setBlock(msg), [msg, setBlock])
  if (!text) return null
  return (
    <div className="options" data-testid="text-search">
      {err && <p className="err" role="alert">{err}</p>}
      {res && (
        <>
          <p><strong>{res.pages.length}</strong> matching page{res.pages.length === 1 ? '' : 's'}{res.pages.length ? `: ${res.pages.slice(0, 40).join(', ')}${res.pages.length > 40 ? '…' : ''}` : ''}</p>
          {res.pages.length > 0 && <GroupList groups={groups} title="Files that will be created" />}
          {res.pages.length === 0 && <p className="err" role="alert">No pages match. Check the spelling, or that the PDF has selectable text.</p>}
        </>
      )}
    </div>
  )
}
