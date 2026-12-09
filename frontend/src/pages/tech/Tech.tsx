import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../../api'
import { SignaturePad } from '../../components/SignaturePad'
import { AuthImage, Badge, Empty, ErrorText, Loading, useLoad } from '../../components/ui'
import { directionsUrl } from '../../lib/maps'
import type { Booking, StockLine } from '../../types'
import { errorMessage, formatDate, formatINR, pretty, slotLabel, todayIST } from '../../utils'

/** Mobile-first day view for technicians. */
interface TodayAttendance { today?: { checkInAt: string; checkOutAt?: string } }

/**
 * Shares the technician's position every ~60 s while they are checked in and the app is open.
 * The server rejects positions outside a shift, so this is never used to track people off duty.
 */
function useLocationSharing(onShift: boolean, bookingId?: number) {
  const last = useRef(0)
  useEffect(() => {
    if (!onShift || !navigator.geolocation) return
    const id = navigator.geolocation.watchPosition((p) => {
      if (Date.now() - last.current < 55_000) return
      last.current = Date.now()
      api.post('/api/staff/me/location', { lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy, bookingId })
        .catch(() => undefined)
    }, () => undefined, { enableHighAccuracy: true, maximumAge: 30_000 })
    return () => navigator.geolocation.clearWatch(id)
  }, [onShift, bookingId])
}

export function TechJobs() {
  const [date, setDate] = useState(todayIST())
  const { data, loading, error } = useLoad(() => api.get<Booking[]>(`/api/tech/jobs?date=${date}`), [date])
  const att = useLoad(() => api.get<TodayAttendance>('/api/staff/me/attendance'))
  const [shiftError, setShiftError] = useState<string | null>(null)
  const onShift = Boolean(att.data?.today && !att.data.today.checkOutAt)
  const active = data?.find((b) => b.status === 'IN_PROGRESS' || (b.status === 'ASSIGNED' && b.onTheWayAt))
  useLocationSharing(onShift, active?.id)

  const checkIn = async () => {
    setShiftError(null)
    const pos = await new Promise<{ lat?: number; lng?: number }>((resolve) => navigator.geolocation
      ? navigator.geolocation.getCurrentPosition((p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }), () => resolve({}), { timeout: 8000 })
      : resolve({}))
    try {
      await api.post('/api/staff/me/check-in', pos)
      att.reload()
    } catch (e) {
      setShiftError(errorMessage(e))
    }
  }
  const open = data?.filter((b) => b.status !== 'COMPLETED') ?? []
  const shift = (days: number) => {
    const d = new Date(date + 'T00:00:00')
    d.setDate(d.getDate() + days)
    setDate(d.toLocaleDateString('en-CA'))
  }

  return (
    <div className="tech stack">
      <div className="day-nav">
        <button className="btn btn-ghost btn-sm" onClick={() => shift(-1)}>‹</button>
        <div className="center">
          <b>{date === todayIST() ? 'Today' : formatDate(date)}</b>
          <div className="small muted">{data?.length ?? 0} jobs · {data?.filter((b) => b.status === 'COMPLETED').length ?? 0} done</div>
        </div>
        <button className="btn btn-ghost btn-sm" onClick={() => shift(1)}>›</button>
      </div>

      {!att.loading && !att.data?.today && date === todayIST() && (
        <div className="callout callout-warn">
          <span>You're not checked in. Check in to start your day and share your location.</span>
          <button className="btn btn-primary btn-sm" onClick={checkIn}>Check in</button>
        </div>
      )}
      {onShift && <p className="small muted center">● On shift since {att.data?.today?.checkInAt.slice(11, 16)}. Location sharing is on.</p>}
      <ErrorText error={shiftError} />

      {open.length > 1 && (
        <a className="btn btn-primary" href={directionsUrl(open.map((b) => b.address))} target="_blank" rel="noreferrer">
          🗺️ Route for remaining {open.length} jobs
        </a>
      )}

      <ErrorText error={error} />
      {loading ? <Loading /> : data?.length === 0 ? <Empty>No jobs for this day.</Empty> : (
        data?.map((b) => (
          <Link key={b.id} to={`/tech/jobs/${b.id}`} className={`card job-card ${b.status === 'COMPLETED' ? 'job-done' : ''}`}>
            <div className="row between">
              <b>{slotLabel(b.timeSlot)}</b>
              <Badge status={b.status} />
            </div>
            <div className="job-service">{b.serviceName}{b.contractNo ? ` · AMC visit ${b.visitNo}` : ''}</div>
            <div className="muted">{b.customerName}</div>
            <div className="small">{b.address.full}</div>
            {b.paymentStatus === 'PENDING' && <div className="collect">Collect {formatINR(b.totalAmount)}</div>}
          </Link>
        ))
      )}
    </div>
  )
}

