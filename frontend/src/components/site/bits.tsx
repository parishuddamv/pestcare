import { useEffect, useState, type ReactNode } from 'react'
import {
  Award, Bed, Bug, Droplets, Headphones, House, ImageIcon, Leaf, Rat, ShieldCheck, Sparkles, SprayCan, Star, CalendarCheck,
} from 'lucide-react'
import type { AppConfig } from '../../types'

/** Line icon per pest type, shown in a soft green circle like the designs. */
export function PestIcon({ pestType, size = 22 }: { pestType: string; size?: number }) {
  const props = { size, strokeWidth: 1.8 }
  switch (pestType) {
    case 'COCKROACH': return <Bug {...props} />
    case 'BEDBUG': return <Bed {...props} />
    case 'RODENT': return <Rat {...props} />
    case 'MOSQUITO': return <Droplets {...props} />
    case 'TERMITE': return <House {...props} />
    case 'DISINFECTION': return <Sparkles {...props} />
    default: return <SprayCan {...props} />
  }
}

export function IconCircle({ children, size = 'md', solid }: { children: ReactNode; size?: 'sm' | 'md' | 'lg'; solid?: boolean }) {
  return <span className={`icon-circle icon-circle-${size} ${solid ? 'icon-circle-solid' : ''}`}>{children}</span>
}

/** Services that have a photo in public/images/site/photos/services/ (others use the SVG illustration). */
const SERVICE_PHOTOS = new Set([
  'general-pest-control', 'apartment-society-pest-control', 'commercial-pest-management', 'cockroach-control',
  'termite-treatment', 'rodent-control', 'vehicle-pest-control', 'bed-bug-treatment', 'mosquito-control',
  'restaurant-pest-management', 'commercial-termite-treatment', 'disinfection-sanitisation',
])

/** Site photo URL (1280px WebP; a 640px "-640" copy sits next to it for small screens and cards). */
export const sitePhoto = (name: string) => `/images/site/photos/${name}.webp`

/** Image for a service: admin-uploaded photo, else our photo, else the brand illustration. */
export const serviceImage = (slug: string, override?: string) =>
  override || (SERVICE_PHOTOS.has(slug) ? sitePhoto(`services/${slug}`) : `/images/site/services/${slug}.svg`)
export const SERVICE_FALLBACK = '/images/site/services/general-pest-control.svg'

/** Responsive srcset for our own photos (name.webp → name-640.webp + name.webp). */
const srcSetFor = (src: string) =>
  /^\/images\/site\/photos\/.+\.webp$/.test(src) ? `${src.replace(/\.webp$/, '-640.webp')} 640w, ${src} 1280w` : undefined

/**
 * Image slot. Tries `src`, then `fallback`, then shows a branded placeholder, so the layout never breaks.
 * width/height reserve space (no layout shift); `priority` is for the one above-the-fold hero image.
 */
export function Photo({ src, fallback, alt, className, icon, width = 640, height = 360, priority, sizes }: {
  src?: string; fallback?: string; alt: string; className?: string; icon?: ReactNode; width?: number; height?: number; priority?: boolean
  /** How wide the image shows, for picking the 640 or 1280 copy. Defaults to card size. */
  sizes?: string
}) {
  const [current, setCurrent] = useState(src || fallback)
  const [failed, setFailed] = useState(!src && !fallback)
  useEffect(() => {
    setCurrent(src || fallback)
    setFailed(!src && !fallback)
  }, [src, fallback])
  if (failed || !current) {
    return (
      <div className={`photo-ph ${className ?? ''}`} role="img" aria-label={alt}>
        {icon ?? <ImageIcon size={36} strokeWidth={1.4} />}
      </div>
    )
  }
  return (
    <img src={current} srcSet={srcSetFor(current)} sizes={srcSetFor(current) ? (sizes ?? '(max-width: 680px) 100vw, 400px') : undefined}
      alt={alt} className={className} width={width} height={height} decoding="async"
      loading={priority ? 'eager' : 'lazy'} {...(priority ? { fetchpriority: 'high' } : {})}
      onError={() => (fallback && current !== fallback ? setCurrent(fallback) : setFailed(true))} />
  )
}

