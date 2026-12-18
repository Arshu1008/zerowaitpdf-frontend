import { useMemo } from 'react'
import { alternateSequence } from '../../lib/ranges'
import type { PanelCtx } from './types'

export default function AlternatePanel({ files, infos, values }: PanelCtx) {
  const counts = infos.map((i) => i?.pages ?? 0)
  const ready = files.length >= 2 && counts.every((c) => c > 0)
  const seq = useMemo(
    () => (ready ? alternateSequence(counts, { select: values.select ?? 'all', reverse: values.reverse ?? 'none', step: Math.max(1, Number(values.step) || 1), reverse_output: values.reverse_output === 'true' }) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, counts.join(','), values.select, values.reverse, values.step, values.reverse_output],
  )
  if (!ready) return null
  const colors = ['#ef4a4a', '#2563eb', '#12805c', '#b45309', '#7c3aed', '#0e7490']
  return (
    <div className="options" data-testid="alternate-preview">
      <h2>Resulting order <span className="muted">({seq.length} pages)</span></h2>
      <ol className="seq">
        {seq.slice(0, 200).map(([f, p], i) => (
          <li key={i} style={{ borderColor: colors[(f - 1) % colors.length], color: colors[(f - 1) % colors.length] }} title={`File ${f}, page ${p}`}>
            <b>{i + 1}</b><span>F{f}·p{p}</span>
          </li>
        ))}
      </ol>
      {seq.length > 200 && <p className="fineprint">Showing the first 200 of {seq.length} pages.</p>}
      <p className="fineprint">F1 = {files[0]?.name}, F2 = {files[1]?.name}{files.length > 2 ? ', …' : ''}</p>
    </div>
  )
}
