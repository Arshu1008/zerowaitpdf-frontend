import type { PagesInfo, Uploaded } from '../../api'
import type { Tool } from '../../tools'

export type PanelCtx = {
  tool: Tool
  files: Uploaded[]
  password: string
  values: Record<string, string>
  setValues: (v: Record<string, string>) => void
  info: PagesInfo | null
  infos: (PagesInfo | null)[]
  loadMore: () => void
  setExtra: (e: Record<string, unknown>) => void
  /** Set a reason that disables the run button, or null to allow running. */
  setBlock: (reason: string | null) => void
  images: Uploaded[]
  addImage: (f: File) => Promise<number>
  busy: boolean
  urlEnabled: boolean
}
