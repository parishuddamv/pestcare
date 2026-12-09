import { useState } from 'react'
import { api, downloadFile } from '../../api'
import { Empty, ErrorText, Loading, Modal, Stat, useLoad } from '../../components/ui'
import type { Role } from '../../types'
import { errorMessage, formatDate, formatDateTime, formatINR, pretty, todayIST } from '../../utils'

// ------------------------------------------------------------------ staff & roles

interface Staff { id: number; name: string; phone: string; role: Role; active: boolean; monthlySalary?: number; incentivePerJob?: number }

const ROLE_HELP: Record<string, string> = {
  ADMIN: 'Everything, including staff accounts, salaries and expenses',
  MANAGER: 'Bookings, dispatch, AMC, inventory, services, blog, leave approval',
  DISPATCHER: 'Bookings, enquiries, customers, live map (telecaller)',
  ACCOUNTANT: 'Invoices, expenses, profit & loss, payouts',
  TECHNICIAN: 'Field app: jobs, attendance, leave',
}

export function AdminStaff() {
  const { data, loading, reload } = useLoad(() => api.get<Staff[]>('/api/admin/staff'))
  const [editing, setEditing] = useState<Staff | 'new' | null>(null)
  return (
    <div className="stack">
      <div className="row between">
        <h1>Staff &amp; roles</h1>
        <button className="btn btn-primary" onClick={() => setEditing('new')}>+ Add office staff</button>
      </div>
      <div className="role-help">
        {Object.entries(ROLE_HELP).map(([r, d]) => <div key={r}><b>{pretty(r)}</b><span>{d}</span></div>)}
      </div>
      {loading ? <Loading /> : (
        <div className="table-wrap">
          <table className="table clickable">
            <thead><tr><th>Name</th><th>Phone</th><th>Role</th><th>Monthly salary</th><th>Incentive / job</th><th>Status</th></tr></thead>
            <tbody>
              {data?.map((s) => (
                <tr key={s.id} onClick={() => setEditing(s)}>
                  <td>{s.name}</td><td>{s.phone}</td><td>{pretty(s.role)}</td>
                  <td>{s.monthlySalary != null ? formatINR(s.monthlySalary) : '-'}</td>
                  <td>{s.incentivePerJob != null ? formatINR(s.incentivePerJob) : '-'}</td>
                  <td>{s.active ? <span className="badge badge-ok">Active</span> : <span className="badge badge-muted">Inactive</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="muted small">Add technicians from <b>Technicians</b>; set their salary and per-job incentive here.</p>
      {editing && <StaffModal staff={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload() }} />}
    </div>
  )
}

function StaffModal({ staff, onClose, onSaved }: { staff?: Staff; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({
    name: staff?.name ?? '', phone: staff?.phone ?? '', role: staff?.role ?? 'DISPATCHER', password: '',
    monthlySalary: staff?.monthlySalary?.toString() ?? '', incentivePerJob: staff?.incentivePerJob?.toString() ?? '',
    active: staff?.active ?? true,
  })
  const [error, setError] = useState<string | null>(null)
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    const body = {
      ...f, monthlySalary: f.monthlySalary === '' ? null : Number(f.monthlySalary),
      incentivePerJob: f.incentivePerJob === '' ? null : Number(f.incentivePerJob), password: f.password || undefined,
    }
    try {
      if (staff) await api.put(`/api/admin/staff/${staff.id}`, body)
      else await api.post('/api/admin/staff', body)
      onSaved()
    } catch (err) {
      setError(errorMessage(err))
    }
  }
  const isTech = staff?.role === 'TECHNICIAN'
  return (
    <Modal title={staff ? `Edit ${staff.name}` : 'Add office staff'} onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <label>Name<input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required /></label>
        <label>Mobile<input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} required disabled={!!staff} /></label>
        {!isTech && (
          <label>Role
            <select value={f.role} onChange={(e) => setF({ ...f, role: e.target.value as Role })}>
              {(['MANAGER', 'DISPATCHER', 'ACCOUNTANT', 'ADMIN'] as const).map((r) => <option key={r} value={r}>{pretty(r)}</option>)}
            </select>
            <small className="muted">{ROLE_HELP[f.role]}</small>
          </label>
        )}
        <label>{staff ? 'New password (leave blank to keep)' : 'Password (min 8 characters)'}
          <input type="password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} required={!staff} minLength={isTech ? 6 : 8} /></label>
        <div className="grid-2">
          <label>Monthly salary (₹)<input type="number" min={0} value={f.monthlySalary} onChange={(e) => setF({ ...f, monthlySalary: e.target.value })} /></label>
          {(isTech || !staff) && <label>Incentive per completed job (₹)<input type="number" min={0} value={f.incentivePerJob} onChange={(e) => setF({ ...f, incentivePerJob: e.target.value })} /></label>}
        </div>
        {staff && <label className="check"><input type="checkbox" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} /> Account active</label>}
        <ErrorText error={error} />
        <button className="btn btn-primary">Save</button>
      </form>
    </Modal>
  )
}

// ------------------------------------------------------------------ attendance & leave

interface DayRow { userId: number; name: string; phone: string; role: Role; status: string; checkInAt?: string; checkOutAt?: string }
interface MonthRow { userId: number; name: string; role: Role; presentDays: number; paidLeaveDays: number; unpaidLeaveDays: number; absentDays: number; workingDays: number }
export interface Leave { id: number; userId: number; userName: string; role: Role; fromDate: string; toDate: string; type: string; reason?: string; status: string; decisionNote?: string; days: number; createdAt: string }

const STATUS_TONE: Record<string, string> = { ON_DUTY: 'ok', CHECKED_OUT: 'info', ON_LEAVE: 'warn', ABSENT: 'muted', WEEKLY_OFF: 'muted', PENDING: 'warn', APPROVED: 'ok', REJECTED: 'muted', CANCELLED: 'muted' }
export const StatusPill = ({ s }: { s: string }) => <span className={`badge badge-${STATUS_TONE[s] ?? 'muted'}`}>{pretty(s)}</span>

export function AdminAttendance() {
  const [tab, setTab] = useState<'day' | 'month' | 'leaves'>('day')
  return (
    <div className="stack">
      <h1>Attendance &amp; leave</h1>
      <div className="tabs">
        <button className={tab === 'day' ? 'tab tab-on' : 'tab'} onClick={() => setTab('day')}>Daily board</button>
        <button className={tab === 'month' ? 'tab tab-on' : 'tab'} onClick={() => setTab('month')}>Monthly report</button>
        <button className={tab === 'leaves' ? 'tab tab-on' : 'tab'} onClick={() => setTab('leaves')}>Leave requests</button>
      </div>
      {tab === 'day' && <DayBoard />}
      {tab === 'month' && <MonthReport />}
      {tab === 'leaves' && <LeaveRequests />}
    </div>
  )
}

function DayBoard() {
  const [date, setDate] = useState(todayIST())
  const { data, loading } = useLoad(() => api.get<DayRow[]>(`/api/admin/attendance?date=${date}`), [date])
  const count = (s: string) => data?.filter((r) => r.status === s).length ?? 0
  return (
    <>
      <div className="filters"><label>Date<input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label></div>
      <div className="stats">
        <Stat label="On duty" value={count('ON_DUTY')} tone="ok" />
        <Stat label="Checked out" value={count('CHECKED_OUT')} />
        <Stat label="On leave" value={count('ON_LEAVE')} tone="warn" />
        <Stat label="Absent" value={count('ABSENT')} />
      </div>
      {loading ? <Loading /> : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Name</th><th>Role</th><th>Status</th><th>Check in</th><th>Check out</th></tr></thead>
            <tbody>
              {data?.map((r) => (
                <tr key={r.userId}>
                  <td>{r.name}<div className="small muted">{r.phone}</div></td><td>{pretty(r.role)}</td><td><StatusPill s={r.status} /></td>
                  <td>{r.checkInAt ? formatDateTime(r.checkInAt) : '-'}</td><td>{r.checkOutAt ? formatDateTime(r.checkOutAt) : '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}

function MonthReport() {
  const [month, setMonth] = useState(todayIST().slice(0, 7))
  const { data, loading } = useLoad(() => api.get<MonthRow[]>(`/api/admin/attendance/report?month=${month}`), [month])
  return (
    <>
      <div className="filters"><label>Month<input type="month" value={month} onChange={(e) => setMonth(e.target.value)} /></label></div>
      {loading ? <Loading /> : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Name</th><th>Role</th><th>Present</th><th>Paid leave</th><th>Unpaid leave</th><th>Absent (so far)</th><th>Working days</th></tr></thead>
            <tbody>
              {data?.map((r) => (
                <tr key={r.userId}><td>{r.name}</td><td>{pretty(r.role)}</td><td><b>{r.presentDays}</b></td><td>{r.paidLeaveDays}</td>
                  <td>{r.unpaidLeaveDays}</td><td className={r.absentDays ? 'text-warn' : ''}>{r.absentDays}</td><td>{r.workingDays}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="muted small">Working days exclude Sundays. Unpaid leave is deducted in payouts; absences are shown for your review.</p>
    </>
  )
}

function LeaveRequests() {
  const [status, setStatus] = useState('PENDING')
  const { data, loading, reload } = useLoad(() => api.get<Leave[]>(`/api/admin/leaves${status ? `?status=${status}` : ''}`), [status])
  const [error, setError] = useState<string | null>(null)
  const decide = async (id: number, action: 'approve' | 'reject') => {
    setError(null)
    try {
      await api.post(`/api/admin/leaves/${id}/${action}`, {})
      reload()
    } catch (e) {
      setError(errorMessage(e))
    }
  }
  return (
    <>
      <div className="filters">
        <label>Status<select value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="PENDING">Pending</option><option value="APPROVED">Approved</option><option value="REJECTED">Rejected</option><option value="">All</option>
        </select></label>
      </div>
      <ErrorText error={error} />
      {loading ? <Loading /> : data?.length === 0 ? <Empty>No leave requests.</Empty> : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Name</th><th>Dates</th><th>Days</th><th>Type</th><th>Reason</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {data?.map((l) => (
                <tr key={l.id}>
                  <td>{l.userName}<div className="small muted">{pretty(l.role)}</div></td>
                  <td className="nowrap">{formatDate(l.fromDate)}{l.toDate !== l.fromDate && <> – {formatDate(l.toDate)}</>}</td>
                  <td>{l.days}</td><td>{pretty(l.type)}</td><td>{l.reason}</td><td><StatusPill s={l.status} /></td>
                  <td className="nowrap">{l.status === 'PENDING' && (
                    <>
                      <button className="btn btn-primary btn-sm" onClick={() => decide(l.id, 'approve')}>Approve</button>{' '}
                      <button className="btn btn-danger-ghost btn-sm" onClick={() => decide(l.id, 'reject')}>Reject</button>
                    </>
                  )}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}

// ------------------------------------------------------------------ payouts

interface PayRow {
  userId: number; name: string; role: Role; presentDays: number; workingDays: number; paidLeaveDays: number; unpaidLeaveDays: number; absentDays: number
  performance: { jobsCompleted: number; averageRating?: number; ratedJobs: number; cashCollected: number; revenue: number; onTimeStartPercent: number }
  baseSalary: number; incentive: number; deduction: number; netAmount: number; paid: boolean; paidAmount?: number; paidAt?: string
}

export function AdminPayouts() {
  const [month, setMonth] = useState(todayIST().slice(0, 7))
  const { data, loading, reload } = useLoad(() => api.get<PayRow[]>(`/api/admin/payouts?month=${month}`), [month])
  const [paying, setPaying] = useState<PayRow | null>(null)
  const total = (data ?? []).reduce((s, r) => s + Number(r.paid ? r.paidAmount : r.netAmount), 0)
  const cash = (data ?? []).reduce((s, r) => s + Number(r.performance.cashCollected), 0)
  return (
    <div className="stack">
      <div className="row between">
        <h1>Performance &amp; payouts</h1>
        <button className="btn btn-ghost" onClick={() => downloadFile(`/api/admin/payouts/export.csv?month=${month}`, `payouts_${month}.csv`)}>Export CSV</button>
      </div>
      <div className="filters"><label>Month<input type="month" value={month} onChange={(e) => setMonth(e.target.value)} /></label></div>
      <div className="stats">
        <Stat label="Total payroll" value={formatINR(total)} />
        <Stat label="Cash collected by technicians" value={formatINR(cash)} tone={cash ? 'warn' : undefined} />
        <Stat label="Jobs completed" value={(data ?? []).reduce((s, r) => s + r.performance.jobsCompleted, 0)} tone="ok" />
      </div>
      {loading ? <Loading /> : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Name</th><th>Present</th><th>Jobs</th><th>Rating</th><th>On time</th><th>Cash held</th><th>Salary</th><th>Incentive</th><th>Unpaid leave</th><th>Net</th><th></th></tr></thead>
            <tbody>
              {data?.map((r) => (
                <tr key={r.userId}>
                  <td>{r.name}<div className="small muted">{pretty(r.role)}</div></td>
                  <td>{r.presentDays}/{r.workingDays}</td>
                  <td>{r.role === 'TECHNICIAN' ? r.performance.jobsCompleted : '-'}</td>
                  <td>{r.performance.averageRating ? `${r.performance.averageRating}★` : '-'}</td>
                  <td>{r.role === 'TECHNICIAN' && r.performance.jobsCompleted ? `${r.performance.onTimeStartPercent}%` : '-'}</td>
                  <td>{Number(r.performance.cashCollected) ? formatINR(r.performance.cashCollected) : '-'}</td>
                  <td>{formatINR(r.baseSalary)}</td><td>{formatINR(r.incentive)}</td>
                  <td>{Number(r.deduction) ? `−${formatINR(r.deduction)}` : '-'}</td>
                  <td><b>{formatINR(r.paid ? r.paidAmount : r.netAmount)}</b></td>
                  <td>{r.paid ? <span className="badge badge-ok">Paid</span>
                    : <button className="btn btn-primary btn-sm" disabled={!Number(r.netAmount) && !Number(r.baseSalary)} onClick={() => setPaying(r)}>Pay</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="muted small">Net = salary + jobs × incentive − unpaid leave (salary ÷ working days per day). Set salaries under Staff &amp; roles.
        Paying records a salary expense automatically.</p>
      {paying && <PayModal row={paying} month={month} onClose={() => setPaying(null)} onPaid={() => { setPaying(null); reload() }} />}
    </div>
  )
}

function PayModal({ row, month, onClose, onPaid }: { row: PayRow; month: string; onClose: () => void; onPaid: () => void }) {
  const [adjustment, setAdjustment] = useState('0')
  const [mode, setMode] = useState('BANK_TRANSFER')
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  const net = Number(row.netAmount) + Number(adjustment || 0)
  const pay = async () => {
    try {
      await api.post('/api/admin/payouts/pay', { userId: row.userId, month, adjustment: Number(adjustment || 0), paymentMode: mode, note })
      onPaid()
    } catch (e) {
      setError(errorMessage(e))
    }
  }
  return (
    <Modal title={`Pay ${row.name} · ${month}`} onClose={onClose}>
      <div className="stack">
        <dl className="details">
          <dt>Salary</dt><dd>{formatINR(row.baseSalary)}</dd>
          <dt>Incentive</dt><dd>{formatINR(row.incentive)} ({row.performance.jobsCompleted} jobs)</dd>
          <dt>Unpaid leave</dt><dd>−{formatINR(row.deduction)} ({row.unpaidLeaveDays} days)</dd>
          {Number(row.performance.cashCollected) > 0 && <><dt>Cash collected</dt><dd>{formatINR(row.performance.cashCollected)} (settle separately)</dd></>}
        </dl>
        <label>Adjustment (₹, negative to deduct)<input type="number" value={adjustment} onChange={(e) => setAdjustment(e.target.value)} /></label>
        <label>Paid by<select value={mode} onChange={(e) => setMode(e.target.value)}>
          <option value="BANK_TRANSFER">Bank transfer</option><option value="UPI">UPI</option><option value="CASH">Cash</option></select></label>
        <label>Note<input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} /></label>
        <p><b>Net payable: {formatINR(net)}</b></p>
        <ErrorText error={error} />
        <button className="btn btn-primary" onClick={pay}>Record payment</button>
      </div>
    </Modal>
  )
}
