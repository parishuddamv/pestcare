import { Award, BadgeCheck, Clock, FlaskConical, IndianRupee, Leaf, Users } from 'lucide-react'
import { useAuth } from '../../auth'
import { IconCircle, Photo, sitePhoto, TwoTone } from '../../components/site/bits'
import { useInspection } from '../../components/site/Inspection'
import { ReviewCards, useReviews } from '../../components/site/Reviews'

export function SiteAbout() {
  const { config } = useAuth()
  const { open } = useInspection()
  const { data: reviews } = useReviews()
  const certs = config?.certifications ?? []

  return (
    <div className="site-page">
      <section className="hero-split hero-about">
        <div className="hero-copy">
          <span className="pill-outline">ABOUT US</span>
          <TwoTone first="Protecting Homes." second="Securing Peace of Mind." />
          <p className="lead">We are a {config?.region ?? 'Bengaluru'}-based pest control company committed to providing safe,
            effective and reliable solutions for a healthier, pest-free life.</p>
          <div className="badges">
            {certs.map((c) => (
              <span key={c} className="badge-item"><IconCircle size="md"><BadgeCheck size={22} /></IconCircle> {c}</span>
            ))}
            <span className="badge-item"><IconCircle size="md"><Leaf size={22} /></IconCircle> Safe &amp; Eco-Friendly Solutions</span>
            <span className="badge-item"><IconCircle size="md"><Users size={22} /></IconCircle> Trained, Verified Technicians</span>
          </div>
        </div>
        <div className="hero-photo hero-photo-round">
          <Photo src={sitePhoto('team')} fallback="/images/site/team.svg" alt="Our trained pest control team in uniform with spraying equipment"
            width={1280} height={720} priority sizes="(max-width: 900px) 100vw, 50vw" icon={<Users size={60} strokeWidth={1.2} />} />
        </div>
      </section>

      <section className="site-section">
        <div className="why-card">
          <h2 className="why-title">WHY CHOOSE US</h2>
          <div className="why-grid">
            {[
              { icon: <Award size={30} />, t: 'Trained Technicians', d: 'Our team is trained and regularly updated on the latest pest control techniques.' },
              { icon: <FlaskConical size={30} />, t: 'Safe Chemicals', d: 'We use low-toxicity, government-approved products that are safe for your family and pets.' },
              { icon: <Clock size={30} />, t: 'Reliable Service', d: `Book online any time. Our team is available ${config?.hours ?? 'six days a week'}.` },
              { icon: <IndianRupee size={30} />, t: 'Affordable Pricing', d: 'Honest, transparent prices shown before you book, with GST invoices.' },
            ].map((w) => (
              <div key={w.t} className="why-item">
                <IconCircle size="lg" solid>{w.icon}</IconCircle>
                <div><h3>{w.t}</h3><p>{w.d}</p></div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {reviews && reviews.reviews.length > 0 ? (
        <section className="site-section reviews-row">
          <div className="rating-summary">
            <h3 className="caps">Trusted by Indian Homes <Leaf size={18} className="text-green" /></h3>
            <span className="underline-bar" />
            <span className="muted">See what our customers have to say about our service.</span>
          </div>
          <ReviewCards data={reviews} limit={3} />
        </section>
      ) : (
        <section className="site-section">
          <div className="cta-banner">
            <div>
              <h3>See the difference for yourself</h3>
              <p>Book a free inspection and our expert will recommend the right treatment for your home.</p>
            </div>
            <button className="btn btn-primary" onClick={() => open()}>Book Inspection</button>
          </div>
        </section>
      )}
    </div>
  )
}
