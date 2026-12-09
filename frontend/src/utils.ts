import type { BookingStatus, ContractStatus, PaymentStatus } from './types'

const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 })

export const formatINR = (v: number | undefined | null) => inr.format(Number(v ?? 0))

export function formatDate(iso?: string) {
  if (!iso) return ''
  const d = new Date(iso.length === 10 ? iso + 'T00:00:00' : iso)
  return d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
}

export function formatDateTime(iso?: string) {
  if (!iso) return ''
  return new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
}

export function slotLabel(slot: string) {
  return slot
    .split('-')
    .map((t) => {
      const [h, m] = t.split(':').map(Number)
      const ampm = h >= 12 ? 'PM' : 'AM'
      return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, '0')} ${ampm}`
    })
    .join(' – ')
}

/** Today's date in India as YYYY-MM-DD. */
export function todayIST(offsetDays = 0) {
  const now = new Date(Date.now() + offsetDays * 86_400_000)
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(now)
}

export const pretty = (s?: string) =>
  (s ?? '').toLowerCase().replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())

export const statusTone: Record<BookingStatus | ContractStatus | PaymentStatus, string> = {
  PENDING_PAYMENT: 'warn',
  CONFIRMED: 'info',
  ASSIGNED: 'info',
  IN_PROGRESS: 'accent',
  COMPLETED: 'ok',
  CANCELLED: 'muted',
  QUOTED: 'warn',
  ACTIVE: 'ok',
  EXPIRED: 'muted',
  PENDING: 'warn',
  PAID: 'ok',
  COVERED: 'ok',
  REFUND_PENDING: 'warn',
  REFUNDED: 'muted',
}

export const pestIcon: Record<string, string> = {
  COCKROACH: '🪳',
  TERMITE: '🐜',
  BEDBUG: '🛏️',
  MOSQUITO: '🦟',
  RODENT: '🐀',
  GENERAL: '🛡️',
  DISINFECTION: '🧴',
}

export function errorMessage(e: unknown) {
  return e instanceof Error ? e.message : 'Something went wrong'
}
