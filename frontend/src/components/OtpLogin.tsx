import { useState } from 'react'
import { api } from '../api'
import { useAuth } from '../auth'
import type { User } from '../types'
import { errorMessage } from '../utils'
import { ErrorText } from './ui'

/** Customer login/sign-up with a mobile OTP. */
export function OtpLogin({ onDone }: { onDone?: (u: User) => void }) {
  const { signIn, config } = useAuth()
  const [phone, setPhone] = useState('')
  const [name, setName] = useState('')
  const [otp, setOtp] = useState('')
  const [step, setStep] = useState<'phone' | 'otp'>('phone')
  const [isNew, setIsNew] = useState(false)
  const [devOtp, setDevOtp] = useState<string>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const requestOtp = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const res = await api.post<{ newUser: boolean; devOtp?: string }>('/api/auth/otp/request', { phone })
      setIsNew(res.newUser)
      setDevOtp(res.devOtp)
      setStep('otp')
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const verify = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const res = await api.post<{ token: string; user: User }>('/api/auth/otp/verify', { phone, otp, name })
      signIn(res.token, res.user)
      onDone?.(res.user)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  if (step === 'phone') {
    return (
      <form onSubmit={requestOtp} className="stack">
        <label>
          Mobile number
          <div className="phone-input">
            <span>+91</span>
            <input inputMode="numeric" autoComplete="tel-national" maxLength={10} value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))} placeholder="98450 12345" required />
          </div>
        </label>
        <ErrorText error={error} />
        <button className="btn btn-primary" disabled={busy || phone.length !== 10}>
          {busy ? 'Sending…' : 'Get OTP'}
        </button>
      </form>
    )
  }

  return (
    <form onSubmit={verify} className="stack">
      <p className="muted">OTP sent to +91 {phone}. <button type="button" className="link" onClick={() => setStep('phone')}>Change</button></p>
      {devOtp && config?.devMode && <p className="hint">Dev mode OTP: <b>{devOtp}</b></p>}
      {isNew && (
        <label>
          Your name
          <input value={name} onChange={(e) => setName(e.target.value)} required autoComplete="name" />
        </label>
      )}
      <label>
        6-digit OTP
        <input inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={otp}
          onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))} required autoFocus />
      </label>
      <ErrorText error={error} />
      <button className="btn btn-primary" disabled={busy || otp.length !== 6}>{busy ? 'Verifying…' : 'Verify & continue'}</button>
    </form>
  )
}
