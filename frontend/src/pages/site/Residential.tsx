import { Link } from 'react-router-dom'
import { ArrowRight, Building, CalendarDays, CheckCircle2, House, Leaf, ShieldCheck, Users, Warehouse } from 'lucide-react'
import { useAuth } from '../../auth'
import { Photo, serviceImage, SERVICE_FALLBACK, sitePhoto, TwoTone, usePageTitle } from '../../components/site/bits'
import { useInspection } from '../../components/site/Inspection'
import { ProcessSteps } from './Home'

const HOME_TYPES = [
  { icon: <House size={22} />, title: 'Independent houses & villas', text: 'Whole-home treatment including garden, terrace and perimeter.' },
  { icon: <Building size={22} />, title: 'Apartments & flats', text: 'Quick, low-odour treatments for 1–4 BHK homes, kitchens and bathrooms.' },
  { icon: <Warehouse size={22} />, title: 'Gated communities', text: 'Common areas for associations, with discounted visits for residents.', link: '/commercial-pest-control#residential-complexes' },
]

const PESTS = [
  { slug: 'cockroach-control', title: 'Cockroach Control', text: 'Odourless gel, safe for kitchens.' },
  { slug: 'termite-treatment', title: 'Termite Control', text: 'Drill-fill-seal with long warranty.' },
  { slug: 'bed-bug-treatment', title: 'Bed Bug Treatment', text: 'Two-visit treatment for beds and sofas.' },
  { slug: 'mosquito-control', title: 'Mosquito Control', text: 'Indoor spray and outdoor fogging.' },
  { slug: 'rodent-control', title: 'Rodent Control', text: 'Bait stations and entry-point proofing.' },
  { slug: 'general-pest-control', title: 'General Pest Control', text: 'Ants, spiders, silverfish and more.' },
]

export function SiteResidential() {
  const { config } = useAuth()
  const { open } = useInspection()
  const city = config?.region ?? 'Bengaluru'
  usePageTitle(`Residential Pest Control in ${city} | Homes, Apartments & Villas`,
    `Safe, family-friendly pest control for homes, apartments and villas in ${city}: cockroaches, termites, bed bugs, mosquitoes and rodents.`)

  return (
    <>
      <section className="hero-tint">
        <div className="hero-split">
          <div className="hero-copy">
            <span className="loc-pill"><House size={18} /> Residential Pest Control in {city}</span>
            <TwoTone first="Pest-Free Homes for" second="Your Family" />
            <p className="lead">Safe, odour-free treatments for apartments, independent houses and villas, by trained and
              verified technicians, with a service warranty on every visit.</p>
            <div className="row wrap">
              <button className="btn btn-primary btn-lg" onClick={() => open()}>Book a free inspection <ArrowRight size={18} /></button>
              <Link to="/services" className="btn btn-outline btn-lg"><CalendarDays size={18} /> See prices &amp; book online</Link>
            </div>
            <div className="hero-ticks small-ticks">
              <span><CheckCircle2 size={16} className="text-green" /> Safe for kids &amp; pets</span>
              <span><CheckCircle2 size={16} className="text-green" /> Service warranty</span>
              <span><CheckCircle2 size={16} className="text-green" /> Same-week visits</span>
            </div>
          </div>
          <div className="hero-photo">
            <Photo src={sitePhoto('services/general-pest-control')} alt="Family relaxing in their pest-free home"
              width={1280} height={720} priority sizes="(max-width: 900px) 100vw, 50vw" />
          </div>
        </div>
      </section>

      <section className="site-section">
        <div className="home-types">
          {HOME_TYPES.map((h) => {
            const body = <><span className="cservice-icon">{h.icon}</span><div><h3>{h.title}</h3><p>{h.text}</p></div></>
            return h.link
              ? <Link key={h.title} to={h.link} className="cservice-card link-card">{body}</Link>
              : <div key={h.title} className="cservice-card">{body}</div>
          })}
        </div>
      </section>

      <section className="site-section">
        <div className="section-head">
          <span className="eyebrow-green">Treatments for homes</span>
          <h2>What's Bugging Your Home?</h2>
          <p className="muted">Choose a pest to see the treatment, what's included and prices.</p>
        </div>
        <div className="photo-cards three">
          {PESTS.map((p) => (
            <Link key={p.slug} to={`/services/${p.slug}`} className="photo-card link-card">
              <Photo src={serviceImage(p.slug)} fallback={SERVICE_FALLBACK} alt={p.title} className="photo-card-img" />
              <div className="photo-card-body">
                <h3>{p.title}</h3>
                <p>{p.text}</p>
                <span className="learn-more">View treatment <ArrowRight size={15} /></span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section className="site-section">
        <div className="section-head">
          <span className="eyebrow-green">Our process</span>
          <h2>Simple. Safe. Effective.</h2>
        </div>
        <ProcessSteps />
      </section>

      <section className="site-section">
        <div className="benefit-band">
          <span><ShieldCheck size={22} className="text-green" /> Service warranty on every treatment</span>
          <span><Leaf size={22} className="text-green" /> Low-toxicity, approved products</span>
          <span><Users size={22} className="text-green" /> Trained, background-verified technicians</span>
          <span><CalendarDays size={22} className="text-green" /> Visits that fit your schedule</span>
        </div>
      </section>
    </>
  )
}
