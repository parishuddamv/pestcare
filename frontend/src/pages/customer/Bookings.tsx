import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { api, downloadFile } from '../../api'
import { SmartLink } from '../../components/SmartLink'
import { siteHref } from '../../mode'
import { useAuth } from '../../auth'
import { PayButton } from '../../components/PayButton'
import { AuthImage, Badge, Empty, ErrorText, Loading, Modal, useLoad } from '../../components/ui'
import type { Booking } from '../../types'
import { errorMessage, formatDate, formatDateTime, formatINR, pretty, slotLabel, todayIST } from '../../utils'

export function MyBookings() {
  const { data, loading, error } = useLoad(() => api.get<Booking[]>('/api/bookings'))
  if (loading) return <Loading />
  return (
    <>
      <h1>My bookings</h1>
      <ErrorText error={error} />
      {data?.length === 0 && <Empty>No bookings yet. <SmartLink to={siteHref('/services')}>Book a service</SmartLink></Empty>}
      <div className="list">
        {data?.map((b) => (
          <Link key={b.id} to={`/bookings/${b.id}`} className="card list-item">
            <div>
              <b>{b.serviceName}</b>
              <div className="muted">{formatDate(b.scheduledDate)} · {slotLabel(b.timeSlot)}</div>
              <div className="muted small">{b.bookingNo}{b.contractNo ? ` · AMC visit ${b.visitNo}` : ''}</div>
            </div>
            <div className="right">
              <Badge status={b.status} />
              {b.totalAmount > 0 && <div className="small">{formatINR(b.totalAmount)}</div>}
            </div>
          </Link>
        ))}
      </div>
    </>
  )
}

const STEPS: Booking['status'][] = ['CONFIRMED', 'ASSIGNED', 'IN_PROGRESS', 'COMPLETED']

export function BookingDetail() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const { config } = useAuth()
  const { data: b, setData, loading, error, reload } = useLoad(() => api.get<Booking>(`/api/bookings/${id}`), [id])
  const [rescheduling, setRescheduling] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)

  if (loading) return <Loading />
  if (error || !b) return <ErrorText error={error} />

  const canChange = ['PENDING_PAYMENT', 'CONFIRMED', 'ASSIGNED'].includes(b.status)
  const stepIndex = STEPS.indexOf(b.status)

  const cancel = async () => {
    if (!confirm('Cancel this booking?')) return
    try {
      setData(await api.post<Booking>(`/api/bookings/${b.id}/cancel`))
    } catch (e) {
      setActionError(errorMessage(e))
    }
  }

  return (
    <div className="narrow stack">
      <div className="row between">
        <div>
          <h1>{b.serviceName}</h1>
          <p className="muted">{b.bookingNo}</p>
        </div>
        <Badge status={b.status} />
      </div>

      {b.status === 'PENDING_PAYMENT' && (
        <div className="callout callout-warn">
          <div>Complete payment to confirm your slot{params.get('pay') ? '.' : ' (unpaid bookings are released).'}</div>
          <PayButton target={{ bookingId: b.id }} amount={b.totalAmount} onPaid={reload} />
        </div>
      )}

      {b.status === 'ASSIGNED' && b.onTheWayAt && <LiveTracking bookingId={b.id} />}

      {b.status !== 'CANCELLED' && b.status !== 'PENDING_PAYMENT' && (
        <ol className="progress">
          {STEPS.map((s, i) => <li key={s} className={i <= stepIndex ? 'done' : ''}>{pretty(s)}</li>)}
        </ol>
      )}

      <section className="card">
        <dl className="details">
          <dt>When</dt><dd>{formatDate(b.scheduledDate)}, {slotLabel(b.timeSlot)}</dd>
          <dt>Where</dt><dd>{b.address.full}</dd>
          <dt>Property</dt><dd>{pretty(b.propertyType)}{b.bhk ? `, ${b.bhk} BHK` : ''}{b.areaSqft ? `, ${b.areaSqft} sq ft` : ''}</dd>
          {b.technicianName && <><dt>Technician</dt><dd>{b.technicianName} · <a href={`tel:+91${b.technicianPhone}`}>{b.technicianPhone}</a></dd></>}
          {b.contractNo && <><dt>Contract</dt><dd><Link to={`/amc/${b.contractId}`}>{b.contractNo}</Link>, visit {b.visitNo}</dd></>}
          {b.totalAmount > 0 && <><dt>Amount</dt><dd>{formatINR(b.subtotal)} + GST {formatINR(b.gstAmount)} = <b>{formatINR(b.totalAmount)}</b></dd></>}
          <dt>Payment</dt><dd><Badge status={b.paymentStatus} /> {b.paymentMode && pretty(b.paymentMode)}</dd>
          {b.completedAt && <><dt>Completed</dt><dd>{formatDateTime(b.completedAt)}</dd></>}
          {b.chemicalsUsed && <><dt>Chemicals used</dt><dd>{b.chemicalsUsed}</dd></>}
          {b.technicianRemarks && <><dt>Technician notes</dt><dd>{b.technicianRemarks}</dd></>}
          {b.status === 'COMPLETED' && b.warrantyDays > 0 && <><dt>Warranty</dt><dd>{b.warrantyDays} days from service date</dd></>}
        </dl>
      </section>

      {b.photos.length > 0 && (
        <section className="card">
          <h3>Service photos</h3>
          <div className="photos">
            {b.photos.map((p) => <AuthImage key={p.id} path={`/api/bookings/${b.id}/photos/${p.id}`} alt={p.kind} className="photo" />)}
          </div>
        </section>
      )}

      {b.status === 'COMPLETED' && <RatingBox booking={b} onSaved={setData} />}

      <div className="row wrap">
        {b.invoiceId && (
          <button className="btn btn-ghost" onClick={() => downloadFile(`/api/invoices/${b.invoiceId}/pdf`, `${b.invoiceNo?.replace(/\//g, '-')}.pdf`)}>
            🧾 Download GST invoice
          </button>
        )}
        {b.status === 'COMPLETED' && (
          <button className="btn btn-ghost" onClick={() => downloadFile(`/api/bookings/${b.id}/certificate.pdf`, `certificate-${b.bookingNo}.pdf`)}>
            📄 Service certificate
          </button>
        )}
        {canChange && <button className="btn btn-ghost" onClick={() => setRescheduling(true)}>Reschedule</button>}
        {canChange && !b.contractId && <button className="btn btn-danger-ghost" onClick={cancel}>Cancel booking</button>}
        <a className="btn btn-ghost" href={`tel:${config?.companyPhone?.replace(/\s/g, '')}`}>Call support</a>
      </div>
      <ErrorText error={actionError} />

      {rescheduling && <RescheduleModal booking={b} path={`/api/bookings/${b.id}/reschedule`}
        onClose={() => setRescheduling(false)} onSaved={(nb) => { setData(nb); setRescheduling(false) }} />}
    </div>
  )
}

