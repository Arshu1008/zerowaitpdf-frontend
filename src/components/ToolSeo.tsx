import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { CATEGORY_LABEL, SITE, relatedTools, toolPath, type Tool } from '../tools'

export const GENERIC_FAQ: [string, string][] = [
  ['Are my files safe?', 'Files are validated by content, processed in temporary storage and deleted automatically after one hour, or immediately when you choose Delete.'],
  ['What is the file size limit?', 'Each file can be up to 50 MB. Larger files are rejected before processing starts.'],
]

export function stepsFor(tool: Tool): string[] {
  const up = tool.ui === 'html-input' ? 'Upload an HTML file, paste markup or enter a web address.' : `Select or drop your ${tool.accepts === 'pdf' ? 'PDF' : tool.formats} file${tool.multiple ? 's' : ''}.`
  return [up, tool.how, `Click “${tool.action}” and wait for the real progress to finish.`, 'Download your result. Files are deleted automatically after an hour.']
}

/** Per-page SEO: title, description, canonical, and structured data (FAQ, HowTo, Breadcrumb). */
export function useToolSeo(tool: Tool) {
  useEffect(() => {
    const title = `${tool.name} Online – Free & Fast | ZeroWaitPDF`
    document.title = title
    document.querySelector('meta[name="description"]')?.setAttribute('content', tool.description)
    let link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]')
    if (!link) { link = document.createElement('link'); link.rel = 'canonical'; document.head.appendChild(link) }
    link.href = `${SITE}${toolPath(tool)}`
    const faq = [...tool.faq, ...GENERIC_FAQ]
    const ld = document.createElement('script')
    ld.type = 'application/ld+json'
    ld.id = 'ld-tool'
    ld.text = JSON.stringify([
      { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
      { '@context': 'https://schema.org', '@type': 'HowTo', name: `How to ${tool.name}`, step: stepsFor(tool).map((t) => ({ '@type': 'HowToStep', text: t })) },
      { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: SITE }, { '@type': 'ListItem', position: 2, name: CATEGORY_LABEL[tool.category], item: `${SITE}/#${tool.category}` },
        { '@type': 'ListItem', position: 3, name: tool.name, item: `${SITE}${toolPath(tool)}` }] },
    ])
    document.head.appendChild(ld)
    return () => { ld.remove() }
  }, [tool])
}

export function ToolContent({ tool }: { tool: Tool }) {
  const rel = relatedTools(tool)
  const faq = [...tool.faq, ...GENERIC_FAQ]
  return (
    <>
      <section className="seo" aria-labelledby="how-h">
        <h2 id="how-h">How to {tool.name.toLowerCase()}</h2>
        <ol className="steps">{stepsFor(tool).map((s) => <li key={s}>{s}</li>)}</ol>
      </section>
      <section className="seo" aria-labelledby="faq-h">
        <h2 id="faq-h">{tool.name} FAQ</h2>
        {faq.map(([q, a]) => <details key={q} className="faqd"><summary>{q}</summary><p>{a}</p></details>)}
      </section>
      <section className="seo" aria-labelledby="rel-h">
        <h2 id="rel-h">Related tools</h2>
        <div className="related">{rel.map((t) => <Link key={t.slug} to={toolPath(t)} className="card"><span className="ticon" aria-hidden>{t.icon}</span><h3>{t.name}</h3><p>{t.blurb}</p></Link>)}</div>
      </section>
    </>
  )
}
