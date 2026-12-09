import { useAuth } from '../../auth'

/*
 * Starter legal pages. Have them reviewed by a lawyer before launch; they are written for the
 * Digital Personal Data Protection Act, 2023 and the data this app actually collects.
 */

export function SitePrivacy() {
  const { config } = useAuth()
  const name = config?.companyName ?? 'We'
  return (
    <div className="site-section article prose">
      <h1>Privacy Policy</h1>
      <p className="muted">Draft for review. Last updated: {new Date().toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</p>
      <h2>What we collect</h2>
      <ul>
        <li>Your name, mobile number and email, to create your account and contact you about bookings.</li>
        <li>Service addresses and, if you allow it, the location pin, so technicians can reach you.</li>
        <li>Booking, payment and invoice records, which we must keep for tax purposes.</li>
        <li>Photos taken by technicians during a service and your signature on completion.</li>
        <li>For staff: attendance, check-in location and, while on shift, live location for job tracking.</li>
      </ul>
      <h2>How we use it</h2>
      <p>Only to provide and improve our pest control services, send booking updates by WhatsApp or SMS, issue GST invoices
        and meet legal obligations. We do not sell your data.</p>
      <h2>Who we share it with</h2>
      <p>Payment processing (Razorpay), messaging (WhatsApp / SMS providers) and cloud hosting (Google Cloud, India region).
        Reviews of 4 stars and above may be shown on our website with your first name, last initial and area.</p>
      <h2>Your rights</h2>
      <p>You can ask us to access, correct or delete your personal data, or withdraw consent, by writing to {config?.companyEmail}.
        We keep invoices for the period required by GST law even if you close your account.</p>
      <h2>Contact</h2>
      <p>{name}, {config?.companyPhone}, {config?.companyEmail}.</p>
    </div>
  )
}

export function SiteTerms() {
  const { config } = useAuth()
  return (
    <div className="site-section article prose">
      <h1>Terms &amp; Conditions</h1>
      <p className="muted">Draft for review.</p>
      <h2>Bookings</h2>
      <p>Prices shown are before GST and depend on property size. The final price is confirmed before you pay. Online bookings are
        confirmed after payment; pay-after-service bookings are confirmed immediately.</p>
      <h2>Rescheduling and cancellation</h2>
      <p>You can reschedule or cancel from your bookings page until the technician starts the job. Refunds for online payments are
        processed to the original payment method.</p>
      <h2>Warranty</h2>
      <p>Each service carries the warranty period shown on its page. If pests return within that period, we re-treat free of charge,
        provided the advised precautions were followed.</p>
      <h2>Safety</h2>
      <p>We use government-approved products applied by trained staff. Please follow the technician's advice about keeping
        children, pets and food away from treated areas for the recommended time.</p>
      <h2>Annual contracts</h2>
      <p>AMC visits are scheduled when the contract is paid. Missed visits can be rescheduled within the contract period.</p>
      <h2>Contact</h2>
      <p>{config?.companyName}, {config?.companyPhone}, {config?.companyEmail}.</p>
    </div>
  )
}
