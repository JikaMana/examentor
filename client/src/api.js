// Talks to the ExaMentor server. The address comes from VITE_API_URL (see .env.example).
const BASE = `${(import.meta.env.VITE_API_URL || 'http://localhost:4000').replace(/\/$/, '')}/api`
const TOKEN_KEY = 'examentor.token'

let token = null
let onUnauthorized = () => {}

export const getToken = () => {
  if (token === null) token = localStorage.getItem(TOKEN_KEY)
  return token
}
export const setToken = (t) => {
  token = t
  if (t) localStorage.setItem(TOKEN_KEY, t)
  else localStorage.removeItem(TOKEN_KEY)
}
export const setUnauthorizedHandler = (fn) => { onUnauthorized = fn }

export class ApiError extends Error {
  constructor(message, status) {
    super(message)
    this.status = status
  }
}

export async function api(method, path, { body, form } = {}) {
  const headers = {}
  const currentToken = getToken()
  if (currentToken) headers.Authorization = `Bearer ${currentToken}`
  if (body) headers['Content-Type'] = 'application/json'
  let res
  try {
    res = await fetch(BASE + path, { method, headers, body: form || (body ? JSON.stringify(body) : undefined) })
  } catch {
    throw new ApiError('Cannot reach the server. Check your internet connection and try again.', 0)
  }
  let data = null
  try { data = await res.json() } catch { /* empty body */ }
  if (res.status === 401 && token && !path.startsWith('/auth/login')) onUnauthorized()
  if (!res.ok) throw new ApiError(data?.error || 'Something went wrong. Please try again.', res.status)
  return data
}

export async function downloadApiFile(path, fallbackName) {
  const headers = {}
  const currentToken = getToken()
  if (currentToken) headers.Authorization = `Bearer ${currentToken}`
  let res
  try {
    res = await fetch(BASE + path, { headers })
  } catch {
    throw new ApiError('Cannot reach the server. Check your internet connection and try again.', 0)
  }
  if (res.status === 401 && currentToken) onUnauthorized()
  if (!res.ok) {
    let data = null
    try { data = await res.json() } catch { /* empty body */ }
    throw new ApiError(data?.error || 'Could not download the file.', res.status)
  }
  const disposition = res.headers.get('Content-Disposition') || ''
  const match = disposition.match(/filename="([^"]+)"/i)
  const url = URL.createObjectURL(await res.blob())
  const link = document.createElement('a')
  link.href = url
  link.download = match?.[1] || fallbackName
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

// Private photos need the sign-in token, so they are fetched and shown from a local blob URL.
const blobCache = new Map()
export async function fileUrl(id) {
  if (blobCache.has(id)) return blobCache.get(id)
  const res = await fetch(`${BASE}/files/${id}`, { headers: { Authorization: `Bearer ${token}` } })
  if (!res.ok) throw new ApiError('Could not load the photo.', res.status)
  const url = URL.createObjectURL(await res.blob())
  blobCache.set(id, url)
  return url
}
export const clearFileCache = () => { blobCache.forEach((u) => URL.revokeObjectURL(u)); blobCache.clear() }
