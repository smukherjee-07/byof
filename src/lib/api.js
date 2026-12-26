async function readErrorMessage(res) {
  try {
    const body = await res.json()
    if (body && typeof body.detail === 'string') return body.detail
  } catch {
    /* ignore non-JSON error body */
  }
  return `Request failed (${res.status})`
}

export async function getNews(view, { signal } = {}) {
  const res = await fetch(`/api/news?view=${encodeURIComponent(view)}`, { signal })
  if (!res.ok) throw new Error(await readErrorMessage(res))
  const data = await res.json()
  if (!Array.isArray(data)) throw new Error('Unexpected response format')
  return data
}

export async function getJobs({ signal } = {}) {
  const res = await fetch('/api/jobs', { signal })
  if (!res.ok) throw new Error(await readErrorMessage(res))
  const data = await res.json()
  if (!Array.isArray(data)) throw new Error('Unexpected response format')
  return data
}

export async function getSources({ signal } = {}) {
  const res = await fetch('/api/sources', { signal })
  if (!res.ok) throw new Error(await readErrorMessage(res))
  const data = await res.json()
  if (!Array.isArray(data)) throw new Error('Unexpected response format')
  return data
}

export async function addSource(payload) {
  const res = await fetch('/api/sources', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!res.ok) throw new Error(await readErrorMessage(res))
  return res.json()
}

export async function updateSource(id, payload) {
  const res = await fetch(`/api/sources/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!res.ok) throw new Error(await readErrorMessage(res))
  return res.json()
}

export async function deleteSource(id) {
  const res = await fetch(`/api/sources/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  })
  if (!res.ok) throw new Error(await readErrorMessage(res))
  return res.json()
}