function RatingBox({ booking, onSaved }: { booking: Booking; onSaved: (b: Booking) => void }) {
  const [rating, setRating] = useState(booking.rating ?? 0)
  const [feedback, setFeedback] = useState(booking.feedback ?? '')
  const [saved, setSaved] = useState(Boolean(booking.rating))
  const save = async () => {
    onSaved(await api.post<Booking>(`/api/bookings/${booking.id}/rating`, { rating, feedback }))
    setSaved(true)
  }
  return (
    <section className="card stack">
      <h3>{saved ? 'Your rating' : 'How was the service?'}</h3>
      <div className="stars">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" className={n <= rating ? 'star on' : 'star'} onClick={() => { setRating(n); setSaved(false) }}
            aria-label={`${n} star`}>★</button>
        ))}
      </div>
      {!saved && (
        <>
          <textarea value={feedback} onChange={(e) => setFeedback(e.target.value)} placeholder="Tell us more (optional)" rows={2} />
          <p className="muted small">Reviews of 4★ and above may appear on our website with your first name, last initial and city.</p>
          <button className="btn btn-primary btn-sm" disabled={rating === 0} onClick={save}>Submit</button>
        </>
      )}
    </section>
  )
}

export function RescheduleModal({ booking, path, onClose, onSaved }: {
  booking: Booking; path: string; onClose: () => void; onSaved: (b: Booking) => void
}) {
  const { config } = useAuth()
  const [date, setDate] = useState(booking.scheduledDate)
  const [slot, setSlot] = useState(booking.timeSlot)
  const [error, setError] = useState<string | null>(null)
  const save = async () => {
    try {
      onSaved(await api.post<Booking>(path, { scheduledDate: date, timeSlot: slot }))
    } catch (e) {
      setError(errorMessage(e))
    }
  }
  return (
    <Modal title="Reschedule" onClose={onClose}>
      <div className="stack">
        <input type="date" value={date} min={todayIST()} max={todayIST(60)} onChange={(e) => setDate(e.target.value)} />
        <div className="slots">
          {config?.timeSlots.map((s) => (
            <button type="button" key={s} className={slot === s ? 'slot slot-on' : 'slot'} onClick={() => setSlot(s)}>{slotLabel(s)}</button>
          ))}
        </div>
        <ErrorText error={error} />
        <button className="btn btn-primary" onClick={save}>Save</button>
      </div>
    </Modal>
  )
}

/** Technician's live position while they are on the way (refreshes every 30 s). */
function LiveTracking({ bookingId }: { bookingId: number }) {
  const [t, setT] = useState<{ available: boolean; lat?: number; lng?: number; updatedAt?: string; technicianName?: string; destLat?: number; destLng?: number }>()
  useEffect(() => {
    let alive = true
    const load = () => api.get<typeof t>(`/api/bookings/${bookingId}/tracking`).then((r) => alive && setT(r)).catch(() => undefined)
    load()
    const id = setInterval(load, 30_000)
    return () => { alive = false; clearInterval(id) }
  }, [bookingId])
  if (!t) return null
  const route = t.available && t.lat != null
    ? `https://www.google.com/maps/dir/?api=1&origin=${t.lat},${t.lng}${t.destLat != null ? `&destination=${t.destLat},${t.destLng}` : ''}`
    : undefined
  return (
    <div className="callout">
      <span>🛵 <b>Your technician is on the way.</b>{t.available && t.updatedAt && <> Last seen {formatDateTime(t.updatedAt)}.</>}
        {!t.available && ' Live location will appear once their phone shares it.'}</span>
      {route && <a className="btn btn-primary btn-sm" href={route} target="_blank" rel="noreferrer">Track on map</a>}
    </div>
  )
}
