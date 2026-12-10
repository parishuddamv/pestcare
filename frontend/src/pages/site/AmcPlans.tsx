import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Award, Briefcase, Building, CalendarDays, CheckCircle2, FileText, IndianRupee, Leaf, Phone, ShieldCheck,
} from 'lucide-react'
import { api } from '../../api'
import { useAuth } from '../../auth'
import { SmartLink, go } from '../../components/SmartLink'
import { IconCircle, telLink } from '../../components/site/bits'
import { useInspection } from '../../components/site/Inspection'
import { useCachedGet } from '../../components/ui'
import { appHref } from '../../mode'
import type { Quote, ServiceItem } from '../../types'
import { formatINR } from '../../utils'

export interface Plan {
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

export const PLANS: Plan[] = [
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

/** AMC landing page with three plans. The instant quote (needs login) lives in the app portal at /amc-quote. */
export function SiteAmcPlans() {
  const { config } = useAuth()
  const { open } = useInspection()
  const navigate = useNavigate()
  const { data: services } = useCachedGet<ServiceItem[]>('/api/catalog/services')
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
    go(appHref(`/amc-quote?plan=${p.key}`), navigate)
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
          <p><span className="save-tag">Save 15% vs single visits</span></p>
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
        <div className="cta-banner">
          <ShieldCheck size={40} className="text-green" />
          <div>
            <h3>Not sure which plan fits?</h3>
            <p>Tell us about your property and our team will call you with a tailored AMC quote. Or see your exact price online in a minute.</p>
          </div>
          <div className="row wrap">
            <button className="btn btn-primary" onClick={() => open(`AMC${chosen ? ' – ' + chosen.title : ''}`)}>Request a callback</button>
            <SmartLink to={appHref('/amc-quote')} className="btn btn-ghost-light">Instant online quote</SmartLink>
          </div>
        </div>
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

