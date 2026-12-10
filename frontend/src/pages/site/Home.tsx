import { Link } from 'react-router-dom'
import {
  ArrowRight, Award, Briefcase, Building, Building2, CalendarDays, CheckCircle2, Headphones, House, Leaf, MapPin,
  Search, ShieldCheck, SprayCan, Wrench,
} from 'lucide-react'
import { api } from '../../api'
import { useAuth } from '../../auth'
import { IconCircle, PestIcon, Photo, SERVICE_FALLBACK, serviceImage, sitePhoto, Stars, TwoTone, serviceAreas } from '../../components/site/bits'
import { useInspection } from '../../components/site/Inspection'
import { RatingSummary, ReviewCards, useReviews } from '../../components/site/Reviews'
import { BlogCards } from './Blog'
import { useLoad } from '../../components/ui'
import type { BlogSummary, ServiceItem } from '../../types'

export function shortText(s: ServiceItem) {
  const t = s.description ?? s.tagline ?? ''
  return t.length > 90 ? t.slice(0, 88).replace(/\s+\S*$/, '') + '…' : t
}

/** "Every space" cards from the design, each linked to a real service page. */
const SPACES = [
  { slug: 'general-pest-control', title: 'Home Pest Control', text: 'Complete protection for your home and family.', icon: <House size={22} /> },
  { slug: 'apartment-society-pest-control', title: 'Apartment & Society', text: 'Special plans for apartments and residential complexes.', icon: <Building size={22} /> },
  { slug: 'commercial-pest-management', title: 'Office & Commercial', text: 'Keep your workplace safe, healthy and productive.', icon: <Briefcase size={22} /> },
  { slug: 'cockroach-control', title: 'Cockroach Control', text: 'Effective gel treatment for cockroaches and crawling insects.', pest: 'COCKROACH' },
  { slug: 'termite-treatment', title: 'Termite Control', text: 'Protect your property from termite damage.', pest: 'TERMITE' },
  { slug: 'rodent-control', title: 'Rodent Control', text: 'Safe and reliable rodent control solutions.', pest: 'RODENT' },
]

