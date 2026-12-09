import { useState } from 'react'
import { api, downloadFile } from '../../api'
import { Empty, ErrorText, Loading, Modal, Stat, useLoad } from '../../components/ui'
import { errorMessage, formatDate, formatINR, pretty, todayIST } from '../../utils'

const CATEGORIES = ['SALARY', 'CHEMICALS', 'EQUIPMENT', 'FUEL', 'VEHICLE', 'RENT', 'UTILITIES', 'MARKETING', 'OTHER']

interface Expense { id: number; date: string; category: string; amount: number; gstAmount: number; vendor?: string; description?: string; paymentMode?: string; sourceRef?: string }

const monthStart = () => todayIST().slice(0, 8) + '01'

export function AdminExpenses() {
  const [from, setFrom] = useState(monthStart())
  const [to, setTo] = useState(todayIST())
  const { data, loading, reload } = useLoad(() => api.get<Expense[]>(`/api/admin/expenses?from=${from}&to=${to}`), [from, to])
  const [adding, setAdding] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const total = (data ?? []).reduce((s, e) => s + Number(e.amount), 0)
  const byCat = (data ?? []).reduce<Record<string, number>>((m, e) => ({ ...m, [e.category]: (m[e.category] ?? 0) + Number(e.amount) }), {})

  const remove = async (id: number) => {
    if (!confirm('Delete this expense?')) return
    try {
      await api.del(`/api/admin/expenses/${id}`)
      reload()
    } catch (e) {
      setError(errorMessage(e))
    }
  }

  return (
    <div className="stack">
      <div className="row between">
        <h1>Expenses</h1>
        <button className="btn btn-primary" onClick={() => setAdding(true)}>+ Add expense</button>
      </div>
      <div className="filters">
        <label>From<input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
        <label>To<input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label>
      </div>
      <div className="stats">
        <Stat label="Total (before GST)" value={formatINR(total)} />
        {Object.entries(byCat).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([c, v]) => <Stat key={c} label={pretty(c)} value={formatINR(v)} />)}
      </div>
      <ErrorText error={error} />
      {loading ? <Loading /> : data?.length === 0 ? <Empty>No expenses in this period.</Empty> : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Date</th><th>Category</th><th>Description</th><th>Vendor / paid to</th><th>Amount</th><th>GST</th><th></th></tr></thead>
            <tbody>{data?.map((e) => (
              <tr key={e.id}>
                <td className="nowrap">{formatDate(e.date)}</td><td>{pretty(e.category)}</td><td>{e.description}</td><td>{e.vendor}</td>
                <td>{formatINR(e.amount)}</td><td>{Number(e.gstAmount) ? formatINR(e.gstAmount) : '-'}</td>
                <td>{e.sourceRef ? <span className="muted small" title="Created by a payout or stock purchase">auto</span>
                  : <button className="link" onClick={() => remove(e.id)}>Delete</button>}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
      <p className="muted small">Salary payouts and stock purchases with a cost are added here automatically.</p>
      {adding && <ExpenseModal onClose={() => setAdding(false)} onSaved={() => { setAdding(false); reload() }} />}
    </div>
  )
}

function ExpenseModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({ date: todayIST(), category: 'FUEL', amount: '', gstAmount: '', vendor: '', description: '', paymentMode: 'UPI' })
  const [error, setError] = useState<string | null>(null)
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value })
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await api.post('/api/admin/expenses', { ...f, amount: Number(f.amount), gstAmount: f.gstAmount ? Number(f.gstAmount) : 0 })
      onSaved()
    } catch (err) {
      setError(errorMessage(err))
    }
  }
  return (
    <Modal title="Add expense" onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <div className="grid-2">
          <label>Date<input type="date" value={f.date} max={todayIST()} onChange={set('date')} required /></label>
          <label>Category<select value={f.category} onChange={set('category')}>{CATEGORIES.map((c) => <option key={c} value={c}>{pretty(c)}</option>)}</select></label>
          <label>Amount before GST (₹)<input type="number" step="0.01" min="0.01" value={f.amount} onChange={set('amount')} required /></label>
          <label>GST paid (₹)<input type="number" step="0.01" min="0" value={f.gstAmount} onChange={set('gstAmount')} /></label>
          <label>Vendor / paid to<input value={f.vendor} onChange={set('vendor')} maxLength={160} /></label>
          <label>Paid by<select value={f.paymentMode} onChange={set('paymentMode')}>
            <option value="UPI">UPI</option><option value="BANK_TRANSFER">Bank transfer</option><option value="CASH">Cash</option><option value="CARD">Card</option></select></label>
        </div>
        <label>Description<input value={f.description} onChange={set('description')} maxLength={300} /></label>
        <ErrorText error={error} />
        <button className="btn btn-primary">Save</button>
      </form>
    </Modal>
  )
}

