import { useEffect } from 'react'
import { Link, Route, Routes, useLocation } from 'react-router-dom'
import ErrorBoundary from './components/ErrorBoundary'
import Header, { Logo } from './components/Header'
import Home from './pages/Home'
import ToolPage from './pages/ToolPage'
import { health } from './api'
import { CATEGORIES, CATEGORY_LABEL, toolPath, toolsIn } from './tools'

function Footer() {
  return (
    <footer className="site-footer">
      <div className="container foot">
        <div><Logo dark /><p className="muted">Your PDFs. Processed without the wait.</p></div>
        {CATEGORIES.map((c) => (
          <div key={c}><h4>{CATEGORY_LABEL[c]}</h4>{toolsIn(c).map((t) => <Link key={t.slug} to={toolPath(t)}>{t.name}</Link>)}</div>
        ))}
      </div>
      <div className="container fineprint center">© {new Date().getFullYear()} ZeroWaitPDF. All rights reserved.</div>
    </footer>
  )
}

function ScrollTop() {
  const { pathname } = useLocation()
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  return null
}

export default function App() {
  useEffect(() => {
    const checkHealth = () => { void health() }
    checkHealth()
    const interval = window.setInterval(checkHealth, 2 * 60 * 1000)
    return () => window.clearInterval(interval)
  }, [])

  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <Header />
      <ScrollTop />
      <div id="main">
        <ErrorBoundary>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/tools/:slug" element={<ToolPage />} />
            <Route path="*" element={<main className="container narrow center"><h1>Page not found</h1><p><Link to="/">Go home</Link></p></main>} />
          </Routes>
        </ErrorBoundary>
      </div>
      <Footer />
    </>
  )
}
