/**
 * Central tool registry. Home cards, filters, search, header menus, footer, related tools, breadcrumbs, FAQ,
 * how-to steps, SEO tags and the generated sitemap are all derived from this single list.
 * (Keep this file free of imports so scripts/gen-sitemap.mjs can load it directly.)
 */
export type Category = 'merge-organize' | 'split' | 'edit-sign' | 'compress' | 'security' | 'from-pdf' | 'to-pdf' | 'other'

export type Field = {
  key: string
  label: string
  type: 'text' | 'number' | 'select' | 'password' | 'checkbox' | 'textarea' | 'color' | 'date'
  placeholder?: string
  options?: { value: string; label: string }[]
  default?: string
  required?: boolean
  help?: string
  min?: number
  max?: number
  /** only show when another field has this value */
  showIf?: { key: string; value: string }
}

/** Tool-specific interactive panel rendered between upload and options. */
export type UiKind =
  | 'pages' | 'organize' | 'alternate' | 'bookmark-split' | 'text-search' | 'crop' | 'bookmarks-editor'
  | 'editor' | 'sign' | 'forms' | 'html-input' | 'metadata' | 'split-groups'

export type Tool = {
  slug: string
  name: string
  category: Category
  icon: string
  blurb: string
  description: string
  accepts: 'pdf' | 'image' | 'word' | 'html'
  formats: string
  multiple: boolean
  min: number
  max: number
  action: string
  keywords: string[]
  fields: Field[]
  ui?: UiKind
  /** server supports "preview before saving" for this tool */
  preview?: boolean
  /** accepts an optional extra image (watermark / signature) */
  image?: boolean
  how: string
  faq: [string, string][]
  related?: string[]
  /** true when this tool did not exist before the expansion (used by the test report only) */
  isNew?: boolean
}

export const CATEGORY_LABEL: Record<Category, string> = {
  'merge-organize': 'Merge & Organize',
  split: 'Split PDF',
  'edit-sign': 'Edit & Sign',
  compress: 'Compress PDF',
  security: 'Security',
  'from-pdf': 'Convert from PDF',
  'to-pdf': 'Convert to PDF',
  other: 'Other Tools',
}
export const CATEGORIES = Object.keys(CATEGORY_LABEL) as Category[]

const POS9 = ['top-left', 'top-center', 'top-right', 'middle-left', 'center', 'middle-right', 'bottom-left', 'bottom-center', 'bottom-right']
const posOpts = (extra: string[] = []): [string, string][] => [...POS9, ...extra].map((v) => [v, v.replace('-', ' ')])
const sel = (key: string, label: string, options: [string, string][], def?: string, extra: Partial<Field> = {}): Field => ({
  key, label, type: 'select', default: def ?? options[0][0], options: options.map(([value, l]) => ({ value, label: l })), ...extra,
})
const num = (key: string, label: string, def: string, extra: Partial<Field> = {}): Field => ({ key, label, type: 'number', default: def, ...extra })
const txt = (key: string, label: string, extra: Partial<Field> = {}): Field => ({ key, label, type: 'text', ...extra })
const chk = (key: string, label: string, def = '', extra: Partial<Field> = {}): Field => ({ key, label, type: 'checkbox', default: def, ...extra })
const pagesField = (label: string, help?: string, required = true): Field => txt('pages', label, { placeholder: 'e.g. 1-3, 5, 8-', required, help })
const DPI = sel('dpi', 'Resolution', [['100', '100 DPI (small)'], ['150', '150 DPI'], ['300', '300 DPI (print)']], '150')
const STAMP_STYLE: Field[] = [
  sel('font', 'Font', [['helvetica', 'Helvetica'], ['times', 'Times'], ['courier', 'Courier']]),
  num('font_size', 'Font size', '11', { min: 4, max: 72 }),
  { key: 'color', label: 'Color', type: 'color', default: '#333333' },
  num('margin', 'Margin (pt)', '24', { min: 0, max: 200 }),
]

const base = { accepts: 'pdf', formats: 'PDF', multiple: false, min: 1, max: 1, keywords: [], fields: [] } as const

function def(t: Partial<Tool> & Pick<Tool, 'slug' | 'name' | 'category' | 'icon' | 'blurb' | 'description' | 'action' | 'how' | 'faq'>): Tool {
  return { ...base, keywords: [], fields: [], ...t } as Tool
}

