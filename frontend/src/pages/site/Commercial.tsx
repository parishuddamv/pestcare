import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight, BadgeCheck, Building2, CalendarCheck, CheckCircle2, ClipboardCheck, Clock, FileText, MapPin, Phone, User,
} from 'lucide-react'
import { api } from '../../api'
import { useAuth } from '../../auth'
import { Photo, serviceAreas, sitePhoto, telLink, TwoTone, usePageTitle } from '../../components/site/bits'
import { ErrorText } from '../../components/ui'
import { errorMessage } from '../../utils'
import { ProcessSteps } from './Home'
import { COMMERCIAL_SERVICES, INDUSTRIES } from './commercialData'

const PROGRAMME = [
  { title: 'Site inspection', text: 'A detailed survey of your premises: pests, risk zones, entry points and hygiene.' },
  { title: 'Customised programme', text: 'A written plan with treatments, visit frequency and timings that suit your operations.' },
  { title: 'Scheduled treatments', text: 'Trained technicians treat on schedule, after hours where needed, with safe products.' },
  { title: 'Monitoring & reports', text: 'Service reports and activity trends after every visit, ready for audits.' },
  { title: 'Ongoing prevention', text: 'Proofing advice and corrective actions so pests stay out for good.' },
]

export function SiteCommercial() {
  const { config } = useAuth()
  const city = config?.region ?? 'Bengaluru'
  usePageTitle(
    `Commercial Pest Control in ${city} | Offices, Restaurants, Warehouses`,
    `Commercial pest control for offices, restaurants, hotels, hospitals, warehouses, retail, schools and apartment complexes in ${city}. Scheduled programmes with audit-ready reports.`,
  )

  return (
    <>
      <section className="hero-tint">
        <div className="hero-split">
          <div className="hero-copy">
            <span className="loc-pill"><Building2 size={18} /> Commercial Pest Control in {city}</span>
            <TwoTone first="Commercial Pest Control" second="Solutions" />
            <p className="lead">Professional pest management for offices, restaurants, hospitals, warehouses and every kind of
              commercial property. Planned programmes, trained technicians and documented results that keep your premises
              compliant and pest-free.</p>
            <div className="row wrap">
              <a href="#enquiry" className="btn btn-primary btn-lg">Request a free site survey <ArrowRight size={18} /></a>
              <a href={telLink(config)} className="btn btn-outline btn-lg"><Phone size={18} /> {config?.companyPhone ?? 'Call us'}</a>
            </div>
            <div className="hero-ticks small-ticks">
              <span><CheckCircle2 size={16} className="text-green" /> Audit-ready service reports</span>
              <span><CheckCircle2 size={16} className="text-green" /> After-hours &amp; weekend visits</span>
              <span><CheckCircle2 size={16} className="text-green" /> GST invoices &amp; annual contracts</span>
            </div>
          </div>
          <div className="hero-photo">
            <Photo src={sitePhoto('team')} fallback="/images/site/team.svg" alt="Our commercial pest control team at an office campus"
              width={1280} height={720} priority sizes="(max-width: 900px) 100vw, 50vw" />
            <div className="hero-badge">
              <BadgeCheck size={36} className="text-orange" />
              <div><b>Commercial specialists</b><small>Across {city}</small></div>
            </div>
          </div>
        </div>
      </section>

      <section className="site-section" id="industries">
        <div className="section-head">
          <span className="eyebrow-green">Industries we serve</span>
          <h2>Pest Control for Every Commercial Property</h2>
          <p className="muted">Each industry has different pests, risks and compliance needs. We plan around yours.</p>
        </div>
        <div className="industry-grid">
          {INDUSTRIES.map((ind) => (
            <article key={ind.id} id={ind.id} className="industry-card">
              <Photo src={sitePhoto(ind.photo)} alt={ind.title} className="industry-img" sizes="(max-width: 680px) 100vw, 300px" />
              <div className="industry-body">
                <span className="industry-icon">{ind.icon}</span>
                <h3>{ind.title}</h3>
                <p>{ind.text}</p>
                <ul>{ind.points.map((pt) => <li key={pt}><CheckCircle2 size={14} /> {pt}</li>)}</ul>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="site-section">
        <div className="section-head">
          <span className="eyebrow-green">What's included</span>
          <h2>Complete Commercial Pest Management</h2>
          <p className="muted">One partner for inspection, treatment, monitoring and reporting.</p>
        </div>
        <div className="cservice-grid">
          {COMMERCIAL_SERVICES.map((s) => {
            const body = (
              <>
                <span className="cservice-icon">{s.icon}</span>
                <div>
                  <h3>{s.title}</h3>
                  <p>{s.text}</p>
                  {s.link && <span className="learn-more">Learn more <ArrowRight size={14} /></span>}
                </div>
              </>
            )
            return s.link
              ? <Link key={s.title} to={s.link} className="cservice-card link-card">{body}</Link>
              : <div key={s.title} className="cservice-card">{body}</div>
          })}
        </div>
      </section>

      <section className="site-section" id="process">
        <div className="section-head">
          <span className="eyebrow-green">How it works</span>
          <h2>Your Commercial Pest Management Programme</h2>
        </div>
        <ProcessSteps steps={PROGRAMME} />
      </section>

      <section className="site-section">
        <div className="commercial-band">
          <div>
            <h2>Annual Maintenance Contracts for Commercial Properties</h2>
            <p>Fixed yearly price, scheduled visits, priority call-outs and a service report after every visit.</p>
            <ul className="band-points">
              <li><CalendarCheck size={16} /> Monthly, bi-monthly or quarterly visits</li>
              <li><ClipboardCheck size={16} /> Reports and certificates for audits</li>
              <li><FileText size={16} /> GST invoices for every visit</li>
              <li><Clock size={16} /> Priority response for emergencies</li>
            </ul>
          </div>
          <Link to="/amc-plans" className="btn btn-primary btn-lg">See AMC plans <ArrowRight size={18} /></Link>
        </div>
      </section>

      <section className="site-section" id="enquiry">
        <div className="enquiry-split">
          <div>
            <span className="eyebrow-green">Free site survey</span>
            <h2>Get a Commercial Pest Control Proposal</h2>
            <p className="muted">Tell us about your property. Our commercial team will call you to schedule a free site
              survey and send a written proposal with pricing.</p>
            <ul className="enquiry-points">
              <li><CheckCircle2 size={18} className="text-green" /> Free, no-obligation inspection</li>
              <li><CheckCircle2 size={18} className="text-green" /> Written programme and quote within 48 hours</li>
              <li><CheckCircle2 size={18} className="text-green" /> Single or multi-site properties across {city}</li>
            </ul>
          </div>
          <CommercialEnquiryForm />
        </div>
      </section>
    </>
  )
}

function CommercialEnquiryForm() {
  const { config } = useAuth()
  const [f, setF] = useState({ name: '', company: '', phone: '', industry: '', city: '', message: '', website: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [reference, setReference] = useState<string>()
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setF({ ...f, [k]: e.target.value })

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const industry = INDUSTRIES.find((i) => i.id === f.industry)?.short ?? 'Other'
      const res = await api.post<{ reference: string }>('/api/enquiries', {
        name: f.name, phone: f.phone, city: f.city, website: f.website, source: 'INSPECTION',
        pestType: `Commercial – ${industry}`.slice(0, 60),
        message: [f.company && `Company: ${f.company}`, f.message].filter(Boolean).join('. ').slice(0, 500),
      })
      setReference(res.reference)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  if (reference) {
    return (
      <div className="enquiry-card stack center">
        <CheckCircle2 size={48} className="text-green" />
        <h3>Thank you, {f.name}</h3>
        <p>Our commercial team will call you on <b>+91 {f.phone.replace(/\D/g, '').slice(-10)}</b> to schedule the site survey.</p>
        <p className="muted small">Reference {reference}</p>
      </div>
    )
  }
  return (
    <form className="enquiry-card stack" onSubmit={submit}>
      <div className="grid-2">
        <label className="with-icon"><span><User size={16} /> Your name</span>
          <input value={f.name} onChange={set('name')} required maxLength={120} autoComplete="name" /></label>
        <label className="with-icon"><span><Building2 size={16} /> Company</span>
          <input value={f.company} onChange={set('company')} maxLength={120} autoComplete="organization" /></label>
      </div>
      <div className="grid-2">
        <label className="with-icon"><span><Phone size={16} /> Mobile number</span>
          <input value={f.phone} onChange={set('phone')} required inputMode="tel" autoComplete="tel-national" placeholder="98450 12345" /></label>
        <label className="with-icon"><span><MapPin size={16} /> Area</span>
          <select value={f.city} onChange={set('city')} required>
            <option value="">Select area</option>
            {serviceAreas(config).map((c) => <option key={c}>{c}</option>)}
            <option>Other</option>
          </select></label>
      </div>
      <label>Property type
        <select value={f.industry} onChange={set('industry')} required>
          <option value="">Select your industry</option>
          {INDUSTRIES.map((i) => <option key={i.id} value={i.id}>{i.short}</option>)}
          <option value="other">Other commercial property</option>
        </select></label>
      <label>Pest problem or requirements (optional)
        <textarea rows={3} value={f.message} onChange={set('message')} maxLength={400}
          placeholder="e.g. 12,000 sq ft office, cockroaches in pantry, need monthly visits" /></label>
      <input className="hp" tabIndex={-1} autoComplete="off" aria-hidden="true" value={f.website} onChange={set('website')} />
      <ErrorText error={error} />
      <button className="btn btn-primary btn-lg" disabled={busy}>{busy ? 'Sending…' : 'Request free site survey'}</button>
    </form>
  )
}
