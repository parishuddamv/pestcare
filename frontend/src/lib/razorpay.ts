import { api } from '../api'

export interface OrderResponse {
  orderId: string
  amountPaise: number
  currency: string
  keyId?: string
  mock: boolean
  description: string
  customerName: string
  customerPhone: string
  customerEmail?: string
}

interface RazorpayResponse {
  razorpay_order_id: string
  razorpay_payment_id: string
  razorpay_signature: string
}

declare global {
  interface Window {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    Razorpay?: any
  }
}

function loadCheckout(): Promise<boolean> {
  if (window.Razorpay) return Promise.resolve(true)
  return new Promise((resolve) => {
    const s = document.createElement('script')
    s.src = 'https://checkout.razorpay.com/v1/checkout.js'
    s.onload = () => resolve(true)
    s.onerror = () => resolve(false)
    document.body.appendChild(s)
  })
}

export async function createOrder(target: { bookingId?: number; contractId?: number }) {
  return api.post<OrderResponse>('/api/payments/orders', target)
}

export async function verify(orderId: string, paymentId: string, signature: string) {
  return api.post('/api/payments/verify', { orderId, paymentId, signature })
}

/**
 * Opens Razorpay Checkout (UPI, cards, netbanking, wallets). Resolves true when payment is verified,
 * false if the customer closes the window.
 */
export async function openCheckout(order: OrderResponse, companyName: string): Promise<boolean> {
  if (!(await loadCheckout())) throw new Error('Could not load Razorpay. Check your internet connection.')
  return new Promise((resolve, reject) => {
    const rzp = new window.Razorpay({
      key: order.keyId,
      amount: order.amountPaise,
      currency: order.currency,
      order_id: order.orderId,
      name: companyName,
      description: order.description,
      prefill: { name: order.customerName, contact: '+91' + order.customerPhone, email: order.customerEmail },
      theme: { color: '#0D47A1' },
      handler: async (r: RazorpayResponse) => {
        try {
          await verify(r.razorpay_order_id, r.razorpay_payment_id, r.razorpay_signature)
          resolve(true)
        } catch (e) {
          reject(e)
        }
      },
      modal: { ondismiss: () => resolve(false) },
    })
    rzp.on('payment.failed', () => {
      /* Razorpay shows the failure and lets the customer retry inside the modal */
    })
    rzp.open()
  })
}
