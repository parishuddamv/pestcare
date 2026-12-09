import { useEffect, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { api } from '../../api'
import { useAuth } from '../../auth'
import { AddressPicker } from '../../components/AddressPicker'
import { OtpLogin } from '../../components/OtpLogin'
import { ErrorText, Loading, useLoad } from '../../components/ui'
import type { Booking, Quote, ServiceItem } from '../../types'
import { errorMessage, formatINR, pretty, slotLabel, todayIST } from '../../utils'

export function Book() {
  const { serviceId } = useParams()
  const { user, config } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const { data: service, error: loadError } = useLoad(() => api.get<ServiceItem>(`/api/catalog/services/${serviceId}`), [serviceId])

  const [propertyType, setPropertyType] = useState('')
  const [bhk, setBhk] = useState(Number(params.get('bhk')) || 2)
  const [area, setArea] = useState(Number(params.get('area')) || 1000)
  const [date, setDate] = useState(todayIST(1))
  const [slot, setSlot] = useState('')
  const [addressId, setAddressId] = useState<number>()
  const [notes, setNotes] = useState('')
  const [paymentMode, setPaymentMode] = useState<'ONLINE' | 'CASH'>('ONLINE')
  const [quote, setQuote] = useState<Quote>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const propertyTypes = (config?.propertyTypes ?? []).filter((p) =>
    service?.category === 'BOTH' ? true : service?.category === 'COMMERCIAL' ? p.commercial : !p.commercial)

  useEffect(() => {
    if (propertyTypes.length && !propertyTypes.some((p) => p.value === propertyType)) setPropertyType(propertyTypes[0].value)
  }, [propertyTypes, propertyType])

  useEffect(() => {
    if (!service) return
    const t = setTimeout(() => {
      api.post<Quote>('/api/catalog/quote', { serviceId: service.id, bhk, areaSqft: area })
        .then(setQuote).catch(() => setQuote(undefined))
    }, 250)
    return () => clearTimeout(t)
  }, [service, bhk, area])

  // In production without Razorpay keys, only pay-after-service is offered
  const onlineAvailable = !config?.paymentsMock || config?.devMode
  useEffect(() => {
    if (config && !onlineAvailable) setPaymentMode('CASH')
  }, [config, onlineAvailable])

  if (loadError) return <ErrorText error={loadError} />
  if (!service || !config) return <Loading />

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!addressId) return setError('Choose or add an address')
    if (!slot) return setError('Choose a time slot')
    setBusy(true)
    setError(null)
    try {
      const b = await api.post<Booking>('/api/bookings', {
        serviceId: service.id, addressId, propertyType, bhk, areaSqft: area,
        scheduledDate: date, timeSlot: slot, notes, paymentMode,
      })
      navigate(`/bookings/${b.id}${paymentMode === 'ONLINE' ? '?pay=1' : ''}`)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="narrow">
      <h1>{service.name}</h1>
      <p className="muted">{service.description}</p>

      <form onSubmit={submit} className="stack">
        <section className="card stack">
          <h3>1. Property</h3>
          <div className="grid-2">
            <label>
              Property type
              <select value={propertyType} onChange={(e) => setPropertyType(e.target.value)}>
                {propertyTypes.map((p) => <option key={p.value} value={p.value}>{pretty(p.value)}</option>)}
              </select>
            </label>
            {service.pricingUnit === 'PER_BHK' && (
              <label>
                Size
                <select value={bhk} onChange={(e) => setBhk(Number(e.target.value))}>
                  {[1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n} BHK</option>)}
                </select>
              </label>
            )}
            {service.pricingUnit === 'PER_SQFT' && (
              <label>
                Area (sq ft)
                <input type="number" min={100} step={50} value={area} onChange={(e) => setArea(Number(e.target.value))} />
              </label>
            )}
          </div>
          {quote && (
            <div className="quote">
              <span>Service {formatINR(quote.subtotal)} + GST {quote.gstRate}% {formatINR(quote.gstAmount)}</span>
              <b>{formatINR(quote.total)}</b>
            </div>
          )}
        </section>

        <section className="card stack">
          <h3>2. Date & time</h3>
          <label>
            Date
            <input type="date" value={date} min={todayIST()} max={todayIST(60)} onChange={(e) => setDate(e.target.value)} required />
          </label>
          <div className="slots">
            {config.timeSlots.map((s) => (
              <button type="button" key={s} className={slot === s ? 'slot slot-on' : 'slot'} onClick={() => setSlot(s)}>
                {slotLabel(s)}
              </button>
            ))}
          </div>
        </section>

        <section className="card stack">
          <h3>3. Address</h3>
          {user ? (
            user.role === 'CUSTOMER'
              ? <AddressPicker value={addressId} onChange={(id) => setAddressId(id)} />
              : <p className="error">Staff accounts cannot book. Log out and use a customer number.</p>
          ) : (
            <>
              <p className="muted">Log in with your mobile number to continue.</p>
              <OtpLogin />
            </>
          )}
        </section>

        {user?.role === 'CUSTOMER' && (
          <section className="card stack">
            <h3>4. Payment</h3>
            {onlineAvailable && (
              <label className={`choice ${paymentMode === 'ONLINE' ? 'choice-on' : ''}`}>
                <input type="radio" checked={paymentMode === 'ONLINE'} onChange={() => setPaymentMode('ONLINE')} />
                <span><b>Pay now</b>: UPI, cards, netbanking (Razorpay)</span>
              </label>
            )}
            <label className={`choice ${paymentMode === 'CASH' ? 'choice-on' : ''}`}>
              <input type="radio" checked={paymentMode === 'CASH'} onChange={() => setPaymentMode('CASH')} />
              <span><b>Pay after service</b>: cash or UPI to the technician</span>
            </label>
            <label>
              Notes for the technician (optional)
              <textarea value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={1000} rows={2}
                placeholder="Pets at home, gate code, problem areas…" />
            </label>
            <ErrorText error={error} />
            <button className="btn btn-primary btn-lg" disabled={busy}>
              {busy ? 'Booking…' : `Confirm booking${quote ? ' · ' + formatINR(quote.total) : ''}`}
            </button>
          </section>
        )}
      </form>
    </div>
  )
}