export function SiteHome() {
  const { config } = useAuth()
  const { open } = useInspection()
  const { data: reviews } = useReviews()
  const { data: posts } = useLoad(() => api.get<BlogSummary[]>('/api/blog'))
  const city = config?.region ?? 'Bengaluru'

  return (
    <>
      <section className="hero-tint">
        <div className="hero-split">
          <div className="hero-copy">
            <span className="loc-pill"><MapPin size={18} /> Pest Control Services in {city}</span>
            <TwoTone first="Safe, Smart & Effective Pest Control for Every" second={`${city} Home`} />
            <p className="lead">Professional, eco-friendly pest control trusted by homes across {city}.
              Because your home deserves a safe, healthy living environment.</p>
            <div className="row wrap">
              <button className="btn btn-primary btn-lg" onClick={() => open()}>Book an Inspection <ArrowRight size={18} /></button>
              <Link to="/book-now" className="btn btn-outline btn-lg"><CalendarDays size={18} /> Schedule a Call</Link>
            </div>
            <div className="hero-ticks small-ticks">
              <span><CheckCircle2 size={16} className="text-green" /> Trained &amp; Verified Technicians</span>
              <span><CheckCircle2 size={16} className="text-green" /> Safe for Kids, Pets &amp; Environment</span>
              <span><CheckCircle2 size={16} className="text-green" /> Quick Response in {city}</span>
            </div>
          </div>
          <div className="hero-photo">
            <Photo src={sitePhoto('hero-home')} fallback="/images/site/hero-home.svg" alt={`Happy family outside their pest-free home in ${city}`}
              width={1280} height={720} priority sizes="(max-width: 900px) 100vw, 50vw"
              icon={<SprayCan size={60} strokeWidth={1.2} />} />
            <div className="hero-badge">
              <ShieldCheck size={36} className="text-orange" />
              <div>
                <b>Proudly Serving {city} Homes</b>
                {reviews && reviews.reviewCount > 0
                  ? <small><Stars value={reviews.averageRating} size={13} /> {reviews.averageRating.toFixed(1)} ({reviews.reviewCount.toLocaleString('en-IN')} reviews)</small>
                  : <small>Local technicians across the city</small>}
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="feature-row">
        <div className="feature-row-inner">
          <div><Leaf size={30} /> Eco-Friendly Products</div>
          <div><House size={30} /> Safe for Kids &amp; Pets</div>
          <div><Award size={30} /> Quality Assured Service</div>
          <div><MapPin size={30} /> Local Technicians Across {city}</div>
          <div><ShieldCheck size={30} /> Service Warranty</div>
        </div>
      </div>

      <section className="site-section">
        <div className="why-local">
          <div>
            <span className="pill-green">Why choose us</span>
            <h2 className="section-title">{city}'s Trusted Pest Control Partner</h2>
            <p className="muted">We understand {city} homes, pests and climate. Our treatments are effective, safe and designed for long-lasting protection.</p>
            <div className="why-points">
              <div className="why-point"><IconCircle size="md" solid><ShieldCheck size={20} /></IconCircle><span><b>Local Expertise</b>{city}-specific solutions</span></div>
              <div className="why-point"><IconCircle size="md"><Wrench size={20} /></IconCircle><span><b>Advanced Solutions</b>Modern equipment &amp; techniques</span></div>
              <div className="why-point"><IconCircle size="md" solid><Leaf size={20} /></IconCircle><span><b>Transparent Pricing</b>No hidden charges</span></div>
              <div className="why-point"><IconCircle size="md"><Headphones size={20} /></IconCircle><span><b>After-Service Support</b>We're just a call away</span></div>
            </div>
          </div>
          <div className="local-card" id="local">
            <span className="pill-green">Proudly {city}</span>
            <h3>Made for Local Homes.<br />Trusted by Local Families.</h3>
            <p className="muted">From apartments in Whitefield to villas in Jayanagar, we keep {city} homes safe from pests.</p>
            <div className="area-list">
              {serviceAreas(config).slice(0, 6).map((c) => <span key={c}><MapPin size={18} /> {c}</span>)}
            </div>
          </div>
        </div>
      </section>

      <section className="site-section">
        <div className="section-split">
          <div>
            <span className="eyebrow-green">Our services</span>
            <h2>Pest Control Solutions for Every Space</h2>
            <p className="muted">From homes to offices, we handle a wide range of pests with customised treatment plans.</p>
          </div>
          <Link to="/services" className="learn-more">View All Services <ArrowRight size={16} /></Link>
        </div>
        <div className="photo-cards six">
          {SPACES.map((s) => (
            <Link key={s.slug} to={`/services/${s.slug}`} className="photo-card link-card">
              <Photo src={serviceImage(s.slug)} fallback={SERVICE_FALLBACK} alt={s.title} className="photo-card-img"
                icon={s.pest ? <PestIcon pestType={s.pest} size={40} /> : s.icon} />
              <div className="photo-card-body">
                <IconCircle>{s.pest ? <PestIcon pestType={s.pest} /> : s.icon}</IconCircle>
                <h3>{s.title}</h3>
                <p>{s.text}</p>
                <span className="learn-more">Learn More <ArrowRight size={15} /></span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section className="site-section" id="process">
        <div className="section-head">
          <span className="eyebrow-green">Our process</span>
          <h2>Simple. Effective. Reliable.</h2>
        </div>
        <ProcessSteps />
      </section>

      {reviews && reviews.reviewCount > 0 && (
        <section className="site-section reviews-row">
          <RatingSummary data={reviews} />
          <ReviewCards data={reviews} limit={2} />
        </section>
      )}

      <section className="site-section">
        <div className="cta-banner">
          <IconCircle size="lg" solid><Building2 size={28} /></IconCircle>
          <div>
            <h3>Peace of mind, all year round</h3>
            <p>Annual Maintenance Contracts for homes, apartments and offices: quarterly visits, priority support and reports after every visit.</p>
          </div>
          <Link to="/amc-plans" className="btn btn-primary">See AMC plans <ArrowRight size={16} /></Link>
        </div>
      </section>

      {posts && posts.length > 0 && (
        <section className="site-section">
          <div className="section-split">
            <div>
              <span className="eyebrow-green">Pest tips &amp; advice</span>
              <h2>Smart Tips for a Pest-Free Home</h2>
            </div>
            <Link to="/tips" className="learn-more">All tips <ArrowRight size={16} /></Link>
          </div>
          <BlogCards posts={posts.slice(0, 4)} />
        </section>
      )}

      <div className="areas-band" id="areas-band">
        <div className="areas-band-inner">
          <span><ShieldCheck size={34} /> Proudly serving homes, offices and businesses across {city}.</span>
          {serviceAreas(config).slice(0, 7).map((c) => <span key={c} className="area">{c}</span>)}
          <Link to="/contact#areas" className="area">&amp; more areas</Link>
        </div>
      </div>
    </>
  )
}

export function ProcessSteps({ steps: custom }: { steps?: { title: string; text: string }[] }) {
  const icons = [<Search size={28} key="s" />, <SprayCan size={28} key="t" />, <ShieldCheck size={28} key="e" />,
    <CalendarDays size={28} key="m" />, <House size={28} key="f" />]
  const steps = custom && custom.length > 0 ? custom : [
    { title: 'Inspection', text: 'Our experts inspect your home and high-risk areas to find the infestation level and hiding spots.' },
    { title: 'Treatment', text: 'Targeted, family-safe treatment applied to cracks, crevices and pest hotspots.' },
    { title: 'Follow-up', text: 'A follow-up visit where needed to ensure complete elimination and long-lasting protection.' },
  ]
  return (
    <div className="process">
      {steps.map((s, i) => (
        <div key={s.title + i} className="process-step">
          {stepImage(s.title, i, steps.length)
            ? <img src={stepImage(s.title, i, steps.length)} alt="" className="step-img" width={76} height={76} loading="lazy" decoding="async" />
            : <IconCircle size="lg">{icons[i % icons.length]}</IconCircle>}
          <span className="step-no">{i + 1}</span>
          <h3>{s.title}</h3>
          <p>{s.text}</p>
          {i < steps.length - 1 && <span className="step-arrow" aria-hidden>⇢</span>}
        </div>
      ))}
    </div>
  )
}

/** Picture icon for a process step: matched on its title, else by position for the standard 3-step process. */
function stepImage(title: string, i: number, count: number) {
  const t = title.toLowerCase()
  if (/inspect|survey|assess|audit|identif/.test(t)) return '/images/site/icons/step-inspection.webp'
  if (/treat|spray|appl|gel|bait|fog|drill|inject|disinfect|sanitis/.test(t)) return '/images/site/icons/step-treatment.webp'
  if (/follow|warrant|protect|monitor|prevent|report|seal/.test(t)) return '/images/site/icons/step-follow-up.webp'
  if (count === 3) return ['/images/site/icons/step-inspection.webp', '/images/site/icons/step-treatment.webp', '/images/site/icons/step-follow-up.webp'][i]
  return undefined
}

/** Parses "Title|Text" lines stored on a service. */
export function pairs(s?: string) {
  return (s ?? '').split('\n').map((l) => l.trim()).filter(Boolean).map((l) => {
    const [title, ...rest] = l.split('|')
    return { title: title.trim(), text: rest.join('|').trim() }
  })
}
