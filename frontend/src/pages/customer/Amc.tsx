import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api, downloadFile } from '../../api'
import { useAuth } from '../../auth'
import { AddressPicker } from '../../components/AddressPicker'
import { OtpLogin } from '../../components/OtpLogin'
import { PayButton } from '../../components/PayButton'
import { Badge, Empty, ErrorText, Loading, useLoad } from '../../components/ui'
import type { Contract, Frequency, ServiceItem } from '../../types'
import { errorMessage, formatDate, formatINR, pretty, slotLabel, todayIST } from '../../utils'

/** Landing + quote request for commercial customers. */
export function Business() {
  const { user, config } = useAuth()
  const navigate = useNavigate()
  const { data: services } = useLoad(() => api.get<ServiceItem[]>('/api/catalog/services?category=COMMERCIAL'))
  const [serviceId, setServiceId] = useState<number>()
  const [propertyType, setPropertyType] = useState('RESTAURANT')
  const [area, setArea] = useState(1500)
  const [bhk, setBhk] = useState(2)
  const [frequency, setFrequency] = useState<Frequency>('QUARTERLY')
  const [startDate, setStartDate] = useState(todayIST(3))
  const [addressId, setAddressId] = useState<number>()
  const [businessName, setBusinessName] = useState(user?.businessName ?? '')
  const [gstin, setGstin] = useState(user?.gstin ?? '')
  const [notes, setNotes] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (services?.length && !serviceId) setServiceId(services[0].id)
  }, [services, serviceId])

  const service = services?.find((s) => s.id === serviceId)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!addressId) return setError('Choose or add the site address')
    setBusy(true)
    setError(null)
    try {
      const c = await api.post<Contract>('/api/amc', {
        serviceId, addressId, propertyType, areaSqft: area, bhk, frequency, startDate,
        businessName, gstin: gstin.toUpperCase(), notes,
      })
      navigate(`/amc/${c.id}`)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="narrow stack">
      <section className="hero hero-sm">
        <h1>Annual pest management for businesses</h1>
        <p>Scheduled visits, FSSAI-friendly treatments, service reports after every visit, GST invoices with your GSTIN.</p>
      </section>

      <form className="card stack" onSubmit={submit}>
        <h3>Get an instant AMC quote</h3>
        <div className="grid-2">
          <label>
            Service
            <select value={serviceId ?? ''} onChange={(e) => setServiceId(Number(e.target.value))}>
              {services?.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
          <label>
            Property type
            <select value={propertyType} onChange={(e) => setPropertyType(e.target.value)}>
              {config?.propertyTypes.filter((p) => p.commercial || service?.category === 'BOTH')
                .map((p) => <option key={p.value} value={p.value}>{pretty(p.value)}</option>)}
            </select>
          </label>
          {service?.pricingUnit === 'PER_BHK' ? (
            <label>Size<select value={bhk} onChange={(e) => setBhk(Number(e.target.value))}>
              {[1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n} BHK</option>)}</select></label>
          ) : (
            <label>Area (sq ft)<input type="number" min={100} step={100} value={area} onChange={(e) => setArea(Number(e.target.value))} /></label>
          )}
          <label>
            Visit frequency
            <select value={frequency} onChange={(e) => setFrequency(e.target.value as Frequency)}>
              {config?.frequencies.map((f) => <option key={f.value} value={f.value}>{pretty(f.value)} ({f.visitsPerYear} visits/yr)</option>)}
            </select>
          </label>
          <label>Start date<input type="date" value={startDate} min={todayIST()} max={todayIST(90)} onChange={(e) => setStartDate(e.target.value)} /></label>
          <label>Business name<input value={businessName} onChange={(e) => setBusinessName(e.target.value)} maxLength={160} /></label>
          <label>GSTIN (optional)<input value={gstin} onChange={(e) => setGstin(e.target.value.toUpperCase())} maxLength={15} placeholder="29ABCDE1234F1Z5" /></label>
        </div>

        <h3>Site address</h3>
        {user?.role === 'CUSTOMER' ? <AddressPicker value={addressId} onChange={(id) => setAddressId(id)} />
          : user ? <p className="error">Staff accounts cannot request quotes.</p>
          : <OtpLogin />}

        <label>Anything we should know?<textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} maxLength={1000} /></label>
        <ErrorText error={error} />
        <button className="btn btn-primary btn-lg" disabled={busy || user?.role !== 'CUSTOMER'}>{busy ? 'Calculating…' : 'Get quote'}</button>
      </form>
    </div>
  )
}

export function MyContracts() {
  const { data, loading } = useLoad(() => api.get<Contract[]>('/api/amc'))
  if (loading) return <Loading />
  return (
    <>
      <div className="row between">
        <h1>Annual contracts</h1>
        <Link to="/business" className="btn btn-primary btn-sm">New quote</Link>
      </div>
      {data?.length === 0 && <Empty>No contracts yet.</Empty>}
      <div className="list">
        {data?.map((c) => (
          <Link key={c.id} to={`/amc/${c.id}`} className="card list-item">
            <div>
              <b>{c.businessName ?? c.serviceName}</b>
              <div className="muted">{c.serviceName} · {pretty(c.frequency)}</div>
              <div className="muted small">{c.contractNo} · {formatDate(c.startDate)} to {formatDate(c.endDate)}</div>
            </div>
            <div className="right"><Badge status={c.status} /><div className="small">{formatINR(c.totalAmount)}</div></div>
          </Link>
        ))}
      </div>
    </>
  )
}

