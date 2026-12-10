import { createContext, useContext, useState, type ReactNode } from 'react'
import { CalendarDays, CheckCircle2, MapPin, Phone, User } from 'lucide-react'
import { api } from '../../api'
import { useAuth } from '../../auth'
import { errorMessage, todayIST } from '../../utils'
import { ErrorText, Modal } from '../ui'
import { serviceAreas } from './bits'

interface Ctx { open: (pestType?: string, area?: string) => void }
const InspectionContext = createContext<Ctx>({ open: () => {} })

export const useInspection = () => useContext(InspectionContext)

export const PEST_OPTIONS = ['Cockroaches', 'Termites', 'Bed bugs', 'Mosquitoes', 'Rodents', 'General pests', 'Disinfection', 'Not sure']

/** "Book Inspection" anywhere on the site opens this. Creates an INSPECTION enquiry for the office to call back. */
export function InspectionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ pest: string; area: string } | null>(null)
  return (
    <InspectionContext.Provider value={{ open: (p, a) => setState({ pest: p ?? '', area: a ?? '' }) }}>
      {children}
      {state && <InspectionModal initialPest={state.pest} initialArea={state.area} onClose={() => setState(null)} />}
    </InspectionContext.Provider>
  )
}

function InspectionModal({ initialPest, initialArea, onClose }: { initialPest: string; initialArea: string; onClose: () => void }) {
  const { user, config } = useAuth()
  const [f, setF] = useState({
    name: user?.role === 'CUSTOMER' ? user.name : '',
    phone: user?.role === 'CUSTOMER' ? user.phone : '',
    city: initialArea, pestType: initialPest, preferredDate: todayIST(1), message: '', website: '',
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
      const res = await api.post<{ reference: string }>('/api/enquiries', { ...f, source: 'INSPECTION' })
      setReference(res.reference)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal title={reference ? 'Request received' : 'Book a free inspection'} onClose={onClose}>
      {reference ? (
        <div className="stack center">
          <CheckCircle2 size={48} className="text-green" />
          <p>Thank you, <b>{f.name}</b>. Our team will call you on <b>+91 {f.phone.replace(/\D/g, '').slice(-10)}</b> shortly to confirm the visit.</p>
          <p className="muted small">Reference {reference}</p>
          <button className="btn btn-primary" onClick={onClose}>Done</button>
        </div>
      ) : (
        <form className="stack" onSubmit={submit}>
          <p className="muted small">An expert inspects your home, identifies the pest and hiding spots, and recommends the right treatment.</p>
          <label className="with-icon"><span><User size={16} /> Name</span>
            <input value={f.name} onChange={set('name')} required maxLength={120} autoComplete="name" /></label>
          <label className="with-icon"><span><Phone size={16} /> Mobile number</span>
            <input value={f.phone} onChange={set('phone')} required inputMode="tel" autoComplete="tel-national" placeholder="98450 12345" /></label>
          <div className="grid-2">
            <label className="with-icon"><span><MapPin size={16} /> Area</span>
              <select value={f.city} onChange={set('city')} required>
                <option value="">Select area</option>
                {serviceAreas(config).map((c) => <option key={c}>{c}</option>)}
                <option>Other</option>
              </select></label>
            <label className="with-icon"><span><CalendarDays size={16} /> Preferred date</span>
              <input type="date" value={f.preferredDate} min={todayIST()} max={todayIST(60)} onChange={set('preferredDate')} /></label>
          </div>
          <label>Pest problem
            <select value={f.pestType} onChange={set('pestType')}>
              <option value="">Select pest type</option>
              {PEST_OPTIONS.map((p) => <option key={p}>{p}</option>)}
            </select></label>
          <label>Anything else? (optional)<textarea value={f.message} onChange={set('message')} rows={2} maxLength={500} /></label>
          {/* Honeypot for bots; hidden from people and screen readers */}
          <input className="hp" tabIndex={-1} autoComplete="off" aria-hidden="true" value={f.website} onChange={set('website')} />
          <ErrorText error={error} />
          <button className="btn btn-primary btn-lg" disabled={busy}>{busy ? 'Sending…' : 'Request inspection'}</button>
        </form>
      )}
    </Modal>
  )
}
