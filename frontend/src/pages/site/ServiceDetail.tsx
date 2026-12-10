import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { SmartLink, go } from '../../components/SmartLink'
import { appHref } from '../../mode'
import {
  ArrowRight, CalendarDays, CheckCircle2, CircleCheck, Clock, Leaf, PawPrint, ShieldCheck, Target, Timer, Zap,
} from 'lucide-react'
import { api } from '../../api'
import { useAuth } from '../../auth'
import { Eyebrow, IconCircle, PestIcon, Photo, SERVICE_FALLBACK, serviceImage, Stars, TwoTone, SkeletonPage } from '../../components/site/bits'
import { useInspection } from '../../components/site/Inspection'
import { RatingSummary, ReviewCards, TrustedLine, useReviews } from '../../components/site/Reviews'
import { ErrorText, useCachedGet } from '../../components/ui'
import type { Quote, ServiceItem } from '../../types'
import { formatINR } from '../../utils'
import { ProcessSteps, pairs } from './Home'

const lines = (s?: string) => (s ?? '').split('\n').map((l) => l.trim()).filter(Boolean)
const rupees = (n: number) => formatINR(n).replace(/\.00$/, '')
/** "Droppings (small black specks) in cabinets" -> "Droppings" */
/** Short heading for a sign: the part before "in/on/under/near…", at most 4 words. */
const signTitle = (x: string) =>
  x.split(/\s*[(,;:–-]\s*|\s+(?:in|on|under|inside|behind|near|at|around|along|from|after|during|or|and|with|especially)\s+/i)[0]
    .split(' ').slice(0, 4).join(' ')

/** Picture icon for a sign, matched on its wording; otherwise the service's pest icon. */
function signImage(x: string, pestType?: string) {
  const t = x.toLowerCase()
  const icon = (n: string) => `/images/site/icons/sign-${n}.webp`
  if (/cockroach|roach/.test(t)) return icon('cockroach')
  if (/dropping|specks|faec|feces|pellet|frass/.test(t)) return icon(pestType === 'RODENT' ? 'rodent-droppings' : 'droppings')
  if (/gnaw/.test(t)) return icon('gnaw')
  if (/wire|cable|chew/.test(t)) return icon('wires')
  if (/sound|noise|scratch|squeak|hear/.test(t)) return icon('sounds')
  if (/grease|greasy|rub mark|smear|stain/.test(t)) return icon('grease')
  if (/nest|shredded/.test(t)) return icon('nest')
  return undefined
}

export function SiteServiceDetail() {
  const { slug } = useParams()
  const { open } = useInspection()
  const { config } = useAuth()
  const { data: s, loading, error } = useCachedGet<ServiceItem>(`/api/catalog/services/slug/${slug}`)
  const { data: reviews } = useReviews(s?.id)
  const { data: allReviews } = useReviews()

  if (loading) return <SkeletonPage />
  if (error || !s) {
    return (
      <div className="site-section center stack">
        <ErrorText error={error ?? 'Service not found'} />
        <Link to="/services" className="btn btn-primary">See all services</Link>
      </div>
    )
  }

  const commercial = s.category === 'COMMERCIAL'
  const pestLabel = s.name.replace(/\s+(Control|Treatment|Management|Pest Control).*$/i, '').trim() || s.name
  const highlights = pairs(s.highlights)
  const steps = pairs(s.processSteps)
  const tips = pairs(s.tips)
  const signs = lines(s.signs)
  const inclusions = lines(s.inclusions)
  const shown = reviews && reviews.reviews.length > 0 ? reviews : allReviews
  const nameParts = s.name.split(' ')
  const accentWord = nameParts.length > 1 ? nameParts.slice(0, -1).join(' ') : s.name
  const lastWord = nameParts.length > 1 ? nameParts[nameParts.length - 1] : ''

  return (
    <div className="site-page">
      <section className="hero-dark">
        <div className="hero-dark-inner">
          <div className="hero-copy">
            <Eyebrow>Safe • Effective • Long Lasting</Eyebrow>
            <TwoTone first={`Professional ${accentWord}`} second={`${lastWord} for ${commercial ? 'Commercial Properties' : 'Homes'} in ${config?.region ?? 'Bengaluru'}`} />
            <p className="lead">{s.tagline ?? s.description}</p>
            <div className="hero-ticks">
              <span><IconCircle size="sm" solid><PawPrint size={14} /></IconCircle> Safe for Family &amp; Pets</span>
              <span><IconCircle size="sm" solid><Target size={14} /></IconCircle> Targets Root Cause</span>
              <span><IconCircle size="sm" solid><Clock size={14} /></IconCircle> Long Lasting Protection</span>
            </div>
            <div className="row wrap">
              <button className="btn btn-primary btn-lg" onClick={() => open(pestLabel)}><CalendarDays size={18} /> Get a Free Inspection</button>
              <SmartLink to={appHref(`/book/${s.id}`)} className="btn btn-ghost-light btn-lg">Book Online <ArrowRight size={18} /></SmartLink>
            </div>
          </div>
          <div className="hero-photo">
            <Photo src={serviceImage(s.slug, s.imageUrl)} fallback={SERVICE_FALLBACK} alt={`${s.name} in progress`} width={1280} height={720} priority sizes="(max-width: 900px) 100vw, 50vw" icon={<PestIcon pestType={s.pestType} size={64} />} />
            {allReviews && allReviews.reviewCount > 0 && (
              <div className="hero-badge">
                <ShieldCheck size={34} />
                <div><b><TrustedLine data={allReviews} min={1} /></b>
                  <small><Stars value={allReviews.averageRating} size={13} /> {allReviews.averageRating.toFixed(1)}/5 customer rating</small></div>
              </div>
            )}
          </div>
        </div>
      </section>

      {highlights.length > 0 && (
        <div className="site-section" style={{ paddingTop: 0, paddingBottom: 0 }}>
          <div className="highlight-row">
            {highlights.slice(0, 3).map((h, i) => (
              <div key={h.title} className="highlight">
                <IconCircle size="lg">{[<ShieldCheck key="a" size={26} />, <Target key="b" size={26} />, <Leaf key="c" size={26} />][i]}</IconCircle>
                <div><b>{h.title}</b><p>{h.text}</p></div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tips.length > 0 && (
        <section className="site-section">
          <div className="tips-band">
            <h3><ShieldCheck size={30} className="text-green" /> Prevention Starts at Home<br /><small className="muted">Simple steps today for a safer tomorrow.</small></h3>
            <div className="tips">
              {tips.map((t) => <div key={t.title} className="tip"><CircleCheck size={18} className="text-green" /><span><b>{t.title}</b>{t.text}</span></div>)}
            </div>
          </div>
        </section>
      )}

      {signs.length > 0 && (
        <section className="site-section">
          <div className="signs-grid">
            <div className="side-title">
              <h2>Signs of {pestLabel} Infestation</h2>
              <p>Spot these signs early and act before the problem spreads.</p>
            </div>
            <div className="signs-cards">
              {signs.map((x) => (
                <div key={x} className="sign-card">
                  {signImage(x, s.pestType)
                    ? <img src={signImage(x, s.pestType)} alt="" className="sign-img" width={56} height={56} loading="lazy" decoding="async" />
                    : <span className="sign-icon"><PestIcon pestType={s.pestType} size={26} /></span>}
                  <b>{signTitle(x)}</b>
                  {x}
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="site-section" id="process">
        <div className="signs-grid">
          <div className="side-title">
            <span className="eyebrow-green">Our process</span>
            <h2>{steps.length > 3 ? `${steps.length}-Step Treatment Process` : 'Our Treatment Process'}</h2>
            <p>A proven process for complete, long-term control.</p>
          </div>
          <ProcessSteps steps={steps} />
        </div>
      </section>

      <section className="site-section">
        <Pricing service={s} inclusions={inclusions} onBook={() => open(pestLabel)} />
      </section>

      <section className="site-section reviews-row">
        {shown && shown.reviewCount > 0 ? (
          <>
            <RatingSummary data={shown} />
            <ReviewCards data={shown} limit={2} />
          </>
        ) : (
          <div className="rating-summary">
            <h3>Questions about {pestLabel.toLowerCase()}?</h3>
            <span className="muted small">Our experts can advise on the phone or after a free inspection.</span>
          </div>
        )}
        <div className="cta-side">
          <button className="btn btn-primary btn-lg btn-block" onClick={() => open(pestLabel)}>Book Inspection <ArrowRight size={18} /></button>
          <span className="cta-points"><Zap size={14} /> Quick booking • <ShieldCheck size={14} /> Expert technicians • <Timer size={14} /> Hassle-free</span>
        </div>
      </section>
    </div>
  )
}

/** BHK plans (priced live from the server) for per-BHK services; a single price card otherwise. */
function Pricing({ service: s, inclusions, onBook }: { service: ServiceItem; inclusions: string[]; onBook: () => void }) {
  const navigate = useNavigate()
  const [plans, setPlans] = useState<{ label: string; quote: Quote; bhk?: number; area?: number }[]>([])

  useEffect(() => {
    const variants: { label: string; bhk?: number; area?: number }[] = s.pricingUnit === 'PER_BHK'
      ? [{ label: '1 BHK', bhk: 1 }, { label: '2 BHK', bhk: 2 }, { label: '3 BHK', bhk: 3 }]
      : s.pricingUnit === 'PER_SQFT'
        ? [{ label: 'Up to 1,000 sq ft', area: 1000 }, { label: '2,500 sq ft', area: 2500 }, { label: '5,000 sq ft', area: 5000 }]
        : []
    Promise.all(variants.map((v) => api.post<Quote>('/api/catalog/quote', { serviceId: s.id, bhk: v.bhk, areaSqft: v.area })
      .then((quote) => ({ ...v, quote }))))
      .then(setPlans).catch(() => setPlans([]))
  }, [s])

  const features = inclusions.length ? inclusions : [s.warrantyDays > 0 ? `${s.warrantyDays}-day service warranty` : 'Professional treatment', 'Safe & odourless']

  if (plans.length === 0) {
    return (
      <div className="plans plans-single">
        <div className="side-title"><span className="pill-green">Pricing</span><h2>Transparent Pricing</h2><p>No hidden charges. GST invoice included.</p></div>
        <div className="plan plan-popular">
          <h4>One time treatment</h4>
          <div className="plan-price">{rupees(s.basePrice)}</div>
          <small className="muted">+ {s.gstRate}% GST</small>
          <ul>{features.map((f) => <li key={f}><CheckCircle2 size={15} /> {f}</li>)}</ul>
          <SmartLink to={appHref(`/book/${s.id}`)} className="btn btn-primary btn-sm">Book Now</SmartLink>
        </div>
        <BookCard onBook={onBook} />
      </div>
    )
  }

  return (
    <div className="plans">
      <div className="side-title">
        <span className="pill-green">Pricing plans</span>
        <h2>Transparent Pricing, Lasting Protection</h2>
        <p>Choose the plan that's right for your {s.category === 'COMMERCIAL' ? 'premises' : 'home'}.</p>
      </div>
      {plans.map((p, i) => (
        <div key={p.label} className={`plan ${i === 1 ? 'plan-popular' : ''}`}>
          {i === 1 && <span className="plan-tag">MOST POPULAR</span>}
          <h4>{p.label}</h4>
          <div className="plan-price">{rupees(p.quote.subtotal)}</div>
          <small className="muted">One time treatment + GST</small>
          <ul>{features.slice(0, 4).map((f) => <li key={f}><CheckCircle2 size={15} /> {f}</li>)}</ul>
          <button className={`btn btn-sm ${i === 1 ? 'btn-green' : 'btn-outline'}`}
            onClick={() => go(appHref(`/book/${s.id}?${p.bhk ? `bhk=${p.bhk}` : `area=${p.area}`}`), navigate)}>BOOK NOW</button>
        </div>
      ))}
      <BookCard onBook={onBook} />
    </div>
  )
}

function BookCard({ onBook }: { onBook: () => void }) {
  return (
    <div className="book-card">
      <ShieldCheck size={40} />
      <h3>Book Now for Hassle-Free Service</h3>
      <p>Quick booking. Expert technicians. Safe treatment.</p>
      <button className="btn" onClick={onBook}>BOOK YOUR INSPECTION <ArrowRight size={16} /></button>
      <small><ShieldCheck size={13} /> 100% Safe • Trusted • Effective</small>
    </div>
  )
}