export const TOOLS: Tool[] = [
  // ───────────────────────── Merge & Organize
  def({
    slug: 'merge', name: 'Merge PDF', category: 'merge-organize', icon: '⧉', multiple: true, min: 2, max: 20, action: 'Merge PDF',
    blurb: 'Combine several PDFs into one, in the order you choose.',
    description: 'Merge PDF files online into a single document. Add your files, drag to set the order, and download one combined PDF.',
    keywords: ['combine', 'join', 'append', 'concatenate'], related: ['alternate-mix', 'organize', 'split'],
    how: 'Add two or more PDFs and drag them into the order you want.',
    faq: [['Is the order preserved?', 'Yes. Files are merged top to bottom exactly as listed; drag or use the arrows to change the order.']],
  }),
  def({
    slug: 'alternate-mix', name: 'Alternate & Mix PDF', category: 'merge-organize', icon: '⇋', multiple: true, min: 2, max: 10, action: 'Mix PDFs', ui: 'alternate', isNew: true,
    blurb: 'Interleave pages from several PDFs, e.g. front sides and back sides of a scan.',
    description: 'Alternate and mix pages from two or more PDFs. Take every page, only odd or even pages, reverse the second document, or take several pages at a time. Ideal for combining single-sided scans.',
    keywords: ['interleave', 'collate', 'duplex', 'odd even', 'double-sided', 'scan'], related: ['merge', 'organize', 'rotate'],
    fields: [
      sel('select', 'Pages to take', [['all', 'All pages'], ['odd', 'Odd pages only'], ['even', 'Even pages only']]),
      sel('reverse', 'Reverse order', [['none', 'Keep order'], ['second', 'Reverse the second document'], ['all', 'Reverse every document']], 'none', { help: 'For back sides scanned in reverse, reverse the second document.' }),
      num('step', 'Pages per turn', '1', { min: 1, max: 50, help: 'Take this many pages from each file before moving to the next.' }),
      chk('reverse_output', 'Reverse the final result'),
    ],
    how: 'Add two or more PDFs, choose how pages are taken, and check the preview of the resulting sequence.',
    faq: [['How do I combine front and back scans?', 'Add the fronts file first, the backs file second, and choose “Reverse the second document” if the backs were scanned last page first.']],
  }),
  def({
    slug: 'organize', name: 'Organize PDF', category: 'merge-organize', icon: '☷', ui: 'organize', action: 'Save organized PDF',
    blurb: 'Reorder, rotate, duplicate and delete pages visually.',
    description: 'Organize the pages of a PDF on a thumbnail grid. Drag pages to reorder them, rotate, duplicate or delete pages, then save the new PDF.',
    keywords: ['reorder', 'rearrange', 'sort', 'arrange', 'thumbnails', 'duplicate'], related: ['rotate', 'delete-pages', 'extract-pages'],
    how: 'Drag thumbnails to reorder. Use the buttons on a page to rotate, duplicate or delete it, then save.',
    faq: [['Can I undo a change?', 'Yes. Undo and redo are available until you save, and Reset restores the original page order.']],
  }),
  def({
    slug: 'rotate', name: 'Rotate PDF', category: 'merge-organize', icon: '⟳', preview: true, ui: 'pages', action: 'Rotate PDF',
    blurb: 'Rotate all pages or only the ones you pick.',
    description: 'Rotate pages of a PDF by 90, 180 or 270 degrees. Select pages on the thumbnails, or leave the selection empty to rotate every page.',
    keywords: ['turn', 'orientation', 'landscape', 'portrait'], related: ['flip', 'organize', 'crop'],
    fields: [sel('angle', 'Rotation', [['90', '90° clockwise'], ['180', '180°'], ['270', '90° counter-clockwise']]), pagesField('Pages (optional)', 'Leave empty to rotate all pages.', false)],
    how: 'Pick the angle. Select pages on the thumbnails, or leave them unselected to rotate everything.',
    faq: [['Does rotating lose quality?', 'No. Only the page rotation flag changes; content is not re-encoded.']],
  }),
  // ───────────────────────── Split
  def({
    slug: 'extract-pages', name: 'Extract Pages', category: 'split', icon: '⇱', ui: 'pages', isNew: true, action: 'Extract pages',
    blurb: 'Pull selected pages out into a new PDF, or into separate files.',
    description: 'Extract the pages you need into one new PDF, one file per range, or one file per page. The original is never changed.',
    keywords: ['select', 'pick', 'take out', 'pages'], related: ['split', 'delete-pages', 'organize'],
    fields: [pagesField('Pages to extract'), sel('mode', 'Output', [['single', 'One PDF with all selected pages'], ['separate', 'One PDF per range'], ['each', 'One PDF per page']])],
    how: 'Select pages on the thumbnails (or type ranges like 1-3, 7) and choose how to package them.',
    faq: [['Can I get each page as its own file?', 'Yes. Choose “One PDF per page”; multiple files are delivered as a ZIP.']],
  }),
  def({
    slug: 'split', name: 'Split PDF by Pages', category: 'split', icon: '✂', ui: 'split-groups', action: 'Split PDF',
    blurb: 'Separate a PDF into single pages, ranges, or fixed-size groups.',
    description: 'Split a PDF into separate files: one per page, after specific pages, custom ranges, or groups of N pages. Multiple results are delivered as a ZIP.',
    keywords: ['separate', 'divide', 'cut', 'break apart', 'ranges'], related: ['split-size', 'split-bookmarks', 'extract-pages'],
    fields: [
      sel('mode', 'Split mode', [['each', 'Every page as its own PDF'], ['after', 'Split after specific pages'], ['ranges', 'Custom ranges'], ['groups', 'Groups of N pages']]),
      txt('after', 'Split after pages', { placeholder: 'e.g. 3, 6, 10', required: true, showIf: { key: 'mode', value: 'after' }, help: 'A new file starts after each listed page.' }),
      txt('ranges', 'Ranges', { placeholder: 'e.g. 1-3, 4-6, 9', required: true, showIf: { key: 'mode', value: 'ranges' }, help: 'Each comma-separated part becomes its own PDF.' }),
      num('n', 'Pages per file', '2', { min: 1, showIf: { key: 'mode', value: 'groups' } }),
    ],
    how: 'Choose a split mode and check the list of files that will be created.',
    faq: [['Why did I receive a ZIP?', 'Splitting usually creates several PDFs, so they are packaged together as one ZIP; each file can also be downloaded separately.']],
  }),
  def({
    slug: 'split-bookmarks', name: 'Split PDF by Bookmarks', category: 'split', icon: '🔖', ui: 'bookmark-split', isNew: true, action: 'Split by bookmarks',
    blurb: 'Create one PDF per chapter using the document outline.',
    description: 'Split a PDF at its bookmarks (outline). Choose the bookmark level and get one PDF per chapter, named after the bookmark. Child bookmarks stay inside their chapter.',
    keywords: ['chapters', 'outline', 'toc', 'table of contents'], related: ['split', 'create-bookmarks', 'split-text'],
    fields: [num('level', 'Bookmark level', '1', { min: 1, max: 10, help: 'Level 1 = top-level chapters.' }), chk('include_front', 'Keep pages before the first bookmark as a separate file', 'true')],
    how: 'Upload a PDF with bookmarks, pick the level, and review the chapters that will be created.',
    faq: [['My PDF has no bookmarks', 'The tool needs an outline to split on. Add one with Create Bookmarks, or use Split by Text or Pages instead.']],
  }),
  def({
    slug: 'split-half', name: 'Split PDF in Half', category: 'split', icon: '◫', preview: true, isNew: true, action: 'Split pages in half',
    blurb: 'Cut each page into two, e.g. scanned book spreads.',
    description: 'Split every page down the middle (or at a position you choose), vertically or horizontally. Great for two-page scans.',
    keywords: ['spread', 'book', 'booklet', 'two-page'], related: ['crop', 'rotate', 'n-up'],
    fields: [
      sel('direction', 'Direction', [['auto', 'Automatic (long side)'], ['vertical', 'Vertical cut (left | right)'], ['horizontal', 'Horizontal cut (top / bottom)']]),
      num('position', 'Cut position (%)', '50', { min: 5, max: 95 }),
      sel('output', 'Output', [['single', 'One PDF, halves as separate pages'], ['separate', 'Two PDFs (first halves, second halves)']]),
    ],
    how: 'Choose direction and cut position; the preview shows the first page after splitting.',
    faq: [['Which half comes first?', 'Left (or top) first. In the single-PDF output each page becomes two consecutive pages.']],
  }),
  def({
    slug: 'split-size', name: 'Split PDF by Size', category: 'split', icon: '⚖', isNew: true, action: 'Split by size',
    blurb: 'Break a large PDF into parts below a maximum file size.',
    description: 'Split a PDF into parts that each stay under the file size you set, for email limits and uploads. Parts always break on page boundaries.',
    keywords: ['megabytes', 'email limit', 'large', 'mb'], related: ['compress', 'split', 'extract-pages'],
    fields: [num('max_mb', 'Maximum size per file (MB)', '5', { min: 0.05, max: 500 })],
    how: 'Enter the largest size you want for each part.',
    faq: [['What if one page is bigger than my limit?', 'A single page cannot be divided, so that part exceeds the limit and you will see a warning.']],
  }),
  def({
    slug: 'split-text', name: 'Split PDF by Text', category: 'split', icon: '🔎', ui: 'text-search', isNew: true, action: 'Split by text',
    blurb: 'Start a new file wherever a word or phrase appears.',
    description: 'Split a PDF wherever a text pattern appears, for example “Invoice” or “Chapter”. Choose to split before or after the matching page, and preview the matches first.',
    keywords: ['search', 'invoice', 'marker', 'find'], related: ['split', 'split-bookmarks', 'extract-pages'],
    fields: [
      txt('text', 'Text to find', { required: true, placeholder: 'e.g. Invoice No.' }),
      sel('match', 'Match', [['contains', 'Page contains text'], ['starts_with', 'Page starts with text'], ['ends_with', 'Page ends with text'], ['line', 'A line equals text']]),
      chk('case_sensitive', 'Case sensitive'),
      sel('position', 'Split', [['before', 'Before the matching page'], ['after', 'After the matching page']]),
    ],
    how: 'Type the text, choose the match rule and see which pages match before splitting.',
    faq: [['Does it work on scanned PDFs?', 'Only if the scan has a text layer. Images of text cannot be searched without OCR.']],
  }),
  // ───────────────────────── Edit & Sign
  def({
    slug: 'edit-pdf', name: 'Edit PDF', category: 'edit-sign', icon: '✎', ui: 'editor', image: true, isNew: true, action: 'Apply edits',
    blurb: 'Add text, images, links, highlights, shapes and drawings; edit existing text.',
    description: 'Edit a PDF in your browser: add text, images, links, highlights, underlines, shapes, arrows and freehand drawings, or replace existing text. Changes are written into the PDF.',
    keywords: ['text', 'annotate', 'highlight', 'draw', 'link', 'shapes', 'replace text'], related: ['fill-sign', 'watermark', 'flatten'],
    how: 'Pick a tool, click or drag on the page to add items, then apply the edits and download the PDF.',
    faq: [['Is replaced text really removed?', 'Yes. Replacing existing text redacts the original characters from the file before the new text is added.'], ['Can I use any language?', 'Added text currently supports Latin (Western European) characters. Other scripts are rejected with a clear message rather than drawn wrong.']],
  }),
  def({
    slug: 'fill-sign', name: 'Fill & Sign PDF', category: 'edit-sign', icon: '✍', ui: 'sign', image: true, isNew: true, action: 'Apply & download',
    blurb: 'Type text, add dates and place a drawn, typed or uploaded signature.',
    description: 'Fill in a PDF and add your signature: draw it, type it or upload an image. This adds a visual signature only. It is not a cryptographically verified digital signature.',
    keywords: ['sign', 'signature', 'form', 'date', 'initials'], related: ['edit-pdf', 'create-forms', 'flatten'],
    how: 'Create your signature, then click on the page to place it, along with text and dates.',
    faq: [['Is this a legally binding digital signature?', 'It places a visual signature on the page. It is not a certificate-based, cryptographically verified digital signature; whether it is acceptable depends on your situation and jurisdiction.']],
  }),
  def({
    slug: 'create-forms', name: 'Create PDF Forms', category: 'edit-sign', icon: '☑', ui: 'forms', isNew: true, action: 'Create form',
    blurb: 'Add fillable text fields, checkboxes, radio buttons, dropdowns and date fields.',
    description: 'Turn any PDF into a fillable form. Place text fields, checkboxes, radio groups, dropdowns, list boxes and date pickers, with required and read-only options.',
    keywords: ['fillable', 'acroform', 'checkbox', 'radio', 'dropdown', 'field'], related: ['fill-sign', 'flatten', 'edit-pdf'],
    how: 'Choose a field type, drag a box on the page, name it and set its properties.',
    faq: [['Can I fill the form afterwards?', 'Yes, in any PDF viewer that supports forms. Use Flatten PDF to lock the filled values in.']],
  }),
  def({
    slug: 'delete-pages', name: 'Delete PDF Pages', category: 'edit-sign', icon: '🗑', ui: 'pages', action: 'Delete pages',
    blurb: 'Remove unwanted pages from a PDF.',
    description: 'Delete specific pages from a PDF and keep the rest. Select pages on the thumbnails or type ranges.',
    keywords: ['remove', 'erase', 'trim'], related: ['extract-pages', 'organize', 'split'],
    fields: [pagesField('Pages to delete')],
    how: 'Click the pages to delete (or type ranges) and confirm.',
    faq: [['Can I delete every page?', 'No. At least one page must remain.']],
  }),
  // ───────────────────────── Compress
  def({
    slug: 'compress', name: 'Compress PDF', category: 'compress', icon: '⇲', action: 'Compress PDF',
    blurb: 'Reduce file size by optimizing images and structure.',
    description: 'Compress PDF files by downsampling and re-encoding embedded images and cleaning the file structure. If a file cannot be made smaller, you get the original back and an explanation.',
    keywords: ['reduce', 'shrink', 'optimize', 'smaller', 'size'], related: ['split-size', 'grayscale', 'extract-images'],
    fields: [
      sel('level', 'Compression', [['low', 'Low (best quality)'], ['medium', 'Medium (recommended)'], ['high', 'High (smallest file)']], 'medium'),
      num('quality', 'Image quality (10–95)', '', { min: 10, max: 95, help: 'Optional. Overrides the level.' }),
      num('max_dpi', 'Maximum image DPI', '', { min: 36, max: 600, help: 'Optional. Images above this are downsampled.' }),
      chk('strip_metadata', 'Remove document metadata'),
    ],
    how: 'Choose a level. The result page shows the real before and after size.',
    faq: [['Why did my file not get smaller?', 'Files that are mostly text or already optimized have little to gain. The tool never returns a larger file; you will get the original with a note.']],
  }),
  // ───────────────────────── Security
  def({
    slug: 'protect', name: 'Protect PDF', category: 'security', icon: '🔒', action: 'Protect PDF',
    blurb: 'Encrypt a PDF with a password and set permissions.',
    description: 'Protect a PDF with AES-256 encryption. Set a password to open the file and choose whether printing, copying, editing and annotating are allowed. We never store your password.',
    keywords: ['encrypt', 'password', 'lock', 'secure', 'permissions'], related: ['unlock', 'watermark', 'flatten'],
    fields: [
      { key: 'new_password', label: 'Password', type: 'password', required: true, help: 'At least 4 characters. We cannot recover it.' },
      { key: 'confirm_password', label: 'Confirm password', type: 'password', required: true },
      chk('allow_print', 'Allow printing', 'true'), chk('allow_copy', 'Allow copying text', 'true'),
      chk('allow_modify', 'Allow editing', 'true'), chk('allow_annotate', 'Allow annotations & form filling', 'true'),
    ],
    how: 'Enter and confirm a password, then choose the permissions you want to keep.',
    faq: [['Can you recover a forgotten password?', 'No. The password is never stored, so keep it somewhere safe.']],
  }),
  def({
    slug: 'unlock', name: 'Unlock PDF', category: 'security', icon: '🔓', action: 'Unlock PDF',
    blurb: 'Remove the password from a PDF you have access to.',
    description: 'Remove password protection from a PDF. You must know the current password; this tool does not guess or crack passwords.',
    keywords: ['decrypt', 'remove password', 'open'], related: ['protect', 'compress', 'edit-pdf'],
    fields: [{ key: 'password', label: 'Current password', type: 'password', required: true }],
    how: 'Enter the current password to produce an unprotected copy.',
    faq: [['Can you unlock a PDF if I forgot the password?', 'No. Only the correct password unlocks the file.']],
  }),
  def({
    slug: 'watermark', name: 'Watermark PDF', category: 'security', icon: '✦', preview: true, image: true, isNew: true, action: 'Add watermark',
    blurb: 'Stamp text or an image across your pages, with live preview.',
    description: 'Add a text or image watermark to a PDF. Control opacity, rotation, size, position (or tile it across the page), color and which pages it appears on, and preview before saving.',
    keywords: ['stamp', 'confidential', 'draft', 'overlay', 'logo'], related: ['page-numbers', 'header-footer', 'protect'],
    fields: [
      sel('kind', 'Watermark type', [['text', 'Text'], ['image', 'Image']]),
      txt('text', 'Text', { placeholder: 'e.g. CONFIDENTIAL', showIf: { key: 'kind', value: 'text' }, required: true }),
      sel('font', 'Font', [['helvetica-bold', 'Helvetica Bold'], ['helvetica', 'Helvetica'], ['times', 'Times'], ['courier', 'Courier']], 'helvetica-bold', { showIf: { key: 'kind', value: 'text' } }),
      num('font_size', 'Font size', '54', { min: 6, max: 400, showIf: { key: 'kind', value: 'text' } }),
      { key: 'color', label: 'Color', type: 'color', default: '#D92E2E', showIf: { key: 'kind', value: 'text' } },
      num('scale', 'Image width (% of page)', '40', { min: 5, max: 150, showIf: { key: 'kind', value: 'image' } }),
      num('opacity', 'Opacity (0.05 – 1)', '0.25', { min: 0.05, max: 1 }),
      num('rotation', 'Rotation (°)', '45', { min: -360, max: 360 }),
      sel('position', 'Position', posOpts(['tile']), 'center'),
      pagesField('Pages (optional)', 'Leave empty for all pages.', false),
    ],
    how: 'Choose text or image, adjust the look, and check the live preview.',
    faq: [['Is the watermark removable?', 'It is added to the page content, so it is not a separate removable layer, but it is not tamper-proof either.']],
  }),
  def({
    slug: 'flatten', name: 'Flatten PDF', category: 'security', icon: '▤', preview: true, isNew: true, action: 'Flatten PDF',
    blurb: 'Make form fields and annotations a permanent part of the page.',
    description: 'Flatten a PDF so form fields and annotations are baked into the page content and can no longer be edited. Useful before sharing a filled-in form.',
    keywords: ['bake', 'lock', 'forms', 'annotations', 'print'], related: ['fill-sign', 'create-forms', 'protect'],
    fields: [chk('forms', 'Flatten form fields', 'true'), chk('annotations', 'Flatten annotations', 'true')],
    how: 'Choose what to flatten. The result reports how many items were baked in.',
    faq: [['Can I reverse flattening?', 'No. Keep your original if you may need to edit the fields later.']],
  }),
  // ───────────────────────── Convert from PDF
  def({
    slug: 'pdf-to-excel', name: 'PDF to Excel', category: 'from-pdf', icon: '▦', isNew: true, action: 'Convert to Excel',
    blurb: 'Extract tables from a PDF into an Excel workbook.',
    description: 'Convert tables in a PDF to an .xlsx workbook with real numbers and bold headers. Choose bordered or text-aligned table detection and how sheets are laid out. Works on text PDFs, not scans.',
    keywords: ['xlsx', 'spreadsheet', 'tables', 'csv'], related: ['pdf-to-word', 'pdf-to-text', 'pdf-to-powerpoint'],
    fields: [
      sel('strategy', 'Table detection', [['auto', 'Automatic'], ['lines', 'Tables with borders'], ['text', 'Text alignment (no borders)']]),
      sel('layout', 'Sheets', [['per_table', 'One sheet per table'], ['per_page', 'One sheet per page'], ['single', 'Everything on one sheet']]),
      chk('detect_numbers', 'Convert numbers, currency and percentages to numeric cells', 'true'),
    ],
    how: 'Choose the detection style and sheet layout.',
    faq: [['Why were no tables found?', 'Scanned PDFs (images) have no table structure. For borderless tables try “Text alignment”.']],
  }),
  def({
    slug: 'pdf-to-jpg', name: 'PDF to JPG', category: 'from-pdf', icon: '⇄', action: 'Convert to JPG',
    blurb: 'Render each page as a JPG image (delivered as ZIP).',
    description: 'Convert every page of a PDF into a JPG image. Pages are delivered together as a ZIP archive.',
    keywords: ['image', 'export', 'render', 'jpeg'], related: ['pdf-to-png', 'extract-images', 'jpg-to-pdf'],
    fields: [DPI], how: 'Pick a resolution and convert.',
    faq: [['Which resolution should I use?', '150 DPI suits screens; use 300 DPI for printing.']],
  }),
  def({
    slug: 'pdf-to-powerpoint', name: 'PDF to PowerPoint', category: 'from-pdf', icon: '▶', isNew: true, action: 'Convert to PowerPoint',
    blurb: 'Turn each PDF page into a PowerPoint slide.',
    description: 'Convert a PDF to a .pptx presentation. Image mode keeps the exact look of each page; editable mode places text and images as PowerPoint objects.',
    keywords: ['pptx', 'slides', 'presentation'], related: ['pdf-to-word', 'pdf-to-jpg', 'pdf-to-excel'],
    fields: [
      sel('mode', 'Slide content', [['image', 'Exact look (page images, text in notes)'], ['editable', 'Editable text and images']]),
      DPI,
    ],
    how: 'Choose between an exact-looking deck or editable objects.',
    faq: [['Will it match the PDF exactly?', 'Image mode matches exactly but text is not editable. Editable mode is best-effort: vector graphics and backgrounds are not carried over.']],
  }),
  def({
    slug: 'pdf-to-text', name: 'PDF to Text', category: 'from-pdf', icon: '¶', isNew: true, action: 'Extract text',
    blurb: 'Extract the text of a PDF as a .txt file.',
    description: 'Extract all text from a PDF in reading order. Copy it, or download a UTF-8 text file. Scanned PDFs need OCR and return a clear message.',
    keywords: ['txt', 'extract', 'copy text', 'plain text'], related: ['pdf-to-word', 'pdf-to-excel', 'extract-images'],
    fields: [chk('page_markers', 'Add page markers', 'true')], how: 'Upload a PDF and choose whether to mark page breaks.',
    faq: [['Why is the result empty?', 'The PDF is probably a scan. Text extraction needs a text layer.']],
  }),
  def({
    slug: 'pdf-to-word', name: 'PDF to Word', category: 'from-pdf', icon: 'W', isNew: true, action: 'Convert to Word',
    blurb: 'Convert a PDF into an editable .docx document.',
    description: 'Convert a PDF to a Word document with headings, text styles, tables and images. Complex layouts are approximated; scanned pages are inserted as pictures.',
    keywords: ['docx', 'word', 'editable', 'document'], related: ['pdf-to-text', 'pdf-to-excel', 'word-to-pdf'],
    fields: [chk('detect_tables', 'Detect tables', 'true'), chk('include_images', 'Include images', 'true')],
    how: 'Upload a PDF and convert.',
    faq: [['Will the layout match?', 'Text, tables and images are rebuilt as Word content, so very complex or multi-column layouts may differ.']],
  }),
  def({
    slug: 'pdf-to-png', name: 'PDF to PNG', category: 'from-pdf', icon: '⇆', action: 'Convert to PNG',
    blurb: 'Render each page as a lossless PNG image.',
    description: 'Convert every page of a PDF into a PNG image. Multi-page results are delivered as a ZIP archive.',
    keywords: ['image', 'export', 'render', 'lossless'], related: ['pdf-to-jpg', 'extract-images', 'png-to-pdf'],
    fields: [DPI], how: 'Pick a resolution and convert.',
    faq: [['PNG or JPG?', 'PNG is lossless and sharper for text; JPG files are smaller for photos.']],
  }),
  // ───────────────────────── Convert to PDF
  def({
    slug: 'html-to-pdf', name: 'HTML to PDF', category: 'to-pdf', icon: '</>', accepts: 'html', formats: 'HTML', min: 0, ui: 'html-input', isNew: true, action: 'Convert to PDF',
    blurb: 'Convert an HTML file, pasted HTML or a public web address to PDF.',
    description: 'Convert HTML to PDF from an uploaded file, pasted markup, or a public web address (when enabled). Scripts are never run, and private or internal addresses are blocked.',
    keywords: ['webpage', 'url', 'website', 'html', 'print'], related: ['word-to-pdf', 'jpg-to-pdf', 'pdf-to-word'],
    fields: [
      sel('paper', 'Paper size', [['a4', 'A4'], ['letter', 'Letter'], ['legal', 'Legal'], ['a3', 'A3']]),
      sel('orientation', 'Orientation', [['portrait', 'Portrait'], ['landscape', 'Landscape']]),
      num('margin', 'Margin (mm)', '15', { min: 0, max: 60 }), chk('background', 'Print background colors and images', 'true'),
    ],
    how: 'Upload an HTML file, paste markup, or enter a public URL.',
    faq: [['Why are web addresses private or blocked?', 'To prevent server-side request forgery, only public http/https addresses on ports 80 and 443 are fetched; localhost, private networks and unsafe redirects are refused.'], ['Is JavaScript executed?', 'No. Pages are rendered as static content for safety.']],
  }),
  def({
    slug: 'jpg-to-pdf', name: 'JPG to PDF', category: 'to-pdf', icon: '🖼', accepts: 'image', formats: 'JPG, PNG', multiple: true, max: 30, action: 'Convert to PDF',
    blurb: 'Turn photos and scans into a single PDF.',
    description: 'Convert JPG images into one PDF, one image per page, in the order you set. Choose page size, orientation, margin and scaling. PNG files work too.',
    keywords: ['image', 'photo', 'picture', 'jpeg', 'png'], related: ['png-to-pdf', 'merge', 'pdf-to-jpg'],
    fields: imageFields(), how: 'Add images, order them and choose the page layout.',
    faq: [['Are photos rotated correctly?', 'Yes. Camera orientation (EXIF) is applied automatically.']],
  }),
  def({
    slug: 'word-to-pdf', name: 'Word to PDF', category: 'to-pdf', icon: 'W', accepts: 'word', formats: 'DOCX, DOC', isNew: true, action: 'Convert to PDF',
    blurb: 'Convert Word documents to PDF with layout preserved.',
    description: 'Convert .docx and .doc files to PDF using a full document engine, so fonts, tables, images and page layout stay faithful.',
    keywords: ['docx', 'doc', 'word', 'document'], related: ['pdf-to-word', 'html-to-pdf', 'merge'],
    how: 'Upload a Word document and convert.',
    faq: [['Are fonts preserved?', 'Fonts installed on our servers are used; missing fonts are substituted with similar ones.']],
  }),
  def({
    slug: 'png-to-pdf', name: 'PNG to PDF', category: 'to-pdf', icon: '▣', accepts: 'image', formats: 'PNG, JPG', multiple: true, max: 30, action: 'Convert to PDF',
    blurb: 'Combine PNG images into a PDF, transparency flattened to white.',
    description: 'Convert PNG images into a PDF. Transparent areas are flattened onto a white background. JPG files work too.',
    keywords: ['image', 'picture', 'screenshot'], related: ['jpg-to-pdf', 'merge', 'pdf-to-png'],
    fields: imageFields(), how: 'Add images, order them and choose the page layout.',
    faq: [['What happens to transparency?', 'It is flattened onto white so the PDF prints cleanly.']],
  }),
  // ───────────────────────── Other
  def({
    slug: 'bates', name: 'Bates Numbering', category: 'other', icon: '№', preview: true, isNew: true, action: 'Add Bates numbers',
    blurb: 'Stamp sequential identifiers with prefix, suffix and padding.',
    description: 'Add Bates numbers (for example ABC-000001) to each page with a prefix, suffix, start number, digit padding and position, as used in legal document production.',
    keywords: ['legal', 'sequence', 'identifier', 'exhibit', 'numbering'], related: ['page-numbers', 'header-footer', 'watermark'],
    fields: [
      txt('prefix', 'Prefix', { placeholder: 'e.g. CASE-' }), txt('suffix', 'Suffix'),
      num('start', 'Start number', '1', { min: 0 }), num('digits', 'Digits', '6', { min: 1, max: 15 }),
      sel('position', 'Position', posOpts(), 'bottom-right'), ...STAMP_STYLE, pagesField('Pages (optional)', 'Leave empty for all pages.', false),
    ],
    how: 'Set the prefix, start and padding and check the preview.',
    faq: [['Do numbers continue across files?', 'Each run numbers one PDF from the start number you set. Use the last number + 1 for the next file.']],
  }),
  def({
    slug: 'create-bookmarks', name: 'Create PDF Bookmarks', category: 'other', icon: '🔖', ui: 'bookmarks-editor', isNew: true, action: 'Save bookmarks',
    blurb: 'Build or edit a nested bookmark outline for navigation.',
    description: 'Create a clickable bookmark outline for a PDF. Add titles, target pages and nesting levels, or load the existing outline and edit it.',
    keywords: ['outline', 'toc', 'navigation', 'chapters'], related: ['split-bookmarks', 'edit-metadata', 'page-numbers'],
    how: 'Add bookmarks with a title, page and level, then save.',
    faq: [['Can I edit existing bookmarks?', 'Yes. The current outline is loaded automatically; save to replace it, or tick “remove all” to clear it.']],
  }),
  def({
    slug: 'crop', name: 'Crop PDF', category: 'other', icon: '⌗', ui: 'crop', preview: true, isNew: true, action: 'Crop PDF',
    blurb: 'Trim margins from every page with a visual overlay.',
    description: 'Crop white margins from all pages. Drag the overlay or enter exact amounts; content outside the crop box is hidden and the page size changes.',
    keywords: ['trim', 'margins', 'resize'], related: ['rotate', 'split-half', 'n-up'],
    fields: ['top', 'right', 'bottom', 'left'].map((k) => num(k, `${k[0].toUpperCase()}${k.slice(1)} (pt)`, '0', { min: 0 })),
    how: 'Drag the crop handles or type margin sizes in points (72 pt = 1 inch).',
    faq: [['Does cropping delete content?', 'The content outside the crop box is hidden by the page boundary, not erased.']],
  }),
  def({
    slug: 'edit-metadata', name: 'Edit PDF Metadata', category: 'other', icon: 'ⓘ', ui: 'metadata', isNew: true, action: 'Save metadata',
    blurb: 'Change title, author, subject, keywords and dates.',
    description: 'View and edit PDF document properties: title, author, subject, keywords, creator, producer and dates. Stale XMP metadata is removed so values stay consistent.',
    keywords: ['title', 'author', 'properties', 'keywords', 'privacy'], related: ['create-bookmarks', 'compress', 'protect'],
    fields: [
      txt('title', 'Title'), txt('author', 'Author'), txt('subject', 'Subject'), txt('keywords', 'Keywords', { help: 'Comma separated.' }),
      txt('creator', 'Creator'), txt('producer', 'Producer'), { key: 'creation_date', label: 'Creation date', type: 'date' }, { key: 'mod_date', label: 'Modified date', type: 'date' },
    ],
    how: 'The current values are loaded; edit what you want to change.',
    faq: [['Can I remove metadata for privacy?', 'Clear a field and save to blank it. Compress PDF can also strip metadata.']],
  }),
  def({
    slug: 'extract-images', name: 'Extract Images', category: 'other', icon: '🖼', isNew: true, action: 'Extract images',
    blurb: 'Pull all embedded pictures out of a PDF.',
    description: 'Extract the embedded images of a PDF in their original quality, with transparency preserved. Tiny decorative images can be skipped.',
    keywords: ['pictures', 'photos', 'assets', 'save images'], related: ['pdf-to-jpg', 'pdf-to-png', 'compress'],
    fields: [num('min_size', 'Skip images smaller than (px)', '32', { min: 0 })],
    how: 'Upload a PDF and extract. A gallery of images appears.',
    faq: [['Why no images?', 'Pages drawn as vector graphics or scanned as one picture per page may not contain separate images; use PDF to JPG to render pages instead.']],
  }),
  def({
    slug: 'flip', name: 'Flip PDF', category: 'other', icon: '⇅', preview: true, isNew: true, action: 'Flip PDF',
    blurb: 'Mirror pages horizontally or vertically.',
    description: 'Flip PDF pages horizontally or vertically, producing a true mirror image of the content.',
    keywords: ['mirror', 'reverse', 'transform'], related: ['rotate', 'crop', 'grayscale'],
    fields: [sel('direction', 'Direction', [['horizontal', 'Horizontal (left ↔ right)'], ['vertical', 'Vertical (top ↔ bottom)']])],
    how: 'Choose a direction and check the preview.',
    faq: [['Is text still searchable?', 'Yes, but it is mirrored along with the page.']],
  }),
  def({
    slug: 'grayscale', name: 'PDF to Grayscale', category: 'other', icon: '◐', preview: true, isNew: true, action: 'Convert to grayscale',
    blurb: 'Convert colors to black, white and grey for printing.',
    description: 'Convert a PDF to grayscale. Vector colors and images are converted in place when possible; pages that still hold color are rasterized automatically so the result is truly grey.',
    keywords: ['black and white', 'print', 'monochrome', 'toner'], related: ['compress', 'flip', 'pdf-to-jpg'],
    fields: [
      sel('method', 'Method', [['auto', 'Automatic (recommended)'], ['vector', 'Keep text selectable'], ['raster', 'Rasterize pages']]),
      num('dpi', 'Raster DPI', '150', { min: 72, max: 300, showIf: { key: 'method', value: 'raster' } }),
    ],
    how: 'Use automatic mode, then compare with the preview.',
    faq: [['Will text stay selectable?', 'Yes unless a page had to be rasterized; the result tells you how many pages were.']],
  }),
  def({
    slug: 'header-footer', name: 'Header & Footer', category: 'other', icon: '▭', preview: true, isNew: true, action: 'Add header & footer',
    blurb: 'Add text to the top and bottom of pages, with tokens.',
    description: 'Add headers and footers on the left, center and right. Use {n} for page number, {total} for page count, {date} for today and {filename} for the document name.',
    keywords: ['running header', 'date', 'filename', 'title'], related: ['page-numbers', 'bates', 'watermark'],
    fields: [
      txt('header_left', 'Header left'), txt('header_center', 'Header center'), txt('header_right', 'Header right'),
      txt('footer_left', 'Footer left'), txt('footer_center', 'Footer center', { default: 'Page {n} of {total}' }), txt('footer_right', 'Footer right'),
      num('start', 'First page number', '1'), ...STAMP_STYLE, pagesField('Pages (optional)', 'Leave empty for all pages.', false), txt('skip', 'Skip pages', { placeholder: 'e.g. 1' }),
    ],
    how: 'Fill in any slots you need and check the preview.',
    faq: [['What tokens can I use?', '{n}, {total}, {date} and {filename}.']],
  }),
  def({
    slug: 'n-up', name: 'N-up PDF', category: 'other', icon: '▥', preview: true, isNew: true, action: 'Create N-up PDF',
    blurb: 'Print several pages per sheet (2, 4, 6, 8 or 16).',
    description: 'Combine multiple PDF pages onto one sheet. Choose 2, 4, 6, 8 or 16 pages per sheet, sheet size, orientation, order, margins, spacing and borders.',
    keywords: ['multiple pages per sheet', 'handout', 'booklet', 'imposition'], related: ['split-half', 'crop', 'merge'],
    fields: [
      sel('per_sheet', 'Pages per sheet', [['2', '2'], ['4', '4'], ['6', '6'], ['8', '8'], ['16', '16']], '4'),
      sel('sheet', 'Sheet size', [['a4', 'A4'], ['a3', 'A3'], ['letter', 'Letter'], ['legal', 'Legal'], ['first', 'Same as first page']]),
      sel('orientation', 'Orientation', [['auto', 'Automatic'], ['portrait', 'Portrait'], ['landscape', 'Landscape']]),
      sel('order', 'Order', [['row', 'Left to right, then down'], ['column', 'Top to bottom, then right']]),
      num('margin', 'Sheet margin (pt)', '18', { min: 0 }), num('spacing', 'Gap between pages (pt)', '8', { min: 0 }), chk('border', 'Draw borders', 'true'),
    ],
    how: 'Choose the layout; the preview shows the first sheet.',
    faq: [['Are page sizes mixed?', 'Each page is scaled to fit its cell while keeping its proportions.']],
  }),
  def({
    slug: 'page-numbers', name: 'Add Page Numbers', category: 'other', icon: '#', preview: true, action: 'Add page numbers',
    blurb: 'Stamp page numbers in the position and format you want.',
    description: 'Add page numbers to a PDF. Use {n} for the page number and {total} for the page count, for example “Page {n} of {total}”. Choose position, start, font, color, and pages to skip.',
    keywords: ['number', 'pagination', 'footer', 'header'], related: ['header-footer', 'bates', 'watermark'],
    fields: [
      sel('position', 'Position', posOpts(), 'bottom-center'), txt('format', 'Format', { default: '{n}', help: 'Use {n} and {total}.' }),
      txt('prefix', 'Prefix'), txt('suffix', 'Suffix'), num('start', 'Start at', '1'), ...STAMP_STYLE,
      pagesField('Pages (optional)', 'Leave empty for all pages.', false), txt('skip', 'Skip pages', { placeholder: 'e.g. 1' }),
    ],
    how: 'Choose a format and position, then check the preview.',
    faq: [['Can I skip the cover page?', 'Yes. Enter 1 in “Skip pages”; numbering still counts it unless you change the start number.']],
  }),
]

