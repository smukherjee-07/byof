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

export default function ListingCard({ item }) {
  const date = formatDate(item.published_at)
  const summary = typeof item.summary === 'string' ? item.summary.trim() : ''
  const matchedTerms = Array.isArray(item.matched_terms) ? item.matched_terms : []

  return (
    <article className="post-item">
      <div className="post-meta">
        <span className="post-source">{item.source}</span>
        {date && (
          <>
            <span aria-hidden="true" className="meta-separator">·</span>
            <time dateTime={date.iso}>{date.label}</time>
          </>
        )}
      </div>

      <h3 className="post-title">
        <a href={item.link} target="_blank" rel="noopener noreferrer">
          {item.title}
        </a>
      </h3>

      {summary && <p className="post-summary">{summary}</p>}

      {matchedTerms.length > 0 && (
        <ul className="match-tags" aria-label="Matched keywords">
          {matchedTerms.map((term) => (
            <li key={term} className="match-tag">
              {term}
            </li>
          ))}
        </ul>
      )}
    </article>
  )
}
