import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { api } from '../../api'
import { useAuth } from '../../auth'
import { AddressPicker } from '../../components/AddressPicker'
import { OtpLogin } from '../../components/OtpLogin'
import { ErrorText, useLoad } from '../../components/ui'
import type { Contract, Frequency, ServiceItem } from '../../types'
import { errorMessage, pretty, todayIST } from '../../utils'
import { PLANS, type Plan } from '../site/AmcPlans'

/** App portal: instant AMC quote. Customers log in with OTP here, then pay to activate. */
export function AmcQuote() {
  const [params] = useSearchParams()
  const { data: services } = useLoad(() => api.get<ServiceItem[]>('/api/catalog/services'))
  const plan = PLANS.find((p) => p.key === params.get('plan')) ?? null
  return (
    <div className="narrow">
      <AmcQuoteForm plan={plan} services={services ?? []} />
    </div>
  )
}

function AmcQuoteForm({ plan, services }: { plan: Plan | null; services: ServiceItem[] }) {
  const { user, config } = useAuth()
  const navigate = useNavigate()
  const [serviceId, setServiceId] = useState<number>()
  const [propertyType, setPropertyType] = useState('APARTMENT')
  const [area, setArea] = useState(1500)
  const [bhk, setBhk] = useState(2)
  const [frequency, setFrequency] = useState<Frequency>('QUARTERLY')
  const [startDate, setStartDate] = useState(todayIST(3))
  const [addressId, setAddressId] = useState<number>()
  const [businessName, setBusinessName] = useState(user?.businessName ?? '')
  const [gstin, setGstin] = useState(user?.gstin ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!services.length) return
    const s = plan ? services.find((x) => x.slug === plan.serviceSlug) : services.find((x) => x.slug === 'general-pest-control')
    if (s) setServiceId(s.id)
    if (plan) {
      setPropertyType(plan.propertyType)
      if (plan.bhk) setBhk(plan.bhk)
      if (plan.area) setArea(plan.area)
    }
  }, [plan, services])

  const service = services.find((s) => s.id === serviceId)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!addressId) return setError('Choose or add the site address')
    setBusy(true)
    setError(null)
    try {
      const c = await api.post<Contract>('/api/amc', {
        serviceId, addressId, propertyType, areaSqft: area, bhk, frequency, startDate, businessName, gstin: gstin.toUpperCase(),
      })
      navigate(`/amc/${c.id}`)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="form-card stack" onSubmit={submit}>
      <h2 className="section-title">{plan ? `Get your ${plan.title} AMC quote` : 'Get an instant AMC quote'}</h2>
      <div className="grid-2">
        <label>Service
          <select value={serviceId ?? ''} onChange={(e) => setServiceId(Number(e.target.value))}>
            {services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>
        <label>Property type
          <select value={propertyType} onChange={(e) => setPropertyType(e.target.value)}>
            {config?.propertyTypes.map((p) => <option key={p.value} value={p.value}>{pretty(p.value)}</option>)}
          </select>
        </label>
        {service?.pricingUnit === 'PER_BHK' ? (
          <label>Size<select value={bhk} onChange={(e) => setBhk(Number(e.target.value))}>
            {[1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n} BHK</option>)}</select></label>
        ) : (
          <label>Area (sq ft)<input type="number" min={100} step={100} value={area} onChange={(e) => setArea(Number(e.target.value))} /></label>
        )}
        <label>Visit frequency
          <select value={frequency} onChange={(e) => setFrequency(e.target.value as Frequency)}>
            {config?.frequencies.map((f) => <option key={f.value} value={f.value}>{pretty(f.value)} ({f.visitsPerYear} visits/yr)</option>)}
          </select>
        </label>
        <label>Start date<input type="date" value={startDate} min={todayIST()} max={todayIST(90)} onChange={(e) => setStartDate(e.target.value)} /></label>
        {(plan?.key === 'OFFICES' || propertyType !== 'APARTMENT' && propertyType !== 'INDEPENDENT_HOUSE' && propertyType !== 'VILLA') && (
          <>
            <label>Business name<input value={businessName} onChange={(e) => setBusinessName(e.target.value)} maxLength={160} /></label>
            <label>GSTIN (optional)<input value={gstin} onChange={(e) => setGstin(e.target.value.toUpperCase())} maxLength={15} /></label>
          </>
        )}
      </div>
      <h3>Address</h3>
      {user?.role === 'CUSTOMER' ? <AddressPicker value={addressId} onChange={(id) => setAddressId(id)} />
        : user ? <p className="error">Staff accounts cannot request quotes.</p> : <OtpLogin />}
      <ErrorText error={error} />
      <button className="btn btn-primary btn-lg" disabled={busy || user?.role !== 'CUSTOMER'}>{busy ? 'Calculating…' : 'See my AMC price'}</button>
      <p className="muted small">You'll see the exact yearly price before paying. Pay online to activate; all visits are scheduled automatically.</p>
    </form>
  )
}
