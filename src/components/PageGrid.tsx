import type { ReactNode } from 'react'
import type { Thumb } from '../api'

/** Reusable thumbnail grid. Selection is controlled by the parent. */
export default function PageGrid({ thumbs, selected, onToggle, className = '', extra, hasMore, onMore, label }: {
  thumbs: Thumb[]; selected?: Set<number>; onToggle?: (n: number) => void; className?: string
  extra?: (t: Thumb) => ReactNode; hasMore?: boolean; onMore?: () => void; label?: string
}) {
  return (
    <>
      <ul className={`pgrid ${className}`} aria-label={label ?? 'Pages'}>
        {thumbs.map((t) => {
          const on = selected?.has(t.n)
          return (
            <li key={t.n} className={`pg ${on ? 'sel' : ''}`}>
              <button type="button" className="pgbtn" aria-pressed={onToggle ? !!on : undefined} aria-label={`Page ${t.n}${on ? ', selected' : ''}`} disabled={!onToggle} onClick={() => onToggle?.(t.n)}>
                <img src={t.thumb} alt="" draggable={false} style={{ aspectRatio: `${t.w} / ${t.h}` }} />
                <span className="pgn">{t.n}</span>
                {on && <span className="tick" aria-hidden>✓</span>}
              </button>
              {extra?.(t)}
            </li>
          )
        })}
      </ul>
      {hasMore && <div className="center"><button className="btn ghost" onClick={onMore}>Load more pages</button></div>}
    </>
  )
}
