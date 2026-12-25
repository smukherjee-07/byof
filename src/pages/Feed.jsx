import { useEffect, useState } from 'react'
import { getNews } from '../lib/api.js'
import { readStorage, writeStorage } from '../lib/storage.js'
import ListingCard from '../components/ListingCard.jsx'
import Filters from '../components/Filters.jsx'
import StatusMessage from '../components/StatusMessage.jsx'

const STORAGE_KEY_HIDDEN = 'hidden'
const MAX_PER_COMPANY_HOME = 3

const monthFormatter = new Intl.DateTimeFormat(undefined, {
  month: 'long',
  year: 'numeric',
})

function loadHidden() {
  const value = readStorage(STORAGE_KEY_HIDDEN, [])
  return Array.isArray(value) ? value : []
}

function groupByMonth(items) {
  const groups = []
  const byKey = new Map()

  for (const item of items) {
    const date = new Date(item.published_at)
    const valid = !Number.isNaN(date.getTime())
    const key = valid
      ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
      : 'undated'
    const label = valid ? monthFormatter.format(date) : 'Undated'

    if (!byKey.has(key)) {
      const group = { key, label, items: [] }
      byKey.set(key, group)
      groups.push(group)
    }
    byKey.get(key).items.push(item)
  }

  return groups
}

export default function Feed({ view }) {
  const [items, setItems] = useState(null)
  const [error, setError] = useState('')
  const [hidden, setHidden] = useState(loadHidden)
  const [query, setQuery] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  const isArchive = view === 'archive'
  const isOpportunities = view === 'opportunities'
  const heading = isArchive
    ? 'Archive'
    : isOpportunities
      ? 'Opportunities'
      : 'Recent posts'
  const subtitle = isArchive
    ? 'Posts older than 7 days, grouped by month.'
    : isOpportunities
      ? 'All saved posts matching developer programs, certifications, internships, fellowships, scholarships, early access, or hackathons.'
      : 'Last 7 days. Up to 3 posts per company.'

  useEffect(() => {
    const controller = new AbortController()
    setItems(null)
    setError('')

    getNews(view, { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) {
          setItems(data)
        }
      })
      .catch((err) => {
        if (err.name === 'AbortError' || controller.signal.aborted) return
        setError('Could not load posts right now. Check that the backend is running and try again.')
      })

    return () => controller.abort()
  }, [view, reloadKey])

  function updateHidden(next) {
    setHidden(next)
    writeStorage(STORAGE_KEY_HIDDEN, next)
  }

  function toggleSource(source) {
    const next = hidden.includes(source)
      ? hidden.filter((entry) => entry !== source)
      : [...hidden, source]
    updateHidden(next)
  }

  function selectAll(sources) {
    const sourceSet = new Set(sources)
    updateHidden(hidden.filter((entry) => !sourceSet.has(entry)))
  }

  function clearAll(sources) {
    updateHidden([...new Set([...hidden, ...sources])])
  }

  function handleRetry() {
    setReloadKey((count) => count + 1)
  }

  if (error) {
    return (
      <section aria-labelledby="page-heading" className="page-section">
        <h2 id="page-heading" className="page-heading">{heading}</h2>
        <StatusMessage
          role="alert"
          title="Unable to load posts"
          description={error}
          actionLabel="Try again"
          onAction={handleRetry}
        />
      </section>
    )
  }

  if (items === null) {
    return (
      <section aria-labelledby="page-heading" className="page-section">
        <h2 id="page-heading" className="page-heading">{heading}</h2>
        <StatusMessage role="status" title="Loading posts..." />
      </section>
    )
  }

  if (items.length === 0) {
    return (
      <section aria-labelledby="page-heading" className="page-section">
        <h2 id="page-heading" className="page-heading">{heading}</h2>
        <StatusMessage
          title={
            isArchive
              ? 'No archived posts yet.'
              : isOpportunities
                ? 'No matching opportunities found yet.'
                : 'No recent posts yet.'
          }
          description={
            isArchive
              ? 'Posts older than 7 days will appear here.'
              : isOpportunities
                ? 'Saved posts mentioning programs, certifications, internships, fellowships, scholarships, or hackathons will appear here.'
                : 'New posts appear here after the feed refreshes.'
          }
        />
      </section>
    )
  }

  const countsBySource = {}
  for (const item of items) {
    countsBySource[item.source] = (countsBySource[item.source] || 0) + 1
  }
  const sources = Object.keys(countsBySource).sort((a, b) => a.localeCompare(b))
  const selectedSourcesCount = sources.filter((source) => !hidden.includes(source)).length

  const normalizedQuery = query.trim().toLowerCase()
  const perCompanyCount = {}
  const shown = items.filter((item) => {
    if (hidden.includes(item.source)) return false
    if (normalizedQuery && !String(item.title || '').toLowerCase().includes(normalizedQuery)) {
      return false
    }
    if (!isArchive && !isOpportunities) {
      perCompanyCount[item.source] = (perCompanyCount[item.source] || 0) + 1
      return perCompanyCount[item.source] <= MAX_PER_COMPANY_HOME
    }
    return true
  })

  const monthGroups = isArchive ? groupByMonth(shown) : null
  const resultSummary = shown.length === 1 ? '1 post' : `${shown.length} posts`

  return (
    <section aria-labelledby="page-heading" className="page-section">
      <div className="page-intro">
        <h2 id="page-heading" className="page-heading">{heading}</h2>
        <p className="page-subtitle">{subtitle}</p>
      </div>

      <div className="controls">
        <div className="search-row">
          <label htmlFor="title-search" className="visually-hidden">
            Search posts by title
          </label>
          <input
            id="title-search"
            type="search"
            className="search-input"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Escape' && query) setQuery('')
            }}
            placeholder="Search by title..."
            autoComplete="off"
          />
          {query && (
            <button
              type="button"
              className="text-button clear-search-button"
              onClick={() => setQuery('')}
            >
              Clear
            </button>
          )}
        </div>

        <Filters
          sources={sources}
          countsBySource={countsBySource}
          hidden={hidden}
          onToggle={toggleSource}
          onSelectAll={() => selectAll(sources)}
          onClearAll={() => clearAll(sources)}
        />
      </div>

      <p className="results-summary" aria-live="polite">
        Showing {resultSummary}
        {normalizedQuery ? ` matching “${query.trim()}”` : ''}
      </p>

      {selectedSourcesCount === 0 ? (
        <StatusMessage
          title="No companies selected."
          description="Select at least one company above to view posts."
          actionLabel="Select all companies"
          onAction={() => selectAll(sources)}
        />
      ) : shown.length === 0 ? (
        <StatusMessage
          title="No matching posts."
          description={`Nothing in the selected companies matches “${query.trim()}”.`}
          actionLabel="Clear search"
          onAction={() => setQuery('')}
        />
      ) : isArchive ? (
        <div className="archive-groups">
          {monthGroups.map((group) => (
            <section
              key={group.key}
              className="month-group"
              aria-labelledby={`month-${group.key}`}
            >
              <h3 id={`month-${group.key}`} className="month-heading">
                <span>{group.label}</span>
                <span className="month-count">{group.items.length}</span>
              </h3>
              <div className="post-list">
                {group.items.map((item) => (
                  <ListingCard key={`${item.link}-${item.published_at}`} item={item} />
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className="post-list">
          {shown.map((item) => (
            <ListingCard key={`${item.link}-${item.published_at}`} item={item} />
          ))}
        </div>
      )}
    </section>
  )
}
