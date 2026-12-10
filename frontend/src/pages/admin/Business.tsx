import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, ExternalLink, Navigation } from 'lucide-react'
import { api } from '../../api'
import { Badge, Empty, ErrorText, Loading, Modal, Stat, useLoad } from '../../components/ui'
import { loadMaps, mapsEnabled } from '../../lib/maps'
import type { BlogPost, Contract, Technician } from '../../types'
import { errorMessage, formatDate, formatDateTime, formatINR, pretty, slotLabel } from '../../utils'
import { BLOG_CATEGORIES, renderMarkdown } from '../site/Blog'

// ------------------------------------------------------------------ inventory

interface Item { id: number; name: string; category: string; unit: string; stockQty: number; reorderLevel: number; costPerUnit: number; active: boolean; low: boolean }
interface Movement { id: number; itemName: string; unit: string; type: string; quantity: number; technicianId?: number; bookingId?: number; unitCost?: number; note?: string; createdAt: string }
interface TechStock { technicianId: number; name: string; items: { itemId: number; name: string; unit: string; quantity: number }[] }

const qty = (n: number) => Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 })

export function AdminInventory() {
  const [tab, setTab] = useState<'stock' | 'tech' | 'log'>('stock')
  const items = useLoad(() => api.get<Item[]>('/api/admin/inventory/items'))
  const { data: techs } = useLoad(() => api.get<Technician[]>('/api/admin/technicians'))
  const [moving, setMoving] = useState<{ item?: Item; type: string } | null>(null)
  const [editing, setEditing] = useState<Item | 'new' | null>(null)
  const low = items.data?.filter((i) => i.low) ?? []
  const value = (items.data ?? []).reduce((s, i) => s + Number(i.stockQty) * Number(i.costPerUnit), 0)

  return (
    <div className="stack">
      <div className="row between wrap">
        <h1>Chemical &amp; stock inventory</h1>
        <div className="row wrap">
          <button className="btn btn-primary" onClick={() => setMoving({ type: 'PURCHASE' })}>+ Stock in (purchase)</button>
          <button className="btn btn-ghost" onClick={() => setMoving({ type: 'ISSUE' })}>Issue to technician</button>
          <button className="btn btn-ghost" onClick={() => setEditing('new')}>Add item</button>
        </div>
      </div>
      <div className="stats">
        <Stat label="Items" value={items.data?.length ?? 0} />
        <Stat label="Low stock" value={low.length} tone={low.length ? 'warn' : undefined} />
        <Stat label="Store value (at cost)" value={formatINR(value)} />
      </div>
      {low.length > 0 && <div className="callout callout-warn"><span><AlertTriangle size={16} /> Reorder soon: {low.map((i) => i.name).join(', ')}</span></div>}
      <div className="tabs">
        <button className={tab === 'stock' ? 'tab tab-on' : 'tab'} onClick={() => setTab('stock')}>Store stock</button>
        <button className={tab === 'tech' ? 'tab tab-on' : 'tab'} onClick={() => setTab('tech')}>With technicians</button>
        <button className={tab === 'log' ? 'tab tab-on' : 'tab'} onClick={() => setTab('log')}>Movement log</button>
      </div>
      {tab === 'stock' && (items.loading ? <Loading /> : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Item</th><th>Category</th><th>In store</th><th>Reorder at</th><th>Cost / unit</th><th></th></tr></thead>
            <tbody>
              {items.data?.map((i) => (
                <tr key={i.id} className={i.low ? 'row-attention' : ''}>
                  <td><button className="link" onClick={() => setEditing(i)}>{i.name}</button>{!i.active && <span className="badge badge-muted"> inactive</span>}</td>
                  <td>{pretty(i.category)}</td>
                  <td><b>{qty(i.stockQty)}</b> {i.unit.toLowerCase()}</td>
                  <td>{qty(i.reorderLevel)} {i.unit.toLowerCase()}</td>
                  <td>{formatINR(i.costPerUnit)}</td>
                  <td className="nowrap">
                    <button className="btn btn-ghost btn-sm" onClick={() => setMoving({ item: i, type: 'PURCHASE' })}>Stock in</button>{' '}
                    <button className="btn btn-ghost btn-sm" onClick={() => setMoving({ item: i, type: 'ISSUE' })}>Issue</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
      {tab === 'tech' && <TechStockTab />}
      {tab === 'log' && <MovementLog techs={techs ?? []} />}
      {moving && <MovementModal items={items.data ?? []} techs={techs ?? []} preset={moving} onClose={() => setMoving(null)}
        onSaved={() => { setMoving(null); items.reload() }} />}
      {editing && <ItemModal item={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); items.reload() }} />}
    </div>
  )
}

function TechStockTab() {
  const { data, loading } = useLoad(() => api.get<TechStock[]>('/api/admin/inventory/technician-stock'))
  if (loading) return <Loading />
  return (
    <div className="cards-2">
      {data?.map((t) => (
        <div key={t.technicianId} className="card">
          <h3>{t.name}</h3>
          {t.items.length === 0 ? <p className="muted small">Nothing issued.</p> : (
            <ul className="plain">{t.items.map((i) => <li key={i.itemId} className="row between"><span>{i.name}</span><b>{qty(i.quantity)} {i.unit.toLowerCase()}</b></li>)}</ul>
          )}
        </div>
      ))}
    </div>
  )
}

function MovementLog({ techs }: { techs: Technician[] }) {
  const { data, loading } = useLoad(() => api.get<Movement[]>('/api/admin/inventory/movements'))
  const techName = (id?: number) => techs.find((t) => t.userId === id)?.name ?? ''
  if (loading) return <Loading />
  return (
    <div className="table-wrap">
      <table className="table">
        <thead><tr><th>When</th><th>Item</th><th>Type</th><th>Qty</th><th>Technician</th><th>Note</th></tr></thead>
        <tbody>
          {data?.map((m) => (
            <tr key={m.id}>
              <td className="nowrap">{formatDateTime(m.createdAt)}</td><td>{m.itemName}</td><td>{pretty(m.type)}</td>
              <td>{qty(m.quantity)} {m.unit.toLowerCase()}</td><td>{techName(m.technicianId)}</td>
              <td>{m.bookingId ? `Job #${m.bookingId}` : m.note}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function MovementModal({ items, techs, preset, onClose, onSaved }: {
  items: Item[]; techs: Technician[]; preset: { item?: Item; type: string }; onClose: () => void; onSaved: () => void
}) {
  const [f, setF] = useState({ itemId: preset.item?.id ?? items[0]?.id ?? 0, type: preset.type, quantity: '', technicianId: '', unitCost: '', gstAmount: '', vendor: '', note: '' })
  const [error, setError] = useState<string | null>(null)
  const item = items.find((i) => i.id === Number(f.itemId))
  const needsTech = f.type === 'ISSUE' || f.type === 'RETURN'
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    try {
      await api.post('/api/admin/inventory/movements', {
        itemId: Number(f.itemId), type: f.type, quantity: Number(f.quantity), technicianId: needsTech ? Number(f.technicianId) : undefined,
        unitCost: f.unitCost ? Number(f.unitCost) : undefined, gstAmount: f.gstAmount ? Number(f.gstAmount) : undefined,
        vendor: f.vendor || undefined, note: f.note || undefined,
      })
      onSaved()
    } catch (err) {
      setError(errorMessage(err))
    }
  }
  return (
    <Modal title="Stock movement" onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <label>Type<select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}>
          <option value="PURCHASE">Purchase (stock in)</option><option value="ISSUE">Issue to technician</option>
          <option value="RETURN">Return from technician</option><option value="ADJUST">Adjust store count (+/−)</option></select></label>
        <label>Item<select value={f.itemId} onChange={(e) => setF({ ...f, itemId: Number(e.target.value) })}>
          {items.filter((i) => i.active).map((i) => <option key={i.id} value={i.id}>{i.name} ({qty(i.stockQty)} {i.unit.toLowerCase()} in store)</option>)}</select></label>
        <label>Quantity ({item?.unit.toLowerCase()})<input type="number" step="0.01" value={f.quantity} onChange={(e) => setF({ ...f, quantity: e.target.value })} required /></label>
        {needsTech && <label>Technician<select value={f.technicianId} onChange={(e) => setF({ ...f, technicianId: e.target.value })} required>
          <option value="">Select</option>{techs.filter((t) => t.active).map((t) => <option key={t.userId} value={t.userId}>{t.name}</option>)}</select></label>}
        {f.type === 'PURCHASE' && (
          <div className="grid-2">
            <label>Cost per {item?.unit.toLowerCase()} (₹, before GST)<input type="number" step="0.01" value={f.unitCost} onChange={(e) => setF({ ...f, unitCost: e.target.value })} /></label>
            <label>GST paid (₹)<input type="number" step="0.01" value={f.gstAmount} onChange={(e) => setF({ ...f, gstAmount: e.target.value })} /></label>
            <label>Vendor<input value={f.vendor} onChange={(e) => setF({ ...f, vendor: e.target.value })} /></label>
          </div>
        )}
        <label>Note<input value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} maxLength={300} /></label>
        {f.type === 'PURCHASE' && <p className="muted small">With a cost, the purchase is also recorded as an expense.</p>}
        <ErrorText error={error} />
        <button className="btn btn-primary">Save</button>
      </form>
    </Modal>
  )
}

function ItemModal({ item, onClose, onSaved }: { item?: Item; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({ name: item?.name ?? '', category: item?.category ?? 'CHEMICAL', unit: item?.unit ?? 'ML',
    reorderLevel: String(item?.reorderLevel ?? 0), costPerUnit: String(item?.costPerUnit ?? 0), active: item?.active ?? true })
  const [error, setError] = useState<string | null>(null)
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      const body = { ...f, reorderLevel: Number(f.reorderLevel), costPerUnit: Number(f.costPerUnit) }
      if (item) await api.put(`/api/admin/inventory/items/${item.id}`, body)
      else await api.post('/api/admin/inventory/items', body)
      onSaved()
    } catch (err) {
      setError(errorMessage(err))
    }
  }
  return (
    <Modal title={item ? `Edit ${item.name}` : 'Add item'} onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <label>Name<input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required /></label>
        <div className="grid-2">
          <label>Category<select value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>
            {['CHEMICAL', 'BAIT', 'EQUIPMENT', 'PPE', 'OTHER'].map((c) => <option key={c} value={c}>{pretty(c)}</option>)}</select></label>
          <label>Unit<select value={f.unit} onChange={(e) => setF({ ...f, unit: e.target.value })}>
            {['ML', 'L', 'G', 'KG', 'PCS'].map((c) => <option key={c} value={c}>{c.toLowerCase()}</option>)}</select></label>
          <label>Reorder level<input type="number" step="0.01" value={f.reorderLevel} onChange={(e) => setF({ ...f, reorderLevel: e.target.value })} /></label>
          <label>Cost per unit (₹)<input type="number" step="0.01" value={f.costPerUnit} onChange={(e) => setF({ ...f, costPerUnit: e.target.value })} /></label>
        </div>
        <label className="check"><input type="checkbox" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} /> Active</label>
        <ErrorText error={error} />
        <button className="btn btn-primary">Save</button>
      </form>
    </Modal>
  )
}

// ------------------------------------------------------------------ business clients

interface ClientRow { id: number; name: string; gstin?: string; members: number; sites: number; activeContracts: number; ownerPhone?: string }

export function AdminClients() {
  const { data, loading, reload } = useLoad(() => api.get<ClientRow[]>('/api/admin/clients'))
  const [open, setOpen] = useState<number | null>(null)
  const [creating, setCreating] = useState(false)
  return (
    <div className="stack">
      <div className="row between">
        <h1>Business clients</h1>
        <button className="btn btn-primary" onClick={() => setCreating(true)}>+ New business client</button>
      </div>
      <p className="muted">Companies with several sites. Their team logs in at <b>/portal</b> to see sites, visits, contracts and download service certificates.</p>
      {loading ? <Loading /> : data?.length === 0 ? <Empty>No business clients yet.</Empty> : (
        <div className="table-wrap">
          <table className="table clickable">
            <thead><tr><th>Company</th><th>GSTIN</th><th>Sites</th><th>Team</th><th>Active AMCs</th><th>Owner</th></tr></thead>
            <tbody>{data?.map((c) => (
              <tr key={c.id} onClick={() => setOpen(c.id)}><td>{c.name}</td><td>{c.gstin}</td><td>{c.sites}</td><td>{c.members}</td><td>{c.activeContracts}</td><td>{c.ownerPhone}</td></tr>
            ))}</tbody>
          </table>
        </div>
      )}
      {open && <ClientModal id={open} onClose={() => setOpen(null)} />}
      {creating && <NewClientModal onClose={() => setCreating(false)} onSaved={() => { setCreating(false); reload() }} />}
    </div>
  )
}

function ClientModal({ id, onClose }: { id: number; onClose: () => void }) {
  const { data } = useLoad(() => api.get<{ account: { name: string; gstin?: string; billingAddress?: string };
    members: { id: number; name: string; phone: string; businessOwner: boolean }[]; sites: { id: number; siteName?: string; full: string }[]; contracts: Contract[] }>(`/api/admin/clients/${id}`), [id])
  return (
    <Modal title={data?.account.name ?? 'Client'} onClose={onClose} wide>
      {!data ? <Loading /> : (
        <div className="stack">
          <p className="muted">{data.account.gstin && <>GSTIN {data.account.gstin} · </>}{data.account.billingAddress}</p>
          <h4>Sites</h4>
          <ul className="plain">{data.sites.map((s) => <li key={s.id}><b>{s.siteName ?? 'Site'}</b>: {s.full}</li>)}</ul>
          <h4>Team</h4>
          <ul className="plain">{data.members.map((m) => <li key={m.id}>{m.name} · {m.phone}{m.businessOwner && ' (owner)'}</li>)}</ul>
          <h4>Contracts</h4>
          {data.contracts.length === 0 ? <p className="muted small">None yet. Create one under AMC contracts using a site address.</p> : (
            <ul className="plain">{data.contracts.map((c) => (
              <li key={c.id} className="row between"><Link to={`/admin/amc/${c.id}`}>{c.contractNo} · {c.serviceName} · {c.address.siteName ?? c.address.city}</Link><Badge status={c.status} /></li>
            ))}</ul>
          )}
        </div>
      )}
    </Modal>
  )
}

function NewClientModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({ name: '', gstin: '', billingAddress: '', ownerName: '', ownerPhone: '' })
  const [error, setError] = useState<string | null>(null)
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await api.post('/api/admin/clients', f)
      onSaved()
    } catch (err) {
      setError(errorMessage(err))
    }
  }
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value })
  return (
    <Modal title="New business client" onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <label>Company name<input value={f.name} onChange={set('name')} required /></label>
        <label>GSTIN<input value={f.gstin} onChange={set('gstin')} maxLength={15} /></label>
        <label>Billing address<input value={f.billingAddress} onChange={set('billingAddress')} /></label>
        <div className="grid-2">
          <label>Owner / contact name<input value={f.ownerName} onChange={set('ownerName')} required /></label>
          <label>Owner mobile<input value={f.ownerPhone} onChange={set('ownerPhone')} required /></label>
        </div>
        <p className="muted small">The owner logs in with this mobile number (OTP) and can add sites and colleagues.</p>
        <ErrorText error={error} />
        <button className="btn btn-primary">Create</button>
      </form>
    </Modal>
  )
}

