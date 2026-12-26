import { useEffect, useState } from 'react'
import { addSource, deleteSource, getSources, updateSource } from '../lib/api.js'
import StatusMessage from '../components/StatusMessage.jsx'

const TYPES = ['rss', 'greenhouse', 'lever']
const GENRES = ['opportunities', 'news', 'jobs', 'hackathons']

const PLACEHOLDERS = {
  rss: 'https://example.com/feed.xml',
  greenhouse: 'company-board-slug (e.g. stripe)',
  lever: 'company-board-slug (e.g. paytm)',
}

const dateFormatter = new Intl.DateTimeFormat(undefined, {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
})

function formatLastFetched(value) {
  if (!value) return 'Never'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Never'
  const diffMin = Math.floor((Date.now() - date.getTime()) / 60000)
  if (diffMin >= 0 && diffMin < 1) return 'Just now'
  if (diffMin >= 1 && diffMin < 60) return `${diffMin}m ago`
  const diffHr = Math.floor(diffMin / 60)
  if (diffHr >= 1 && diffHr < 24) return `${diffHr}h ago`
  return dateFormatter.format(date)
}

function getStatusLabel(source) {
  if (!source.last_status) return 'pending'
  return source.last_status
}

function isErrorStatus(source) {
  return typeof source.last_status === 'string' && source.last_status.startsWith('failed')
}

