import { useState } from 'react'
import { LogIn, LogOut, Star } from 'lucide-react'
import { api } from '../../api'
import { useAuth } from '../../auth'
import { Empty, ErrorText, Loading, Stat, useLoad } from '../../components/ui'
import { errorMessage, formatDate, formatDateTime, formatINR, pretty, todayIST } from '../../utils'
import { StatusPill, type Leave } from '../admin/Team'

interface Day { workDate: string; checkInAt: string; checkOutAt?: string }

/** Own attendance and leave, for every staff role (office and technicians). */
export function MyAttendance() {
  const { user } = useAuth()
  const [month, setMonth] = useState(todayIST().slice(0, 7))
  const att = useLoad(() => api.get<{ today?: Day; days: Day[]; presentDays: number; workingDays: number }>(`/api/staff/me/attendance?month=${month}`), [month])
  const leaves = useLoad(() => api.get<Leave[]>('/api/staff/me/leaves'))
  const perf = useLoad(() => user?.role === 'TECHNICIAN'
    ? api.get<{ jobsCompleted: number; averageRating?: number; cashCollected: number; onTimeStartPercent: number }>(`/api/staff/me/performance?month=${month}`)
    : Promise.resolve(null), [month])
  const [error, setError] = useState<string | null>(null)

  const position = () => new Promise<{ lat?: number; lng?: number }>((resolve) => {
    if (!navigator.geolocation) return resolve({})
    navigator.geolocation.getCurrentPosition((p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }), () => resolve({}), { timeout: 8000 })
  })

  const mark = async (action: 'check-in' | 'check-out') => {
    setError(null)
    try {
      await api.post(`/api/staff/me/${action}`, await position())
      att.reload()
    } catch (e) {
      setError(errorMessage(e))
    }
  }

  const today = att.data?.today
  return (
    <div className="stack narrow">
      <h1>My attendance</h1>
      <section className="card stack">
        <div className="row between wrap">
          <div>
            <b>{formatDate(todayIST())}</b>
            <div className="muted small">{today ? `Checked in ${formatDateTime(today.checkInAt)}${today.checkOutAt ? ` · out ${formatDateTime(today.checkOutAt)}` : ''}` : 'Not checked in yet'}</div>
          </div>
          {!today && <button className="btn btn-primary btn-lg" onClick={() => mark('check-in')}><LogIn size={18} /> Check in</button>}
          {today && !today.checkOutAt && <button className="btn btn-ghost btn-lg" onClick={() => mark('check-out')}><LogOut size={18} /> Check out</button>}
          {today?.checkOutAt && <span className="badge badge-ok">Day complete</span>}
        </div>
        {user?.role === 'TECHNICIAN' && <p className="muted small">While checked in, your location is shared with the office so customers can track you on the way.</p>}
        <ErrorText error={error} />
      </section>

      <div className="filters"><label>Month<input type="month" value={month} onChange={(e) => setMonth(e.target.value)} /></label></div>
      <div className="stats">
        <Stat label="Days present" value={`${att.data?.presentDays ?? 0} / ${att.data?.workingDays ?? 0}`} />
        {perf.data && <>
          <Stat label="Jobs completed" value={perf.data.jobsCompleted} tone="ok" />
          <Stat label="Average rating" value={perf.data.averageRating ? <>{perf.data.averageRating} <Star size={16} className="star-fill" /></> : '-'} />
          <Stat label="On-time starts" value={`${perf.data.onTimeStartPercent}%`} />
          <Stat label="Cash collected (to deposit)" value={formatINR(perf.data.cashCollected)} tone={Number(perf.data.cashCollected) ? 'warn' : undefined} />
        </>}
      </div>

      <LeaveForm onSaved={leaves.reload} />

      <section className="card">
        <h3>My leave requests</h3>
        {leaves.loading ? <Loading /> : leaves.data?.length === 0 ? <Empty>No leave requests.</Empty> : (
          <ul className="plain">
            {leaves.data?.map((l) => (
              <li key={l.id} className="job-line row between">
                <span>{formatDate(l.fromDate)}{l.toDate !== l.fromDate && <> – {formatDate(l.toDate)}</>} · {pretty(l.type)} ({l.days} day{l.days === 1 ? '' : 's'})
                  {l.decisionNote && <div className="small muted">{l.decisionNote}</div>}</span>
                <span className="row">
                  <StatusPill s={l.status} />
                  {(l.status === 'PENDING' || (l.status === 'APPROVED' && l.fromDate > todayIST())) && (
                    <button className="link" onClick={async () => { await api.post(`/api/staff/me/leaves/${l.id}/cancel`); leaves.reload() }}>Cancel</button>
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card">
        <h3>Attendance this month</h3>
        {att.data?.days.length === 0 ? <p className="muted small">No check-ins this month.</p> : (
          <ul className="plain">{att.data?.days.map((d) => (
            <li key={d.workDate} className="job-line row between"><span>{formatDate(d.workDate)}</span>
              <span className="small">{formatDateTime(d.checkInAt).split(', ').pop()} – {d.checkOutAt ? formatDateTime(d.checkOutAt).split(', ').pop() : '…'}</span></li>
          ))}</ul>
        )}
      </section>
    </div>
  )
}

function LeaveForm({ onSaved }: { onSaved: () => void }) {
  const [f, setF] = useState({ fromDate: todayIST(1), toDate: todayIST(1), type: 'CASUAL', reason: '' })
  const [error, setError] = useState<string | null>(null)
  const [ok, setOk] = useState(false)
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    try {
      await api.post('/api/staff/me/leaves', f)
      setOk(true)
      onSaved()
    } catch (err) {
      setError(errorMessage(err))
    }
  }
  return (
    <form className="card stack" onSubmit={submit}>
      <h3>Apply for leave</h3>
      <div className="grid-2">
        <label>From<input type="date" value={f.fromDate} onChange={(e) => setF({ ...f, fromDate: e.target.value, toDate: e.target.value > f.toDate ? e.target.value : f.toDate })} required /></label>
        <label>To<input type="date" value={f.toDate} min={f.fromDate} onChange={(e) => setF({ ...f, toDate: e.target.value })} required /></label>
        <label>Type<select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}>
          <option value="CASUAL">Casual</option><option value="SICK">Sick</option><option value="EARNED">Earned</option><option value="UNPAID">Unpaid</option></select></label>
        <label>Reason<input value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} maxLength={500} /></label>
      </div>
      <ErrorText error={error} />
      {ok && <p className="ok">Leave request sent for approval.</p>}
      <button className="btn btn-primary">Send request</button>
    </form>
  )
}
