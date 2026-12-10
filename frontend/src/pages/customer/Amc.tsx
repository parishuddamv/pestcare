import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api, downloadFile } from '../../api'
import { PayButton } from '../../components/PayButton'
import { Badge, Empty, ErrorText, Loading, useLoad } from '../../components/ui'
import type { Contract } from '../../types'
import { errorMessage, formatDate, formatINR, pretty, slotLabel } from '../../utils'

export function MyContracts() {
  const { data, loading } = useLoad(() => api.get<Contract[]>('/api/amc'))
  if (loading) return <Loading />
  return (
    <>
      <div className="row between">
        <h1>Annual contracts</h1>
        <Link to="/amc-quote" className="btn btn-primary btn-sm">New quote</Link>
      </div>
      {data?.length === 0 && <Empty>No contracts yet.</Empty>}
      <div className="list">
        {data?.map((c) => (
          <Link key={c.id} to={`/amc/${c.id}`} className="card list-item">
            <div>
              <b>{c.businessName ?? c.serviceName}</b>
              <div className="muted">{c.serviceName} · {pretty(c.frequency)}</div>
              <div className="muted small">{c.contractNo} · {formatDate(c.startDate)} to {formatDate(c.endDate)}</div>
            </div>
            <div className="right"><Badge status={c.status} /><div className="small">{formatINR(c.totalAmount)}</div></div>
          </Link>
        ))}
      </div>
    </>
  )
}

export function ContractDetail({ admin = false }: { admin?: boolean }) {
  const { id } = useParams()
  const { data: c, setData, loading, error, reload } = useLoad(
    () => api.get<Contract>(`${admin ? '/api/admin/amc' : '/api/amc'}/${id}`), [id])
  const [price, setPrice] = useState('')
  const [actionError, setActionError] = useState<string | null>(null)

  if (loading) return <Loading />
  if (error || !c) return <ErrorText error={error} />

  const act = async (fn: () => Promise<Contract>) => {
    setActionError(null)
    try { setData(await fn()) } catch (e) { setActionError(errorMessage(e)) }
  }

  return (
    <div className="narrow stack">
      <div className="row between">
        <div>
          <h1>{c.businessName ?? c.customerName}</h1>
          <p className="muted">{c.contractNo}</p>
        </div>
        <Badge status={c.status} />
      </div>

      {c.status === 'QUOTED' && !admin && (
        <div className="callout">
          <div>Pay {formatINR(c.totalAmount)} to activate. All {c.visitsPerYear} visits will be scheduled automatically.</div>
          <PayButton target={{ contractId: c.id }} amount={c.totalAmount} onPaid={reload} />
        </div>
      )}

      <section className="card">
        <dl className="details">
          <dt>Service</dt><dd>{c.serviceName}</dd>
          <dt>Site</dt><dd>{c.address.full}</dd>
          <dt>Property</dt><dd>{pretty(c.propertyType)}{c.areaSqft ? `, ${c.areaSqft} sq ft` : ''}{c.bhk ? `, ${c.bhk} BHK` : ''}</dd>
          <dt>Frequency</dt><dd>{pretty(c.frequency)}, {c.visitsPerYear} visits</dd>
          <dt>Period</dt><dd>{formatDate(c.startDate)} to {formatDate(c.endDate)}</dd>
          <dt>Price</dt><dd>{formatINR(c.contractValue)} + GST {formatINR(c.gstAmount)} = <b>{formatINR(c.totalAmount)}</b></dd>
          {c.gstin && <><dt>GSTIN</dt><dd>{c.gstin}</dd></>}
          {admin && <><dt>Customer</dt><dd>{c.customerName} · {c.customerPhone}</dd></>}
          {c.notes && <><dt>Notes</dt><dd>{c.notes}</dd></>}
        </dl>
      </section>

      {admin && c.status === 'QUOTED' && (
        <section className="card stack">
          <h3>Office actions</h3>
          <div className="row wrap">
            <input type="number" placeholder="Negotiated price before GST" value={price} onChange={(e) => setPrice(e.target.value)} />
            <button className="btn btn-ghost btn-sm" disabled={!price}
              onClick={() => act(() => api.put<Contract>(`/api/admin/amc/${c.id}/price`, { contractValue: Number(price) }))}>Update price</button>
          </div>
          <p className="muted small">Customer paid offline? Record it to activate the contract and schedule visits.</p>
          <div className="row wrap">
            {(['BANK_TRANSFER', 'UPI_DIRECT', 'CASH'] as const).map((m) => (
              <button key={m} className="btn btn-primary btn-sm"
                onClick={() => act(() => api.post<Contract>(`/api/admin/amc/${c.id}/activate`, { mode: m }))}>Paid by {pretty(m)}</button>
            ))}
          </div>
        </section>
      )}

      {c.visits.length > 0 && (
        <section className="card">
          <h3>Visits ({c.completedVisits}/{c.visits.length} done)</h3>
          <table className="table">
            <thead><tr><th>#</th><th>Date</th><th>Slot</th><th>Technician</th><th>Status</th></tr></thead>
            <tbody>
              {c.visits.map((v) => (
                <tr key={v.bookingId}>
                  <td>{v.visitNo}</td>
                  <td><Link to={admin ? `/admin/bookings?focus=${v.bookingId}&from=${v.scheduledDate}` : `/bookings/${v.bookingId}`}>{formatDate(v.scheduledDate)}</Link></td>
                  <td>{slotLabel(v.timeSlot)}</td>
                  <td>{v.technicianName ?? '-'}</td>
                  <td><Badge status={v.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      <div className="row wrap">
        {c.invoiceId && (
          <button className="btn btn-ghost" onClick={() => downloadFile(`/api/invoices/${c.invoiceId}/pdf`, `${c.invoiceNo?.replace(/\//g, '-')}.pdf`)}>
            🧾 Download GST invoice
          </button>
        )}
        {(c.status === 'ACTIVE' || c.status === 'EXPIRED') && (
          <button className="btn btn-ghost" onClick={() => downloadFile(`/api/amc/${c.id}/certificate.pdf`, `amc-certificate-${c.contractNo}.pdf`)}>
            📄 AMC certificate
          </button>
        )}
        {admin && (c.status === 'ACTIVE' || c.status === 'EXPIRED') && (
          <button className="btn btn-ghost" onClick={() => act(() => api.post<Contract>(`/api/admin/amc/${c.id}/renew`))}>Create renewal quote</button>
        )}
        {admin && c.status !== 'CANCELLED' && c.status !== 'EXPIRED' && (
          <button className="btn btn-danger-ghost" onClick={() => confirm('Cancel this contract and its future visits?') &&
            act(() => api.post<Contract>(`/api/admin/amc/${c.id}/cancel`))}>Cancel contract</button>
        )}
      </div>
      <ErrorText error={actionError} />
    </div>
  )
}
