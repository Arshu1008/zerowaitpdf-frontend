import { useEffect, useState } from 'react'
import { apiUrl, fetchText, type JobView, type Output } from '../api'
import type { Tool } from '../tools'
import { fmtSize } from './Uploader'

const label = (m: string) => (m === 'application/zip' ? 'ZIP' : m.startsWith('image') ? 'image' : m === 'application/pdf' ? 'PDF' : m.startsWith('text') ? 'text file' : 'file')

function TextOutput({ out }: { out: Output }) {
  const [text, setText] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  useEffect(() => { fetchText(out.url).then(setText, () => setText(null)) }, [out.url])
  if (text === null) return null
  return (
    <div className="textout">
      <div className="row gap between">
        <strong>Extracted text</strong>
        <button className="btn ghost" onClick={async () => { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1500) }}>{copied ? 'Copied ✓' : 'Copy to clipboard'}</button>
      </div>
      <pre tabIndex={0}>{text.length > 20000 ? `${text.slice(0, 20000)}\n\n… (preview truncated, download the file for the full text)` : text}</pre>
    </div>
  )
}

export default function ResultPanel({ tool, job, onAgain, onDelete }: { tool: Tool; job: JobView; onAgain: () => void; onDelete: () => void }) {
  const r = job.result!
  const outs = r.outputs
  const multi = outs.length > 1
  const first = outs[0]
  const ratio = job.input_size && !multi ? Math.round((1 - r.size / job.input_size) * 100) : null
  const images = outs.filter((o) => o.mimetype.startsWith('image/'))
  const notes = [...new Set(outs.map((o) => o.meta?.note).filter((n): n is string => typeof n === 'string'))]
  const meta = first?.meta ?? {}
  const facts = Object.entries(meta).filter(([k, v]) => !['note', 'warning'].includes(k) && ['string', 'number'].includes(typeof v))
  return (
    <section className="panel done" aria-live="polite">
      <div className="check" aria-hidden>✓</div>
      <h2>Your file{multi ? 's are' : ' is'} ready</h2>
      <p className="muted">
        {multi ? `${outs.length} files · ${fmtSize(r.size)} as ZIP` : `${first.filename} · ${fmtSize(r.size)}`}
        {tool.slug === 'compress' && ratio !== null && job.input_size ? ` · was ${fmtSize(job.input_size)}` : ''}
      </p>
      {tool.slug === 'compress' && ratio !== null && (
        <p className={ratio > 0 ? 'ok-note' : 'muted'} data-testid="compress-ratio">
          {ratio > 0 ? `Reduced by ${ratio}% (${fmtSize(job.input_size!)} → ${fmtSize(r.size)})` : 'This file is already well optimized, so the size did not change.'}
        </p>
      )}
      {r.warnings.map((w) => <p key={w} className="warn" role="note">⚠ {w}</p>)}
      {notes.map((n) => <p key={n} className="note" role="note">ℹ {n}</p>)}
      {facts.length > 0 && !multi && <p className="fineprint">{facts.map(([k, v]) => `${k.replace(/_/g, ' ')}: ${String(v)}`).join(' · ')}</p>}

      <div className="row center wrap gap">
        <a className="btn primary lg" href={apiUrl(multi ? r.download_url : first.url)} download={multi ? r.filename : first.filename}>
          Download {multi ? 'ZIP' : label(first.mimetype)}
        </a>
      </div>

      {!multi && first.mimetype === 'application/pdf' && <img className="result-prev" alt={`Preview of ${first.filename}`} src={apiUrl(first.preview_url)} loading="lazy" />}
      {first && first.mimetype.startsWith('text/') && !multi && <TextOutput out={first} />}
      {images.length > 0 && (
        <div className="gallery" aria-label="Extracted images">
          {images.slice(0, 60).map((o) => (
            <a key={o.index} href={apiUrl(o.url)} download={o.filename} title={`${o.filename} · ${fmtSize(o.size)}`}><img src={apiUrl(o.url)} alt={o.filename} loading="lazy" /><span>{o.filename}</span></a>
          ))}
        </div>
      )}
      {multi && (
        <ul className="outputs" aria-label="Result files">
          {outs.map((o) => (
            <li key={o.index}>
              <span title={o.filename}>{o.filename}</span><span className="muted">{fmtSize(o.size)}</span>
              <a className="btn ghost" href={apiUrl(o.url)} download={o.filename}>Download</a>
            </li>
          ))}
        </ul>
      )}
      <div className="row center gap wrap">
        <button className="btn ghost" onClick={onAgain}>Process another file</button>
        <button className="btn ghost danger" onClick={onDelete}>Delete processed file now</button>
      </div>
      <p className="fineprint">Files are removed automatically after one hour.</p>
    </section>
  )
}
