import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api, downloadFile } from '../../api'
import { useAuth } from '../../auth'
import { AddressForm } from '../../components/AddressForm'
import { AuthImage, Badge, Empty, ErrorText, Loading, Modal, useLoad } from '../../components/ui'
import type { Address, AddressInput, Booking, ServiceItem, Technician, TechnicianSuggestion, User } from '../../types'
import { errorMessage, formatDate, formatDateTime, formatINR, pretty, slotLabel, todayIST } from '../../utils'
import { RescheduleModal } from '../customer/Bookings'

const STATUSES = ['', 'PENDING_PAYMENT', 'CONFIRMED', 'ASSIGNED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']

export function AdminBookings() {
  const [params, setParams] = useSearchParams()
  const from = params.get('from') ?? todayIST()
  const to = params.get('to') ?? todayIST(7)
  const status = params.get('status') ?? ''
  const technicianId = params.get('technicianId') ?? ''
  const focus = params.get('focus')

  const query = new URLSearchParams({ from, to, ...(status && { status }), ...(technicianId && { technicianId }) })
  const { data, loading, error, reload } = useLoad(() => api.get<Booking[]>(`/api/admin/bookings?${query}`), [query.toString()])
  const { data: techs } = useLoad(() => api.get<Technician[]>('/api/admin/technicians'))
  const [selected, setSelected] = useState<number | null>(focus ? Number(focus) : null)
  const [creating, setCreating] = useState(false)

  const set = (k: string, v: string) => {
    const next = new URLSearchParams(params)
    if (v) next.set(k, v)
    else next.delete(k)
    next.delete('focus')
    setParams(next)
  }

  return (
    <div className="stack">
      <div className="row between">
        <h1>Bookings</h1>
        <button className="btn btn-primary" onClick={() => setCreating(true)}>+ Phone booking</button>
      </div>
      <div className="filters">
        <label>From<input type="date" value={from} onChange={(e) => set('from', e.target.value)} /></label>
        <label>To<input type="date" value={to} onChange={(e) => set('to', e.target.value)} /></label>
        <label>Status
          <select value={status} onChange={(e) => set('status', e.target.value)}>
            {STATUSES.map((s) => <option key={s} value={s}>{s ? pretty(s) : 'All'}</option>)}
          </select>
        </label>
        <label>Technician
          <select value={technicianId} onChange={(e) => set('technicianId', e.target.value)}>
            <option value="">All</option>
            {techs?.map((t) => <option key={t.userId} value={t.userId}>{t.name}</option>)}
          </select>
        </label>
      </div>
      <ErrorText error={error} />
      {loading ? <Loading /> : data?.length === 0 ? <Empty>No bookings in this range.</Empty> : (
        <div className="table-wrap">
          <table className="table clickable">
            <thead>
              <tr><th>Date</th><th>Slot</th><th>Booking</th><th>Customer</th><th>Service</th><th>Area</th><th>Technician</th><th>Payment</th><th>Status</th></tr>
            </thead>
            <tbody>
              {data?.map((b) => (
                <tr key={b.id} onClick={() => setSelected(b.id)} className={b.status === 'CONFIRMED' ? 'row-attention' : ''}>
                  <td className="nowrap">{formatDate(b.scheduledDate)}</td>
                  <td className="nowrap">{slotLabel(b.timeSlot)}</td>
                  <td>{b.bookingNo}{b.contractNo && <div className="small muted">AMC visit {b.visitNo}</div>}</td>
                  <td>{b.customerName}<div className="small muted">{b.customerPhone}</div></td>
                  <td>{b.serviceName}</td>
                  <td>{b.address.city} {b.address.pincode}</td>
                  <td>{b.technicianName ?? <span className="muted">-</span>}</td>
                  <td><Badge status={b.paymentStatus} /></td>
                  <td><Badge status={b.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {selected && <BookingPanel id={selected} onClose={() => setSelected(null)} onChanged={reload} />}
      {creating && <PhoneBookingModal onClose={() => setCreating(false)} onCreated={(b) => { setCreating(false); setSelected(b.id); reload() }} />}
    </div>
  )
}

function BookingPanel({ id, onClose, onChanged }: { id: number; onClose: () => void; onChanged: () => void }) {
  const { data: b, setData, loading } = useLoad(() => api.get<Booking>(`/api/admin/bookings/${id}`), [id])
  const [suggestions, setSuggestions] = useState<TechnicianSuggestion[]>()
  const [rescheduling, setRescheduling] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (b && (b.status === 'CONFIRMED' || b.status === 'ASSIGNED')) {
      api.get<TechnicianSuggestion[]>(`/api/admin/bookings/${b.id}/technician-suggestions`).then(setSuggestions)
    }
  }, [b])

  const act = async (fn: () => Promise<Booking>) => {
    setError(null)
    try {
      setData(await fn())
      onChanged()
    } catch (e) {
      setError(errorMessage(e))
    }
  }

  return (
    <Modal title={b ? `${b.bookingNo} · ${b.serviceName}` : 'Booking'} onClose={onClose} wide>
      {loading || !b ? <Loading /> : (
        <div className="stack">
          <div className="row wrap"><Badge status={b.status} /><Badge status={b.paymentStatus} /></div>
          <dl className="details">
            <dt>Customer</dt><dd>{b.customerName} · <a href={`tel:+91${b.customerPhone}`}>{b.customerPhone}</a></dd>
            <dt>When</dt><dd>{formatDate(b.scheduledDate)}, {slotLabel(b.timeSlot)}</dd>
            <dt>Address</dt><dd>{b.address.full}</dd>
            <dt>Property</dt><dd>{pretty(b.propertyType)}{b.bhk ? `, ${b.bhk} BHK` : ''}{b.areaSqft ? `, ${b.areaSqft} sq ft` : ''}</dd>
            {b.totalAmount > 0 && <><dt>Amount</dt><dd>{formatINR(b.totalAmount)} ({pretty(b.paymentMode)})</dd></>}
            {b.contractNo && <><dt>Contract</dt><dd><Link to={`/admin/amc/${b.contractId}`}>{b.contractNo}</Link> visit {b.visitNo}</dd></>}
            {b.customerNotes && <><dt>Customer notes</dt><dd>{b.customerNotes}</dd></>}
            {b.technicianName && <><dt>Technician</dt><dd>{b.technicianName} · {b.technicianPhone}</dd></>}
            {b.startedAt && <><dt>Started</dt><dd>{formatDateTime(b.startedAt)}</dd></>}
            {b.completedAt && <><dt>Completed</dt><dd>{formatDateTime(b.completedAt)}</dd></>}
            {b.chemicalsUsed && <><dt>Chemicals</dt><dd>{b.chemicalsUsed}</dd></>}
            {b.technicianRemarks && <><dt>Remarks</dt><dd>{b.technicianRemarks}</dd></>}
            {b.rating && <><dt>Rating</dt><dd>{'★'.repeat(b.rating)} {b.feedback}</dd></>}
          </dl>

          {suggestions && (
            <section>
              <h4>{b.technicianId ? 'Reassign technician' : 'Assign technician'}</h4>
              {suggestions.length === 0 && <p className="muted">No available technicians. Add one under Technicians.</p>}
              <div className="list">
                {suggestions.map((s) => (
                  <div key={s.technicianId} className="row between suggestion">
                    <span>
                      <b>{s.name}</b> <span className="muted small">{s.phone}</span><br />
                      <span className="small">
                        {s.distanceKm != null ? `${s.distanceKm} km away · ` : ''}{s.jobsThatDay} jobs that day
                        {s.slotConflict && <span className="error-inline"> · busy in this slot</span>}
                        {!s.skillMatch && <span className="error-inline"> · not trained for {pretty(b.pestType)}</span>}
                      </span>
                    </span>
                    <button className="btn btn-primary btn-sm" disabled={b.technicianId === s.technicianId}
                      onClick={() => act(() => api.post<Booking>(`/api/admin/bookings/${b.id}/assign`, { technicianId: s.technicianId }))}>
                      {b.technicianId === s.technicianId ? 'Assigned' : 'Assign'}
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {(b.hasSignature || b.photos.length > 0) && (
            <div className="photos">
              {b.photos.map((p) => <AuthImage key={p.id} path={`/api/bookings/${b.id}/photos/${p.id}`} alt={p.kind} className="photo" />)}
              {b.hasSignature && <AuthImage path={`/api/bookings/${b.id}/signature`} alt="Customer signature" className="photo sig" />}
            </div>
          )}

          <div className="row wrap">
            {b.paymentStatus === 'PENDING' && b.status !== 'CANCELLED' && (['CASH', 'UPI_DIRECT', 'BANK_TRANSFER'] as const).map((m) => (
              <button key={m} className="btn btn-ghost btn-sm"
                onClick={() => act(() => api.post<Booking>(`/api/admin/bookings/${b.id}/mark-paid`, { mode: m }))}>Mark paid ({pretty(m)})</button>
            ))}
            {b.invoiceId && <button className="btn btn-ghost btn-sm"
              onClick={() => downloadFile(`/api/invoices/${b.invoiceId}/pdf`, `${b.invoiceNo?.replace(/\//g, '-')}.pdf`)}>Invoice PDF</button>}
            {['PENDING_PAYMENT', 'CONFIRMED', 'ASSIGNED'].includes(b.status) &&
              <button className="btn btn-ghost btn-sm" onClick={() => setRescheduling(true)}>Reschedule</button>}
            {b.status !== 'COMPLETED' && b.status !== 'CANCELLED' &&
              <button className="btn btn-danger-ghost btn-sm" onClick={() => confirm('Cancel this booking?') &&
                act(() => api.post<Booking>(`/api/admin/bookings/${b.id}/cancel`))}>Cancel</button>}
          </div>
          <ErrorText error={error} />
          {rescheduling && <RescheduleModal booking={b} path={`/api/admin/bookings/${b.id}/reschedule`}
            onClose={() => setRescheduling(false)} onSaved={(nb) => { setData(nb); setRescheduling(false); onChanged() }} />}
        </div>
      )}
    </Modal>
  )
}

function PhoneBookingModal({ onClose, onCreated }: { onClose: () => void; onCreated: (b: Booking) => void }) {
  const { config } = useAuth()
  const { data: services } = useLoad(() => api.get<ServiceItem[]>('/api/admin/services'))
  const [phone, setPhone] = useState('')
  const [name, setName] = useState('')
  const [found, setFound] = useState<{ user?: User; addresses: Address[] } | null>(null)
  const [addressId, setAddressId] = useState<number | ''>('')
  const [newAddress, setNewAddress] = useState<AddressInput>()
  const [serviceId, setServiceId] = useState<number>()
  const [propertyType, setPropertyType] = useState('APARTMENT')
  const [bhk, setBhk] = useState(2)
  const [area, setArea] = useState(1000)
  const [date, setDate] = useState(todayIST(1))
  const [slot, setSlot] = useState('09:00-11:00')
  const [notes, setNotes] = useState('')
  const [error, setError] = useState<string | null>(null)

  const service = services?.find((s) => s.id === serviceId)

  const lookup = async () => {
    setError(null)
    try {
      const res = await api.get<{ found: boolean; user?: User; addresses?: Address[] }>(`/api/admin/customers/lookup?phone=${phone}`)
      setFound({ user: res.user, addresses: res.addresses ?? [] })
      if (res.user) setName(res.user.name)
      if (res.addresses?.length) setAddressId(res.addresses[0].id)
    } catch (e) {
      setError(errorMessage(e))
    }
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    try {
      const b = await api.post<Booking>('/api/admin/bookings', {
        customerPhone: phone, customerName: name,
        addressId: addressId || undefined, newAddress: addressId ? undefined : newAddress,
        serviceId, propertyType, bhk, areaSqft: area, scheduledDate: date, timeSlot: slot, notes,
      })
      onCreated(b)
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <Modal title="New phone booking" onClose={onClose} wide>
      <form className="stack" onSubmit={submit}>
        <div className="row wrap">
          <label className="grow">Customer mobile<input value={phone} onChange={(e) => setPhone(e.target.value)} required inputMode="numeric" /></label>
          <button type="button" className="btn btn-ghost" onClick={lookup} disabled={phone.length < 10}>Find</button>
        </div>
        {found && (
          <>
            <p className="muted small">{found.user ? 'Existing customer' : 'New customer, will be created'}</p>
            <label>Customer name<input value={name} onChange={(e) => setName(e.target.value)} required /></label>
            {found.addresses.length > 0 && (
              <label>Address
                <select value={addressId} onChange={(e) => setAddressId(e.target.value ? Number(e.target.value) : '')}>
                  {found.addresses.map((a) => <option key={a.id} value={a.id}>{a.full}</option>)}
                  <option value="">+ New address</option>
                </select>
              </label>
            )}
            {!addressId && <AddressForm onChange={setNewAddress} />}
            <div className="grid-2">
              <label>Service
                <select value={serviceId ?? ''} onChange={(e) => setServiceId(Number(e.target.value))} required>
                  <option value="">Select</option>
                  {services?.filter((s) => s.active).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </label>
              <label>Property type
                <select value={propertyType} onChange={(e) => setPropertyType(e.target.value)}>
                  {config?.propertyTypes.map((p) => <option key={p.value} value={p.value}>{pretty(p.value)}</option>)}
                </select>
              </label>
              {service?.pricingUnit === 'PER_BHK' && <label>BHK<input type="number" min={1} max={10} value={bhk} onChange={(e) => setBhk(Number(e.target.value))} /></label>}
              {service?.pricingUnit === 'PER_SQFT' && <label>Area (sq ft)<input type="number" min={100} value={area} onChange={(e) => setArea(Number(e.target.value))} /></label>}
              <label>Date<input type="date" value={date} min={todayIST()} onChange={(e) => setDate(e.target.value)} /></label>
              <label>Slot
                <select value={slot} onChange={(e) => setSlot(e.target.value)}>
                  {config?.timeSlots.map((s) => <option key={s} value={s}>{slotLabel(s)}</option>)}
                </select>
              </label>
            </div>
            <label>Notes<textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} /></label>
            <p className="muted small">Phone bookings are confirmed with pay-after-service. The customer gets a WhatsApp/SMS confirmation.</p>
          </>
        )}
        <ErrorText error={error} />
        {found && <button className="btn btn-primary">Create booking</button>}
      </form>
    </Modal>
  )
}
