export type Pt = [number, number]
export type Rect = [number, number, number, number]
export type Mode = 'editor' | 'sign' | 'forms'

export type Item = {
  id: number; type: string; page: number
  x?: number; y?: number; rect?: Rect; p1?: Pt; p2?: Pt; points?: Pt[]
  text?: string; size?: number; color?: string; font?: string; bold?: boolean; italic?: boolean
  url?: string; target_page?: number; image?: number; fill?: string; width?: number
  /** replace_text: the untouched original string, to detect "no change" */
  original?: string
  // form fields
  name?: string; tooltip?: string; required?: boolean; readonly?: boolean; multiline?: boolean; max_length?: number
  options?: string; date_format?: string; checked?: boolean
}

export const LATIN = /[^\u0000-ÿ€‘-‟•…™ŒœŠšŽžŸ–—]/
const NAME_OK = /^[A-Za-z0-9_. -]{1,60}$/

export const CHECK_PTS: Pt[] = [[0.1, 0.55], [0.38, 0.88], [0.92, 0.12]]
export const CROSS_STROKES: Pt[][] = [[[0.12, 0.12], [0.88, 0.88]], [[0.88, 0.12], [0.12, 0.88]]]

const RECT_TYPES = new Set(['image', 'signature', 'link', 'highlight', 'underline', 'strike', 'rect', 'ellipse', 'whiteout', 'check', 'cross', 'text-field', 'checkbox', 'radio', 'dropdown', 'listbox', 'date-field'])
export const isRectItem = (it: Item, mode: Mode) => !!it.rect && (mode === 'forms' || RECT_TYPES.has(it.type))
export const isFormType = (t: string) => ['text', 'checkbox', 'radio', 'dropdown', 'listbox', 'date'].includes(t)

