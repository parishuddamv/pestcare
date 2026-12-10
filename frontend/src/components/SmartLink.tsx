import { useEffect, type ReactNode } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { appHref, isAbsolute, siteHref } from '../mode'
import { Loading } from './ui'

/** A link that becomes a plain <a> when it points to the other subdomain. */
export function SmartLink({ to, className, children, newTab }: { to: string; className?: string; children: ReactNode; newTab?: boolean }) {
  if (isAbsolute(to)) {
    return <a href={to} className={className} {...(newTab ? { target: '_blank', rel: 'noreferrer' } : {})}>{children}</a>
  }
  return <Link to={to} className={className}>{children}</Link>
}

export function go(href: string, navigate: (to: string) => void) {
  if (isAbsolute(href)) window.location.assign(href)
  else navigate(href)
}

function Hop({ href, fallback }: { href: string; fallback: string }) {
  useEffect(() => {
    if (isAbsolute(href)) window.location.replace(href)
  }, [href])
  return isAbsolute(href) ? <Loading /> : <Navigate to={fallback} replace />
}

/** On the public website build: send app URLs (/login, /admin, /bookings/12…) to the app subdomain. */
export function ToApp() {
  const { pathname, search, hash } = useLocation()
  return <Hop href={appHref(pathname + search + hash)} fallback="/" />
}

/** On the app build: send website URLs (/services, /about…) to the public website. */
export function ToSite() {
  const { pathname, search, hash } = useLocation()
  return <Hop href={siteHref(pathname + search + hash)} fallback="/login" />
}
