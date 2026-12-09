import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Award, Briefcase, Building, CalendarDays, CheckCircle2, FileText, IndianRupee, Leaf, Phone, ShieldCheck,
} from 'lucide-react'
import { api } from '../../api'
import { useAuth } from '../../auth'
import { AddressPicker } from '../../components/AddressPicker'
import { OtpLogin } from '../../components/OtpLogin'
import { IconCircle, telLink } from '../../components/site/bits'
import { ErrorText, useLoad } from '../../components/ui'
import type { Contract, Frequency, Quote, ServiceItem } from '../../types'
import { errorMessage, formatINR, pretty, todayIST } from '../../utils'

interface Plan {
  key: 'HOMES' | 'APARTMENTS' | 'OFFICES'
  title: string
  sub: string
  text: string
  icon: React.ReactNode
  points: string[]
  serviceSlug: string
  propertyType: string
  bhk?: number
  area?: number
}

const PLANS: Plan[] = [
  { key: 'HOMES', title: 'Homes', sub: 'Ideal for independent houses & villas', text: 'Complete pest control protection for your home and family.',
    icon: <ShieldCheck size={26} />, serviceSlug: 'general-pest-control', propertyType: 'INDEPENDENT_HOUSE', bhk: 3,
    points: ['General pest control (cockroaches, ants, etc.)', 'Rodent control', 'Bed bug treatment (as required)', 'Inspection report after every visit'] },
  { key: 'APARTMENTS', title: 'Apartments', sub: 'Perfect for flats & apartment units', text: 'Tailored protection for apartment living spaces.',
    icon: <Building size={26} />, serviceSlug: 'general-pest-control', propertyType: 'APARTMENT', bhk: 2,
    points: ['Unit pest control', 'Rodent & crawling insect control', 'Odour-free & child-safe treatments', 'Coordination with residents association'] },
  { key: 'OFFICES', title: 'Offices', sub: 'Built for commercial workspaces', text: 'Professional pest management for offices & workplaces.',
    icon: <Briefcase size={26} />, serviceSlug: 'commercial-pest-management', propertyType: 'OFFICE', area: 2000,
    points: ['Comprehensive office pest control', 'High-risk area treatment', 'Scheduled visits with minimal disruption', 'Compliance & documentation support'] },
]

