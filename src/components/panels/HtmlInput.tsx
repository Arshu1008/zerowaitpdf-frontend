import { useEffect } from 'react'
import type { PanelCtx } from './types'

export type HtmlMode = 'upload' | 'paste' | 'url'

/** Input-mode chooser for HTML to PDF. Upload mode is handled by the normal uploader. */
export default function HtmlInput({ values, setValues, setBlock, urlEnabled, files }: PanelCtx) {
  const mode = (values.mode ?? 'upload') as HtmlMode
  useEffect(() => {
    if (mode === 'paste' && !(values.html ?? '').trim()) setBlock('Paste some HTML.')
    else if (mode === 'url' && !/^https?:\/\//i.test((values.url ?? '').trim())) setBlock('Enter a web address starting with http:// or https://.')
    else if (mode === 'upload' && files.length === 0) setBlock('Upload an HTML file.')
    else setBlock(null)
  }, [mode, values.html, values.url, files.length, setBlock])
  const tab = (m: HtmlMode, l: string) => <button key={m} role="tab" aria-selected={mode === m} className={`chip ${mode === m ? 'on' : ''}`} onClick={() => setValues({ ...values, mode: m })}>{l}</button>
  return (
    <div className="options" data-testid="html-input">
      <div className="chips" role="tablist" aria-label="HTML source">{tab('upload', 'Upload file')}{tab('paste', 'Paste HTML')}{urlEnabled && tab('url', 'Web address')}</div>
      {!urlEnabled && <p className="fineprint">Converting web addresses is turned off on this server. Upload a file or paste HTML instead.</p>}
      {mode === 'paste' && <label className="field"><span>HTML *</span><textarea rows={10} value={values.html ?? ''} onChange={(e) => setValues({ ...values, html: e.target.value })} placeholder="<h1>Hello</h1>" /></label>}
      {mode === 'url' && <label className="field"><span>Public web address *</span><input type="url" value={values.url ?? ''} onChange={(e) => setValues({ ...values, url: e.target.value })} placeholder="https://example.com" /><small className="muted">Private, internal and localhost addresses are blocked.</small></label>}
    </div>
  )
}
