/** Parse "1-3, 5, 8-" into sorted unique 1-based page numbers; returns an error string when invalid. */
export function parseRanges(text: string, total: number): { pages: number[]; error?: string } {
  const out = new Set<number>()
  const s = text.replace(/\s+/g, '')
  if (!s) return { pages: [] }
  for (const part of s.split(',')) {
    if (!part) continue
    const m = /^(\d*)-(\d*)$/.exec(part) ?? /^(\d+)$/.exec(part)
    if (!m) return { pages: [], error: `“${part}” is not a valid page or range.` }
    const single = m.length === 2
    const a = single ? Number(m[1]) : m[1] === '' ? 1 : Number(m[1])
    const b = single ? a : m[2] === '' ? total : Number(m[2])
    if (a < 1 || b < 1 || a > total || b > total) return { pages: [], error: `Pages must be between 1 and ${total}.` }
    if (a > b) return { pages: [], error: `“${part}” goes backwards.` }
    for (let p = a; p <= b; p++) out.add(p)
  }
  return { pages: [...out].sort((x, y) => x - y) }
}

export function formatRanges(pages: Iterable<number>): string {
  const list = [...new Set(pages)].sort((a, b) => a - b)
  const parts: string[] = []
  for (let i = 0; i < list.length; ) {
    let j = i
    while (j + 1 < list.length && list[j + 1] === list[j] + 1) j++
    parts.push(j > i ? `${list[i]}-${list[j]}` : `${list[i]}`)
    i = j + 1
  }
  return parts.join(', ')
}

/** Mirrors backend alternate_sequence so the UI can preview the resulting order. */
export function alternateSequence(counts: number[], o: { select: string; reverse: string; step: number; reverse_output: boolean }): [number, number][] {
  const lists = counts.map((n, f) => {
    let pages = Array.from({ length: n }, (_, i) => i + 1)
    if (o.select === 'odd') pages = pages.filter((p) => p % 2 === 1)
    if (o.select === 'even') pages = pages.filter((p) => p % 2 === 0)
    if (o.reverse === 'all' || (o.reverse === 'second' && f % 2 === 1)) pages.reverse()
    return pages.map((p) => [f + 1, p] as [number, number])
  })
  const out: [number, number][] = []
  const pos = lists.map(() => 0)
  while (lists.some((l, i) => pos[i] < l.length)) {
    lists.forEach((l, i) => {
      for (let k = 0; k < o.step && pos[i] < l.length; k++) out.push(l[pos[i]++])
    })
  }
  return o.reverse_output ? out.reverse() : out
}
