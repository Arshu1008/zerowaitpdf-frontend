import type React from 'react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { pagesInfo, renderBlob, textBlocks, type TextLine } from '../../api'
import ProcessingProgress, { type Phase } from '../ProcessingProgress'
import SignaturePad from '../SignaturePad'
import type { PanelCtx } from '../panels/types'
import PageView, { type ImgInfo } from './PageView'
import { FONT_CSS, bbox, mapFont, moveItem, resizeItem, toApi, validate, type Handle, type Item, type Mode, type Pt } from './model'
import './editor.css'

type Run = { onApply: () => void; canRun: boolean; reason: string | null; busy: boolean; phase: Phase; progress: number; message: string | null; onCancel: () => void; onClose: () => void }
type ToolDef = { id: string; label: string; icon: string; hint?: string }
type Group = { id: string; label: string; icon: string; tools: ToolDef[] }

const T = (id: string, label: string, icon: string, hint?: string): ToolDef => ({ id, label, icon, hint })
const GROUPS: Record<Mode, Group[]> = {
  editor: [
    { id: 'select', label: 'Select', icon: '↖', tools: [T('select', 'Select / move', '↖')] },
    { id: 'text', label: 'Text', icon: 'T', tools: [T('text', 'Text', 'T', 'Click on the page to add text, or click existing text to edit it.')] },
    { id: 'link', label: 'Links', icon: '🔗', tools: [T('link', 'Link', '🔗', 'Drag a box where the link should be.')] },
    { id: 'image', label: 'Images', icon: '🖼', tools: [T('image', 'Image', '🖼')] },
    { id: 'sign', label: 'Sign', icon: '✍', tools: [T('signature', 'Signature', '✍'), T('initials', 'Initials', 'AB'), T('date', 'Date', '📅', 'Click to place today’s date.')] },
    { id: 'whiteout', label: 'Whiteout', icon: '▭', tools: [T('whiteout', 'Whiteout', '▭', 'Drag over content to permanently remove it.')] },
    { id: 'annotate', label: 'Annotate', icon: '🖍', tools: [T('highlight', 'Highlight', '🖍', 'Drag over text to highlight.'), T('underline', 'Underline', 'U̲'), T('strike', 'Strikethrough', 'S̶'), T('note', 'Note', '✎', 'Click to add a sticky note.')] },
    { id: 'shapes', label: 'Shapes', icon: '◻', tools: [T('rect', 'Rectangle', '◻'), T('ellipse', 'Ellipse', '◯'), T('line', 'Line', '╱'), T('arrow', 'Arrow', '→'), T('ink', 'Draw', '✏', 'Draw freehand.'), T('check', 'Checkmark', '✓'), T('cross', 'Cross', '✗')] },
  ],
  sign: [
    { id: 'select', label: 'Select', icon: '↖', tools: [T('select', 'Select / move', '↖')] },
    { id: 'signature', label: 'Signature', icon: '✍', tools: [T('signature', 'Signature', '✍')] },
    { id: 'initials', label: 'Initials', icon: 'AB', tools: [T('initials', 'Initials', 'AB')] },
    { id: 'text', label: 'Text', icon: 'T', tools: [T('text', 'Text', 'T', 'Click on the page to type.')] },
    { id: 'date', label: 'Date', icon: '📅', tools: [T('date', 'Date', '📅', 'Click to place today’s date.')] },
    { id: 'check', label: 'Check', icon: '✓', tools: [T('check', 'Checkmark', '✓'), T('cross', 'Cross', '✗')] },
    { id: 'image', label: 'Image', icon: '🖼', tools: [T('image', 'Image', '🖼')] },
  ],
  forms: [
    { id: 'select', label: 'Select', icon: '↖', tools: [T('select', 'Select / move', '↖')] },
    { id: 'text', label: 'Text field', icon: '▭', tools: [T('text', 'Text field', '▭', 'Drag a box for the field.')] },
    { id: 'checkbox', label: 'Checkbox', icon: '☑', tools: [T('checkbox', 'Checkbox', '☑')] },
    { id: 'radio', label: 'Radio', icon: '◉', tools: [T('radio', 'Radio button', '◉')] },
    { id: 'dropdown', label: 'Dropdown', icon: '▾', tools: [T('dropdown', 'Dropdown', '▾')] },
    { id: 'listbox', label: 'List box', icon: '☰', tools: [T('listbox', 'List box', '☰')] },
    { id: 'date', label: 'Date field', icon: '📅', tools: [T('date', 'Date field', '📅')] },
  ],
}
const DRAW_RECT = new Set(['image', 'signature', 'initials', 'link', 'highlight', 'underline', 'strike', 'rect', 'ellipse', 'whiteout', 'check', 'cross'])
const FORM_RECT = new Set(['text', 'checkbox', 'radio', 'dropdown', 'listbox', 'date'])
const KEEP_TOOL = new Set(['ink', 'highlight', 'underline', 'strike', 'whiteout'])
const FONTS = [['helvetica', 'Helvetica'], ['times', 'Times'], ['courier', 'Courier']]
const COLORS = ['#111111', '#d92e2e', '#1d4ed8', '#12805c', '#b45309', '#7c3aed']
const today = () => new Date().toISOString().slice(0, 10)

