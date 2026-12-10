import { Link } from 'react-router-dom'
import { ArrowRight, Award, Briefcase, Building, Building2, Car, CheckSquare, House, Leaf, Settings, ShieldCheck } from 'lucide-react'
import { IconCircle, PestIcon, Photo, SERVICE_FALLBACK, serviceImage, TwoTone, SkeletonCards } from '../../components/site/bits'
import { useCachedGet } from '../../components/ui'
import type { ServiceItem } from '../../types'
import { formatINR } from '../../utils'
import { shortText } from './Home'

const SPACES = [
  { slug: 'general-pest-control', title: 'Home', icon: <House size={24} />, text: 'Protect your home and family from pests with safe, effective solutions.',
    points: ['Safe for kids & pets', 'Long-lasting protection', 'Regular inspections'] },
  { slug: 'apartment-society-pest-control', title: 'Apartment', icon: <Building size={24} />, text: 'Tailored pest control for apartments and high-rise living.',
    points: ['Common area treatment', 'Discreet & hassle-free', 'Resident-friendly solutions'] },
  { slug: 'commercial-pest-management', title: 'Office', icon: <Briefcase size={24} />, text: 'Keep your workplace healthy, productive and pest-free.',
    points: ['Minimal disruption', 'Scheduled visits', 'Compliant & hygienic'] },
  { slug: 'vehicle-pest-control', title: 'Vehicle', icon: <Car size={24} />, text: 'Professional pest control for cars, vans and fleet vehicles.',
    points: ['Deep interior treatment', 'Odour-free solutions', 'Safe & non-toxic'] },
]

export function SiteServices() {
  const { data, loading } = useCachedGet<ServiceItem[]>('/api/catalog/services')
  const homes = data?.filter((s) => s.category !== 'COMMERCIAL') ?? []
  const business = data?.filter((s) => s.category === 'COMMERCIAL') ?? []
  const available = new Set(data?.map((s) => s.slug))

  return (
    <div className="site-page">
      <section className="site-section page-title with-art">
        <div>
          <TwoTone first="Our Services" />
          <p className="lead">Professional pest control solutions for every space.</p>
        </div>
        <span className="shield-art" aria-hidden><ShieldCheck size={120} strokeWidth={1} /></span>
      </section>

      <section className="site-section">
        <h3 className="caps small-title">Pest control for every need</h3>
        <div className="space-list">
          {SPACES.filter((s) => !data || available.has(s.slug)).map((s) => (
            <article key={s.slug} className="space-card">
              <Photo src={serviceImage(s.slug)} fallback={SERVICE_FALLBACK} alt={`${s.title} pest control`} icon={s.icon} />
              <div className="space-body">
                <h3>{s.icon} {s.title}</h3>
                <p>{s.text}</p>
                <ul>{s.points.map((p) => <li key={p}><CheckSquare size={15} /> {p}</li>)}</ul>
                <Link to={`/services/${s.slug}`} className="btn btn-primary btn-sm">View Details <ArrowRight size={15} /></Link>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="site-section">
        <div className="section-head left">
          <span className="eyebrow-green">By pest</span>
          <h2>Treatments for Homes</h2>
        </div>
        {loading ? <SkeletonCards count={4} className="photo-cards" /> : <ServiceGrid services={homes} />}
      </section>

      {business.length > 0 && (
        <section className="site-section">
          <div className="section-head left">
            <span className="eyebrow-green">Commercial Pest Control</span>
            <h2><Building2 size={22} className="text-green" /> Offices, Restaurants, Societies &amp; Warehouses</h2>
            <p><Link to="/commercial-pest-control" className="learn-more">Explore Commercial Pest Control by industry <ArrowRight size={14} /></Link></p>
          </div>
          <ServiceGrid services={business} />
          <div className="cta-banner" style={{ marginTop: '1.25rem' }}>
            <div>
              <h3>Need regular visits?</h3>
              <p>Annual Maintenance Contracts save 15% over single visits and include a report after every visit.</p>
            </div>
            <Link to="/amc-plans" className="btn btn-primary">See AMC plans <ArrowRight size={16} /></Link>
          </div>
        </section>
      )}

      <section className="site-section">
        <div className="benefit-band">
          {[
            { icon: <ShieldCheck size={34} />, t: 'Safe & Family-Friendly', d: 'Eco-friendly products safe for kids & pets.' },
            { icon: <Award size={34} />, t: 'Expert Technicians', d: 'Trained, background-verified professionals.' },
            { icon: <Leaf size={34} />, t: 'Effective Solutions', d: 'Proven methods for long-lasting results.' },
            { icon: <Settings size={34} />, t: 'Quick & Hassle-Free', d: 'On-time service with minimal disruption.' },
          ].map((b) => (
            <div key={b.t} className="benefit">
              <span className="text-green">{b.icon}</span>
              <div><b>{b.t}</b><p>{b.d}</p></div>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}

function ServiceGrid({ services }: { services: ServiceItem[] }) {
  return (
    <div className="photo-cards">
      {services.map((s) => (
        <article key={s.id} className="photo-card">
          <Photo src={serviceImage(s.slug, s.imageUrl)} fallback={SERVICE_FALLBACK} alt={s.name} className="photo-card-img"
            icon={<PestIcon pestType={s.pestType} size={44} />} />
          <div className="photo-card-body">
            <IconCircle><PestIcon pestType={s.pestType} /></IconCircle>
            <h3>{s.name}</h3>
            <p>{shortText(s)}</p>
            <span className="price-from">From {formatINR(s.basePrice).replace(/\.00$/, '')}</span>
            <Link to={`/services/${s.slug}`} className="btn btn-outline btn-sm">Learn More <ArrowRight size={16} /></Link>
          </div>
        </article>
      ))}
    </div>
  )
}