export function Stars({ value, size = 16 }: { value: number; size?: number }) {
  return (
    <span className="stars-row" aria-label={`${value} out of 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} size={size} className={n <= Math.round(value) ? 'star-fill' : 'star-empty'} />
      ))}
    </span>
  )
}

/** Heading with the second part in the accent colour and a short underline, as in the designs. */
export function TwoTone({ first, second, as = 'h1', inline }: { first: string; second?: string; as?: 'h1' | 'h2'; inline?: boolean }) {
  const Tag = as
  return (
    <>
      <Tag className={`two-tone ${as === 'h2' ? 'two-tone-sm' : ''}`}>
        {first}{second && (inline ? ' ' : <br />)}{second && <span className="accent">{second}</span>}
      </Tag>
      <span className="underline-bar" />
    </>
  )
}

export function Eyebrow({ children, icon }: { children: ReactNode; icon?: ReactNode }) {
  return <span className="eyebrow">{icon ?? <ShieldCheck size={16} />}{children}</span>
}

export function FeatureStrip() {
  const items = [
    { icon: <Leaf />, title: 'Eco-Friendly Solutions', text: 'Safe for you and nature' },
    { icon: <ShieldCheck />, title: 'Trained Technicians', text: 'Background-verified professionals' },
    { icon: <CalendarCheck />, title: 'On-Time Service', text: 'Punctual, reliable and hassle-free' },
    { icon: <Headphones />, title: 'Customer Support', text: "We're here to help" },
  ]
  return (
    <section className="feature-strip">
      {items.map((i) => (
        <div key={i.title} className="feature-item">
          <span className="feature-icon">{i.icon}</span>
          <div><b>{i.title}</b><span>{i.text}</span></div>
        </div>
      ))}
    </section>
  )
}

export function waLink(config: AppConfig | null, text = 'Hi, I need help with pest control.') {
  const n = (config?.whatsapp ?? '').replace(/\D/g, '').slice(-10)
  return `https://wa.me/91${n}?text=${encodeURIComponent(text)}`
}

export function telLink(config: AppConfig | null) {
  return `tel:${(config?.companyPhone ?? '').replace(/[^\d+]/g, '')}`
}

export function brandName(config: AppConfig | null) {
  return (config?.companyName ?? 'PestCare').replace(/\s+(Services\s+)?(Pvt\.?\s*Ltd\.?|Private Limited|LLP)$/i, '').replace(/\s+Services$/i, '')
}

export { Award }

/** Built-in Bengaluru localities, grouped by zone. Used when the server's area list is not available. */
export const AREA_ZONES: { zone: string; areas: string[] }[] = [
  { zone: 'East', areas: ['Whitefield', 'Marathahalli', 'Bellandur', 'Sarjapur Road', 'Indiranagar', 'KR Puram'] },
  { zone: 'South', areas: ['Koramangala', 'HSR Layout', 'BTM Layout', 'Jayanagar', 'JP Nagar', 'Electronic City', 'Banashankari'] },
  { zone: 'North', areas: ['Hebbal', 'Yelahanka', 'RT Nagar', 'Hennur', 'Thanisandra'] },
  { zone: 'West & Central', areas: ['Malleshwaram', 'Rajajinagar', 'Basavanagudi', 'Vijayanagar', 'MG Road'] },
]

/** Areas served: the configured list (SITE_CITIES) when loaded, else the built-in list. */
export function serviceAreas(config: AppConfig | null): string[] {
  return config?.cities?.length ? config.cities : AREA_ZONES.flatMap((z) => z.areas)
}

/** The served areas grouped by zone; configured areas not in a known zone go under "More areas". */
export function areaGroups(config: AppConfig | null): { zone: string; areas: string[] }[] {
  const areas = serviceAreas(config)
  const known = new Map(AREA_ZONES.flatMap((z) => z.areas.map((a) => [a.toLowerCase(), z.zone] as const)))
  const groups = AREA_ZONES.map((z) => ({ zone: z.zone, areas: areas.filter((a) => known.get(a.toLowerCase()) === z.zone) }))
  const other = areas.filter((a) => !known.has(a.toLowerCase()))
  if (other.length) groups.push({ zone: 'More areas', areas: other })
  return groups.filter((g) => g.areas.length)
}
