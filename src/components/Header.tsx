import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { CATEGORIES, CATEGORY_LABEL, toolPath, toolsIn } from '../tools'

export function Logo({ dark = false }: { dark?: boolean }) {
  return (
    <Link to="/" className="logo" aria-label="ZeroWaitPDF home">
      <img src={`/brand/logo-horizontal${dark ? '-dark' : ''}.svg`} alt="ZeroWaitPDF" height={36} />
    </Link>
  )
}

function Dropdown({ label, children }: { label: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const loc = useLocation()
  useEffect(() => setOpen(false), [loc])
  useEffect(() => {
    const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false) }
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc) }
  }, [])
  return (
    <div className="dropdown" ref={ref}>
      <button className="navlink" aria-expanded={open} aria-haspopup="true" onClick={() => setOpen(!open)}>{label} <span aria-hidden>▾</span></button>
      {open && <div className="menu">{children}</div>}
    </div>
  )
}

export default function Header() {
  const [mobile, setMobile] = useState(false)
  const loc = useLocation()
  useEffect(() => setMobile(false), [loc])
  useEffect(() => {
    if (!mobile) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = prev }
  }, [mobile])
  const from = toolsIn('from-pdf'), to = toolsIn('to-pdf')

  return (
    <header className="site-header">
      <div className="container bar">
        <Logo />
        <nav className="desktop-nav" aria-label="Main">
          <NavLink className="navlink" to="/tools/merge">Merge PDF</NavLink>
          <NavLink className="navlink" to="/tools/split">Split PDF</NavLink>
          <NavLink className="navlink" to="/tools/compress">Compress PDF</NavLink>
          <Dropdown label="Convert PDF">
            <div className="menu2">
              <div><h3>From PDF</h3>{from.map((t) => <NavLink key={t.slug} to={toolPath(t)}>{t.name}</NavLink>)}</div>
              <div><h3>To PDF</h3>{to.map((t) => <NavLink key={t.slug} to={toolPath(t)}>{t.name}</NavLink>)}</div>
            </div>
          </Dropdown>
          <Dropdown label="All PDF Tools">
            <div className="mega">
              {CATEGORIES.map((c) => (
                <div key={c}>
                  <h3>{CATEGORY_LABEL[c]}</h3>
                  {toolsIn(c).map((t) => <NavLink key={t.slug} to={toolPath(t)}>{t.name}</NavLink>)}
                </div>
              ))}
            </div>
          </Dropdown>
        </nav>
        <button className="hamburger" aria-label="Menu" aria-expanded={mobile} onClick={() => setMobile(!mobile)}>{mobile ? '✕' : '☰'}</button>
      </div>
      {mobile && (
        <nav className="mobile-nav" aria-label="Mobile">
          {CATEGORIES.map((c) => (
            <section key={c} className="mn-group">
              <h3>{CATEGORY_LABEL[c]}</h3>
              <div className="mn-links">{toolsIn(c).map((t) => <NavLink key={t.slug} to={toolPath(t)}>{t.name}</NavLink>)}</div>
            </section>
          ))}
        </nav>
      )}
    </header>
  )
}
