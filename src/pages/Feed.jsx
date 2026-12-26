import { useEffect, useState } from 'react'
import { getJobs, getNews } from '../lib/api.js'
import { readStorage, writeStorage } from '../lib/storage.js'
import ListingCard from '../components/ListingCard.jsx'
import Filters from '../components/Filters.jsx'
import StatusMessage from '../components/StatusMessage.jsx'

const STORAGE_KEY_HIDDEN = 'hidden'
const MAX_PER_COMPANY_UPDATES = 2
const ACTIONABLE_WINDOW_MS = 14 * 24 * 60 * 60 * 1000
const INTERNSHIP_PREVIEW_LIMIT = 5

const monthFormatter = new Intl.DateTimeFormat(undefined, {
  month: 'long',
  year: 'numeric',
})

const shortDateFormatter = new Intl.DateTimeFormat(undefined, {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

function loadHidden() {
  const value = readStorage(STORAGE_KEY_HIDDEN, [])
  return Array.isArray(value) ? value : []
}

function formatShortDate(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null
  return {
    iso: date.toISOString(),
    label: shortDateFormatter.format(date),
  }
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

function matchesQuery(text, normalizedQuery) {
  if (!normalizedQuery) return true
  return String(text || '').toLowerCase().includes(normalizedQuery)
}

export default function Feed({ view }) {
  const [items, setItems] = useState(null)
  const [opportunities, setOpportunities] = useState([])
  const [jobs, setJobs] = useState([])
  const [jobsFailed, setJobsFailed] = useState(false)
  const [error, setError] = useState('')
  const [hidden, setHidden] = useState(loadHidden)
  const [query, setQuery] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  const isHome = view === 'recent'
  const isArchive = view === 'archive'
  const isOpportunities = view === 'opportunities'

  const heading = isArchive
    ? 'Archive'
    : isOpportunities
      ? 'Opportunities'
      : 'Opportunities radar'
  const subtitle = isArchive
    ? 'Posts older than 7 days, grouped by month.'
    : isOpportunities
      ? 'All saved posts matching developer programs, certifications, internships, fellowships, scholarships, early access, or hackathons.'
      : 'Actionable launches from the last 14 days, fresh internships, and latest company updates.'

  useEffect(() => {
    const controller = new AbortController()
    setItems(null)
    setOpportunities([])
    setJobs([])
    setJobsFailed(false)
    setError('')

    if (isHome) {
      Promise.allSettled([
        getNews('opportunities', { signal: controller.signal }),
        getNews('recent', { signal: controller.signal }),
        getJobs({ signal: controller.signal }),
      ]).then(([oppRes, recentRes, jobsRes]) => {
        if (controller.signal.aborted) return

        const allFailed =
          oppRes.status === 'rejected' &&
          recentRes.status === 'rejected' &&
          jobsRes.status === 'rejected'

        if (allFailed) {
          setError('Could not load feed data right now. Check that the backend is running and try again.')
          return
        }

        setOpportunities(oppRes.status === 'fulfilled' ? oppRes.value : [])
        setItems(recentRes.status === 'fulfilled' ? recentRes.value : [])
        if (jobsRes.status === 'fulfilled') {
          setJobs(jobsRes.value)
        } else {
          setJobs([])
          setJobsFailed(true)
        }
      })
    } else {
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
    }

    return () => controller.abort()
  }, [view, isHome, reloadKey])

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
          title="Unable to load feed"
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
        <StatusMessage role="status" title="Loading..." />
      </section>
    )
  }

  const normalizedQuery = query.trim().toLowerCase()

  if (isHome) {
    const now = Date.now()
    const cutoffMs = now - ACTIONABLE_WINDOW_MS

    const recentOpportunities = opportunities.filter((item) => {
      const ts = new Date(item.published_at).getTime()
      return !Number.isNaN(ts) && ts >= cutoffMs
    })

    const countsBySource = {}
    for (const item of [...recentOpportunities, ...items]) {
      countsBySource[item.source] = (countsBySource[item.source] || 0) + 1
    }
    const sources = Object.keys(countsBySource).sort((a, b) => a.localeCompare(b))
    const selectedSourcesCount = sources.filter((source) => !hidden.includes(source)).length

    const actionableItems = recentOpportunities.filter(
      (item) => !hidden.includes(item.source) && matchesQuery(item.title, normalizedQuery),
    )

    const freshInternships = jobs
      .filter((job) => job.type === 'internship')
      .filter((job) =>
        matchesQuery(`${job.title || ''} ${job.company || ''} ${job.location || ''}`, normalizedQuery),
      )
      .slice(0, INTERNSHIP_PREVIEW_LIMIT)

    const perCompanyCount = {}
    const latestUpdates = items.filter((item) => {
      if (hidden.includes(item.source)) return false
      if (!matchesQuery(item.title, normalizedQuery)) return false
      perCompanyCount[item.source] = (perCompanyCount[item.source] || 0) + 1
      return perCompanyCount[item.source] <= MAX_PER_COMPANY_UPDATES
    })

    return (
      <section aria-labelledby="page-heading" className="page-section">
        <div className="page-intro">
          <h2 id="page-heading" className="page-heading">{heading}</h2>
          <p className="page-subtitle">{subtitle}</p>
        </div>

        <div className="controls">
          <div className="search-row">
            <label htmlFor="title-search" className="visually-hidden">
              Search opportunities, internships, and posts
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

          {sources.length > 0 && (
            <Filters
              sources={sources}
              countsBySource={countsBySource}
              hidden={hidden}
              onToggle={toggleSource}
              onSelectAll={() => selectAll(sources)}
              onClearAll={() => clearAll(sources)}
            />
          )}
        </div>

        <div className="radar-sections">
          <section className="radar-section" aria-labelledby="actionable-heading">
            <div className="radar-heading-row">
              <h3 id="actionable-heading" className="radar-heading">
                Actionable Now
              </h3>
              <a href="#opportunities" className="radar-heading-link">
                All opportunities
              </a>
            </div>
            <p className="radar-subtitle" aria-live="polite">
              {actionableItems.length === 1
                ? '1 match in the last 14 days.'
                : `${actionableItems.length} matches in the last 14 days.`}
            </p>

            {sources.length > 0 && selectedSourcesCount === 0 ? (
              <StatusMessage
                title="No companies selected."
                description="Select at least one company above to view opportunities."
                actionLabel="Select all companies"
                onAction={() => selectAll(sources)}
              />
            ) : actionableItems.length === 0 ? (
              <StatusMessage
                title="No matching opportunities in the last 14 days."
                description={
                  normalizedQuery
                    ? `Nothing in the last 14 days matches “${query.trim()}”.`
                    : 'Check All opportunities for older saved posts.'
                }
                actionLabel={normalizedQuery ? 'Clear search' : undefined}
                onAction={normalizedQuery ? () => setQuery('') : undefined}
              />
            ) : (
              <div className="post-list">
                {actionableItems.map((item) => (
                  <ListingCard key={`${item.link}-${item.published_at}`} item={item} />
                ))}
              </div>
            )}
          </section>

          <section className="radar-section" aria-labelledby="internships-heading">
            <div className="radar-heading-row">
              <h3 id="internships-heading" className="radar-heading">
                Fresh Internships
              </h3>
              <a href="#jobs" className="radar-heading-link">
                See all jobs
              </a>
            </div>

            {jobsFailed ? (
              <StatusMessage
                title="Unable to load internships."
                description="Job listings could not be fetched right now."
              />
            ) : freshInternships.length === 0 ? (
              <StatusMessage
                title="No matching internships right now."
                description={
                  normalizedQuery
                    ? `No internships match “${query.trim()}”.`
                    : 'Open India internships will appear here after the next refresh.'
                }
              />
            ) : (
              <div className="post-list">
                {freshInternships.map((job) => {
                  const date = formatShortDate(job.first_seen)
                  return (
                    <article key={job.link} className="post-item">
                      <div className="post-meta">
                        <span className="post-source">{job.company}</span>
                        {job.location && (
                          <>
                            <span aria-hidden="true" className="meta-separator">·</span>
                            <span>{job.location}</span>
                          </>
                        )}
                        {date && (
                          <>
                            <span aria-hidden="true" className="meta-separator">·</span>
                            <time dateTime={date.iso}>{date.label}</time>
                          </>
                        )}
                      </div>
                      <h4 className="post-title">
                        <a href={job.link} target="_blank" rel="noopener noreferrer">
                          {job.title}
                        </a>
                      </h4>
                    </article>
                  )
                })}
              </div>
            )}
          </section>

          <section className="radar-section" aria-label="Latest Tech Updates">
            <details className="updates-panel">
              <summary className="filters-summary">
                <span>Latest Tech Updates</span>
                <span className="filters-count">
                  {latestUpdates.length} posts (max {MAX_PER_COMPANY_UPDATES} per company)
                </span>
              </summary>

              <div className="updates-body">
                {sources.length > 0 && selectedSourcesCount === 0 ? (
                  <StatusMessage
                    title="No companies selected."
                    description="Select at least one company above to view updates."
                  />
                ) : latestUpdates.length === 0 ? (
                  <StatusMessage
                    title="No matching updates."
                    description="Recent blog posts from the last 7 days will appear here."
                  />
                ) : (
                  <div className="post-list">
                    {latestUpdates.map((item) => (
                      <ListingCard key={`${item.link}-${item.published_at}`} item={item} />
                    ))}
                  </div>
                )}
              </div>
            </details>
          </section>
        </div>
      </section>
    )
  }

  if (items.length === 0) {
    return (
      <section aria-labelledby="page-heading" className="page-section">
        <h2 id="page-heading" className="page-heading">{heading}</h2>
        <StatusMessage
          title={isArchive ? 'No archived posts yet.' : 'No matching opportunities found yet.'}
          description={
            isArchive
              ? 'Posts older than 7 days will appear here.'
              : 'Saved posts mentioning programs, certifications, internships, fellowships, scholarships, or hackathons will appear here.'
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

  const shown = items.filter((item) => {
    if (hidden.includes(item.source)) return false
    return matchesQuery(item.title, normalizedQuery)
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
