import { useEffect, useRef } from 'react'
import type { PanelCtx } from './types'

/** Prefills the metadata fields from the document once it has been inspected. */
export default function MetadataPanel({ info, values, setValues }: PanelCtx) {
  const done = useRef(false)
  useEffect(() => {
    if (!info || done.current) return
    done.current = true
    const m = info.metadata
    const d = (s: string) => (s ? s.slice(0, 10) : '')
    setValues({ ...values, title: m.title ?? '', author: m.author ?? '', subject: m.subject ?? '', keywords: m.keywords ?? '', creator: m.creator ?? '', producer: m.producer ?? '', creation_date: d(m.creation_date), mod_date: d(m.mod_date) })
  }, [info]) // eslint-disable-line react-hooks/exhaustive-deps
  return info ? <p className="fineprint">Current document properties are loaded below. Clear a field to blank it.</p> : null
}
