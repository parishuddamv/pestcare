import { Link } from 'react-router-dom'
import { api } from '../../api'
import { Badge, Loading, Stat, useLoad } from '../../components/ui'
import type { Booking } from '../../types'
import { formatDateTime, formatINR, slotLabel, todayIST } from '../../utils'

interface Dashboard {
  todayJobs: number
  todayCompleted: number
  inProgress: number
  unassigned: number
  awaitingPayment: number
  unpaidCompleted: number
  monthRevenue: number
  todayRevenue: number
  activeContracts: number
  quotedContracts: number
  renewalsDue30: number
  newEnquiries: number
  lowStockItems: number
  pendingLeaves: number
  techniciansOnDuty: number
  techniciansTotal: number
  revenueLast7Days: { date: string; revenue: number }[]
}

export function AdminDashboard() {
  const { data: d, loading } = useLoad(() => api.get<Dashboard>('/api/admin/dashboard'))
  const today = todayIST()
  const { data: jobs } = useLoad(() => api.get<Booking[]>(`/api/admin/bookings?from=${today}&to=${today}`))
  if (loading || !d) return <Loading />
  const max = Math.max(1, ...d.revenueLast7Days.map((r) => Number(r.revenue)))

  return (
    <div className="stack">
      <h1>Dashboard</h1>
      <div className="stats">
        <Stat label="New website enquiries" value={<Link to="/admin/enquiries">{d.newEnquiries}</Link>} tone={d.newEnquiries ? 'warn' : undefined} />
        <Stat label="Technicians on duty" value={<Link to="/admin/attendance">{d.techniciansOnDuty}/{d.techniciansTotal}</Link>} />
        <Stat label="Jobs today" value={d.todayJobs} />
        <Stat label="Completed today" value={d.todayCompleted} tone="ok" />
        <Stat label="In progress" value={d.inProgress} />
        <Stat label="Waiting for technician" value={<Link to="/admin/bookings?status=CONFIRMED">{d.unassigned}</Link>} tone={d.unassigned ? 'warn' : undefined} />
        <Stat label="Revenue today" value={formatINR(d.todayRevenue)} />
        <Stat label="Revenue this month" value={formatINR(d.monthRevenue)} tone="ok" />
        <Stat label="Unpaid completed jobs" value={d.unpaidCompleted} tone={d.unpaidCompleted ? 'warn' : undefined} />
        <Stat label="Active AMCs" value={<Link to="/admin/amc">{d.activeContracts}</Link>} />
        <Stat label="AMC quotes pending" value={d.quotedContracts} />
        <Stat label="Renewals due (30 days)" value={d.renewalsDue30} tone={d.renewalsDue30 ? 'warn' : undefined} />
        <Stat label="Low stock items" value={<Link to="/admin/inventory">{d.lowStockItems}</Link>} tone={d.lowStockItems ? 'warn' : undefined} />
        <Stat label="Leave requests pending" value={<Link to="/admin/attendance">{d.pendingLeaves}</Link>} tone={d.pendingLeaves ? 'warn' : undefined} />
      </div>

      <div className="grid-2 align-start">
        <section className="card">
          <h3>Revenue, last 7 days</h3>
          <div className="bars">
            {d.revenueLast7Days.map((r) => (
              <div key={r.date} className="bar-col" title={`${r.date}: ${formatINR(r.revenue)}`}>
                <div className="bar" style={{ height: `${(Number(r.revenue) / max) * 100}%` }} />
                <span>{new Date(r.date + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'short' })}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="card">
          <div className="row between">
            <h3>Today's schedule</h3>
            <Link to="/admin/bookings" className="small">Dispatch board →</Link>
          </div>
          {jobs?.length === 0 && <p className="muted">No jobs today.</p>}
          <ul className="plain">
            {jobs?.map((b) => (
              <li key={b.id} className="row between job-line">
                <span><b>{slotLabel(b.timeSlot)}</b> · {b.serviceName} · {b.address.city}<br />
                  <span className="muted small">{b.technicianName ?? 'Unassigned'}{b.startedAt ? ` · started ${formatDateTime(b.startedAt)}` : ''}</span></span>
                <Badge status={b.status} />
              </li>
            ))}
          </ul>
        </section>
      </div>
      <Link to="/admin/notifications" className="small">View sent notifications →</Link>
    </div>
  )
}

export function AdminNotifications() {
  const { data } = useLoad(() => api.get<{ id: number; channel: string; recipient: string; event: string; message: string; status: string; error?: string; createdAt: string }[]>('/api/admin/notifications'))
  return (
    <div className="stack">
      <h1>Notifications (last 100)</h1>
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>Time</th><th>To</th><th>Channel</th><th>Event</th><th>Message</th><th>Status</th></tr></thead>
          <tbody>
            {data?.map((n) => (
              <tr key={n.id}>
                <td className="nowrap">{formatDateTime(n.createdAt)}</td>
                <td>{n.recipient}</td>
                <td>{n.channel}</td>
                <td>{n.event}</td>
                <td>{n.message}</td>
                <td title={n.error}>{n.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
