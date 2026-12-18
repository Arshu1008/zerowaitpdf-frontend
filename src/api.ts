/** Backend origin. Empty in dev (Vite proxies /api); set VITE_API_BASE in production. */
export const API_BASE = ((import.meta.env.VITE_API_BASE as string | undefined) ?? '').trim().replace(/\/+$/, '')
export const apiUrl = (path: string) => `${API_BASE}${path}`

export type Output = {
  index: number
  filename: string
  size: number
  mimetype: string
  meta: Record<string, unknown>
  url: string
  preview_url: string
}

export type JobView = {
  id: string
  tool: string
  status: 'queued' | 'processing' | 'finalizing' | 'completed' | 'failed' | 'cancelled'
  progress: number
  error: string | null
  input_size?: number
  result?: { filename: string; size: number; mimetype: string; files: number; download_url: string; outputs: Output[]; warnings: string[] }
}

export type Uploaded = { id: string; name: string; size: number; kind: string; pages: number | null; encrypted: boolean }
export type Thumb = { n: number; w: number; h: number; rotation: number; thumb: string }
export type PagesInfo = {
  pages: number
  thumbs: Thumb[]
  has_more: boolean
  outline: { level: number; title: string; page: number }[]
  metadata: Record<string, string>
  form_fields: number
  annotations: number
}
export type TextLine = { bbox: [number, number, number, number]; text: string; size: number; color: string; font: string }

async function readError(res: Response): Promise<string> {
  try {
    const body = await res.json()
    return body?.error?.message ?? body?.detail?.[0]?.msg ?? `Request failed (${res.status}).`
  } catch {
    return `Request failed (${res.status}).`
  }
}

function xhrJson<T>(method: string, url: string, body: FormData | null, onUpload?: (pct: number) => void) {
  const xhr = new XMLHttpRequest()
  const promise = new Promise<T>((resolve, reject) => {
    xhr.open(method, apiUrl(url))
    if (onUpload) xhr.upload.onprogress = (e) => e.lengthComputable && onUpload(Math.round((e.loaded / e.total) * 100))
    xhr.onload = () => {
      try {
        const data = xhr.responseText ? JSON.parse(xhr.responseText) : {}
        if (xhr.status >= 200 && xhr.status < 300) resolve(data as T)
        else reject(new Error(data?.error?.message ?? data?.detail?.[0]?.msg ?? `Request failed (${xhr.status}).`))
      } catch {
        reject(new Error(`Unexpected server response (${xhr.status}).`))
      }
    }
    xhr.onerror = () => reject(new Error('Could not reach the server. Check your connection and try again.'))
    xhr.onabort = () => reject(new Error('Cancelled.'))
    xhr.send(body)
  })
  return { promise, abort: () => xhr.abort() }
}

/** Upload one file once, with real byte-level progress. Jobs then reference the returned id. */
export const uploadFile = (file: File, onProgress: (pct: number) => void) => {
  const fd = new FormData()
  fd.append('file', file)
  return xhrJson<Uploaded>('POST', '/api/v1/files/upload', fd, onProgress)
}

export async function removeUpload(id: string) {
  try { await fetch(apiUrl(`/api/v1/files/${id}`), { method: 'DELETE' }) } catch { /* best effort */ }
}

export async function health(): Promise<{ url_conversion: boolean }> {
  try {
    const res = await fetch(apiUrl('/api/v1/health'))
    return res.ok ? res.json() : { url_conversion: false }
  } catch {
    return { url_conversion: false }
  }
}

export async function pagesInfo(id: string, password = '', start = 0, count = 120, width = 180): Promise<PagesInfo> {
  const fd = new FormData()
  fd.append('password', password)
  fd.append('start', String(start))
  fd.append('count', String(count))
  fd.append('width', String(width))
  const res = await fetch(apiUrl(`/api/v1/files/${id}/pages`), { method: 'POST', body: fd })
  if (!res.ok) throw new Error(await readError(res))
  return res.json()
}

export const renderUrl = (id: string, page: number, width = 900) => apiUrl(`/api/v1/files/${id}/render?page=${page}&width=${width}`)

/** Page images need the password header for protected files, so fetch as a blob URL. */
export async function renderBlob(id: string, page: number, width: number, password = ''): Promise<string> {
  const res = await fetch(renderUrl(id, page, width), { headers: password ? { 'X-PDF-Password': password } : {} })
  if (!res.ok) throw new Error(await readError(res))
  return URL.createObjectURL(await res.blob())
}

export async function textBlocks(id: string, page: number, password = ''): Promise<{ width: number; height: number; lines: TextLine[] }> {
  const res = await fetch(apiUrl(`/api/v1/files/${id}/textblocks?page=${page}`), { headers: password ? { 'X-PDF-Password': password } : {} })
  if (!res.ok) throw new Error(await readError(res))
  return res.json()
}

export async function searchPages(id: string, options: Record<string, unknown>): Promise<{ pages: number[]; total: number }> {
  const fd = new FormData()
  fd.append('options', JSON.stringify(options))
  const res = await fetch(apiUrl(`/api/v1/files/${id}/search`), { method: 'POST', body: fd })
  if (!res.ok) throw new Error(await readError(res))
  return res.json()
}

export async function previewTool(tool: string, fileId: string, imageIds: string[], options: Record<string, unknown>, page = 1, signal?: AbortSignal): Promise<string> {
  const fd = new FormData()
  fd.append('file_id', fileId)
  fd.append('image_ids', JSON.stringify(imageIds))
  fd.append('options', JSON.stringify(options))
  fd.append('page', String(page))
  const res = await fetch(apiUrl(`/api/v1/preview/${tool}`), { method: 'POST', body: fd, signal })
  if (!res.ok) throw new Error(await readError(res))
  return URL.createObjectURL(await res.blob())
}

export async function startJob(tool: string, fileIds: string[], imageIds: string[], options: Record<string, unknown>): Promise<JobView> {
  const fd = new FormData()
  fd.append('file_ids', JSON.stringify(fileIds))
  fd.append('image_ids', JSON.stringify(imageIds))
  fd.append('options', JSON.stringify(options))
  const res = await fetch(apiUrl(`/api/v1/pdf/${tool}`), { method: 'POST', body: fd })
  if (!res.ok) throw new Error(await readError(res))
  return res.json()
}

export async function getJob(id: string): Promise<JobView> {
  const res = await fetch(apiUrl(`/api/v1/jobs/${id}/status`))
  if (!res.ok) throw new Error(await readError(res))
  return res.json()
}

export async function cancelJob(id: string) {
  await fetch(apiUrl(`/api/v1/jobs/${id}/cancel`), { method: 'POST' })
}

export async function deleteJob(id: string) {
  await fetch(apiUrl(`/api/v1/jobs/${id}`), { method: 'DELETE' })
}

export async function fetchText(url: string): Promise<string> {
  const res = await fetch(apiUrl(url))
  if (!res.ok) throw new Error(await readError(res))
  return res.text()
}
