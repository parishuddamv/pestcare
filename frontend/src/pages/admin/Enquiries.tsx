import { useState } from 'react'
import { api } from '../../api'
import { waLink } from '../../components/site/bits'
import { useAuth } from '../../auth'
import { Empty, ErrorText, Loading, Modal, useLoad } from '../../components/ui'
import type { Enquiry, EnquiryStatus } from '../../types'
import { errorMessage, formatDate, formatDateTime, pretty } from '../../utils'

const STATUSES: EnquiryStatus[] = ['NEW', 'CONTACTED', 'CONVERTED', 'CLOSED']

/** Leads from the website contact form and "Book Inspection" button. */
export function AdminEnquiries() {
  const [status, setStatus] = useState<EnquiryStatus | ''>('NEW')
  const { data, loading, error, reload } = useLoad(
    () => api.get<Enquiry[]>(`/api/admin/enquiries${status ? `?status=${status}` : ''}`), [status])
  const [open, setOpen] = useState<Enquiry | null>(null)

  return (
    <div className="stack">
      <h1>Website enquiries</h1>
      <div className="tabs">
        {(['NEW', 'CONTACTED', 'CONVERTED', 'CLOSED', ''] as const).map((s) => (
          <button key={s} className={status === s ? 'tab tab-on' : 'tab'} onClick={() => setStatus(s)}>{s ? pretty(s) : 'All'}</button>
        ))}
      </div>
      <ErrorText error={error} />
      {loading ? <Loading /> : data?.length === 0 ? <Empty>No enquiries here.</Empty> : (
        <div className="table-wrap">
          <table className="table clickable">
            <thead><tr><th>Received</th><th>Name</th><th>Phone</th><th>City</th><th>Pest</th><th>Type</th><th>Preferred date</th><th>Status</th></tr></thead>
            <tbody>
              {data?.map((e) => (
                <tr key={e.id} onClick={() => setOpen(e)} className={e.status === 'NEW' ? 'row-attention' : ''}>
                  <td className="nowrap">{formatDateTime(e.createdAt)}</td>
                  <td>{e.name}{e.message && <div className="small muted">{e.message.slice(0, 60)}{e.message.length > 60 ? '…' : ''}</div>}</td>
                  <td className="nowrap">{e.phone}</td>
                  <td>{e.city}</td>
                  <td>{e.pestType}</td>
                  <td>{e.source === 'INSPECTION' ? 'Inspection' : 'Contact form'}</td>
                  <td className="nowrap">{e.preferredDate ? formatDate(e.preferredDate) : '-'}</td>
                  <td><EnquiryBadge status={e.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {open && <EnquiryModal enquiry={open} onClose={() => setOpen(null)} onSaved={() => { setOpen(null); reload() }} />}
    </div>
  )
}

function EnquiryBadge({ status }: { status: EnquiryStatus }) {
  const tone: Record<EnquiryStatus, string> = { NEW: 'warn', CONTACTED: 'info', CONVERTED: 'ok', CLOSED: 'muted' }
  return <span className={`badge badge-${tone[status]}`}>{pretty(status)}</span>
}

function EnquiryModal({ enquiry: e, onClose, onSaved }: { enquiry: Enquiry; onClose: () => void; onSaved: () => void }) {
  const { config } = useAuth()
  const [status, setStatus] = useState<EnquiryStatus>(e.status === 'NEW' ? 'CONTACTED' : e.status)
  const [notes, setNotes] = useState(e.adminNotes ?? '')
  const [error, setError] = useState<string | null>(null)
  const save = async () => {
    try {
      await api.put(`/api/admin/enquiries/${e.id}`, { status, adminNotes: notes })
      onSaved()
    } catch (err) {
      setError(errorMessage(err))
    }
  }
  const wa = waLink(config).replace(/wa\.me\/\d+/, `wa.me/91${e.phone}`)
    .replace(/text=.*/, `text=${encodeURIComponent(`Hi ${e.name}, this is ${config?.companyName} about your pest control enquiry.`)}`)

  return (
    <Modal title={`${e.name} · ${e.reference}`} onClose={onClose}>
      <div className="stack">
        <dl className="details">
          <dt>Phone</dt><dd><a href={`tel:+91${e.phone}`}>{e.phone}</a> · <a href={wa} target="_blank" rel="noreferrer">WhatsApp</a></dd>
          <dt>City</dt><dd>{e.city ?? '-'}</dd>
          <dt>Pest</dt><dd>{e.pestType ?? '-'}</dd>
          <dt>Type</dt><dd>{e.source === 'INSPECTION' ? 'Inspection request' : 'Contact form'}</dd>
          {e.preferredDate && <><dt>Preferred date</dt><dd>{formatDate(e.preferredDate)}</dd></>}
          {e.message && <><dt>Message</dt><dd>{e.message}</dd></>}
          <dt>Received</dt><dd>{formatDateTime(e.createdAt)}</dd>
        </dl>
        <label>Status
          <select value={status} onChange={(ev) => setStatus(ev.target.value as EnquiryStatus)}>
            {STATUSES.map((s) => <option key={s} value={s}>{pretty(s)}</option>)}
          </select>
        </label>
        <label>Notes<textarea value={notes} onChange={(ev) => setNotes(ev.target.value)} rows={3} maxLength={1000}
          placeholder="Called, inspection booked for Saturday 10 AM…" /></label>
        <p className="muted small">Ready to book? Use <b>Bookings › Phone booking</b> with this customer's number.</p>
        <ErrorText error={error} />
        <button className="btn btn-primary" onClick={save}>Save</button>
      </div>
    </Modal>
  )
}
