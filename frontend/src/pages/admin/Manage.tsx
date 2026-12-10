import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api, downloadFile } from '../../api'
import { useAuth } from '../../auth'
import { AddressForm } from '../../components/AddressForm'
import { Badge, Empty, ErrorText, Loading, Modal, useLoad } from '../../components/ui'
import type { AddressInput, Contract, Frequency, Invoice, PricingUnit, Category, ServiceItem, Technician, User } from '../../types'
import { errorMessage, formatDate, formatINR, pretty, todayIST } from '../../utils'

// ------------------------------------------------------------------ AMC

export function AdminAmc() {
  const { data, loading, reload } = useLoad(() => api.get<Contract[]>('/api/admin/amc'))
  const [filter, setFilter] = useState('')
  const [creating, setCreating] = useState(false)
  const list = data?.filter((c) => !filter || c.status === filter)

  return (
    <div className="stack">
      <div className="row between">
        <h1>Annual maintenance contracts</h1>
        <button className="btn btn-primary" onClick={() => setCreating(true)}>+ New contract</button>
      </div>
      <div className="filters">
        <label>Status
          <select value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="">All</option>
            {['QUOTED', 'ACTIVE', 'EXPIRED', 'CANCELLED'].map((s) => <option key={s} value={s}>{pretty(s)}</option>)}
          </select>
        </label>
      </div>
      {loading ? <Loading /> : list?.length === 0 ? <Empty>No contracts.</Empty> : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Contract</th><th>Customer</th><th>Service</th><th>Frequency</th><th>Period</th><th>Visits</th><th>Value</th><th>Status</th></tr></thead>
            <tbody>
              {list?.map((c) => (
                <tr key={c.id}>
                  <td><Link to={`/admin/amc/${c.id}`}>{c.contractNo}</Link></td>
                  <td>{c.businessName ?? c.customerName}<div className="small muted">{c.customerPhone}</div></td>
                  <td>{c.serviceName}</td>
                  <td>{pretty(c.frequency)}</td>
                  <td className="nowrap">{formatDate(c.startDate)}<br />{formatDate(c.endDate)}</td>
                  <td>{c.completedVisits}/{c.visitsPerYear}</td>
                  <td>{formatINR(c.totalAmount)}</td>
                  <td><Badge status={c.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {creating && <NewContractModal onClose={() => setCreating(false)} onCreated={() => { setCreating(false); reload() }} />}
    </div>
  )
}

function NewContractModal({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const { config } = useAuth()
  const navigate = useNavigate()
  const { data: services } = useLoad(() => api.get<ServiceItem[]>('/api/admin/services'))
  const [f, setF] = useState({
    customerPhone: '', customerName: '', businessName: '', gstin: '', serviceId: '', propertyType: 'OFFICE',
    areaSqft: '2000', bhk: '2', frequency: 'QUARTERLY' as Frequency, startDate: todayIST(7), contractValue: '', notes: '',
  })
  const [address, setAddress] = useState<AddressInput>()
  const [error, setError] = useState<string | null>(null)
  const service = services?.find((s) => String(s.id) === f.serviceId)
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setF({ ...f, [k]: e.target.value })

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    try {
      const c = await api.post<Contract>('/api/admin/amc', {
        ...f, serviceId: Number(f.serviceId), areaSqft: Number(f.areaSqft), bhk: Number(f.bhk),
        contractValue: f.contractValue ? Number(f.contractValue) : undefined, gstin: f.gstin.toUpperCase(),
        newAddress: address,
      })
      onCreated()
      navigate(`/admin/amc/${c.id}`)
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <Modal title="New AMC contract" onClose={onClose} wide>
      <form className="stack" onSubmit={submit}>
        <div className="grid-2">
          <label>Customer mobile<input value={f.customerPhone} onChange={set('customerPhone')} required /></label>
          <label>Contact name<input value={f.customerName} onChange={set('customerName')} required /></label>
          <label>Business name<input value={f.businessName} onChange={set('businessName')} /></label>
          <label>GSTIN<input value={f.gstin} onChange={set('gstin')} maxLength={15} /></label>
          <label>Service
            <select value={f.serviceId} onChange={set('serviceId')} required>
              <option value="">Select</option>
              {services?.filter((s) => s.active).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
          <label>Property type
            <select value={f.propertyType} onChange={set('propertyType')}>
              {config?.propertyTypes.map((p) => <option key={p.value} value={p.value}>{pretty(p.value)}</option>)}
            </select>
          </label>
          {service?.pricingUnit === 'PER_BHK'
            ? <label>BHK<input type="number" min={1} value={f.bhk} onChange={set('bhk')} /></label>
            : <label>Area (sq ft)<input type="number" min={100} value={f.areaSqft} onChange={set('areaSqft')} /></label>}
          <label>Frequency
            <select value={f.frequency} onChange={set('frequency')}>
              {config?.frequencies.map((x) => <option key={x.value} value={x.value}>{pretty(x.value)} ({x.visitsPerYear}/yr)</option>)}
            </select>
          </label>
          <label>Start date<input type="date" value={f.startDate} onChange={set('startDate')} /></label>
          <label>Negotiated price before GST (optional)<input type="number" value={f.contractValue} onChange={set('contractValue')} placeholder="Standard AMC price" /></label>
        </div>
        <h4>Site address</h4>
        <AddressForm onChange={setAddress} />
        <label>Notes<textarea value={f.notes} onChange={set('notes')} rows={2} /></label>
        <ErrorText error={error} />
        <button className="btn btn-primary">Create quote</button>
      </form>
    </Modal>
  )
}

// ------------------------------------------------------------------ technicians

export function AdminTechnicians() {
  const { data, loading, reload } = useLoad(() => api.get<Technician[]>('/api/admin/technicians'))
  const [editing, setEditing] = useState<Technician | 'new' | null>(null)
  return (
    <div className="stack">
      <div className="row between">
        <h1>Technicians</h1>
        <button className="btn btn-primary" onClick={() => setEditing('new')}>+ Add technician</button>
      </div>
      {loading ? <Loading /> : data?.length === 0 ? <Empty>No technicians yet.</Empty> : (
        <div className="table-wrap">
          <table className="table clickable">
            <thead><tr><th>Name</th><th>Phone</th><th>Skills</th><th>Base area</th><th>Licence</th><th>Status</th></tr></thead>
            <tbody>
              {data?.map((t) => (
                <tr key={t.userId} onClick={() => setEditing(t)}>
                  <td>{t.name}</td><td>{t.phone}</td><td>{t.skills || 'All'}</td><td>{t.baseArea}</td><td>{t.licenseNo}</td>
                  <td>{!t.active ? <Badge status="CANCELLED" /> : t.available ? <span className="badge badge-ok">Available</span> : <span className="badge badge-warn">On leave</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {editing && <TechnicianModal tech={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload() }} />}
    </div>
  )
}

const PESTS = ['COCKROACH', 'TERMITE', 'BEDBUG', 'MOSQUITO', 'RODENT', 'GENERAL', 'DISINFECTION']

function TechnicianModal({ tech, onClose, onSaved }: { tech?: Technician; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({
    name: tech?.name ?? '', phone: tech?.phone ?? '', password: '', licenseNo: tech?.licenseNo ?? '',
    baseArea: tech?.baseArea ?? '', available: tech?.available ?? true, active: tech?.active ?? true,
  })
  const [skills, setSkills] = useState<string[]>(tech?.skills ? tech.skills.split(',') : [])
  const [base, setBase] = useState<{ lat?: number; lng?: number }>({ lat: tech?.baseLat, lng: tech?.baseLng })
  const [error, setError] = useState<string | null>(null)

  const onBase = (a: AddressInput) => {
    setBase({ lat: a.lat, lng: a.lng })
    if (a.line2 || a.city) setF((p) => ({ ...p, baseArea: [a.line2, a.city].filter(Boolean).join(', ') }))
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    const body = { ...f, skills: skills.join(','), baseLat: base.lat, baseLng: base.lng }
    try {
      if (tech) await api.put(`/api/admin/technicians/${tech.userId}`, body)
      else await api.post('/api/admin/technicians', body)
      onSaved()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <Modal title={tech ? `Edit ${tech.name}` : 'Add technician'} onClose={onClose} wide>
      <form className="stack" onSubmit={submit}>
        <div className="grid-2">
          <label>Name<input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required /></label>
          <label>Mobile<input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} required disabled={!!tech} /></label>
          <label>{tech ? 'New password (leave blank to keep)' : 'Password'}<input type="password" value={f.password}
            onChange={(e) => setF({ ...f, password: e.target.value })} required={!tech} minLength={6} /></label>
          <label>PCO licence no.<input value={f.licenseNo} onChange={(e) => setF({ ...f, licenseNo: e.target.value })} /></label>
        </div>
        <fieldset>
          <legend>Trained for (none = all)</legend>
          <div className="row wrap">
            {PESTS.map((p) => (
              <label key={p} className="check">
                <input type="checkbox" checked={skills.includes(p)}
                  onChange={(e) => setSkills(e.target.checked ? [...skills, p] : skills.filter((s) => s !== p))} />
                {pretty(p)}
              </label>
            ))}
          </div>
        </fieldset>
        <h4>Base location (used to suggest the nearest technician)</h4>
        <p className="muted small">{base.lat != null ? `Pinned: ${base.lat.toFixed(4)}, ${base.lng?.toFixed(4)} · ${f.baseArea}` : 'Not set'}</p>
        <AddressForm onChange={onBase} optional />
        {tech && (
          <div className="row wrap">
            <label className="check"><input type="checkbox" checked={f.available} onChange={(e) => setF({ ...f, available: e.target.checked })} /> Available for jobs</label>
            <label className="check"><input type="checkbox" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} /> Account active</label>
          </div>
        )}
        <ErrorText error={error} />
        <button className="btn btn-primary">Save</button>
      </form>
    </Modal>
  )
}

// ------------------------------------------------------------------ customers

export function AdminCustomers() {
  const [q, setQ] = useState('')
  const [search, setSearch] = useState('')
  const { data, loading } = useLoad(() => api.get<User[]>(`/api/admin/customers?q=${encodeURIComponent(search)}`), [search])
  return (
    <div className="stack">
      <h1>Customers</h1>
      <form className="row" onSubmit={(e) => { e.preventDefault(); setSearch(q) }}>
        <input className="grow" placeholder="Search name, phone or business" value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="btn btn-ghost">Search</button>
      </form>
      {loading ? <Loading /> : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Name</th><th>Phone</th><th>Email</th><th>Business</th><th>GSTIN</th></tr></thead>
            <tbody>
              {data?.map((u) => (
                <tr key={u.id}><td>{u.name}</td><td><a href={`tel:+91${u.phone}`}>{u.phone}</a></td><td>{u.email}</td><td>{u.businessName}</td><td>{u.gstin}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

// ------------------------------------------------------------------ services

export function AdminServices() {
  const { data, loading, reload } = useLoad(() => api.get<ServiceItem[]>('/api/admin/services'))
  const [editing, setEditing] = useState<ServiceItem | 'new' | null>(null)
  return (
    <div className="stack">
      <div className="row between">
        <h1>Services & pricing</h1>
        <button className="btn btn-primary" onClick={() => setEditing('new')}>+ Add service</button>
      </div>
      {loading ? <Loading /> : (
        <div className="table-wrap">
          <table className="table clickable">
            <thead><tr><th>Name</th><th>For</th><th>Pricing</th><th>Base</th><th>Unit</th><th>GST</th><th>Warranty</th><th>Active</th></tr></thead>
            <tbody>
              {data?.map((s) => (
                <tr key={s.id} onClick={() => setEditing(s)}>
                  <td>{s.name}<div className="small muted">{s.code}</div></td>
                  <td>{pretty(s.category)}</td><td>{pretty(s.pricingUnit)}</td>
                  <td>{formatINR(s.basePrice)}</td><td>{s.unitPrice > 0 ? formatINR(s.unitPrice) : '-'}</td>
                  <td>{s.gstRate}%</td><td>{s.warrantyDays} days</td><td>{s.active ? 'Yes' : 'No'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {editing && <ServiceModal service={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload() }} />}
    </div>
  )
}

function ServiceModal({ service, onClose, onSaved }: { service?: ServiceItem; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({
    code: service?.code ?? '', name: service?.name ?? '', description: service?.description ?? '',
    pestType: service?.pestType ?? 'GENERAL', category: (service?.category ?? 'RESIDENTIAL') as Category,
    pricingUnit: (service?.pricingUnit ?? 'PER_BHK') as PricingUnit, basePrice: String(service?.basePrice ?? ''),
    unitPrice: String(service?.unitPrice ?? 0), gstRate: String(service?.gstRate ?? 18),
    durationMinutes: String(service?.durationMinutes ?? 60), warrantyDays: String(service?.warrantyDays ?? 30),
    chemicals: service?.chemicals ?? '', active: service?.active ?? true,
    slug: service?.slug ?? '', tagline: service?.tagline ?? '', signs: service?.signs ?? '',
    inclusions: service?.inclusions ?? '', imageUrl: service?.imageUrl ?? '',
    processSteps: service?.processSteps ?? '', highlights: service?.highlights ?? '', tips: service?.tips ?? '',
  })
  const [error, setError] = useState<string | null>(null)
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setF({ ...f, [k]: e.target.value })

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    const body = {
      ...f, basePrice: Number(f.basePrice), unitPrice: Number(f.unitPrice), gstRate: Number(f.gstRate),
      durationMinutes: Number(f.durationMinutes), warrantyDays: Number(f.warrantyDays),
    }
    try {
      if (service) await api.put(`/api/admin/services/${service.id}`, body)
      else await api.post('/api/admin/services', body)
      onSaved()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  const unitLabel = f.pricingUnit === 'PER_BHK' ? 'Price per extra BHK' : f.pricingUnit === 'PER_SQFT' ? 'Price per sq ft' : 'Unit price (unused)'
  const baseLabel = f.pricingUnit === 'PER_BHK' ? 'Price for 1 BHK' : f.pricingUnit === 'PER_SQFT' ? 'Minimum charge' : 'Price'

  return (
    <Modal title={service ? `Edit ${service.name}` : 'Add service'} onClose={onClose} wide>
      <form className="stack" onSubmit={submit}>
        <div className="grid-2">
          <label>Name<input value={f.name} onChange={set('name')} required /></label>
          <label>Code<input value={f.code} onChange={set('code')} required /></label>
          <label>Pest type<select value={f.pestType} onChange={set('pestType')}>{PESTS.map((p) => <option key={p}>{p}</option>)}</select></label>
          <label>For<select value={f.category} onChange={set('category')}>{['RESIDENTIAL', 'COMMERCIAL', 'BOTH'].map((c) => <option key={c} value={c}>{pretty(c)}</option>)}</select></label>
          <label>Pricing<select value={f.pricingUnit} onChange={set('pricingUnit')}>{['PER_BHK', 'PER_SQFT', 'FLAT'].map((c) => <option key={c} value={c}>{pretty(c)}</option>)}</select></label>
          <label>{baseLabel} (₹, before GST)<input type="number" step="0.01" value={f.basePrice} onChange={set('basePrice')} required /></label>
          <label>{unitLabel} (₹)<input type="number" step="0.01" value={f.unitPrice} onChange={set('unitPrice')} /></label>
          <label>GST %<input type="number" value={f.gstRate} onChange={set('gstRate')} /></label>
          <label>Duration (minutes)<input type="number" value={f.durationMinutes} onChange={set('durationMinutes')} /></label>
          <label>Warranty (days)<input type="number" value={f.warrantyDays} onChange={set('warrantyDays')} /></label>
        </div>
        <label>Description<textarea value={f.description} onChange={set('description')} rows={2} /></label>
        <label>Chemicals<input value={f.chemicals} onChange={set('chemicals')} /></label>
        <label className="check"><input type="checkbox" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} /> Show to customers</label>
        <fieldset className="stack">
          <legend>Website page</legend>
          <div className="grid-2">
            <label>Page URL<input value={f.slug} onChange={set('slug')} placeholder="e.g. cockroach-control (auto if empty)" /></label>
            <label>Photo URL<input value={f.imageUrl} onChange={set('imageUrl')} placeholder="/images/site/services/cockroach-control.svg (default) or your photo URL" /></label>
          </div>
          <label>Tagline (shown under the page title)<input value={f.tagline} onChange={set('tagline')} maxLength={300} /></label>
          <label>Signs of infestation (one per line)<textarea value={f.signs} onChange={set('signs')} rows={4} maxLength={2000} /></label>
          <label>Price includes (one per line)<textarea value={f.inclusions} onChange={set('inclusions')} rows={3} maxLength={2000} /></label>
          <label>Process steps (one per line: Title|Description)<textarea value={f.processSteps} onChange={set('processSteps')} rows={4} maxLength={2000} placeholder="Inspection|We find the hiding spots" /></label>
          <label>Highlights, up to 3 (Title|Description)<textarea value={f.highlights} onChange={set('highlights')} rows={3} maxLength={2000} /></label>
          <label>Prevention tips (Title|Description)<textarea value={f.tips} onChange={set('tips')} rows={3} maxLength={2000} /></label>
          {f.slug && <a href={`/services/${f.slug}`} target="_blank" rel="noreferrer" className="small">Preview page ↗</a>}
        </fieldset>
        <ErrorText error={error} />
        <button className="btn btn-primary">Save</button>
      </form>
    </Modal>
  )
}

// ------------------------------------------------------------------ invoices

export function AdminInvoices() {
  const [from, setFrom] = useState(todayIST().slice(0, 8) + '01')
  const [to, setTo] = useState(todayIST())
  const { data, loading } = useLoad(() => api.get<Invoice[]>(`/api/admin/invoices?from=${from}&to=${to}`), [from, to])
  const totals = (data ?? []).reduce((t, i) => ({
    taxable: t.taxable + Number(i.taxableAmount), gst: t.gst + Number(i.cgst) + Number(i.sgst) + Number(i.igst), total: t.total + Number(i.totalAmount),
  }), { taxable: 0, gst: 0, total: 0 })

  return (
    <div className="stack">
      <div className="row between">
        <h1>GST invoices</h1>
        <button className="btn btn-ghost" onClick={() => downloadFile(`/api/admin/invoices/export.csv?from=${from}&to=${to}`, `invoices_${from}_${to}.csv`)}>
          Export CSV (GSTR-1)
        </button>
      </div>
      <div className="filters">
        <label>From<input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
        <label>To<input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label>
      </div>
      <p className="muted">{data?.length ?? 0} invoices · Taxable {formatINR(totals.taxable)} · GST {formatINR(totals.gst)} · Total <b>{formatINR(totals.total)}</b></p>
      {loading ? <Loading /> : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Invoice</th><th>Date</th><th>Customer</th><th>GSTIN</th><th>Place of supply</th><th>Taxable</th><th>CGST</th><th>SGST</th><th>IGST</th><th>Total</th><th></th></tr></thead>
            <tbody>
              {data?.map((i) => (
                <tr key={i.id}>
                  <td className="nowrap">{i.invoiceNo}</td><td className="nowrap">{formatDate(i.invoiceDate)}</td>
                  <td>{i.customerName}</td><td>{i.customerGstin}</td><td>{i.placeOfSupply}</td>
                  <td>{formatINR(i.taxableAmount)}</td><td>{formatINR(i.cgst)}</td><td>{formatINR(i.sgst)}</td><td>{formatINR(i.igst)}</td>
                  <td><b>{formatINR(i.totalAmount)}</b></td>
                  <td><button className="link" onClick={() => downloadFile(`/api/invoices/${i.id}/pdf`, `${i.invoiceNo.replace(/\//g, '-')}.pdf`)}>PDF</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