export function TechJob() {
  const { id } = useParams()
  const { data: b, setData, loading, error } = useLoad(() => api.get<Booking>(`/api/tech/jobs/${id}`), [id])
  const [chemicals, setChemicals] = useState('')
  const [remarks, setRemarks] = useState('')
  const [signature, setSignature] = useState<string | null>(null)
  const [collected, setCollected] = useState<'' | 'CASH' | 'UPI_DIRECT'>('')
  const { data: stock } = useLoad(() => api.get<StockLine[]>('/api/staff/me/stock'))
  const [usage, setUsage] = useState<Record<number, string>>({})
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)

  if (loading) return <Loading />
  if (error || !b) return <ErrorText error={error} />

  const run = async (fn: () => Promise<Booking>) => {
    setBusy(true)
    setActionError(null)
    try { setData(await fn()) } catch (e) { setActionError(errorMessage(e)) } finally { setBusy(false) }
  }

  const upload = (kind: 'BEFORE' | 'AFTER') => async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const form = new FormData()
    form.append('file', await downscale(file))
    form.append('kind', kind)
    await run(() => api.upload<Booking>(`/api/tech/jobs/${b.id}/photos`, form))
    e.target.value = ''
  }

  const complete = (e: React.FormEvent) => {
    e.preventDefault()
    if (b.paymentStatus === 'PENDING' && !collected && !confirm('Payment is pending. Complete without collecting?')) return
    const usageLines = Object.entries(usage).filter(([, q]) => Number(q) > 0).map(([itemId, q]) => ({ itemId: Number(itemId), quantity: Number(q) }))
    const auto = usageLines.map((u) => {
      const item = stock?.find((s) => s.itemId === u.itemId)
      return item ? `${item.name} ${u.quantity}${item.unit.toLowerCase()}` : ''
    }).filter(Boolean).join(', ')
    run(() => api.post<Booking>(`/api/tech/jobs/${b.id}/complete`, {
      chemicalsUsed: chemicals || auto, remarks, signatureDataUrl: signature, collectedVia: collected || undefined, usage: usageLines,
    }))
  }

  const nav = directionsUrl([b.address])

  return (
    <div className="tech stack">
      <Link to="/tech" className="small">‹ All jobs</Link>
      <div className="row between">
        <h2>{b.serviceName}</h2>
        <Badge status={b.status} />
      </div>
      <div className="card stack">
        <div><b>{formatDate(b.scheduledDate)}</b>, {slotLabel(b.timeSlot)}</div>
        <div>{b.customerName}</div>
        <div className="small">{b.address.full}</div>
        <div className="row wrap">
          <a className="btn btn-ghost btn-sm" href={`tel:+91${b.customerPhone}`}>📞 Call</a>
          <a className="btn btn-ghost btn-sm" href={`https://wa.me/91${b.customerPhone}`} target="_blank" rel="noreferrer">💬 WhatsApp</a>
          <a className="btn btn-ghost btn-sm" href={nav} target="_blank" rel="noreferrer">🧭 Navigate</a>
        </div>
        <dl className="details">
          <dt>Property</dt><dd>{pretty(b.propertyType)}{b.bhk ? `, ${b.bhk} BHK` : ''}{b.areaSqft ? `, ${b.areaSqft} sq ft` : ''}</dd>
          <dt>Duration</dt><dd>~{b.durationMinutes} min</dd>
          {b.customerNotes && <><dt>Customer notes</dt><dd>{b.customerNotes}</dd></>}
          <dt>Payment</dt><dd>{b.paymentStatus === 'PENDING' ? <b className="collect">Collect {formatINR(b.totalAmount)}</b> : pretty(b.paymentStatus)}</dd>
        </dl>
      </div>

      {b.status === 'ASSIGNED' && !b.onTheWayAt && (
        <button className="btn btn-ghost btn-lg" disabled={busy} onClick={() => run(() => api.post<Booking>(`/api/tech/jobs/${b.id}/on-the-way`))}>
          🛵 I'm on my way
        </button>
      )}
      {b.status === 'ASSIGNED' && b.onTheWayAt && <p className="small muted center">Customer notified that you're on the way.</p>}
      {b.status === 'ASSIGNED' && (
        <button className="btn btn-primary btn-lg" disabled={busy} onClick={() => run(() => api.post<Booking>(`/api/tech/jobs/${b.id}/start`))}>
          ▶ Start job
        </button>
      )}

      {(b.status === 'IN_PROGRESS' || b.status === 'COMPLETED') && (
        <div className="card stack">
          <h3>Photos</h3>
          <div className="photos">
            {b.photos.map((p) => <AuthImage key={p.id} path={`/api/bookings/${b.id}/photos/${p.id}`} alt={p.kind} className="photo" />)}
          </div>
          <div className="row wrap">
            <label className="btn btn-ghost btn-sm file-btn">📷 Before<input type="file" accept="image/*" capture="environment" onChange={upload('BEFORE')} /></label>
            <label className="btn btn-ghost btn-sm file-btn">📷 After<input type="file" accept="image/*" capture="environment" onChange={upload('AFTER')} /></label>
          </div>
        </div>
      )}

      {b.status === 'IN_PROGRESS' && (
        <form className="card stack" onSubmit={complete}>
          <h3>Complete job</h3>
          {stock && stock.length > 0 && (
            <fieldset className="stack">
              <legend>Quantity used (from your stock)</legend>
              {stock.map((s) => (
                <label key={s.itemId} className="usage-row">
                  <span>{s.name} <small className="muted">({Number(s.quantity)} {s.unit.toLowerCase()} with you)</small></span>
                  <input type="number" min={0} max={Number(s.quantity)} step="0.01" inputMode="decimal" placeholder="0"
                    value={usage[s.itemId] ?? ''} onChange={(e) => setUsage({ ...usage, [s.itemId]: e.target.value })} />
                </label>
              ))}
            </fieldset>
          )}
          <label>Chemicals used{stock && stock.length > 0 ? ' (optional if entered above)' : ''}
            <input value={chemicals} onChange={(e) => setChemicals(e.target.value)} required={!stock || stock.length === 0 || Object.values(usage).every((q) => !Number(q))}
              placeholder="e.g. Gel bait 10g, Imidacloprid 200ml" /></label>
          <label>Remarks<textarea value={remarks} onChange={(e) => setRemarks(e.target.value)} rows={2} placeholder="Areas treated, advice given" /></label>
          {b.paymentStatus === 'PENDING' && (
            <fieldset>
              <legend>Payment of {formatINR(b.totalAmount)}</legend>
              <div className="row wrap">
                {(['CASH', 'UPI_DIRECT'] as const).map((m) => (
                  <label key={m} className="check"><input type="radio" checked={collected === m} onChange={() => setCollected(m)} />{m === 'CASH' ? 'Cash collected' : 'UPI received'}</label>
                ))}
                <label className="check"><input type="radio" checked={collected === ''} onChange={() => setCollected('')} />Not collected</label>
              </div>
            </fieldset>
          )}
          <SignaturePad onChange={setSignature} />
          <button className="btn btn-primary btn-lg" disabled={busy}>✔ Mark completed</button>
        </form>
      )}

      {b.status === 'COMPLETED' && (
        <div className="card">
          <p className="ok">Job completed. The customer has been sent the service report.</p>
          <dl className="details">
            <dt>Chemicals</dt><dd>{b.chemicalsUsed}</dd>
            {b.technicianRemarks && <><dt>Remarks</dt><dd>{b.technicianRemarks}</dd></>}
          </dl>
        </div>
      )}
      <ErrorText error={actionError} />
    </div>
  )
}

/** Phone photos are often 5-10 MB; shrink to ~1600px JPEG before upload to save mobile data. */
async function downscale(file: File): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file)
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(bitmap.width * scale)
    canvas.height = Math.round(bitmap.height * scale)
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    return await new Promise<Blob>((resolve) => canvas.toBlob((b) => resolve(b ?? file), 'image/jpeg', 0.8))
  } catch {
    return file
  }
}