export function bbox(it: Item): Rect {
  if (it.rect) return it.rect
  if (it.p1 && it.p2) return [Math.min(it.p1[0], it.p2[0]), Math.min(it.p1[1], it.p2[1]), Math.max(it.p1[0], it.p2[0]), Math.max(it.p1[1], it.p2[1])]
  if (it.points?.length) { const xs = it.points.map((p) => p[0]), ys = it.points.map((p) => p[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] }
  const x = it.x ?? 0, y = it.y ?? 0
  if (it.type === 'note') return [x, y, x + 18, y + 18]
  const size = it.size ?? 14
  const lines = (it.text ?? '').split('\n')
  return [x, y, x + Math.max(...lines.map((l) => l.length), 2) * size * 0.55, y + lines.length * size * 1.2]
}

export const moveItem = (it: Item, dx: number, dy: number): Item => ({
  ...it,
  ...(it.x !== undefined ? { x: it.x + dx, y: (it.y ?? 0) + dy } : {}),
  ...(it.rect ? { rect: [it.rect[0] + dx, it.rect[1] + dy, it.rect[2] + dx, it.rect[3] + dy] as Rect } : {}),
  ...(it.p1 && it.p2 ? { p1: [it.p1[0] + dx, it.p1[1] + dy] as Pt, p2: [it.p2[0] + dx, it.p2[1] + dy] as Pt } : {}),
  ...(it.points ? { points: it.points.map(([a, b]) => [a + dx, b + dy] as Pt) } : {}),
})

export type Handle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w' | 'p1' | 'p2'

/** Resize a rect item by dragging a handle to point p. Corner handles keep aspect for pictures. */
export function resizeItem(orig: Item, h: Handle, p: Pt, keepAspect: boolean, W: number, H: number): Item {
  if (h === 'p1' || h === 'p2') return { ...orig, [h]: p }
  const r = orig.rect!
  let [x0, y0, x1, y1] = r
  if (h.includes('w')) x0 = p[0]
  if (h.includes('e')) x1 = p[0]
  if (h.includes('n')) y0 = p[1]
  if (h.includes('s')) y1 = p[1]
  const MIN = 6
  if (x1 - x0 < MIN) { if (h.includes('w')) x0 = x1 - MIN; else x1 = x0 + MIN }
  if (y1 - y0 < MIN) { if (h.includes('n')) y0 = y1 - MIN; else y1 = y0 + MIN }
  if (keepAspect && h.length === 2) {
    const ratio = (r[2] - r[0]) / (r[3] - r[1])
    const w = x1 - x0, hh = y1 - y0
    if (w / hh > ratio) { const nw = hh * ratio; if (h.includes('w')) x0 = x1 - nw; else x1 = x0 + nw }
    else { const nh = w / ratio; if (h.includes('n')) y0 = y1 - nh; else y1 = y0 + nh }
  }
  x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(W, x1); y1 = Math.min(H, y1)
  return { ...orig, rect: [x0, y0, x1, y1] }
}

const r2 = (n: number) => Math.round(n * 100) / 100
const rr = (r: Rect) => r.map(r2)

/** Convert an editor item into backend payload item(s). */
export function toApi(it: Item, mode: Mode): Record<string, unknown>[] {
  const c = { type: it.type, page: it.page }
  if (mode === 'forms') {
    return [{ ...c, name: (it.name ?? '').trim(), rect: rr(it.rect!), tooltip: it.tooltip || undefined, required: !!it.required, readonly: !!it.readonly, multiline: !!it.multiline,
      max_length: it.max_length || undefined, options: (it.options ?? '').split('\n').map((s) => s.trim()).filter(Boolean), date_format: it.date_format, checked: !!it.checked }]
  }
  switch (it.type) {
    case 'text': case 'date': return [{ ...c, x: r2(it.x!), y: r2(it.y!), text: it.text, size: it.size, color: it.color, font: it.font, bold: !!it.bold, italic: !!it.italic }]
    case 'note': return [{ ...c, x: r2(it.x!), y: r2(it.y!), text: it.text }]
    case 'signature': case 'image': return [{ ...c, rect: rr(it.rect!), image: it.image }]
    case 'link': return [{ ...c, rect: rr(it.rect!), ...(it.url ? { url: it.url } : { target_page: it.target_page }) }]
    case 'highlight': case 'underline': case 'strike': return [{ ...c, rect: rr(it.rect!), color: it.color }]
    case 'rect': case 'ellipse': return [{ ...c, rect: rr(it.rect!), stroke: it.color, fill: it.fill || undefined, width: it.width }]
    case 'line': case 'arrow': return [{ ...c, p1: it.p1!.map(r2), p2: it.p2!.map(r2), color: it.color, width: it.width }]
    case 'ink': return [{ ...c, points: it.points!.map((p) => p.map(r2)), color: it.color, width: it.width }]
    // Whiteout is a permanent redaction of the area (same engine as "replace text" with empty text)
    case 'whiteout': return [{ type: 'replace_text', page: it.page, rect: rr(it.rect!), text: '' }]
    case 'check': case 'cross': {
      const [x0, y0, x1, y1] = it.rect!
      const strokes = it.type === 'check' ? [CHECK_PTS] : CROSS_STROKES
      return strokes.map((s) => ({ type: 'ink', page: it.page, color: it.color, width: it.width ?? 2.5, points: s.map(([a, b]) => [r2(x0 + a * (x1 - x0)), r2(y0 + b * (y1 - y0))]) }))
    }
    case 'replace_text': return [{ ...c, rect: rr(it.rect!), text: it.text, size: it.size, color: it.color, font: it.font, bold: !!it.bold, italic: !!it.italic }]
    default: return [c]
  }
}

export function validate(items: Item[], mode: Mode, total: number): string | null {
  if (!items.length) return mode === 'forms' ? 'Add at least one form field.' : 'Add at least one change to the document.'
  const names = new Map<string, string>()
  for (const it of items) {
    if (mode === 'forms') {
      const n = (it.name ?? '').trim()
      if (!NAME_OK.test(n)) return `Field on page ${it.page}: give it a name (letters, numbers, spaces, _ - .).`
      if (names.has(n) && !(it.type === 'radio' && names.get(n) === 'radio')) return `Field name “${n}” is used more than once.`
      names.set(n, it.type)
      if ((it.type === 'dropdown' || it.type === 'listbox') && !(it.options ?? '').trim()) return `“${n}” needs at least one option.`
      continue
    }
    if (['text', 'date', 'note'].includes(it.type) && !(it.text ?? '').trim()) return 'A text item is empty. Type its text or delete it.'
    if (LATIN.test(it.text ?? '')) return 'Added text supports Latin (Western European) characters only. Remove other scripts.'
    if (it.type === 'link' && !it.url && !it.target_page) return 'Each link needs a web address or a target page.'
    if (it.type === 'link' && it.url && !/^(https?:\/\/|mailto:)/i.test(it.url)) return 'Links must start with http://, https:// or mailto:.'
    if (it.type === 'link' && it.target_page && (it.target_page < 1 || it.target_page > total)) return `Link target page must be between 1 and ${total}.`
  }
  return null
}

export const FONT_CSS: Record<string, string> = { helvetica: 'Helvetica, Arial, sans-serif', times: '"Times New Roman", Times, serif', courier: '"Courier New", Courier, monospace' }
export const mapFont = (name: string) => (/times|serif/i.test(name) ? 'times' : /courier|mono/i.test(name) ? 'courier' : 'helvetica')
