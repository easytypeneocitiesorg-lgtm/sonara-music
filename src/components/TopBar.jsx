import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Menu, Search, Settings, Upload, X } from 'lucide-react'
import { Link, useNavigate, useRoute } from '../router'
import { useUI } from '../context/UIContext'

export default function TopBar() {
  const { setSidebarOpen, openImport } = useUI()
  const { path, query } = useRoute()
  const navigate = useNavigate()
  const [term, setTerm] = useState('')
  const inputRef = useRef(null)

  useEffect(() => {
    if (path === '/search') setTerm(query.get('q') || '')
  }, [path, query])

  useEffect(() => {
    const onKey = (event) => {
      const tag = document.activeElement?.tagName
      const typing = tag === 'INPUT' || tag === 'TEXTAREA' || document.activeElement?.isContentEditable
      if (event.key === '/' && !typing) {
        event.preventDefault()
        inputRef.current?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const submit = (event) => {
    event.preventDefault()
    const value = term.trim()
    if (!value) return
    navigate(`/search?q=${encodeURIComponent(value)}`)
    inputRef.current?.blur()
  }

  return (
    <header className="topbar">
      <div className="topbar__left">
        <button
          type="button"
          className="icon-button topbar__menu"
          onClick={() => setSidebarOpen(true)}
          aria-label="Open navigation"
        >
          <Menu size={20} />
        </button>
        <div className="topbar__history">
          <button type="button" className="icon-button" onClick={() => window.history.back()} aria-label="Go back">
            <ArrowLeft size={17} />
          </button>
          <button type="button" className="icon-button" onClick={() => window.history.forward()} aria-label="Go forward">
            <ArrowRight size={17} />
          </button>
        </div>
      </div>

      <form className="topbar__search" onSubmit={submit} role="search">
        <Search size={16} aria-hidden="true" />
        <input
          ref={inputRef}
          value={term}
          onChange={(event) => setTerm(event.target.value)}
          placeholder="Search tracks, albums, artists"
          aria-label="Search SONORA"
          type="search"
        />
        {term ? (
          <button type="button" className="topbar__clear" onClick={() => setTerm('')} aria-label="Clear search">
            <X size={14} />
          </button>
        ) : (
          <kbd className="topbar__kbd" aria-hidden="true">/</kbd>
        )}
      </form>

      <div className="topbar__right">
        <button type="button" className="button button--ghost topbar__import" onClick={openImport}>
          <Upload size={15} />
          <span>Import</span>
        </button>
        <Link to="/settings" className="icon-button" aria-label="Settings">
          <Settings size={17} />
        </Link>
      </div>
    </header>
  )
}
