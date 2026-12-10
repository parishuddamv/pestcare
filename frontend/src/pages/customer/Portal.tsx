import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Briefcase, Building2, CalendarDays, FileText, MapPin, Plus, ShieldCheck, Users } from 'lucide-react'
import { api, downloadFile } from '../../api'
import { useAuth } from '../../auth'
import { AddressForm } from '../../components/AddressForm'
import { Badge, Empty, ErrorText, Loading, Modal, Stat, useLoad } from '../../components/ui'
import type { AddressInput, Address, Booking, Contract } from '../../types'
import { errorMessage, formatDate, slotLabel } from '../../utils'

interface PortalData {
  account: { id: number; name: string; gstin?: string; billingAddress?: string } | null
  owner?: boolean
  sites?: Address[]
  members?: { id: number; name: string; phone: string; owner: boolean }[]
  contracts?: Contract[]
  upcomingVisits?: Booking[]
  recentVisits?: Booking[]
  visitsThisYear?: number
}

/** Business client portal: sites, team, contracts, visit history and certificates for audits. */
export function BusinessPortal() {
  const { refreshUser } = useAuth()
  const { data, loading, error, reload } = useLoad(() => api.get<PortalData>('/api/portal/account'))
  const [siteFilter, setSiteFilter] = useState<number | ''>('')
  const [modal, setModal] = useState<'site' | 'member' | null>(null)

  if (loading) return <Loading />
  if (error) return <ErrorText error={error} />
  if (!data?.account) return <CreateAccount onDone={() => { refreshUser(); reload() }} />

  const bySite = (b: Booking) => !siteFilter || b.address.id === siteFilter
  const active = data.contracts?.filter((c) => c.status === 'ACTIVE') ?? []

  return (
    <div className="stack">
      <div className="row between wrap">
        <div>
          <h1><Briefcase size={24} /> {data.account.name}</h1>
          <p className="muted">{data.account.gstin && <>GSTIN {data.account.gstin} · </>}Business account</p>
        </div>
        <div className="row wrap">
          <button className="btn btn-ghost" onClick={() => setModal('site')}><Plus size={16} /> Add site</button>
          {data.owner && <button className="btn btn-ghost" onClick={() => setModal('member')}><Users size={16} /> Add colleague</button>}
          <Link to="/amc-quote" className="btn btn-primary">New AMC quote</Link>
        </div>
      </div>

      <div className="stats">
        <Stat label="Sites" value={data.sites?.length ?? 0} />
        <Stat label="Active contracts" value={active.length} tone="ok" />
        <Stat label="Visits completed this year" value={data.visitsThisYear ?? 0} />
        <Stat label="Upcoming visits" value={data.upcomingVisits?.length ?? 0} />
      </div>

      <div className="grid-2 align-start">
        <section className="card">
          <h3><MapPin size={18} /> Sites</h3>
          {data.sites?.length === 0 ? <p className="muted small">Add your first site.</p> : (
            <ul className="plain">{data.sites?.map((s) => (
              <li key={s.id} className="job-line"><b>{s.siteName ?? s.label ?? 'Site'}</b><div className="small muted">{s.full}</div></li>
            ))}</ul>
          )}
        </section>
        <section className="card">
          <h3><ShieldCheck size={18} /> Contracts</h3>
          {data.contracts?.length === 0 ? <p className="muted small">No contracts yet. <Link to="/amc-quote">Get an AMC quote</Link> for a site.</p> : (
            <ul className="plain">{data.contracts?.map((c) => (
              <li key={c.id} className="job-line row between">
                <span><Link to={`/amc/${c.id}`}>{c.serviceName}</Link> · {c.address.siteName ?? c.address.city}
                  <div className="small muted">{c.contractNo} · {formatDate(c.startDate)} to {formatDate(c.endDate)} · {c.completedVisits}/{c.visitsPerYear} visits</div></span>
                <span className="row">
                  <Badge status={c.status} />
                  {(c.status === 'ACTIVE' || c.status === 'EXPIRED') && (
                    <button className="link" onClick={() => downloadFile(`/api/amc/${c.id}/certificate.pdf`, `amc-certificate-${c.contractNo}.pdf`)}>Certificate</button>
                  )}
                </span>
              </li>
            ))}</ul>
          )}
        </section>
      </div>

      <section className="card">
        <div className="row between wrap">
          <h3><CalendarDays size={18} /> Visits</h3>
          <select value={siteFilter} onChange={(e) => setSiteFilter(e.target.value ? Number(e.target.value) : '')} style={{ width: 'auto' }}>
            <option value="">All sites</option>
            {data.sites?.map((s) => <option key={s.id} value={s.id}>{s.siteName ?? s.full}</option>)}
          </select>
        </div>
        <h4>Upcoming</h4>
        {(data.upcomingVisits ?? []).filter(bySite).length === 0 ? <p className="muted small">Nothing scheduled.</p> : (
          <ul className="plain">{data.upcomingVisits?.filter(bySite).map((b) => (
            <li key={b.id} className="job-line row between">
              <span><Link to={`/bookings/${b.id}`}>{formatDate(b.scheduledDate)}, {slotLabel(b.timeSlot)}</Link> · {b.serviceName}
                <div className="small muted">{b.siteName ?? b.address.city}{b.technicianName && ` · ${b.technicianName}`}</div></span>
              <Badge status={b.status} />
            </li>
          ))}</ul>
        )}
        <h4>Completed (service reports)</h4>
        {(data.recentVisits ?? []).filter(bySite).length === 0 ? <Empty>No completed visits yet.</Empty> : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Date</th><th>Site</th><th>Service</th><th>Technician</th><th>Chemicals</th><th></th></tr></thead>
              <tbody>{data.recentVisits?.filter(bySite).map((b) => (
                <tr key={b.id}>
                  <td className="nowrap"><Link to={`/bookings/${b.id}`}>{formatDate(b.scheduledDate)}</Link></td>
                  <td>{b.siteName ?? b.address.city}</td><td>{b.serviceName}</td><td>{b.technicianName}</td>
                  <td className="small">{b.chemicalsUsed}</td>
                  <td><button className="link nowrap" onClick={() => downloadFile(`/api/bookings/${b.id}/certificate.pdf`, `certificate-${b.bookingNo}.pdf`)}>
                    <FileText size={14} /> Certificate</button></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </section>

      <section className="card">
        <h3><Users size={18} /> Team</h3>
        <ul className="plain">{data.members?.map((m) => (
          <li key={m.id} className="job-line row between"><span>{m.name} · {m.phone}{m.owner && <span className="badge badge-info"> owner</span>}</span>
            {data.owner && !m.owner && <button className="link" onClick={async () => { await api.del(`/api/portal/members/${m.id}`); reload() }}>Remove</button>}</li>
        ))}</ul>
        <p className="muted small">Colleagues log in with their own mobile number and see all sites, visits and certificates.</p>
      </section>

      {modal === 'site' && <SiteModal onClose={() => setModal(null)} onSaved={() => { setModal(null); reload() }} />}
      {modal === 'member' && <MemberModal onClose={() => setModal(null)} onSaved={() => { setModal(null); reload() }} />}
    </div>
  )
}

function CreateAccount({ onDone }: { onDone: () => void }) {
  const { user } = useAuth()
  const [f, setF] = useState({ name: user?.businessName ?? '', gstin: user?.gstin ?? '', billingAddress: '' })
  const [error, setError] = useState<string | null>(null)
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await api.post('/api/portal/account', { ...f, gstin: f.gstin.toUpperCase() })
      onDone()
    } catch (err) {
      setError(errorMessage(err))
    }
  }
  return (
    <form className="narrow card stack" onSubmit={submit}>
      <h1><Building2 size={24} /> Set up your business account</h1>
      <p className="muted">For restaurants, offices, apartment associations and companies with one or more sites. Manage all your sites,
        contracts and visits in one place, add colleagues, and download service certificates for audits.</p>
      <label>Company / association name<input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required maxLength={160} /></label>
      <label>GSTIN (optional)<input value={f.gstin} onChange={(e) => setF({ ...f, gstin: e.target.value.toUpperCase() })} maxLength={15} /></label>
      <label>Billing address<input value={f.billingAddress} onChange={(e) => setF({ ...f, billingAddress: e.target.value })} maxLength={600} /></label>
      <p className="muted small">Your saved addresses become your first sites. You can add more next.</p>
      <ErrorText error={error} />
      <button className="btn btn-primary">Create business account</button>
    </form>
  )
}

function SiteModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [siteName, setSiteName] = useState('')
  const [address, setAddress] = useState<AddressInput>()
  const [error, setError] = useState<string | null>(null)
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await api.post('/api/portal/sites', { siteName, address })
      onSaved()
    } catch (err) {
      setError(errorMessage(err))
    }
  }
  return (
    <Modal title="Add site" onClose={onClose} wide>
      <form className="stack" onSubmit={submit}>
        <label>Site name<input value={siteName} onChange={(e) => setSiteName(e.target.value)} placeholder="e.g. Koramangala outlet, Tower B" required /></label>
        <AddressForm onChange={setAddress} />
        <ErrorText error={error} />
        <button className="btn btn-primary">Save site</button>
      </form>
    </Modal>
  )
}

function MemberModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({ name: '', phone: '' })
  const [error, setError] = useState<string | null>(null)
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await api.post('/api/portal/members', f)
      onSaved()
    } catch (err) {
      setError(errorMessage(err))
    }
  }
  return (
    <Modal title="Add colleague" onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <label>Name<input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required /></label>
        <label>Mobile<input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} required inputMode="tel" /></label>
        <ErrorText error={error} />
        <button className="btn btn-primary">Add</button>
      </form>
    </Modal>
  )
}