export function ContractDetail({ admin = false }: { admin?: boolean }) {
  const { id } = useParams()
  const { data: c, setData, loading, error, reload } = useLoad(
    () => api.get<Contract>(`${admin ? '/api/admin/amc' : '/api/amc'}/${id}`), [id])
  const [price, setPrice] = useState('')
  const [actionError, setActionError] = useState<string | null>(null)

  if (loading) return <Loading />
  if (error || !c) return <ErrorText error={error} />

  const act = async (fn: () => Promise<Contract>) => {
    setActionError(null)
    try { setData(await fn()) } catch (e) { setActionError(errorMessage(e)) }
  }

  return (
    <div className="narrow stack">
      <div className="row between">
        <div>
          <h1>{c.businessName ?? c.customerName}</h1>
          <p className="muted">{c.contractNo}</p>
        </div>
        <Badge status={c.status} />
      </div>

      {c.status === 'QUOTED' && !admin && (
        <div className="callout">
          <div>Pay {formatINR(c.totalAmount)} to activate. All {c.visitsPerYear} visits will be scheduled automatically.</div>
          <PayButton target={{ contractId: c.id }} amount={c.totalAmount} onPaid={reload} />
        </div>
      )}

      <section className="card">
        <dl className="details">
          <dt>Service</dt><dd>{c.serviceName}</dd>
          <dt>Site</dt><dd>{c.address.full}</dd>
          <dt>Property</dt><dd>{pretty(c.propertyType)}{c.areaSqft ? `, ${c.areaSqft} sq ft` : ''}{c.bhk ? `, ${c.bhk} BHK` : ''}</dd>
          <dt>Frequency</dt><dd>{pretty(c.frequency)}, {c.visitsPerYear} visits</dd>
          <dt>Period</dt><dd>{formatDate(c.startDate)} to {formatDate(c.endDate)}</dd>
          <dt>Price</dt><dd>{formatINR(c.contractValue)} + GST {formatINR(c.gstAmount)} = <b>{formatINR(c.totalAmount)}</b></dd>
          {c.gstin && <><dt>GSTIN</dt><dd>{c.gstin}</dd></>}
          {admin && <><dt>Customer</dt><dd>{c.customerName} · {c.customerPhone}</dd></>}
          {c.notes && <><dt>Notes</dt><dd>{c.notes}</dd></>}
        </dl>
      </section>

      {admin && c.status === 'QUOTED' && (
        <section className="card stack">
          <h3>Office actions</h3>
          <div className="row wrap">
            <input type="number" placeholder="Negotiated price before GST" value={price} onChange={(e) => setPrice(e.target.value)} />
            <button className="btn btn-ghost btn-sm" disabled={!price}
              onClick={() => act(() => api.put<Contract>(`/api/admin/amc/${c.id}/price`, { contractValue: Number(price) }))}>Update price</button>
          </div>
          <p className="muted small">Customer paid offline? Record it to activate the contract and schedule visits.</p>
          <div className="row wrap">
            {(['BANK_TRANSFER', 'UPI_DIRECT', 'CASH'] as const).map((m) => (
              <button key={m} className="btn btn-primary btn-sm"
                onClick={() => act(() => api.post<Contract>(`/api/admin/amc/${c.id}/activate`, { mode: m }))}>Paid by {pretty(m)}</button>
            ))}
          </div>
        </section>
      )}

      {c.visits.length > 0 && (
        <section className="card">
          <h3>Visits ({c.completedVisits}/{c.visits.length} done)</h3>
          <table className="table">
            <thead><tr><th>#</th><th>Date</th><th>Slot</th><th>Technician</th><th>Status</th></tr></thead>
            <tbody>
              {c.visits.map((v) => (
                <tr key={v.bookingId}>
                  <td>{v.visitNo}</td>
                  <td><Link to={admin ? `/admin/bookings?focus=${v.bookingId}&from=${v.scheduledDate}` : `/bookings/${v.bookingId}`}>{formatDate(v.scheduledDate)}</Link></td>
                  <td>{slotLabel(v.timeSlot)}</td>
                  <td>{v.technicianName ?? '-'}</td>
                  <td><Badge status={v.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      <div className="row wrap">
        {c.invoiceId && (
          <button className="btn btn-ghost" onClick={() => downloadFile(`/api/invoices/${c.invoiceId}/pdf`, `${c.invoiceNo?.replace(/\//g, '-')}.pdf`)}>
            🧾 Download GST invoice
          </button>
        )}
        {(c.status === 'ACTIVE' || c.status === 'EXPIRED') && (
          <button className="btn btn-ghost" onClick={() => downloadFile(`/api/amc/${c.id}/certificate.pdf`, `amc-certificate-${c.contractNo}.pdf`)}>
            📄 AMC certificate
          </button>
        )}
        {admin && (c.status === 'ACTIVE' || c.status === 'EXPIRED') && (
          <button className="btn btn-ghost" onClick={() => act(() => api.post<Contract>(`/api/admin/amc/${c.id}/renew`))}>Create renewal quote</button>
        )}
        {admin && c.status !== 'CANCELLED' && c.status !== 'EXPIRED' && (
          <button className="btn btn-danger-ghost" onClick={() => confirm('Cancel this contract and its future visits?') &&
            act(() => api.post<Contract>(`/api/admin/amc/${c.id}/cancel`))}>Cancel contract</button>
        )}
      </div>
      <ErrorText error={actionError} />
    </div>
  )
}