export default function Sources() {
  const [sources, setSources] = useState(null)
  const [loadError, setLoadError] = useState('')
  const [feedback, setFeedback] = useState(null)
  const [reloadKey, setReloadKey] = useState(0)

  const [name, setName] = useState('')
  const [type, setType] = useState('rss')
  const [urlOrSlug, setUrlOrSlug] = useState('')
  const [genre, setGenre] = useState('opportunities')
  const [submitting, setSubmitting] = useState(false)
  const [busyId, setBusyId] = useState(null)

  useEffect(() => {
    const controller = new AbortController()
    setLoadError('')

    getSources({ signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) {
          setSources(data)
        }
      })
      .catch((err) => {
        if (err.name === 'AbortError' || controller.signal.aborted) return
        setLoadError(err.message || 'Could not load sources right now.')
      })

    return () => controller.abort()
  }, [reloadKey])

  async function handleAdd(event) {
    event.preventDefault()
    setFeedback(null)

    const trimmedName = name.trim()
    const trimmedTarget = urlOrSlug.trim()

    if (!trimmedName || !trimmedTarget) {
      setFeedback({ kind: 'error', text: 'Enter both a name and a URL or board slug.' })
      return
    }
    if (type === 'rss' && !/^https?:\/\//i.test(trimmedTarget)) {
      setFeedback({ kind: 'error', text: 'RSS URL must start with http:// or https://.' })
      return
    }

    setSubmitting(true)
    try {
      const created = await addSource({
        name: trimmedName,
        type,
        url_or_slug: trimmedTarget,
        genre,
      })
      setSources((prev) =>
        [...(prev || []), created].sort(
          (a, b) => a.genre.localeCompare(b.genre) || a.name.localeCompare(b.name),
        ),
      )
      setName('')
      setUrlOrSlug('')
      setFeedback({ kind: 'ok', text: `Added "${created.name}". It will run on the next refresh.` })
    } catch (err) {
      setFeedback({ kind: 'error', text: err.message || 'Could not add source.' })
    } finally {
      setSubmitting(false)
    }
  }

  async function handleToggle(source) {
    setFeedback(null)
    setBusyId(source.id)
    try {
      const updated = await updateSource(source.id, { enabled: !source.enabled })
      setSources((prev) => prev.map((row) => (row.id === source.id ? updated : row)))
      setFeedback({
        kind: 'ok',
        text: `${updated.enabled ? 'Enabled' : 'Disabled'} "${updated.name}".`,
      })
    } catch (err) {
      setFeedback({ kind: 'error', text: err.message || 'Could not update source.' })
    } finally {
      setBusyId(null)
    }
  }

  async function handleDelete(source) {
    setFeedback(null)
    setBusyId(source.id)
    try {
      await deleteSource(source.id)
      setSources((prev) => prev.filter((row) => row.id !== source.id))
      setFeedback({ kind: 'ok', text: `Deleted "${source.name}".` })
    } catch (err) {
      setFeedback({ kind: 'error', text: err.message || 'Could not delete source.' })
    } finally {
      setBusyId(null)
    }
  }

  return (
    <section aria-labelledby="page-heading" className="page-section">
      <div className="page-intro">
        <h2 id="page-heading" className="page-heading">Sources</h2>
        <p className="page-subtitle">
          Manage the RSS feeds and job boards polled during each refresh.
        </p>
      </div>

      <form className="source-form" onSubmit={handleAdd} noValidate>
        <div className="source-form-grid">
          <div className="form-field">
            <label htmlFor="source-name">Name</label>
            <input
              id="source-name"
              type="text"
              className="text-input"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="e.g. Google Developers"
              autoComplete="off"
              required
            />
          </div>

          <div className="form-field">
            <label htmlFor="source-type">Type</label>
            <select
              id="source-type"
              className="select-input"
              value={type}
              onChange={(event) => setType(event.target.value)}
            >
              {TYPES.map((option) => (
                <option key={option} value={option}>{option}</option>
              ))}
            </select>
          </div>

          <div className="form-field">
            <label htmlFor="source-genre">Genre</label>
            <select
              id="source-genre"
              className="select-input"
              value={genre}
              onChange={(event) => setGenre(event.target.value)}
            >
              {GENRES.map((option) => (
                <option key={option} value={option}>{option}</option>
              ))}
            </select>
          </div>

          <div className="form-field form-field-wide">
            <label htmlFor="source-target">
              {type === 'rss' ? 'Feed URL' : 'Board slug'}
            </label>
            <input
              id="source-target"
              type={type === 'rss' ? 'url' : 'text'}
              className="text-input"
              value={urlOrSlug}
              onChange={(event) => setUrlOrSlug(event.target.value)}
              placeholder={PLACEHOLDERS[type]}
              autoComplete="off"
              required
            />
          </div>

          <div className="form-field form-field-submit">
            <button type="submit" className="action-button submit-button" disabled={submitting}>
              {submitting ? 'Adding...' : 'Add'}
            </button>
          </div>
        </div>

        {feedback && (
          <p
            className={`form-feedback${feedback.kind === 'error' ? ' is-error' : ''}`}
            role={feedback.kind === 'error' ? 'alert' : 'status'}
          >
            {feedback.text}
          </p>
        )}
      </form>

      {loadError ? (
        <StatusMessage
          role="alert"
          title="Unable to load sources"
          description={loadError}
          actionLabel="Try again"
          onAction={() => setReloadKey((count) => count + 1)}
        />
      ) : sources === null ? (
        <StatusMessage role="status" title="Loading sources..." />
      ) : sources.length === 0 ? (
        <StatusMessage
          title="No sources configured."
          description="Add an RSS feed or Greenhouse/Lever board above."
        />
      ) : (
        <div className="table-scroll">
          <table className="sources-table">
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col">Type</th>
                <th scope="col">Genre</th>
                <th scope="col">URL / Slug</th>
                <th scope="col">Last fetched</th>
                <th scope="col">Status</th>
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {sources.map((source) => {
                const isBusy = busyId === source.id
                const failed = isErrorStatus(source)
                return (
                  <tr key={source.id} className={source.enabled ? '' : 'is-disabled'}>
                    <td className="source-name-cell">{source.name}</td>
                    <td className="mono-cell">{source.type}</td>
                    <td>{source.genre}</td>
                    <td className="source-url-cell" title={source.url_or_slug}>
                      {source.url_or_slug}
                    </td>
                    <td className="nowrap-cell">{formatLastFetched(source.last_fetched_at)}</td>
                    <td className={`mono-cell status-cell${failed ? ' is-failed' : ''}`}>
                      {getStatusLabel(source)}
                    </td>
                    <td className="actions-cell">
                      <button
                        type="button"
                        className="text-button"
                        onClick={() => handleToggle(source)}
                        disabled={isBusy}
                      >
                        {source.enabled ? 'Disable' : 'Enable'}
                      </button>
                      <button
                        type="button"
                        className="text-button delete-button"
                        onClick={() => handleDelete(source)}
                        disabled={isBusy}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