export default function EditorWorkspace(ctx: PanelCtx & Run) {
  const { tool, files, info, password, setExtra, setBlock, addImage, busy } = ctx
  const mode: Mode = tool.ui === 'forms' ? 'forms' : tool.ui === 'sign' ? 'sign' : 'editor'
  const fid = files[0]?.id
  const total = info?.pages ?? files[0]?.pages ?? 0
  const groups = GROUPS[mode]

  const [dims, setDims] = useState<Record<number, { w: number; h: number }>>({})
  const [srcs, setSrcs] = useState<Record<number, { url: string; bucket: number }>>({})
  const [lines, setLines] = useState<Record<number, TextLine[]>>({})
  const [curPage, setCurPage] = useState(1)
  const [zoom, setZoom] = useState(1)
  const [areaW, setAreaW] = useState(800)
  const [active, setActive] = useState('select')
  const [menu, setMenu] = useState<string | null>(null)
  const [items, setItems] = useState<Item[]>([])
  const [past, setPast] = useState<Item[][]>([])
  const [future, setFuture] = useState<Item[][]>([])
  const [sel, setSel] = useState<number | null>(null)
  const [editing, setEditing] = useState<number | null>(null)
  const [draft, setDraft] = useState<Item | null>(null)
  const [imgs, setImgs] = useState<Record<number, ImgInfo>>({})
  const [sigs, setSigs] = useState<{ idx: number; url: string; kind: string }[]>([])
  const [pending, setPending] = useState<number | null>(null)
  const [pad, setPad] = useState<null | 'signature' | 'initials'>(null)
  const [err, setErr] = useState<string | null>(null)
  const [railOpen, setRailOpen] = useState(false)
  const [defaults] = useState({ size: 14, color: '#111111', font: 'helvetica', stroke: '#d92e2e', width: 2 })

  const scroller = useRef<HTMLDivElement>(null)
  const hosts = useRef(new Map<number, HTMLDivElement>())
  const ratios = useRef(new Map<number, number>())
  const visible = useRef(new Set<number>())
  const [visTick, setVisTick] = useState(0)
  const uid = useRef(0)
  const fileIn = useRef<HTMLInputElement>(null)
  const act = useRef<null | { kind: 'move' | 'resize'; id: number; last: Pt; orig: Item; h?: Handle; moved: boolean; snap: Item[] }>(null)
  const clip = useRef<Item | null>(null)
  const inflight = useRef(new Set<string>())
  const latest = useRef({ items, sel, active, editing, draft, pending, dims, zoom })
  latest.current = { items, sel, active, editing, draft, pending, dims, zoom }

  const baseW = Math.max(240, Math.min(areaW - 32, 880))
  const dispW = Math.round(baseW * zoom)
  const bucket = Math.min(2400, Math.max(600, Math.ceil((dispW * (window.devicePixelRatio || 1)) / 300) * 300))

  // ---- page geometry (first chunk comes with the inspection; fetch the rest quietly)
  useEffect(() => {
    if (!info) return
    setDims((d) => { const n = { ...d }; info.thumbs.forEach((t) => (n[t.n] = { w: t.w, h: t.h })); return n })
    if (!fid || info.pages <= info.thumbs.length) return
    let dead = false
    ;(async () => {
      for (let start = info.thumbs.length; start < info.pages && !dead; start += 120) {
        try {
          const r = await pagesInfo(fid, password, start, 120, 24)
          if (dead) return
          setDims((d) => { const n = { ...d }; r.thumbs.forEach((t) => (n[t.n] = { w: t.w, h: t.h })); return n })
        } catch (e) { if (!dead) setErr((e as Error).message); return }
      }
    })()
    return () => { dead = true }
  }, [info, fid, password])

  useEffect(() => {
    const el = scroller.current
    if (!el) return
    const ro = new ResizeObserver(() => setAreaW(el.clientWidth))
    ro.observe(el); setAreaW(el.clientWidth)
    return () => ro.disconnect()
  }, [])

  // ---- visibility tracking
  const io = useRef<IntersectionObserver | null>(null)
  useEffect(() => {
    io.current = new IntersectionObserver((entries) => {
      for (const e of entries) {
        const n = Number((e.target as HTMLElement).dataset.page)
        ratios.current.set(n, e.intersectionRatio)
        if (e.isIntersecting) visible.current.add(n); else visible.current.delete(n)
      }
      let best = 1, br = -1
      ratios.current.forEach((r, n) => { if (r > br) { br = r; best = n } })
      if (br > 0) setCurPage(best)
      setVisTick((t) => t + 1)
    }, { root: scroller.current, rootMargin: '1200px 0px', threshold: [0, 0.25, 0.5, 0.75, 1] })
    hosts.current.forEach((el) => io.current!.observe(el))
    return () => io.current?.disconnect()
  }, [])
  const hostRef = useCallback((n: number, el: HTMLDivElement | null) => {
    const prev = hosts.current.get(n)
    if (prev && prev !== el) io.current?.unobserve(prev)
    if (el) { hosts.current.set(n, el); io.current?.observe(el) } else hosts.current.delete(n)
  }, [])

  // ---- lazy rendering of visible pages (and release of far ones)
  useEffect(() => {
    if (!fid) return
    const vis = [...visible.current]
    for (const n of vis) {
      const have = srcs[n]
      if (have && have.bucket >= bucket) continue
      const key = `${n}:${bucket}`
      if (inflight.current.has(key)) continue
      inflight.current.add(key)
      renderBlob(fid, n, bucket, password).then((url) => {
        setSrcs((s) => { if (s[n]) URL.revokeObjectURL(s[n].url); return { ...s, [n]: { url, bucket } } })
      }, (e: Error) => setErr(e.message)).finally(() => inflight.current.delete(key))
      if (mode === 'editor' && !lines[n]) {
        textBlocks(fid, n, password).then((t) => { setLines((l) => ({ ...l, [n]: t.lines })); setDims((d) => (d[n] ? d : { ...d, [n]: { w: t.width, h: t.height } })) }, () => setLines((l) => ({ ...l, [n]: [] })))
      }
    }
    setSrcs((s) => {
      const far = Object.keys(s).map(Number).filter((n) => Math.abs(n - curPage) > 8)
      if (!far.length) return s
      const o = { ...s }; far.forEach((n) => { URL.revokeObjectURL(o[n].url); delete o[n] }); return o
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visTick, bucket, fid, password, curPage])
  useEffect(() => () => { Object.values(srcsRef.current).forEach((s) => URL.revokeObjectURL(s.url)) }, [])
  const srcsRef = useRef(srcs); srcsRef.current = srcs

  // ---- history + payload
  const commit = useCallback((next: Item[]) => { setPast((p) => [...p.slice(-80), latest.current.items]); setFuture([]); setItems(next) }, [])
  const undo = () => { if (past.length) { setFuture((f) => [items, ...f]); setItems(past[past.length - 1]); setPast(past.slice(0, -1)); setSel(null); setEditing(null) } }
  const redo = () => { if (future.length) { setPast((p) => [...p, items]); setItems(future[0]); setFuture(future.slice(1)); setSel(null); setEditing(null) } }
  const problem = useMemo(() => validate(items, mode, total), [items, mode, total])
  useEffect(() => {
    setExtra(mode === 'forms' ? { fields: items.flatMap((i) => toApi(i, mode)) } : { items: items.flatMap((i) => toApi(i, mode)) })
    setBlock(problem)
  }, [items, mode, problem, setExtra, setBlock])
  useEffect(() => {
    document.body.classList.add('editor-open')
    const warn = (e: BeforeUnloadEvent) => { if (latest.current.items.length) { e.preventDefault(); e.returnValue = '' } }
    window.addEventListener('beforeunload', warn)
    return () => { document.body.classList.remove('editor-open'); window.removeEventListener('beforeunload', warn) }
  }, [])

  // ---- helpers
  const mk = (type: string, page: number): Item => ({ id: ++uid.current, type, page })
  const lastPatch = useRef({ id: -1, t: 0 })
  const patch = (id: number, p: Partial<Item>) => {
    const now = Date.now()
    // one undo step per burst of edits to the same item
    if (lastPatch.current.id !== id || now - lastPatch.current.t > 900) { setPast((q) => [...q.slice(-80), latest.current.items]); setFuture([]) }
    lastPatch.current = { id, t: now }
    setItems((cur) => cur.map((i) => (i.id === id ? { ...i, ...p } : i)))
  }
  const del = (id: number) => { commit(latest.current.items.filter((i) => i.id !== id)); setSel(null); setEditing(null) }
  const dup = (id: number, offset = 12) => {
    const src = latest.current.items.find((i) => i.id === id)
    if (!src) return
    const c = { ...moveItem(src, offset, offset), id: ++uid.current }
    commit([...latest.current.items, c]); setSel(c.id)
  }
  const pageDims = (n: number) => latest.current.dims[n] ?? { w: 595, h: 842 }
  const goPage = (n: number) => { const p = Math.min(total, Math.max(1, n)); hosts.current.get(p)?.scrollIntoView({ block: 'start', behavior: 'smooth' }); setCurPage(p) }

  const onImagePicked = async (file: File, kind: 'image' | 'signature' | 'initials') => {
    const url = URL.createObjectURL(file)
    const d = await new Promise<{ w: number; h: number }>((res) => { const i = new Image(); i.onload = () => res({ w: i.naturalWidth, h: i.naturalHeight }); i.onerror = () => res({ w: 1, h: 1 }); i.src = url })
    try {
      const idx = await addImage(file)
      setImgs((m) => ({ ...m, [idx]: { url, ...d } }))
      if (kind !== 'image') setSigs((s) => [...s, { idx, url, kind }])
      setPending(idx); setPad(null); setErr(null)
      setActive(kind === 'initials' ? 'initials' : kind)
    } catch (e) { setErr((e as Error).message) }
  }

  const chooseTool = (id: string) => {
    setMenu(null); setDraft(null); setEditing(null)
    if (id === 'select') { setActive('select'); return }
    if (mode !== 'forms' && (id === 'signature' || id === 'initials')) {
      const mine = sigs.filter((s) => s.kind === id)
      if (!mine.length) { setPad(id); setActive(id); setPending(null); return }
      setPending(mine[mine.length - 1].idx)
    }
    if (id === 'image') { setPending(null); setActive('image'); fileIn.current?.click(); return }
    setActive(id); setSel(null)
  }

  // ---- pointer interactions (stable wrappers read the latest closures)
  const pendingEdit = useRef<number | null>(null)
  const H = useRef<Record<string, (...a: never[]) => void>>({})
  H.current.pageDown = ((page: number, p: Pt) => {
    const L = latest.current
    if (L.editing !== null) return
    const tool = L.active
    if (tool === 'select') { setSel(null); return }
    const sizeOf = (n: number) => pageDims(n)
    void sizeOf
    if (mode !== 'forms' && (tool === 'text' || tool === 'date' || tool === 'note')) {
      const it = mk(tool, page)
      Object.assign(it, { x: p[0], y: p[1] })
      if (tool === 'text') Object.assign(it, { text: '', size: defaults.size, color: defaults.color, font: defaults.font })
      if (tool === 'date') Object.assign(it, { text: today(), size: 12, color: defaults.color, font: 'helvetica' })
      if (tool === 'note') Object.assign(it, { text: 'Note' })
      commit([...L.items, it]); setSel(it.id)
      if (tool === 'text') pendingEdit.current = it.id   // focus only after pointer-up, or the browser's mousedown focus change blurs the new textarea
      setActive('select'); return
    }
    if ((tool === 'image' || tool === 'signature' || tool === 'initials') && L.pending === null) return
    const d = mk(mode === 'forms' ? tool : tool === 'initials' ? 'signature' : tool, page)
    if (tool === 'line' || tool === 'arrow') Object.assign(d, { p1: p, p2: p, color: defaults.stroke, width: defaults.width })
    else if (tool === 'ink') Object.assign(d, { points: [p], color: defaults.stroke, width: defaults.width })
    else Object.assign(d, { rect: [p[0], p[1], p[0], p[1]] })
    if (mode === 'forms') Object.assign(d, { name: '', date_format: 'mm/dd/yyyy' })
    if (tool === 'highlight') d.color = '#ffe14d'
    if (tool === 'underline' || tool === 'strike') d.color = '#d92e2e'
    if (tool === 'rect' || tool === 'ellipse') Object.assign(d, { color: defaults.stroke, width: defaults.width })
    if (tool === 'check' || tool === 'cross') Object.assign(d, { color: '#111111', width: 2.5 })
    if (tool === 'image' || tool === 'signature' || tool === 'initials') d.image = L.pending!
    if (tool === 'link') d.url = 'https://'
    setDraft(d)
  }) as never
  H.current.pageMove = ((page: number, p: Pt) => {
    const a = act.current
    const L = latest.current
    if (a) {
      const { w, h } = pageDims(page)
      if (!a.moved) { setPast((q) => [...q.slice(-80), a.snap]); setFuture([]); a.moved = true }
      if (a.kind === 'move') {
        const dx = p[0] - a.last[0], dy = p[1] - a.last[1]
        a.last = p
        setItems((cur) => cur.map((i) => (i.id === a.id ? moveItem(i, dx, dy) : i)))
      } else {
        const keep = (a.orig.type === 'image' || a.orig.type === 'signature' || a.orig.type === 'check' || a.orig.type === 'cross')
        setItems((cur) => cur.map((i) => (i.id === a.id ? resizeItem(a.orig, a.h!, p, keep, w, h) : i)))
      }
      return
    }
    const d = L.draft
    if (!d || d.page !== page) return
    if (d.rect) setDraft({ ...d, rect: [d.rect[0], d.rect[1], p[0], p[1]] })
    else if (d.p1) setDraft({ ...d, p2: p })
    else if (d.points) setDraft({ ...d, points: [...d.points, p] })
  }) as never
  H.current.pageUp = ((page: number) => {
    if (pendingEdit.current !== null) { const id = pendingEdit.current; pendingEdit.current = null; setEditing(id); return }
    if (act.current) { act.current = null; return }
    const L = latest.current
    let d = L.draft
    if (!d || d.page !== page) return
    const k = pageDims(page).w / Math.max(1, (hosts.current.get(page)?.clientWidth ?? 600))
    const minPt = 4 * k
    if (d.rect) {
      let [a, b, c, e] = d.rect
      const tiny = Math.abs(c - a) < minPt && Math.abs(e - b) < minPt
      if (tiny) {
        const im = d.image !== undefined ? imgs[d.image] : undefined
        const ratio = im ? im.h / im.w : 0.4
        if (d.type === 'signature') [c, e] = [a + 150, b + 150 * ratio]
        else if (d.type === 'image') [c, e] = [a + 140, b + 140 * ratio]
        else if (d.type === 'check' || d.type === 'cross') [c, e] = [a + 18, b + 18]
        else if (mode === 'forms') [c, e] = d.type === 'checkbox' || d.type === 'radio' ? [a + 16, b + 16] : [a + 160, b + 22]
        else { setDraft(null); return }
      }
      d = { ...d, rect: [Math.min(a, c), Math.min(b, e), Math.max(a, c), Math.max(b, e)] }
      if (mode === 'forms' && (d.type === 'checkbox' || d.type === 'radio')) d.rect = [d.rect![0], d.rect![1], d.rect![0] + Math.max(14, d.rect![2] - d.rect![0]), d.rect![1] + Math.max(14, d.rect![3] - d.rect![1])]
    } else if (d.p1 && d.p2 && Math.hypot(d.p2[0] - d.p1[0], d.p2[1] - d.p1[1]) < minPt) { setDraft(null); return }
    else if (d.points && d.points.length < 2) { setDraft(null); return }
    commit([...L.items, d]); setSel(d.id); setDraft(null)
    if (d.type === 'signature' || d.type === 'image') { if (L.active === 'image') setPending(null) }
    if (!KEEP_TOOL.has(L.active) && mode !== 'forms') setActive('select')
  }) as never
  H.current.itemDown = ((it: Item, p: Pt) => {
    setSel(it.id)
    act.current = { kind: 'move', id: it.id, last: p, orig: it, moved: false, snap: latest.current.items }
  }) as never
  H.current.handleDown = ((it: Item, h: Handle, p: Pt) => {
    setSel(it.id)
    act.current = { kind: 'resize', id: it.id, last: p, orig: it, h, moved: false, snap: latest.current.items }
  }) as never
  H.current.itemEdit = ((it: Item) => { if (['text', 'date', 'replace_text'].includes(it.type)) { setSel(it.id); setEditing(it.id) } }) as never
  H.current.lineClick = ((page: number, l: TextLine) => {
    const L = latest.current
    const ex = L.items.find((x) => x.type === 'replace_text' && x.page === page && x.rect?.join() === l.bbox.join())
    if (ex) { setSel(ex.id); setEditing(ex.id); return }
    const n: Item = { ...mk('replace_text', page), rect: l.bbox, text: l.text, original: l.text, size: l.size, color: l.color, font: mapFont(l.font), bold: /bold/i.test(l.font), italic: /italic|oblique/i.test(l.font) }
    commit([...L.items, n]); setSel(n.id); setEditing(n.id)
  }) as never
  H.current.editText = ((id: number, text: string) => patch(id, { text })) as never
  H.current.editEnd = ((id: number) => {
    setEditing(null)
    const it = latest.current.items.find((i) => i.id === id)
    if (!it) return
    if ((it.type === 'text' && !(it.text ?? '').trim()) || (it.type === 'replace_text' && it.text === it.original)) {
      setItems((cur) => cur.filter((i) => i.id !== id)); setSel(null)
    }
  }) as never
  const stable = useMemo(() => ({
    onPageDown: (...a: unknown[]) => (H.current.pageDown as (...x: unknown[]) => void)(...a),
    onPageMove: (...a: unknown[]) => (H.current.pageMove as (...x: unknown[]) => void)(...a),
    onPageUp: (...a: unknown[]) => (H.current.pageUp as (...x: unknown[]) => void)(...a),
    onItemDown: (...a: unknown[]) => (H.current.itemDown as (...x: unknown[]) => void)(...a),
    onHandleDown: (...a: unknown[]) => (H.current.handleDown as (...x: unknown[]) => void)(...a),
    onItemEdit: (...a: unknown[]) => (H.current.itemEdit as (...x: unknown[]) => void)(...a),
    onLineClick: (...a: unknown[]) => (H.current.lineClick as (...x: unknown[]) => void)(...a),
    onEditText: (...a: unknown[]) => (H.current.editText as (...x: unknown[]) => void)(...a),
    onEditEnd: (...a: unknown[]) => (H.current.editEnd as (...x: unknown[]) => void)(...a),
  }), [])

  // ---- keyboard
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      const L = latest.current
      const mod = e.ctrlKey || e.metaKey
      if (e.key === 'Escape') { setActive('select'); setSel(null); setMenu(null); setPad(null); return }
      if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); return }
      if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); return }
      if (L.sel === null) {
        if (mod && e.key.toLowerCase() === 'v' && clip.current) { e.preventDefault(); const c = { ...moveItem(clip.current, 12, 12), id: ++uid.current, page: curPage }; commit([...L.items, c]); setSel(c.id) }
        return
      }
      if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); del(L.sel) }
      else if (mod && e.key.toLowerCase() === 'd') { e.preventDefault(); dup(L.sel) }
      else if (mod && e.key.toLowerCase() === 'c') { clip.current = L.items.find((i) => i.id === L.sel) ?? null }
      else if (e.key.startsWith('Arrow')) {
        e.preventDefault()
        const s = e.shiftKey ? 10 : 1
        const dx = e.key === 'ArrowLeft' ? -s : e.key === 'ArrowRight' ? s : 0, dy = e.key === 'ArrowUp' ? -s : e.key === 'ArrowDown' ? s : 0
        commit(L.items.map((i) => (i.id === L.sel ? moveItem(i, dx, dy) : i)))
      } else if (e.key === 'Enter') { const it = L.items.find((i) => i.id === L.sel); if (it && ['text', 'date', 'replace_text'].includes(it.type)) { e.preventDefault(); setEditing(it.id) } }
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  })

  // ---- floating bar
  const floating = useCallback((it: Item) => {
    if (mode === 'forms') return null
    const color = (k: 'color' | 'fill', v?: string) => (
      <label className="fb-color" title={k === 'fill' ? 'Fill color' : 'Color'}>
        <span style={{ background: v || (k === 'fill' ? 'transparent' : '#111') }} />
        <input type="color" aria-label={k === 'fill' ? 'Fill color' : 'Color'} value={v || '#ffffff'} onChange={(e) => patch(it.id, { [k]: e.target.value })} />
      </label>
    )
    const isText = ['text', 'date', 'replace_text'].includes(it.type)
    return (
      <div className="floatbar" role="toolbar" aria-label="Item tools">
        {isText && (
          <>
            <select aria-label="Font" value={it.font ?? 'helvetica'} onChange={(e) => patch(it.id, { font: e.target.value })} style={{ fontFamily: FONT_CSS[it.font ?? 'helvetica'] }}>{FONTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
            <button aria-label="Smaller text" onClick={() => patch(it.id, { size: Math.max(4, (it.size ?? 14) - 1) })}>−</button>
            <input aria-label="Font size" className="fb-size" type="number" min={4} max={200} value={Math.round(it.size ?? 14)} onChange={(e) => patch(it.id, { size: Math.min(200, Math.max(4, Number(e.target.value) || 14)) })} />
            <button aria-label="Larger text" onClick={() => patch(it.id, { size: Math.min(200, (it.size ?? 14) + 1) })}>+</button>
            <button aria-label="Bold" aria-pressed={!!it.bold} className={it.bold ? 'on' : ''} onClick={() => patch(it.id, { bold: !it.bold })}><b>B</b></button>
            <button aria-label="Italic" aria-pressed={!!it.italic} className={it.italic ? 'on' : ''} onClick={() => patch(it.id, { italic: !it.italic })}><i>I</i></button>
            {color('color', it.color)}
            <button aria-label="Edit text" title="Edit text" onClick={() => setEditing(it.id)}>✎</button>
          </>
        )}
        {['rect', 'ellipse'].includes(it.type) && (<>{color('color', it.color)}{color('fill', it.fill)}<button aria-label="No fill" title="No fill" onClick={() => patch(it.id, { fill: '' })}>∅</button></>)}
        {['rect', 'ellipse', 'line', 'arrow', 'ink', 'check', 'cross'].includes(it.type) && (
          <>
            {!['rect', 'ellipse'].includes(it.type) && color('color', it.color)}
            <select aria-label="Line width" value={it.width ?? 2} onChange={(e) => patch(it.id, { width: Number(e.target.value) })}>{[1, 2, 3, 4, 6, 8].map((w) => <option key={w} value={w}>{w}pt</option>)}</select>
          </>
        )}
        {['highlight', 'underline', 'strike'].includes(it.type) && <div className="fb-swatches">{['#ffe14d', '#7ee787', '#79c0ff', '#ff9bce', '#d92e2e', '#111111'].map((c) => <button key={c} aria-label={`Color ${c}`} className="sw" style={{ background: c }} onClick={() => patch(it.id, { color: c })} />)}</div>}
        {it.type === 'link' && (
          <>
            <input aria-label="Web address" className="fb-url" value={it.url ?? ''} placeholder="https://…" onChange={(e) => patch(it.id, { url: e.target.value, target_page: undefined })} />
            <input aria-label="Jump to page" className="fb-size" type="number" min={1} max={total} placeholder="pg" value={it.target_page ?? ''} onChange={(e) => patch(it.id, { target_page: Number(e.target.value) || undefined, url: e.target.value ? '' : it.url })} />
          </>
        )}
        {it.type === 'note' && <input aria-label="Note text" className="fb-url" value={it.text ?? ''} onChange={(e) => patch(it.id, { text: e.target.value })} />}
        {it.type === 'whiteout' && <span className="fb-note">Removes content permanently</span>}
        <button aria-label="Duplicate" title="Duplicate (Ctrl+D)" onClick={() => dup(it.id)}>⧉</button>
        <button aria-label="Delete item" title="Delete" className="danger" onClick={() => del(it.id)}>🗑</button>
      </div>
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, total])

  const selected = items.find((i) => i.id === sel)
  const hint = groups.flatMap((g) => g.tools).find((t) => t.id === active)?.hint
  const needSig = (active === 'signature' || active === 'initials') && mode !== 'forms'
  const needImg = active === 'image'
  const pageList = useMemo(() => Array.from({ length: total }, (_, i) => i + 1), [total])
  const itemsOn = (n: number) => items.filter((i) => i.page === n)
  const pagesWithChanges = new Set(items.map((i) => i.page)).size

  return (
    <div className={`eshell mode-${mode}`} data-testid="editor">
      <div className="etop">
        <button className="ibtn" aria-label="Close editor" title="Close editor" onClick={ctx.onClose}>✕</button>
        <div className="etitle" title={files[0]?.name}><strong>{tool.name}</strong><span>{files[0]?.name}</span></div>
        <div className="etop-actions">
          <button className="btn ghost sm" onClick={undo} disabled={!past.length || busy}>Undo</button>
          <button className="btn ghost sm" onClick={redo} disabled={!future.length || busy}>Redo</button>
          <button className="btn primary sm" disabled={!ctx.canRun} onClick={ctx.onApply} title={ctx.reason ?? tool.action}>{busy ? 'Working…' : tool.action}</button>
        </div>
      </div>

      <div className="etools" role="toolbar" aria-label="Editor tools">
        <button className="rail-toggle" onClick={() => setRailOpen(!railOpen)} aria-expanded={railOpen} aria-label="Pages">▤ <span>Pages</span></button>
        {groups.map((g) => {
          const multi = g.tools.length > 1
          const isOn = g.tools.some((t) => t.id === active)
          return (
            <div key={g.id} className="egroup">
              <button className={`etool ${isOn ? 'on' : ''}`} aria-pressed={isOn} aria-haspopup={multi ? 'menu' : undefined} aria-expanded={multi ? menu === g.id : undefined}
                onClick={() => (multi ? setMenu(menu === g.id ? null : g.id) : chooseTool(g.tools[0].id))}>
                <span className="ico" aria-hidden>{multi && isOn ? g.tools.find((t) => t.id === active)!.icon : g.icon}</span>
                <span className="lbl">{g.label}{multi && ' ▾'}</span>
              </button>
              {multi && menu === g.id && (
                <div className="emenu" role="menu">
                  {g.tools.map((t) => <button key={t.id} role="menuitem" onClick={() => chooseTool(t.id)}><span className="ico">{t.icon}</span>{t.label}</button>)}
                </div>
              )}
            </div>
          )
        })}
        <span className="espacer" />
        <div className="ezoom">
          <button aria-label="Zoom out" onClick={() => setZoom(Math.max(0.5, +(zoom - 0.15).toFixed(2)))}>−</button>
          <button aria-label="Fit width" title="Fit to width" onClick={() => setZoom(1)}>{Math.round(zoom * 100)}%</button>
          <button aria-label="Zoom in" onClick={() => setZoom(Math.min(3, +(zoom + 0.15).toFixed(2)))}>+</button>
        </div>
        <div className="epager"><input aria-label="Page number" type="number" min={1} max={total} value={curPage} onChange={(e) => goPage(Number(e.target.value) || 1)} /> / {total}</div>
      </div>

      {mode === 'sign' && <p className="esign-note" role="note" data-testid="sign-notice"><strong>Visual signature only.</strong> This places a drawn, typed or uploaded image on the page. It is <em>not</em> a cryptographically verified digital signature and uses no certificate.</p>}
      {(hint || needSig || needImg || err) && (
        <div className="ehint" role="status">
          {err ? <span className="err">{err}</span> : needSig && pending === null ? 'Create a signature first.' : needImg && pending === null ? 'Choose an image first.' : needSig || needImg ? 'Click or drag on the page to place it.' : hint}
          {needSig && <button className="linkbtn" onClick={() => setPad(active as 'signature' | 'initials')}>{sigs.some((s) => s.kind === active) ? 'Create new' : 'Create'}</button>}
          {needSig && sigs.filter((s) => s.kind === active).map((s) => <button key={s.idx} className={`sigthumb ${pending === s.idx ? 'on' : ''}`} aria-label="Use saved signature" onClick={() => setPending(s.idx)}><img src={s.url} alt="" /></button>)}
          {needImg && <button className="linkbtn" onClick={() => fileIn.current?.click()}>Choose image</button>}
        </div>
      )}
      <input ref={fileIn} type="file" hidden accept="image/png,image/jpeg" onChange={(e) => { const f = e.target.files?.[0]; if (f) onImagePicked(f, 'image'); e.target.value = '' }} />

      <div className="ebody">
        <aside className={`erail ${railOpen ? 'open' : ''}`} aria-label="Page thumbnails">
          <ol>
            {pageList.map((n) => {
              const t = info?.thumbs.find((x) => x.n === n)
              return (
                <li key={n}>
                  <button className={`rthumb ${curPage === n ? 'on' : ''}`} aria-label={`Go to page ${n}`} aria-current={curPage === n} onClick={() => { goPage(n); setRailOpen(false) }}>
                    {t ? <img src={t.thumb} alt="" style={{ aspectRatio: `${t.w} / ${t.h}` }} /> : <span className="rph">{n}</span>}
                    <span className="rn">{n}</span>
                    {itemsOn(n).length > 0 && <span className="rbadge" aria-label={`${itemsOn(n).length} changes`}>{itemsOn(n).length}</span>}
                  </button>
                </li>
              )
            })}
          </ol>
        </aside>
        {railOpen && <div className="rail-scrim" onClick={() => setRailOpen(false)} />}

        <div className="escroll" ref={scroller} onPointerDown={() => setMenu(null)} data-testid="editor-scroll">
          <div className="epages">
            {pageList.map((n) => {
              const d = dims[n] ?? { w: 595, h: 842 }
              return (
                <PageView key={n} page={n} W={d.w} H={d.h} dispW={dispW} items={itemsOn(n)} draft={draft?.page === n ? draft : null}
                  selId={sel} editingId={editing} tool={active} mode={mode} src={srcs[n]?.url ?? null} lines={lines[n] ?? null} imgs={imgs}
                  hostRef={hostRef} floating={floating} {...(stable as unknown as Omit<React.ComponentProps<typeof PageView>, 'page' | 'W' | 'H' | 'dispW' | 'items' | 'draft' | 'selId' | 'editingId' | 'tool' | 'mode' | 'src' | 'lines' | 'imgs' | 'hostRef' | 'floating'>)} />
              )
            })}
          </div>
        </div>

        {mode === 'forms' && selected && (
          <aside className="eprops" aria-label="Field properties">
            <FormProps it={selected} total={total} patch={(p) => patch(selected.id, p)} onDelete={() => del(selected.id)} onDup={() => dup(selected.id)} />
          </aside>
        )}
      </div>

      <div className="estatus">
        <span>{items.length} change{items.length === 1 ? '' : 's'}{items.length ? ` on ${pagesWithChanges} page${pagesWithChanges === 1 ? '' : 's'}` : ''}</span>
        <span className={problem && items.length ? 'bad' : 'ok'} role="status" data-testid="editor-status">{problem && items.length ? problem : items.length ? 'Ready to apply' : 'Nothing changed yet'}</span>
      </div>

      {pad && (
        <div className="modal" role="dialog" aria-modal="true" aria-label={pad === 'initials' ? 'Create initials' : 'Create signature'} onPointerDown={(e) => e.target === e.currentTarget && setPad(null)}>
          <div className="modal-card">
            <div className="row between"><h2>{pad === 'initials' ? 'Create initials' : 'Create signature'}</h2><button className="ibtn" aria-label="Close" onClick={() => setPad(null)}>✕</button></div>
            <SignaturePad onDone={(f) => onImagePicked(f, pad)} />
          </div>
        </div>
      )}
      {busy && (
        <div className="modal" role="alertdialog" aria-label="Processing">
          <div className="modal-card"><h2>Applying your changes…</h2><ProcessingProgress phase={ctx.phase} progress={ctx.progress} /><button className="btn ghost" onClick={ctx.onCancel}>Cancel</button></div>
        </div>
      )}
      {ctx.message && !busy && <div className="etoast" role="alert">{ctx.message}</div>}
    </div>
  )
}

function FormProps({ it, total, patch, onDelete, onDup }: { it: Item; total: number; patch: (p: Partial<Item>) => void; onDelete: () => void; onDup: () => void }) {
  void total
  return (
    <div className="propsbody">
      <h3>{it.type} field</h3>
      <label className="field"><span>{it.type === 'radio' ? 'Group name *' : 'Field name *'}</span><input value={it.name ?? ''} onChange={(e) => patch({ name: e.target.value })} /></label>
      <label className="field"><span>Tooltip</span><input value={it.tooltip ?? ''} onChange={(e) => patch({ tooltip: e.target.value })} /></label>
      <label className="inline"><input type="checkbox" checked={!!it.required} onChange={(e) => patch({ required: e.target.checked })} /> Required</label>
      <label className="inline"><input type="checkbox" checked={!!it.readonly} onChange={(e) => patch({ readonly: e.target.checked })} /> Read-only</label>
      {it.type === 'text' && <><label className="inline"><input type="checkbox" checked={!!it.multiline} onChange={(e) => patch({ multiline: e.target.checked })} /> Multi-line</label>
        <label className="field"><span>Max length</span><input type="number" min={1} value={it.max_length ?? ''} onChange={(e) => patch({ max_length: Number(e.target.value) || undefined })} /></label></>}
      {it.type === 'checkbox' && <label className="inline"><input type="checkbox" checked={!!it.checked} onChange={(e) => patch({ checked: e.target.checked })} /> Checked by default</label>}
      {it.type === 'date' && <label className="field"><span>Date format</span><select value={it.date_format} onChange={(e) => patch({ date_format: e.target.value })}>{['mm/dd/yyyy', 'dd/mm/yyyy', 'yyyy-mm-dd', 'dd mmm yyyy'].map((f) => <option key={f}>{f}</option>)}</select></label>}
      {(it.type === 'dropdown' || it.type === 'listbox') && <label className="field"><span>Options (one per line) *</span><textarea rows={4} value={it.options ?? ''} onChange={(e) => patch({ options: e.target.value })} /></label>}
      <div className="row gap"><button className="btn ghost sm" onClick={onDup}>Duplicate</button><button className="btn ghost sm danger" onClick={onDelete}>Delete item</button></div>
    </div>
  )
}
void FORM_RECT; void DRAW_RECT; void COLORS; void bbox