// ------------------------------------------------------------------ blog CMS

export function AdminBlog() {
  const { data, loading, reload } = useLoad(() => api.get<BlogPost[]>('/api/admin/blog'))
  const [editing, setEditing] = useState<BlogPost | 'new' | null>(null)
  return (
    <div className="stack">
      <div className="row between">
        <h1>Pest tips blog</h1>
        <button className="btn btn-primary" onClick={() => setEditing('new')}>+ New article</button>
      </div>
      {loading ? <Loading /> : (
        <div className="table-wrap">
          <table className="table clickable">
            <thead><tr><th>Title</th><th>Category</th><th>Status</th><th>Updated</th></tr></thead>
            <tbody>{data?.map((p) => (
              <tr key={p.id} onClick={() => setEditing(p)}>
                <td>{p.title}<div className="small muted">/tips/{p.slug}</div></td>
                <td>{pretty(p.category)}</td>
                <td>{p.status === 'PUBLISHED' ? <span className="badge badge-ok">Published</span> : <span className="badge badge-muted">Draft</span>}</td>
                <td>{formatDate(p.updatedAt)}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
      {editing && <PostEditor post={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload() }} />}
    </div>
  )
}

function PostEditor({ post, onClose, onSaved }: { post?: BlogPost; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({ title: post?.title ?? '', slug: post?.slug ?? '', excerpt: post?.excerpt ?? '', content: post?.content ?? '## Heading\n\nWrite your tips here.\n\n- Point one\n- Point two',
    category: post?.category ?? 'GENERAL', coverImageUrl: post?.coverImageUrl ?? '', status: post?.status ?? 'DRAFT' })
  const [preview, setPreview] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value })
  const save = async (status: string) => {
    setError(null)
    try {
      const body = { ...f, status }
      if (post) await api.put(`/api/admin/blog/${post.id}`, body)
      else await api.post('/api/admin/blog', body)
      onSaved()
    } catch (err) {
      setError(errorMessage(err))
    }
  }
  return (
    <Modal title={post ? 'Edit article' : 'New article'} onClose={onClose} wide>
      <div className="stack">
        <label>Title<input value={f.title} onChange={set('title')} required maxLength={200} /></label>
        <div className="grid-2">
          <label>Category<select value={f.category} onChange={set('category')}>{BLOG_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}</select></label>
          <label>URL (auto if empty)<input value={f.slug} onChange={set('slug')} placeholder="e.g. monsoon-mosquito-tips" /></label>
          <label>Cover image URL<input value={f.coverImageUrl} onChange={set('coverImageUrl')} placeholder="Leave empty for the category illustration" /></label>
        </div>
        <label>Short summary (shown on cards)<input value={f.excerpt} onChange={set('excerpt')} maxLength={400} /></label>
        <div className="row between"><b>Content</b><button type="button" className="link" onClick={() => setPreview(!preview)}>{preview ? 'Edit' : 'Preview'}</button></div>
        {preview ? <div className="article prose card">{renderMarkdown(f.content)}</div>
          : <textarea value={f.content} onChange={set('content')} rows={14} className="mono" />}
        <p className="muted small">Formatting: <code>## Heading</code>, <code>- bullet</code>, <code>**bold**</code>, blank line between paragraphs.</p>
        <ErrorText error={error} />
        <div className="row wrap">
          <button className="btn btn-primary" onClick={() => save('PUBLISHED')}>{post?.status === 'PUBLISHED' ? 'Update' : 'Publish'}</button>
          <button className="btn btn-ghost" onClick={() => save('DRAFT')}>{post?.status === 'PUBLISHED' ? 'Unpublish (save as draft)' : 'Save draft'}</button>
          {post?.status === 'PUBLISHED' && <a className="btn btn-ghost" href={`/tips/${post.slug}`} target="_blank" rel="noreferrer">View <ExternalLink size={14} /></a>}
          {post && <DeleteButton id={post.id} onDone={onSaved} />}
        </div>
      </div>
    </Modal>
  )
}

function DeleteButton({ id, onDone }: { id: number; onDone: () => void }) {
  const del = async () => {
    if (!confirm('Delete this article permanently?')) return
    await api.del(`/api/admin/blog/${id}`)
    onDone()
  }
  return <button className="btn btn-danger-ghost" onClick={del}>Delete</button>
}

// ------------------------------------------------------------------ live map

interface TechPin { userId: number; name: string; phone: string; status: string; lat?: number; lng?: number; updatedAt?: string; fresh: boolean; currentJob?: string }
interface JobPin { bookingId: number; bookingNo: string; serviceName: string; timeSlot: string; status: string; lat?: number; lng?: number; address: string; technicianName?: string; onTheWay: boolean }

const BLR = { lat: 12.9716, lng: 77.5946 }

export function AdminLiveMap() {
  const { data, reload } = useLoad(() => api.get<{ technicians: TechPin[]; jobs: JobPin[] }>('/api/admin/tracking'))
  useEffect(() => {
    const t = setInterval(reload, 30_000)
    return () => clearInterval(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const ref = useRef<HTMLDivElement>(null)
  const mapRef = useRef<google.maps.Map | null>(null)
  const markersRef = useRef<google.maps.Marker[]>([])

  useEffect(() => {
    if (!data || !ref.current || !mapsEnabled()) return
    let cancelled = false
    loadMaps().then(async (ok) => {
      if (!ok || cancelled || !ref.current) return
      const { Map } = (await google.maps.importLibrary('maps')) as google.maps.MapsLibrary
      if (!mapRef.current) mapRef.current = new Map(ref.current, { center: BLR, zoom: 11, mapTypeControl: false, streetViewControl: false })
      markersRef.current.forEach((m) => m.setMap(null))
      markersRef.current = []
      const { Marker } = (await google.maps.importLibrary('marker')) as google.maps.MarkerLibrary
      data.jobs.filter((j) => j.lat != null).forEach((j) => markersRef.current.push(new Marker({
        map: mapRef.current!, position: { lat: j.lat!, lng: j.lng! }, title: `${j.bookingNo} · ${j.serviceName} · ${slotLabel(j.timeSlot)}`,
        label: { text: '●', color: j.status === 'COMPLETED' ? '#2E7D32' : '#F28C28' },
      })))
      data.technicians.filter((t) => t.lat != null).forEach((t) => markersRef.current.push(new Marker({
        map: mapRef.current!, position: { lat: t.lat!, lng: t.lng! }, title: `${t.name}${t.currentJob ? ' · ' + t.currentJob : ''}`,
        label: { text: t.name.charAt(0), color: '#fff', fontWeight: '700' }, opacity: t.fresh ? 1 : 0.45,
      })))
    })
    return () => { cancelled = true }
  }, [data])

  const gm = (lat?: number, lng?: number) => (lat != null && lng != null ? `https://www.google.com/maps?q=${lat},${lng}` : undefined)

  return (
    <div className="stack">
      <div className="row between"><h1>Live map</h1><span className="muted small">Refreshes every 30 seconds</span></div>
      {mapsEnabled() ? <div ref={ref} className="live-map" /> : (
        <div className="callout"><span>Add <code>VITE_GOOGLE_MAPS_API_KEY</code> to see technicians and jobs on a map. Until then, use the links below.</span></div>
      )}
      <div className="grid-2 align-start">
        <section className="card">
          <h3>Technicians</h3>
          {data?.technicians.length === 0 && <p className="muted">No technicians.</p>}
          <ul className="plain">
            {data?.technicians.map((t) => (
              <li key={t.userId} className="job-line row between">
                <span><b>{t.name}</b> <span className="muted small">{pretty(t.status)}</span><br />
                  <span className="small">{t.currentJob ?? 'No active job'}{t.updatedAt && ` · seen ${formatDateTime(t.updatedAt)}`}{t.updatedAt && !t.fresh && ' (stale)'}</span></span>
                {gm(t.lat, t.lng) && <a href={gm(t.lat, t.lng)} target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm"><Navigation size={14} /> Map</a>}
              </li>
            ))}
          </ul>
        </section>
        <section className="card">
          <h3>Today's jobs</h3>
          {data?.jobs.length === 0 && <p className="muted">No jobs today.</p>}
          <ul className="plain">
            {data?.jobs.map((j) => (
              <li key={j.bookingId} className="job-line row between">
                <span><b>{slotLabel(j.timeSlot)}</b> · {j.serviceName}<br />
                  <span className="small muted">{j.address}</span><br />
                  <span className="small">{j.technicianName ?? 'Unassigned'}{j.onTheWay && j.status === 'ASSIGNED' && ' · on the way'}</span></span>
                <Badge status={j.status} />
              </li>
            ))}
          </ul>
        </section>
      </div>
      <p className="muted small">Technician locations are shared only while they are checked in, from the field app.</p>
    </div>
  )
}