/** AMC landing page with three plans and the instant quote form. */
export function SiteAmcPlans() {
  const { config } = useAuth()
  const { data: services } = useLoad(() => api.get<ServiceItem[]>('/api/catalog/services'))
  const [chosen, setChosen] = useState<Plan | null>(null)
  const [from, setFrom] = useState<Record<string, number>>({})
  const formRef = useRef<HTMLDivElement>(null)

  // "From" price per plan: yearly AMC price for the plan's default size (quarterly, 15% off single visits)
  useEffect(() => {
    if (!services) return
    PLANS.forEach((p) => {
      const s = services.find((x) => x.slug === p.serviceSlug)
      if (!s) return
      api.post<Quote>('/api/catalog/quote', { serviceId: s.id, bhk: p.bhk, areaSqft: p.area })
        .then((q) => setFrom((m) => ({ ...m, [p.key]: Math.round(q.subtotal * 4 * 0.85) })))
        .catch(() => undefined)
    })
  }, [services])

  const choose = (p: Plan) => {
    setChosen(p)
    setTimeout(() => formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50)
  }

  return (
    <div className="site-page">
      <section className="site-section amc-hero">
        <div className="hero-copy">
          <span className="eyebrow-green"><ShieldCheck size={16} /> Peace of mind, all year round</span>
          <h1 className="two-tone">AMC Annual<br />Maintenance Contract</h1>
          <p className="lead">Professional pest control protection for your home, apartment or office in {config?.region}.
            Regular visits. Guaranteed follow-ups. Healthier, safer spaces.</p>
          <span className="underline-bar" />
          <div className="hero-ticks">
            <span><IconCircle size="md" solid><ShieldCheck size={18} /></IconCircle> YEAR-ROUND PROTECTION</span>
            <span><IconCircle size="md"><CalendarDays size={18} /></IconCircle> SCHEDULED QUARTERLY VISITS</span>
            <span><IconCircle size="md"><Award size={18} /></IconCircle> EXPERT TEAM &amp; SAFE SOLUTIONS</span>
          </div>
        </div>
        <div className="amc-why">
          <h3><ShieldCheck size={40} /> Why Choose AMC?</h3>
          <ul>
            <li><CheckCircle2 size={20} /> 15% lower than booking visits one by one</li>
            <li><CheckCircle2 size={20} /> All visits scheduled for the year, with reminders</li>
            <li><CheckCircle2 size={20} /> Safe, effective &amp; eco-friendly solutions</li>
            <li><CheckCircle2 size={20} /> Service report and certificate after every visit</li>
          </ul>
        </div>
      </section>

      <section className="site-section">
        <div className="section-head">
          <h2>OUR AMC PLANS</h2>
          <p>Quarterly visits | Preventive treatment | Priority support | Peace of mind</p>
        </div>
        <div className="amc-plans">
          {PLANS.map((p) => (
            <div key={p.key} className={`amc-plan ${chosen?.key === p.key ? 'amc-plan-on' : ''}`}>
              <div className="amc-plan-head">
                <IconCircle size="lg">{p.icon}</IconCircle>
                <div><h3>{p.title}</h3><p>{p.sub}</p></div>
              </div>
              <p className="muted small">{p.text}</p>
              <div className="visits"><CalendarDays size={18} /> Quarterly visits (4 visits per year)</div>
              <ul>{p.points.map((x) => <li key={x}><CheckCircle2 size={15} /> {x}</li>)}</ul>
              {from[p.key] && <span className="from">From <b>{formatINR(from[p.key]).replace(/\.00$/, '')}</b>/year + GST</span>}
              <button className="btn btn-primary" onClick={() => choose(p)}><ShieldCheck size={17} /> CHOOSE {p.title.toUpperCase()} AMC</button>
            </div>
          ))}
        </div>
      </section>

      <section className="site-section">
        <div className="benefit-band six">
          <div className="benefit"><ShieldCheck size={30} className="text-green" /><div><b>Benefits of AMC</b><p>More than pest control: long-term protection.</p></div></div>
          <div className="benefit"><CalendarDays size={30} className="text-green" /><div><b>Scheduled Visits</b><p>Quarterly, planned in advance.</p></div></div>
          <div className="benefit"><IndianRupee size={30} className="text-green" /><div><b>Cost-Effective</b><p>Save 15% over single visits.</p></div></div>
          <div className="benefit"><FileText size={30} className="text-green" /><div><b>Visit Reports</b><p>Certificates for audits.</p></div></div>
          <div className="benefit"><Leaf size={30} className="text-green" /><div><b>Eco-Friendly</b><p>Safe treatments.</p></div></div>
        </div>
      </section>

      <section className="site-section" ref={formRef} id="quote">
        <AmcQuoteForm plan={chosen} services={services ?? []} />
      </section>

      <div className="areas-band">
        <div className="areas-band-inner between">
          <span><ShieldCheck size={34} /> Protect what matters most. Choose AMC today!</span>
          <button className="btn btn-primary" onClick={() => choose(chosen ?? PLANS[1])}>CHOOSE AMC – STAY PROTECTED ALL YEAR</button>
          <a className="area" href={telLink(config)}><Phone size={16} /> {config?.companyPhone}</a>
        </div>
      </div>
    </div>
  )
}

