import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { cancelJob, deleteJob, getJob, health, pagesInfo, startJob, uploadFile, type JobView, type PagesInfo, type Uploaded } from '../api'
import ErrorBoundary from '../components/ErrorBoundary'
import FieldsForm, { defaultsFor, missingRequired, optionsFrom } from '../components/FieldsForm'
import LivePreview from '../components/LivePreview'
import ProcessingProgress, { type Phase } from '../components/ProcessingProgress'
import ResultPanel from '../components/ResultPanel'
import { ToolContent, useToolSeo } from '../components/ToolSeo'
import { DropZone, FileList, useUploads } from '../components/Uploader'
import AlternatePanel from '../components/panels/AlternatePanel'
import BookmarksEditor from '../components/panels/BookmarksEditor'
import CropPanel from '../components/panels/CropPanel'
import EditorWorkspace from '../components/editor/EditorWorkspace'
import HtmlInput from '../components/panels/HtmlInput'
import MetadataPanel from '../components/panels/MetadataPanel'
import OrganizePanel from '../components/panels/OrganizePanel'
import PagesPanel from '../components/panels/PagesPanel'
import { BookmarkSplitPanel, SplitGroupsPanel, TextSearchPanel } from '../components/panels/SplitPanels'
import type { PanelCtx } from '../components/panels/types'
import { CATEGORY_LABEL, bySlug, type Tool } from '../tools'

export default function ToolPage() {
  const { slug } = useParams()
  const tool = bySlug(slug)
  if (!tool) return <NotFound />
  return <ErrorBoundary label={tool.name}><ToolWorkspace key={tool.slug} tool={tool} /></ErrorBoundary>
}

function NotFound() {
  useEffect(() => { document.title = 'Tool not found – ZeroWaitPDF' }, [])
  return (
    <main className="container narrow center">
      <h1>Tool not found</h1>
      <p>That tool does not exist. <Link to="/#tools">Browse all tools</Link>.</p>
    </main>
  )
}

function PanelFor(props: PanelCtx) {
  switch (props.tool.ui) {
    case 'pages': return <PagesPanel {...props} />
    case 'organize': return <OrganizePanel {...props} />
    case 'alternate': return <AlternatePanel {...props} />
    case 'split-groups': return <SplitGroupsPanel {...props} />
    case 'bookmark-split': return <BookmarkSplitPanel {...props} />
    case 'text-search': return <TextSearchPanel {...props} />
    case 'crop': return <CropPanel {...props} />
    case 'bookmarks-editor': return <BookmarksEditor {...props} />
    case 'metadata': return <MetadataPanel {...props} />
    case 'html-input': return <HtmlInput {...props} />
    default: return null
  }
}

