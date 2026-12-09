import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../api'
import { Loading, useLoad } from '../../components/ui'
import type { ServiceItem } from '../../types'
import { formatINR, pestIcon } from '../../utils'

export function priceHint(s: ServiceItem) {
  if (s.pricingUnit === 'PER_BHK') return `from ${formatINR(s.basePrice)} (1 BHK)`
  if (s.pricingUnit === 'PER_SQFT') return `${formatINR(s.unitPrice)}/sq ft, min ${formatINR(s.basePrice)}`
  return formatINR(s.basePrice)
}

export function Home() {
  const [tab, setTab] = useState<'RESIDENTIAL' | 'COMMERCIAL'>('RESIDENTIAL')
  const { data, loading } = useLoad(() => api.get<ServiceItem[]>(`/api/catalog/services?category=${tab}`), [tab])

  return (
    <>
      <section className="hero">
        <h1>Pest-free homes and businesses</h1>
        <p>Certified technicians, odourless and child-safe treatments, service warranty, and GST invoices.</p>
        <div className="hero-points">
          <span>✅ Trained & verified staff</span>
          <span>🧾 GST invoice</span>
          <span>💳 UPI / cards / pay after service</span>
          <span>🔁 Free re-treatment within warranty</span>
        </div>
      </section>

      <div className="tabs">
        <button className={tab === 'RESIDENTIAL' ? 'tab tab-on' : 'tab'} onClick={() => setTab('RESIDENTIAL')}>🏠 Homes</button>
        <button className={tab === 'COMMERCIAL' ? 'tab tab-on' : 'tab'} onClick={() => setTab('COMMERCIAL')}>🏢 Commercial</button>
      </div>

      {tab === 'COMMERCIAL' && (
        <div className="callout">
          <div>
            <b>Restaurants, offices, warehouses?</b> Get an Annual Maintenance Contract with scheduled visits,
            service reports and 15% off single-visit prices.
          </div>
          <Link to="/business" className="btn btn-primary btn-sm">Get AMC quote</Link>
        </div>
      )}

      {loading ? <Loading /> : (
        <div className="cards">
          {data?.map((s) => (
            <article key={s.id} className="card service-card">
              <div className="service-icon">{pestIcon[s.pestType] ?? '🛡️'}</div>
              <h3>{s.name}</h3>
              <p className="muted">{s.description}</p>
              <div className="service-meta">
                <span>{priceHint(s)}</span>
                {s.warrantyDays > 0 && <span>{s.warrantyDays}-day warranty</span>}
              </div>
              <Link to={`/book/${s.id}`} className="btn btn-primary">Book now</Link>
            </article>
          ))}
        </div>
      )}
    </>
  )
}