function AmcQuoteForm({ plan, services }: { plan: Plan | null; services: ServiceItem[] }) {
  const { user, config } = useAuth()
  const navigate = useNavigate()
  const [serviceId, setServiceId] = useState<number>()
  const [propertyType, setPropertyType] = useState('APARTMENT')
  const [area, setArea] = useState(1500)
  const [bhk, setBhk] = useState(2)
  const [frequency, setFrequency] = useState<Frequency>('QUARTERLY')
  const [startDate, setStartDate] = useState(todayIST(3))
  const [addressId, setAddressId] = useState<number>()
  const [businessName, setBusinessName] = useState(user?.businessName ?? '')
  const [gstin, setGstin] = useState(user?.gstin ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!services.length) return
    const s = plan ? services.find((x) => x.slug === plan.serviceSlug) : services.find((x) => x.slug === 'general-pest-control')
    if (s) setServiceId(s.id)
    if (plan) {
      setPropertyType(plan.propertyType)
      if (plan.bhk) setBhk(plan.bhk)
      if (plan.area) setArea(plan.area)
    }
  }, [plan, services])

  const service = services.find((s) => s.id === serviceId)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!addressId) return setError('Choose or add the site address')
    setBusy(true)
    setError(null)
    try {
      const c = await api.post<Contract>('/api/amc', {
        serviceId, addressId, propertyType, areaSqft: area, bhk, frequency, startDate, businessName, gstin: gstin.toUpperCase(),
      })
      navigate(`/amc/${c.id}`)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="form-card stack" onSubmit={submit}>
      <h2 className="section-title">{plan ? `Get your ${plan.title} AMC quote` : 'Get an instant AMC quote'}</h2>
      <div className="grid-2">
        <label>Service
          <select value={serviceId ?? ''} onChange={(e) => setServiceId(Number(e.target.value))}>
            {services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>
        <label>Property type
          <select value={propertyType} onChange={(e) => setPropertyType(e.target.value)}>
            {config?.propertyTypes.map((p) => <option key={p.value} value={p.value}>{pretty(p.value)}</option>)}
          </select>
        </label>
        {service?.pricingUnit === 'PER_BHK' ? (
          <label>Size<select value={bhk} onChange={(e) => setBhk(Number(e.target.value))}>
            {[1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n} BHK</option>)}</select></label>
        ) : (
          <label>Area (sq ft)<input type="number" min={100} step={100} value={area} onChange={(e) => setArea(Number(e.target.value))} /></label>
        )}
        <label>Visit frequency
          <select value={frequency} onChange={(e) => setFrequency(e.target.value as Frequency)}>
            {config?.frequencies.map((f) => <option key={f.value} value={f.value}>{pretty(f.value)} ({f.visitsPerYear} visits/yr)</option>)}
          </select>
        </label>
        <label>Start date<input type="date" value={startDate} min={todayIST()} max={todayIST(90)} onChange={(e) => setStartDate(e.target.value)} /></label>
        {(plan?.key === 'OFFICES' || propertyType !== 'APARTMENT' && propertyType !== 'INDEPENDENT_HOUSE' && propertyType !== 'VILLA') && (
          <>
            <label>Business name<input value={businessName} onChange={(e) => setBusinessName(e.target.value)} maxLength={160} /></label>
            <label>GSTIN (optional)<input value={gstin} onChange={(e) => setGstin(e.target.value.toUpperCase())} maxLength={15} /></label>
          </>
        )}
      </div>
      <h3>Address</h3>
      {user?.role === 'CUSTOMER' ? <AddressPicker value={addressId} onChange={(id) => setAddressId(id)} />
        : user ? <p className="error">Staff accounts cannot request quotes.</p> : <OtpLogin />}
      <ErrorText error={error} />
      <button className="btn btn-primary btn-lg" disabled={busy || user?.role !== 'CUSTOMER'}>{busy ? 'Calculating…' : 'See my AMC price'}</button>
      <p className="muted small">You'll see the exact yearly price before paying. Pay online to activate; all visits are scheduled automatically.</p>
    </form>
  )
}
