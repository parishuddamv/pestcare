import { useState } from 'react'
import { ArrowRight, Bug, CalendarDays, CheckCircle2, History, House, MapPin, MessageCircle, Phone, ShieldCheck } from 'lucide-react'
import { api } from '../../api'
import { useAuth } from '../../auth'
import { IconCircle, waLink, serviceAreas } from '../../components/site/bits'
import { PEST_OPTIONS } from '../../components/site/Inspection'
import { ErrorText } from '../../components/ui'
import { errorMessage, pretty } from '../../utils'

/** Mobile-first "Contact & Book": four fields, then the office calls back to confirm. */
export function SiteQuickBook() {
  const { config, user } = useAuth()
  const [f, setF] = useState({ propertyType: '', area: '', pestType: '', phone: user?.role === 'CUSTOMER' ? user.phone : '', website: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [reference, setReference] = useState<string>()
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value })

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const res = await api.post<{ reference: string }>('/api/enquiries', {
        name: user?.role === 'CUSTOMER' ? user.name : 'Website visitor',
        phone: f.phone, city: f.area, pestType: f.pestType, source: 'INSPECTION', website: f.website,
        message: f.propertyType ? `Property: ${pretty(f.propertyType)}` : undefined,
      })
      setReference(res.reference)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const wa = waLink(config, `Hi, I'd like to book pest control.${f.pestType ? ` Pest: ${f.pestType}.` : ''}${f.area ? ` Area: ${f.area}.` : ''}${f.propertyType ? ` Property: ${pretty(f.propertyType)}.` : ''}`)

  return (
    <div className="site-section">
      <div className="quick-book narrow">
        <div className="quick-book-head">
          <h2>Contact &amp; Book</h2>
          <p>Get a quick, reliable pest control service at your doorstep.</p>
          <span className="underline-bar" />
        </div>
        {reference ? (
          <div className="stack center" style={{ padding: '1.5rem' }}>
            <CheckCircle2 size={52} className="text-green" />
            <h3>Request received</h3>
            <p>Our team will call you on +91 {f.phone.replace(/\D/g, '').slice(-10)} shortly to confirm the booking.</p>
            <p className="muted small">Reference {reference}</p>
          </div>
        ) : (
          <form onSubmit={submit}>
            <label className="qb-field">
              <IconCircle><House size={20} /></IconCircle>
              <span>Property Type <em>*</em></span>
              <select value={f.propertyType} onChange={set('propertyType')} required>
                <option value="">Select property type</option>
                {config?.propertyTypes.map((p) => <option key={p.value} value={p.value}>{pretty(p.value)}</option>)}
              </select>
            </label>
            <label className="qb-field">
              <IconCircle><MapPin size={20} /></IconCircle>
              <span>Area <em>*</em></span>
              <select value={f.area} onChange={set('area')} required>
                <option value="">Select your area in {config?.region}</option>
                {serviceAreas(config).map((c) => <option key={c}>{c}</option>)}
                <option>Other</option>
              </select>
            </label>
            <label className="qb-field">
              <IconCircle><Bug size={20} /></IconCircle>
              <span>Pest Type <em>*</em></span>
              <select value={f.pestType} onChange={set('pestType')} required>
                <option value="">Select pest type</option>
                {PEST_OPTIONS.map((p) => <option key={p}>{p}</option>)}
              </select>
            </label>
            <label className="qb-field">
              <IconCircle><Phone size={20} /></IconCircle>
              <span>Phone Number <em>*</em></span>
              <div className="phone-input"><span>+91</span>
                <input value={f.phone} onChange={set('phone')} inputMode="tel" placeholder="Enter your phone number" required autoComplete="tel-national" /></div>
            </label>
            <input className="hp" tabIndex={-1} autoComplete="off" aria-hidden="true" value={f.website} onChange={set('website')} />
            <span className="qb-secure"><ShieldCheck size={18} /> Your information is <b>secure and private</b>.</span>
            <ErrorText error={error} />
            <button className="btn btn-primary btn-lg btn-block" disabled={busy}><CalendarDays size={20} /> {busy ? 'Sending…' : 'Submit Booking Request'} <ArrowRight size={18} /></button>
            <a className="btn btn-dark btn-lg btn-block" href={wa} target="_blank" rel="noreferrer"><MessageCircle size={20} /> Book on WhatsApp <ArrowRight size={18} /></a>
            <div className="qb-note"><History size={30} /><span><b>Quick Response</b>Our team will connect with you shortly to confirm the booking.</span></div>
          </form>
        )}
      </div>
    </div>
  )
}
