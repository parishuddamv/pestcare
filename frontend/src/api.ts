const BASE = (import.meta.env.VITE_API_BASE as string | undefined) ?? ''
const TOKEN_KEY = 'pestcare_token'

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message)
  }
}

export function getToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

export function setToken(token: string | null) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token)
    else localStorage.removeItem(TOKEN_KEY)
  } catch {
    /* storage unavailable: session lasts until reload */
  }
}

let onUnauthorized: (() => void) | null = null
export function setUnauthorizedHandler(fn: () => void) {
  onUnauthorized = fn
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = {}
  const token = getToken()
  if (token) headers.Authorization = `Bearer ${token}`
  let payload: BodyInit | undefined
  if (body instanceof FormData) payload = body
  else if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
    payload = JSON.stringify(body)
  }
  const res = await fetch(BASE + path, { method, headers, body: payload })
  if (method !== 'GET') clearCache() // any change may affect cached public data
  if (res.status === 401 && token) onUnauthorized?.()
  if (!res.ok) {
    let message = `Request failed (${res.status})`
    try {
      const data = await res.json()
      if (data?.message) message = data.message
    } catch {
      /* not JSON */
    }
    throw new ApiError(res.status, message)
  }
  const text = await res.text()
  return (text ? JSON.parse(text) : undefined) as T
}

export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, body ?? {}),
  put: <T>(path: string, body?: unknown) => request<T>('PUT', path, body ?? {}),
  upload: <T>(path: string, form: FormData) => request<T>('POST', path, form),
  del: <T>(path: string) => request<T>('DELETE', path),
}

/** Fetches an authenticated file (PDF, image) and returns an object URL. */
export async function fetchBlobUrl(path: string): Promise<string> {
  const token = getToken()
  const res = await fetch(BASE + path, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
  if (!res.ok) throw new ApiError(res.status, 'Could not load file')
  return URL.createObjectURL(await res.blob())
}

export async function downloadFile(path: string, filename: string) {
  const url = await fetchBlobUrl(path)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

/* ---- Cached public reads -------------------------------------------------
 * Catalogue, blog, reviews and config change rarely. Each URL is fetched once,
 * concurrent callers share the same request, and results are reused for a few
 * minutes, so pages and header/footer don't refetch the same data. */
interface CacheEntry { at: number; promise: Promise<unknown>; value?: unknown; done: boolean }
const cache = new Map<string, CacheEntry>()
const CACHE_TTL = 5 * 60_000

export function cachedGet<T>(path: string, ttl = CACHE_TTL): Promise<T> {
  const hit = cache.get(path)
  if (hit && (!hit.done || Date.now() - hit.at < ttl)) return hit.promise as Promise<T>
  const entry: CacheEntry = { at: Date.now(), done: false, promise: Promise.resolve() }
  entry.promise = request<T>('GET', path).then(
    (v) => { entry.value = v; entry.done = true; entry.at = Date.now(); return v },
    (e) => { cache.delete(path); throw e },
  )
  cache.set(path, entry)
  return entry.promise as Promise<T>
}

/** Value already in the cache (fresh), for rendering instantly without a loading state. */
export function peekCache<T>(path: string): T | undefined {
  const hit = cache.get(path)
  return hit?.done && Date.now() - hit.at < CACHE_TTL ? (hit.value as T) : undefined
}

/** Drop cached reads (e.g. after an admin edits the catalogue). */
export function clearCache(prefix = '') {
  for (const k of cache.keys()) if (k.startsWith(prefix)) cache.delete(k)
}
