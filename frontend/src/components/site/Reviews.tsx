import { Quote, Star } from 'lucide-react'
import { api } from '../../api'
import type { ReviewSummary } from '../../types'
import { useLoad } from '../ui'
import { Stars } from './bits'

export function useReviews(serviceId?: number) {
  return useLoad(() => api.get<ReviewSummary>(`/api/catalog/reviews${serviceId ? `?serviceId=${serviceId}` : ''}`), [serviceId])
}

/**
 * Real ratings left by customers after completed jobs. Hidden until there is at least one,
 * so the site never shows invented testimonials.
 */
export function ReviewCards({ data, limit = 3 }: { data?: ReviewSummary; limit?: number }) {
  if (!data || data.reviews.length === 0) return null
  return (
    <div className="review-cards">
      {data.reviews.slice(0, limit).map((r, i) => (
        <figure key={i} className="review-card">
          <Quote size={22} className="quote-mark" />
          <blockquote>{r.text}</blockquote>
          <figcaption>
            <span className="avatar">{r.name.charAt(0)}</span>
            <span><b>{r.name}</b><small>{r.city}</small></span>
            <Stars value={r.rating} size={14} />
          </figcaption>
        </figure>
      ))}
    </div>
  )
}

export function RatingSummary({ data }: { data?: ReviewSummary }) {
  if (!data || data.reviewCount === 0) return null
  return (
    <div className="rating-summary">
      <h3><Star size={22} className="star-fill" /> What Our Customers Say</h3>
      <div className="row"><Stars value={data.averageRating} size={18} /> <b>{data.averageRating.toFixed(1)}/5</b></div>
      <span className="muted small">Based on {data.reviewCount.toLocaleString('en-IN')} customer review{data.reviewCount === 1 ? '' : 's'}</span>
    </div>
  )
}

/** "Trusted by N homes" only once the number means something. */
export function TrustedLine({ data, min = 50 }: { data?: ReviewSummary; min?: number }) {
  if (!data || data.homesServed < min) return null
  return <>Trusted by {data.homesServed.toLocaleString('en-IN')}+ homes &amp; businesses</>
}