function imageFields(): Field[] {
  return [
    sel('page_size', 'Page size', [['fit', 'Fit to image'], ['a4', 'A4'], ['letter', 'Letter']]),
    sel('orientation', 'Orientation', [['auto', 'Automatic'], ['portrait', 'Portrait'], ['landscape', 'Landscape']]),
    sel('scaling', 'Scaling', [['fit', 'Fit inside page'], ['fill', 'Fill page'], ['original', 'Original size']]),
    num('margin', 'Margin (pt)', '0', { min: 0 }),
  ]
}

export const bySlug = (slug?: string) => TOOLS.find((t) => t.slug === slug)
export const toolPath = (t: Pick<Tool, 'slug'>) => `/tools/${t.slug}`
export const toolsIn = (c: Category) => TOOLS.filter((t) => t.category === c)

export function relatedTools(tool: Tool, n = 4): Tool[] {
  const ids = [...(tool.related ?? []), ...toolsIn(tool.category).map((t) => t.slug)]
  return [...new Set(ids)].filter((s) => s !== tool.slug).map(bySlug).filter((t): t is Tool => !!t).slice(0, n)
}

export function searchTools(query: string, category: Category | 'all') {
  const q = query.trim().toLowerCase()
  return TOOLS.filter((t) => {
    if (category !== 'all' && t.category !== category) return false
    if (!q) return true
    return [t.name, t.blurb, t.slug, t.formats, ...t.keywords].some((s) => s.toLowerCase().includes(q))
  })
}

export const SITE = 'https://zerowaitpdf.com'
