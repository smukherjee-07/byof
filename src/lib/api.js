export async function getNews(view, { signal } = {}) {
  const res = await fetch(`/api/news?view=${encodeURIComponent(view)}`, { signal })
  if (!res.ok) {
    throw new Error(`Request failed (${res.status})`)
  }
  const data = await res.json()
  if (!Array.isArray(data)) {
    throw new Error('Unexpected response format')
  }
  return data
}

export async function getJobs({ signal } = {}) {
  const res = await fetch('/api/jobs', { signal })
  if (!res.ok) {
    throw new Error(`Request failed (${res.status})`)
  }
  const data = await res.json()
  if (!Array.isArray(data)) {
    throw new Error('Unexpected response format')
  }
  return data
}
