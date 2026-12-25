import StatusMessage from '../components/StatusMessage.jsx'

export default function NotConnected({ label }) {
  return (
    <section aria-labelledby="page-heading" className="page-section">
      <h2 id="page-heading" className="page-heading">{label}</h2>
      <StatusMessage
        title={`${label} are not connected yet.`}
        description="Only company news and blog posts are available right now."
      />
    </section>
  )
}
