export default function Filters({
  sources,
  countsBySource,
  hidden,
  onToggle,
  onSelectAll,
  onClearAll,
}) {
  const selectedCount = sources.filter((source) => !hidden.includes(source)).length
  const allSelected = selectedCount === sources.length
  const noneSelected = selectedCount === 0

  return (
    <details className="filters-panel" open>
      <summary className="filters-summary">
        <span>Companies</span>
        <span className="filters-count">
          {selectedCount} of {sources.length} selected
        </span>
      </summary>

      <div className="filters-body">
        <div className="filters-actions">
          <button
            type="button"
            className="text-button"
            onClick={onSelectAll}
            disabled={allSelected}
          >
            Select all
          </button>
          <button
            type="button"
            className="text-button"
            onClick={onClearAll}
            disabled={noneSelected}
          >
            Clear
          </button>
        </div>

        <fieldset className="filters-fieldset">
          <legend className="visually-hidden">Choose companies to show in your feed</legend>
          {sources.map((source) => {
            const checked = !hidden.includes(source)
            const count = countsBySource[source] || 0
            return (
              <label
                key={source}
                className={`filter-option${checked ? ' is-selected' : ''}`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => onToggle(source)}
                />
                <span className="filter-name">{source}</span>
                <span className="filter-item-count" aria-hidden="true">
                  {count}
                </span>
              </label>
            )
          })}
        </fieldset>
      </div>
    </details>
  )
}