function ToolWorkspace({ tool }: { tool: Tool }) {
  useToolSeo(tool)
  const up = useUploads(tool.accepts, tool.multiple, tool.max)
  const [values, setValues] = useState<Record<string, string>>(() => ({ mode: 'upload', ...defaultsFor(tool.fields) }))
  const [extra, setExtraState] = useState<Record<string, unknown>>({})
  const [block, setBlock] = useState<string | null>(null)
  const [images, setImages] = useState<Uploaded[]>([])
  const [infos, setInfos] = useState<(PagesInfo | null)[]>([])
  const [infoErr, setInfoErr] = useState<string | null>(null)
  const [urlEnabled, setUrlEnabled] = useState(false)
  const [phase, setPhase] = useState<Phase>('idle')
  const [progress, setProgress] = useState(0)
  const [job, setJob] = useState<JobView | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const cancelled = useRef(false)
  const imageCount = useRef(0)
  const setExtra = useCallback((e: Record<string, unknown>) => setExtraState(e), [])
  const setBlockCb = useCallback((b: string | null) => setBlock(b), [])

  useEffect(() => { if (tool.ui === 'html-input') health().then((h) => setUrlEnabled(h.url_conversion)) }, [tool.ui])

  const htmlMode = tool.ui === 'html-input' ? values.mode : 'upload'
  const uploaded = up.items.filter((i) => i.status === 'uploaded' && i.up).map((i) => i.up!)
  const uploading = up.items.some((i) => i.status === 'uploading')
  const hasErr = up.items.some((i) => i.status === 'error')
  const encrypted = tool.accepts === 'pdf' && uploaded.some((u) => u.encrypted) && tool.slug !== 'unlock'
  const password = values.password ?? ''
  const busy = ['uploading', 'queued', 'processing', 'finalizing'].includes(phase)
  const needsInfo = tool.accepts === 'pdf' && (!!tool.ui && tool.ui !== 'html-input')
  const fileKey = uploaded.map((u) => u.id).join(',')

  // Thumbnails / outline / metadata for tools with an interactive panel
  useEffect(() => {
    if (!needsInfo || !uploaded.length || (encrypted && !password)) { setInfos([]); return }
    let dead = false
    const targets = tool.ui === 'alternate' ? uploaded : uploaded.slice(0, 1)
    const t = setTimeout(() => {
      Promise.all(targets.map((u) => pagesInfo(u.id, password, 0, tool.ui === 'alternate' ? 1 : 120)))
        .then((r) => { if (!dead) { setInfos(r); setInfoErr(null) } })
        .catch((e: Error) => { if (!dead) { setInfos([]); setInfoErr(e.message) } })
    }, password ? 500 : 0)
    return () => { dead = true; clearTimeout(t) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fileKey, needsInfo, password, encrypted])

  const loadMore = useCallback(() => {
    const u = uploaded[0]; const cur = infos[0]
    if (!u || !cur) return
    pagesInfo(u.id, password, cur.thumbs.length, 120).then((n) => setInfos([{ ...cur, thumbs: [...cur.thumbs, ...n.thumbs], has_more: n.has_more }]), (e: Error) => setInfoErr(e.message))
  }, [uploaded, infos, password])

  // Alternate needs page counts, which uploads already carry; use them even if thumbnails aren't loaded
  const alternateInfos = tool.ui === 'alternate' ? uploaded.map((u, i) => infos[i] ?? (u.pages ? ({ pages: u.pages } as PagesInfo) : null)) : infos

  const addImage = useCallback(async (file: File) => {
    const u = await uploadFile(file, () => {}).promise
    const idx = imageCount.current++
    setImages((cur) => [...cur, u])
    return idx
  }, [])

  const imageIds = (tool.slug === 'watermark' ? images.slice(-1) : images).map((i) => i.id)
  const missing = missingRequired(tool.fields, values)
  const wmImageMissing = tool.slug === 'watermark' && values.kind === 'image' && images.length === 0
  const enough = tool.ui === 'html-input' && htmlMode !== 'upload' ? true : uploaded.length >= tool.min
  const waitPass = encrypted && !password
  const reason = !enough ? (tool.min > 1 ? `Add at least ${tool.min} files.` : 'Add a file to continue.')
    : uploading ? 'Waiting for the upload to finish…' : hasErr ? 'Remove the file with an error.'
    : waitPass ? 'Enter the document password.' : missing.length ? `Fill in: ${missing.map((m) => m.label).join(', ')}.`
    : wmImageMissing ? 'Choose a watermark image.' : block
  const canRun = !reason && ['idle', 'failed'].includes(phase)

  const buildOptions = useCallback(() => {
    const o: Record<string, unknown> = { ...optionsFrom(tool.fields, values), ...extra }
    if (tool.slug === 'edit-metadata') {
      for (const f of tool.fields) if (f.type === 'text') o[f.key] = values[f.key] ?? ''
    }
    if (tool.ui === 'html-input') { if (htmlMode === 'paste') o.html = values.html; if (htmlMode === 'url') o.url = values.url }
    if (encrypted && password) o.password = password
    if (tool.slug === 'unlock') o.password = values.password
    return o
  }, [tool, values, extra, htmlMode, encrypted, password])

  const run = async () => {
    setMessage(null); setJob(null); cancelled.current = false; setPhase('queued'); setProgress(0)
    try {
      let cur = await startJob(tool.slug, htmlMode === 'upload' ? uploaded.map((u) => u.id) : [], imageIds, buildOptions())
      setJob(cur)
      while (!cancelled.current && !['completed', 'failed', 'cancelled'].includes(cur.status)) {
        setPhase(cur.status as Phase); setProgress(cur.progress)
        await new Promise((r) => setTimeout(r, 400))
        cur = await getJob(cur.id); setJob(cur)
      }
      if (cur.status === 'completed') setPhase('done')
      else if (cur.status === 'cancelled' || cancelled.current) { setPhase('idle'); setMessage('Cancelled.') }
      else { setPhase('failed'); setMessage(cur.error ?? 'Processing failed.') }
    } catch (e) {
      if (!cancelled.current) { setPhase('failed'); setMessage((e as Error).message) } else setPhase('idle')
    }
  }
  const cancel = async () => { cancelled.current = true; if (job) await cancelJob(job.id); setPhase('idle'); setMessage('Cancelled.') }
  const again = async () => { if (job) await deleteJob(job.id); up.clear(); setImages([]); imageCount.current = 0; setJob(null); setPhase('idle'); setMessage(null); setExtraState({}); setValues({ mode: 'upload', ...defaultsFor(tool.fields) }) }
  const deleteNow = async () => { if (job) await deleteJob(job.id); setJob(null); setPhase('idle'); setMessage('Your processed file was deleted from our servers.') }

  const ctx: PanelCtx = {
    tool, files: uploaded, password, values, setValues, info: infos[0] ?? null, infos: alternateInfos, loadMore, setExtra, setBlock: setBlockCb,
    images, addImage, busy, urlEnabled,
  }
  const previewOpts = useMemo(() => buildOptions(), [buildOptions])
  const showPreview = !!tool.preview && uploaded.length > 0 && !waitPass && !missing.length && !wmImageMissing && !block
  const showUploader = tool.ui === 'html-input' ? htmlMode === 'upload' : true
  const hideFields = tool.ui === 'html-input' ? [] : tool.ui === 'pages' || tool.ui === 'split-groups' ? [] : []
  const fieldList = tool.ui === 'metadata' && !infos[0] ? [] : tool.fields

  const isEditor = tool.ui === 'editor' || tool.ui === 'sign' || tool.ui === 'forms'
  const clearAll = () => { up.clear(); setImages([]); imageCount.current = 0; setMessage(null); setPhase('idle'); setJob(null); setExtraState({}) }
  const hasWork = up.items.length > 0 || tool.ui === 'html-input'
  const inEditor = isEditor && uploaded.length > 0 && !waitPass && phase !== 'done'

  useEffect(() => {
    document.body.classList.toggle('editor-open', inEditor)
    return () => document.body.classList.remove('editor-open')
  }, [inEditor])

  if (inEditor) {
    return (
      <>
        <EditorWorkspace {...ctx} onApply={run} canRun={canRun} reason={reason} phase={phase} progress={progress} message={message} onCancel={cancel} onClose={clearAll} />
      </>
    )
  }

  const actions = (
    <>
      {busy && (phase === 'uploading' ? <ProcessingProgress phase={phase} progress={0} /> : <ProcessingProgress phase={phase} progress={progress} />)}
      {message && <p className={phase === 'failed' ? 'err block' : 'muted'} role="alert">{message}</p>}
      <div className="row end gap">
        {busy ? <button className="btn ghost" onClick={cancel}>Cancel</button> : up.items.length > 0 ? <button className="btn ghost" onClick={clearAll}>Clear</button> : null}
        <button className="btn primary lg" disabled={!canRun} onClick={run}>{busy ? 'Working…' : tool.action}</button>
      </div>
      {reason && !busy && uploaded.length + (tool.ui === 'html-input' ? 1 : 0) > 0 && <p className="fineprint right" data-testid="run-reason">{reason}</p>}
    </>
  )

  return (
    <main className="container tool-page">
      <nav className="crumbs" aria-label="Breadcrumb"><Link to="/">Home</Link> / <Link to={`/#${tool.category}`}>{CATEGORY_LABEL[tool.category]}</Link> / <span aria-current="page">{tool.name}</span></nav>
      <div className={hasWork || phase === 'done' ? 'tool-head compact' : 'tool-head'}>
        <h1>{tool.name}</h1>
        <p className="lead">{tool.description}</p>
      </div>

      {phase === 'done' && job?.result ? (
        <div className="narrow-col"><section className="panel"><ResultPanel tool={tool} job={job} onAgain={again} onDelete={deleteNow} /></section></div>
      ) : !hasWork ? (
        <section className="panel hero-drop">
          {showUploader && <DropZone tool={tool} onFiles={up.add} />}
        </section>
      ) : (
        <div className="ws">
          <section className="ws-main panel">
            {tool.ui === 'html-input' && <HtmlInput {...ctx} />}
            {showUploader && (up.items.length === 0
              ? <DropZone tool={tool} onFiles={up.add} />
              : <FileList tool={tool} items={up.items} busy={busy} onRemove={up.remove} onMove={up.move} onAdd={up.add} />)}
            {infoErr && <p className="err block" role="alert">{infoErr}</p>}
            {uploaded.length > 0 && !waitPass && tool.ui !== 'html-input' && <PanelFor {...ctx} />}
          </section>
          <aside className="ws-side panel" aria-label="Options">
            <h2 className="ws-title">{tool.name} options</h2>
            {encrypted && (
              <label className="field"><span>Document password *</span>
                <input type="password" autoComplete="off" value={password} disabled={busy} onChange={(e) => setValues({ ...values, password: e.target.value })} />
                <small className="muted">Needed to read the protected file you selected.</small></label>
            )}
            {(uploaded.length > 0 || tool.ui === 'html-input') && !waitPass && (
              <>
                {tool.slug === 'watermark' && values.kind === 'image' && <WatermarkImage images={images} onPick={addImage} />}
                <FieldsForm fields={fieldList} hide={hideFields} values={values} onChange={setValues} disabled={busy} />
                {showPreview && <LivePreview tool={tool.slug} fileId={uploaded[0].id} imageIds={imageIds} options={previewOpts} page={1} password={encrypted ? password : undefined} />}
              </>
            )}
            <div className="ws-actions">{actions}</div>
          </aside>
        </div>
      )}
      <ToolContent tool={tool} />
    </main>
  )
}

function WatermarkImage({ images, onPick }: { images: Uploaded[]; onPick: (f: File) => Promise<number> }) {
  const [err, setErr] = useState<string | null>(null)
  return (
    <label className="field"><span>Watermark image *</span>
      <input type="file" accept="image/png,image/jpeg" onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; try { setErr(null); await onPick(f) } catch (x) { setErr((x as Error).message) } }} />
      {images.length > 0 && <small className="muted">Using {images[images.length - 1].name}</small>}
      {err && <small className="err">{err}</small>}
    </label>
  )
}
