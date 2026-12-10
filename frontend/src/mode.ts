/**
 * The frontend builds in one of three modes (set by `vite build --mode site|app`):
 *
 *  - site: public marketing website only (www.yourdomain.com). No login anywhere.
 *  - app:  login portal and the signed-in application (app.yourdomain.com).
 *  - all:  both together on one origin; the default for local development.
 *
 * VITE_APP_URL / VITE_SITE_URL tell each build where the other one lives.
 */
export type AppMode = 'site' | 'app' | 'all'

export const MODE: AppMode = (import.meta.env.VITE_APP_MODE as AppMode | undefined) ?? 'all'

const trimSlash = (u?: string) => (u ?? '').trim().replace(/\/+$/, '')
export const APP_URL = trimSlash(import.meta.env.VITE_APP_URL as string | undefined)
export const SITE_URL = trimSlash(import.meta.env.VITE_SITE_URL as string | undefined)

/** URL of a page in the app portal (absolute when the website is deployed on its own). */
export const appHref = (path: string) => (MODE === 'site' && APP_URL ? APP_URL + path : path)

/** URL of a page on the public website (absolute when the app is deployed on its own). */
export const siteHref = (path: string) => (MODE === 'app' && SITE_URL ? SITE_URL + path : path)

export const isAbsolute = (href: string) => /^https?:\/\//i.test(href)

/** Public marketing pages. Everything else belongs to the app portal. */
const SITE_PATHS = [/^\/$/, /^\/services(\/[^/]+)?\/?$/, /^\/about\/?$/, /^\/contact\/?$/, /^\/book-now\/?$/,
  /^\/amc-plans\/?$/, /^\/tips(\/[^/]+)?\/?$/, /^\/privacy\/?$/, /^\/terms\/?$/, /^\/business\/?$/,
  /^\/commercial-pest-control\/?$/, /^\/residential-pest-control\/?$/]

export const isSitePath = (pathname: string) => SITE_PATHS.some((r) => r.test(pathname))
