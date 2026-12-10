import { useState } from 'react'
import { Bug, CheckCircle2, Clock, Mail, MapPin, MessageCircle, MessageSquare, Phone, Send, ShieldCheck, Smartphone, User } from 'lucide-react'
import { api } from '../../api'
import { useAuth } from '../../auth'
import { PEST_OPTIONS } from '../../components/site/Inspection'
import { telLink, waLink, serviceAreas } from '../../components/site/bits'
import { ErrorText } from '../../components/ui'
import { errorMessage } from '../../utils'

export function SiteContact() {
  const { config, user } = useAuth()
  const [f, setF] = useState({
    name: user?.role === 'CUSTOMER' ? user.name : '', phone: user?.role === 'CUSTOMER' ? user.phone : '',
    city: '', pestType: '', message: '', website: '',
  })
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
      const res = await api.post<{ reference: string }>('/api/enquiries', { ...f, source: 'CONTACT' })
      setReference(res.reference)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const region = config?.region ?? 'Bengaluru'

  return (
    <div className="site-page">
      <div className="contact-grid site-section">
        <div>
          <span className="eyebrow-text">GET IN TOUCH</span>
          <h1 className="two-tone">Contact Us</h1>
          <p className="subhead">We're here to help you live pest-free.</p>
          <span className="underline-bar" />
          <p className="lead">Have a pest problem or need expert advice? Reach out to us and our team will get back to you shortly.</p>

          {reference ? (
            <div className="form-card center stack">
              <CheckCircle2 size={52} className="text-green" />
              <h3>Thank you, {f.name}!</h3>
              <p>We've received your request. Our team will call you on +91 {f.phone.replace(/\D/g, '').slice(-10)} shortly.</p>
              <p className="muted small">Reference {reference}</p>
              <button className="btn btn-outline" onClick={() => { setReference(undefined); setF({ ...f, message: '' }) }}>Send another message</button>
            </div>
          ) : (
            <form className="form-card contact-form" onSubmit={submit}>
              <label className="form-row"><span><User size={20} /> Name</span>
                <input value={f.name} onChange={set('name')} placeholder="Enter your full name" required maxLength={120} autoComplete="name" /></label>
              <label className="form-row"><span><Smartphone size={20} /> Phone</span>
                <input value={f.phone} onChange={set('phone')} placeholder="Enter your phone number" required inputMode="tel" autoComplete="tel-national" /></label>
              <label className="form-row"><span><MapPin size={20} /> Area</span>
                <select value={f.city} onChange={set('city')} required>
                  <option value="">Select your area</option>
                  {serviceAreas(config).map((c) => <option key={c}>{c}</option>)}
                  <option>Other</option>
                </select></label>
              <div className="city-chips">
                {serviceAreas(config).map((c) => (
                  <button type="button" key={c} className={`city-chip ${f.city === c ? 'city-chip-on' : ''}`} onClick={() => setF({ ...f, city: c })}>{c}</button>
                ))}
              </div>
              <label className="form-row"><span><Bug size={20} /> Pest Type</span>
                <select value={f.pestType} onChange={set('pestType')}>
                  <option value="">Select pest type</option>
                  {PEST_OPTIONS.map((p) => <option key={p}>{p}</option>)}
                </select></label>
              <label className="form-row form-row-top"><span><MessageSquare size={20} /> Message</span>
                <span className="textarea-wrap">
                  <textarea value={f.message} onChange={set('message')} maxLength={500} rows={3}
                    placeholder="Describe the pest issue and preferred time for inspection (optional)" />
                  <small>{f.message.length}/500</small>
                </span></label>
              <input className="hp" tabIndex={-1} autoComplete="off" aria-hidden="true" value={f.website} onChange={set('website')} />
              <ErrorText error={error} />
              <button className="btn btn-dark btn-lg btn-block" disabled={busy}><Send size={18} /> {busy ? 'Sending…' : 'Submit Request'}</button>
            </form>
          )}
        </div>

        <div className="stack">
          <div className="contact-cards">
            <div className="contact-card">
              <a href={telLink(config)} className="contact-icon"><Phone size={24} /></a>
              <div>
                <b>Call Us</b>
                <a href={telLink(config)} className="contact-value">{config?.companyPhone}</a>
                <span className="muted small"><Clock size={13} /> {config?.hours}</span>
              </div>
            </div>
            <div className="contact-card">
              <a href={waLink(config)} target="_blank" rel="noreferrer" className="contact-icon contact-icon-wa"><MessageCircle size={24} /></a>
              <div className="grow"><b>WhatsApp</b></div>
              <a href={waLink(config)} target="_blank" rel="noreferrer" className="btn btn-primary"><MessageCircle size={18} /> Chat on WhatsApp</a>
            </div>
            <div className="contact-card">
              <a href={`mailto:${config?.companyEmail}`} className="contact-icon"><Mail size={24} /></a>
              <div>
                <b>Email Us</b>
                <a href={`mailto:${config?.companyEmail}`} className="contact-value">{config?.companyEmail}</a>
                <span className="muted small">We'll reply as soon as possible</span>
              </div>
            </div>
          </div>

          <div className="map-card" id="areas">
            <h3><MapPin size={20} className="text-orange" /> Areas We Serve in {region}</h3>
            <span className="underline-bar" />
            <iframe
              title="Service area map"
              className="map-frame"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              src={`https://maps.google.com/maps?q=${encodeURIComponent(region + ', Karnataka')}&z=11&output=embed`}
            />
            <div className="city-chips">
              {serviceAreas(config).map((c) => <span key={c} className="city-chip"><MapPin size={13} /> {c}</span>)}
            </div>
          </div>
        </div>
      </div>

      <div className="trust-band">
        <span><ShieldCheck size={22} /> 100% Safe &amp; Eco-Friendly Solutions</span>
        <span><User size={22} /> Trained &amp; Certified Technicians</span>
        <span><Clock size={22} /> Quick Response Time</span>
        <span>Serving homes &amp; commercial properties across {region}.</span>
      </div>
    </div>
  )
}
