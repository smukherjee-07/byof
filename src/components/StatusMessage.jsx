export default function StatusMessage({ title, description, actionLabel, onAction, role }) {
  return (
    <div className="status-block" role={role}>
      <p className="status-title">{title}</p>
      {description && <p className="status-description">{description}</p>}
      {actionLabel && onAction && (
        <button type="button" className="action-button" onClick={onAction}>
          {actionLabel}
        </button>
      )}
    </div>
  )
}
