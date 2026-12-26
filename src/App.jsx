import { useEffect, useState } from 'react'
import Header from './components/Header.jsx'
import Feed from './pages/Feed.jsx'
import Jobs from './pages/Jobs.jsx'
import Sources from './pages/Sources.jsx'
import NotConnected from './pages/NotConnected.jsx'

const TABS = {
  home: 'Home',
  archive: 'Archive',
  hackathons: 'Hackathons',
  opportunities: 'Opportunities',
  jobs: 'Jobs',
  sources: 'Sources',
}

function getCurrentTab() {
  const hash = location.hash.slice(1)
  return TABS[hash] ? hash : 'home'
}

function getInitialTheme() {
  try {
    const saved = localStorage.getItem('theme')
    if (saved === 'light' || saved === 'dark') return saved
  } catch {
    /* ignore storage errors */
  }
  return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light'
}

export default function App() {
  const [tab, setTab] = useState(getCurrentTab)
  const [theme, setTheme] = useState(getInitialTheme)

  useEffect(() => {
    const onHashChange = () => setTab(getCurrentTab())
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
  }, [theme])

  function toggleTheme() {
    const next = theme === 'dark' ? 'light' : 'dark'
    setTheme(next)
    try {
      localStorage.setItem('theme', next)
    } catch {
      /* ignore storage errors */
    }
  }

  return (
    <div className="layout">
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>

      <Header
        tabs={TABS}
        activeTab={tab}
        theme={theme}
        onToggleTheme={toggleTheme}
      />

      <main id="main-content" tabIndex={-1}>
        {tab === 'home' || tab === 'archive' || tab === 'opportunities' ? (
          <Feed
            key={tab}
            view={
              tab === 'archive'
                ? 'archive'
                : tab === 'opportunities'
                  ? 'opportunities'
                  : 'recent'
            }
          />
        ) : tab === 'jobs' ? (
          <Jobs />
        ) : tab === 'sources' ? (
          <Sources />
        ) : (
          <NotConnected label={TABS[tab]} />
        )}
      </main>
    </div>
  )
}
