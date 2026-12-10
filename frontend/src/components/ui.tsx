import { useEffect, useState, type ReactNode } from 'react'
import { cachedGet, fetchBlobUrl, peekCache } from '../api'
import { pretty, statusTone } from '../utils'

export function Badge({ status }: { status: string }) {
  const tone = (statusTone as Record<string, string>)[status] ?? 'muted'
  return <span className={`badge badge-${tone}`}>{pretty(status)}</span>
}

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className={`modal ${wide ? 'modal-wide' : ''}`} onClick={(e) => e.stopPropagation()} role="dialog" aria-label={title}>
        <div className="modal-head">
          <h3>{title}</h3>
          <button className="icon-btn" onClick={onClose} aria-label="Close">×</button>
        </div>
        {children}
      </div>
    </div>
  )
}

export function ErrorText({ error }: { error?: string | null }) {
  return error ? <p className="error">{error}</p> : null
}

export function Loading() {
  return <div className="loading">Loading…</div>
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>
}

export function Stat({ label, value, tone }: { label: string; value: ReactNode; tone?: string }) {
  return (
    <div className={`stat ${tone ? 'stat-' + tone : ''}`}>
      <div className="stat-value">{value}</div>
      <div className="stat-label">{label}</div>
    </div>
  )
}

/** Image behind auth (job photos, signatures). */
export function AuthImage({ path, alt, className }: { path: string; alt: string; className?: string }) {
  const [src, setSrc] = useState<string>()
  useEffect(() => {
    let url: string | undefined
    fetchBlobUrl(path).then((u) => { url = u; setSrc(u) }).catch(() => setSrc(undefined))
    return () => { if (url) URL.revokeObjectURL(url) }
  }, [path])
  return src ? <img src={src} alt={alt} className={className} /> : <div className={`img-placeholder ${className ?? ''}`} />
}

/** Small hook for loading data with reload support. */
/** Like useLoad for a cached public GET: shows cached data instantly and never requests the same URL twice. */
export function useCachedGet<T>(path: string | null) {
  const [state, setState] = useState<{ path: string | null; data?: T; error: string | null }>(() => ({
    path, data: path ? peekCache<T>(path) : undefined, error: null,
  }))
  useEffect(() => {
    if (!path) return
    let alive = true
    const cached = peekCache<T>(path)
    setState({ path, data: cached, error: null })
    if (cached !== undefined) return
    cachedGet<T>(path)
      .then((d) => { if (alive) setState({ path, data: d, error: null }) })
      .catch((e) => { if (alive) setState({ path, data: undefined, error: e instanceof Error ? e.message : 'Failed to load' }) })
    return () => { alive = false }
  }, [path])
  const current = state.path === path
  return {
    data: current ? state.data : undefined,
    error: current ? state.error : null,
    loading: !!path && (!current || (state.data === undefined && !state.error)),
  }
}

export function useLoad<T>(loader: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T>()
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [tick, setTick] = useState(0)
  useEffect(() => {
    let alive = true
    setLoading(true)
    loader()
      .then((d) => { if (alive) { setData(d); setError(null) } })
      .catch((e) => { if (alive) setError(e instanceof Error ? e.message : 'Failed to load') })
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick])
  return { data, setData, error, loading, reload: () => setTick((t) => t + 1) }
}