interface Line { label: string; amount: number; count: number }
interface Pnl {
  revenue: number; amcRevenue: number; invoiceCount: number; outputGst: number; expenses: number; inputGst: number; netGstPayable: number
  profit: number; marginPercent: number; expensesByCategory: Record<string, number>; byService: Line[]; byArea: Line[]; byTechnician: Line[]; chemicalUsageCost: number
}

export function AdminReports() {
  const [from, setFrom] = useState(monthStart())
  const [to, setTo] = useState(todayIST())
  const { data: p, loading } = useLoad(() => api.get<Pnl>(`/api/admin/reports/pnl?from=${from}&to=${to}`), [from, to])
  const { data: months } = useLoad(() => api.get<{ month: string; revenue: number; expenses: number; profit: number }[]>('/api/admin/reports/monthly?months=12'))
  const max = Math.max(1, ...(months ?? []).flatMap((m) => [Number(m.revenue), Number(m.expenses)]))

  return (
    <div className="stack">
      <div className="row between">
        <h1>Profit &amp; loss</h1>
        <button className="btn btn-ghost" onClick={() => downloadFile(`/api/admin/reports/pnl.csv?from=${from}&to=${to}`, `pnl_${from}_${to}.csv`)}>Export CSV</button>
      </div>
      <div className="filters">
        <label>From<input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
        <label>To<input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label>
      </div>
      {loading || !p ? <Loading /> : (
        <>
          <div className="stats">
            <Stat label={`Revenue (${p.invoiceCount} invoices, before GST)`} value={formatINR(p.revenue)} />
            <Stat label="Expenses (before GST)" value={formatINR(p.expenses)} />
            <Stat label={`Profit (${p.marginPercent}% margin)`} value={formatINR(p.profit)} tone={Number(p.profit) >= 0 ? 'ok' : 'warn'} />
            <Stat label="Net GST payable (output − input)" value={formatINR(p.netGstPayable)} />
          </div>
          <div className="grid-2 align-start">
            <BreakdownCard title="Revenue by service" lines={p.byService} />
            <section className="card">
              <h3>Expenses by category</h3>
              {Object.keys(p.expensesByCategory).length === 0 ? <p className="muted small">No expenses.</p> : (
                <ul className="plain">{Object.entries(p.expensesByCategory).sort((a, b) => b[1] - a[1]).map(([c, v]) => (
                  <li key={c} className="row between job-line"><span>{pretty(c)}</span><b>{formatINR(v)}</b></li>
                ))}</ul>
              )}
              <p className="muted small">Chemicals used on jobs (at cost): {formatINR(p.chemicalUsageCost)}</p>
            </section>
            <BreakdownCard title="Revenue by area" lines={p.byArea} />
            <BreakdownCard title="Revenue by technician" lines={p.byTechnician} />
          </div>
        </>
      )}
      <section className="card">
        <h3>Last 12 months</h3>
        <div className="bars bars-pair">
          {months?.map((m) => (
            <div key={m.month} className="bar-col" title={`${m.month}: revenue ${formatINR(m.revenue)}, expenses ${formatINR(m.expenses)}`}>
              <div className="bar-pair">
                <div className="bar" style={{ height: `${(Number(m.revenue) / max) * 100}%` }} />
                <div className="bar bar-exp" style={{ height: `${(Number(m.expenses) / max) * 100}%` }} />
              </div>
              <span>{new Date(m.month + '-01T00:00:00').toLocaleDateString('en-IN', { month: 'short' })}</span>
            </div>
          ))}
        </div>
        <p className="small"><span className="legend legend-rev" /> Revenue <span className="legend legend-exp" /> Expenses</p>
      </section>
      <p className="muted small">Revenue is counted when an invoice is issued (on payment). Amounts exclude GST.</p>
    </div>
  )
}

function BreakdownCard({ title, lines }: { title: string; lines: Line[] }) {
  const max = Math.max(1, ...lines.map((l) => Number(l.amount)))
  return (
    <section className="card">
      <h3>{title}</h3>
      {lines.length === 0 ? <p className="muted small">No revenue in this period.</p> : (
        <ul className="plain">{lines.slice(0, 10).map((l) => (
          <li key={l.label} className="breakdown">
            <span className="row between"><span>{l.label} <span className="muted small">({l.count})</span></span><b>{formatINR(l.amount)}</b></span>
            <span className="meter"><span style={{ width: `${(Number(l.amount) / max) * 100}%` }} /></span>
          </li>
        ))}</ul>
      )}
    </section>
  )
}
