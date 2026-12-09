import { useState } from 'react'
import { useAuth } from '../auth'
import { createOrder, openCheckout, verify, type OrderResponse } from '../lib/razorpay'
import { errorMessage, formatINR } from '../utils'
import { ErrorText, Modal } from './ui'

/** Pays a booking or AMC contract via Razorpay (UPI, cards, netbanking). Mock mode in development. */
export function PayButton({ target, amount, onPaid, label }: {
  target: { bookingId?: number; contractId?: number }
  amount: number
  onPaid: () => void
  label?: string
}) {
  const { config } = useAuth()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [mockOrder, setMockOrder] = useState<OrderResponse | null>(null)

  const pay = async () => {
    setBusy(true)
    setError(null)
    try {
      const order = await createOrder(target)
      if (order.mock) {
        setMockOrder(order)
        return
      }
      const ok = await openCheckout(order, config?.companyName ?? 'PestCare')
      if (ok) onPaid()
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const completeMock = async () => {
    if (!mockOrder) return
    setBusy(true)
    try {
      await verify(mockOrder.orderId, 'mock_pay_' + Date.now(), 'mock')
      setMockOrder(null)
      onPaid()
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <button className="btn btn-primary" onClick={pay} disabled={busy}>
        {busy ? 'Please wait…' : label ?? `Pay ${formatINR(amount)}`}
      </button>
      <ErrorText error={error} />
      {mockOrder && (
        <Modal title="Test payment" onClose={() => setMockOrder(null)}>
          <p>Razorpay keys are not configured, so this is a simulated payment of <b>{formatINR(amount)}</b>.</p>
          <p className="muted">Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET on the server to take real UPI and card payments.</p>
          <div className="row">
            <button className="btn btn-primary" onClick={completeMock} disabled={busy}>Simulate successful payment</button>
            <button className="btn btn-ghost" onClick={() => setMockOrder(null)}>Cancel</button>
          </div>
        </Modal>
      )}
    </>
  )
}
