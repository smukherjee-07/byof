import { useEffect, useState } from 'react'
import { getJobs } from '../lib/api.js'
import StatusMessage from '../components/StatusMessage.jsx'

const dateFormatter = new Intl.DateTimeFormat(undefined, {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

function formatDate(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null
  return {
    iso: date.toISOString(),
    label: dateFormatter.format(date),
  }
}

export default function Jobs() {
  const [items, setItems] = useState(null)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [internshipsOnly, setInternshipsOnly] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    setItems(null)
    setError('')

    getJobs({ signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) {
          setItems(data)
        }
      })
      .catch((err) => {
        if (err.name === 'AbortError' || controller.signal.aborted) return
        setError('Could not load jobs right now. Check that the backend is running and try again.')
      })

    return () => controller.abort()
  }, [reloadKey])

  if (error) {
    return (
      <section aria-labelledby="page-heading" className="page-section">
        <h2 id="page-heading" className="page-heading">Jobs</h2>
        <StatusMessage
          role="alert"
          title="Unable to load jobs"
          description={error}
          actionLabel="Try again"
          onAction={() => setReloadKey((count) => count + 1)}
        />
      </section>
    )
  }

  if (items === null) {
    return (
      <section aria-labelledby="page-heading" className="page-section">
        <h2 id="page-heading" className="page-heading">Jobs</h2>
        <StatusMessage role="status" title="Loading jobs..." />
      </section>
    )
  }

  if (items.length === 0) {
    return (
      <section aria-labelledby="page-heading" className="page-section">
        <h2 id="page-heading" className="page-heading">Jobs</h2>
        <StatusMessage
          title="No jobs yet."
          description="Open roles in India will appear here after the feed refreshes."
        />
      </section>
    )
  }

  const internshipCount = items.filter((item) => item.type === 'internship').length
  const normalizedQuery = query.trim().toLowerCase()

  const shown = items.filter((item) => {
    if (internshipsOnly && item.type !== 'internship') return false
    if (!normalizedQuery) return true
    const haystack = `${item.title || ''} ${item.company || ''} ${item.location || ''}`.toLowerCase()
    return haystack.includes(normalizedQuery)
  })

  const resultSummary = shown.length === 1 ? '1 listing' : `${shown.length} listings`

  return (
    <section aria-labelledby="page-heading" className="page-section">
      <div className="page-intro">
        <h2 id="page-heading" className="page-heading">Jobs</h2>
        <p className="page-subtitle">
          Active India and remote-India roles from public job boards, newest first.
        </p>
      </div>

      <div className="controls">
        <div className="search-row">
          <label htmlFor="jobs-search" className="visually-hidden">
            Search jobs by title, company, or location
          </label>
          <input
            id="jobs-search"
            type="search"
            className="search-input"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Escape' && query) setQuery('')
            }}
            placeholder="Search by title, company, or location..."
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

        <label className={`filter-option jobs-toggle${internshipsOnly ? ' is-selected' : ''}`}>
          <input
            type="checkbox"
            checked={internshipsOnly}
            onChange={(event) => setInternshipsOnly(event.target.checked)}
          />
          <span>Internships only</span>
          <span className="filter-item-count" aria-hidden="true">
            {internshipCount}
          </span>
        </label>
      </div>

      <p className="results-summary" aria-live="polite">
        Showing {resultSummary}
        {internshipsOnly ? ' (internships)' : ''}
        {normalizedQuery ? ` matching “${query.trim()}”` : ''}
      </p>

      {shown.length === 0 ? (
        <StatusMessage
          title="No matching listings."
          description="Try clearing the search or turning off the Internships filter."
          actionLabel="Reset filters"
          onAction={() => {
            setQuery('')
            setInternshipsOnly(false)
          }}
        />
      ) : (
        <div className="post-list">
          {shown.map((item) => {
            const date = formatDate(item.first_seen)
            return (
              <article key={item.link} className="post-item">
                <div className="post-meta">
                  <span className="post-source">{item.company}</span>
                  {item.location && (
                    <>
                      <span aria-hidden="true" className="meta-separator">·</span>
                      <span>{item.location}</span>
                    </>
                  )}
                  {date && (
                    <>
                      <span aria-hidden="true" className="meta-separator">·</span>
                      <time dateTime={date.iso}>{date.label}</time>
                    </>
                  )}
                  {item.type === 'internship' && (
                    <>
                      <span aria-hidden="true" className="meta-separator">·</span>
                      <span className="job-type-label">Internship</span>
                    </>
                  )}
                </div>

                <h3 className="post-title">
                  <a href={item.link} target="_blank" rel="noopener noreferrer">
                    {item.title}
                  </a>
                </h3>
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}
