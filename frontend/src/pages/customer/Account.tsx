import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { api } from '../../api'
import { useAuth } from '../../auth'
import { OtpLogin } from '../../components/OtpLogin'
import { ErrorText, useLoad } from '../../components/ui'
import type { Address, User } from '../../types'
import { errorMessage } from '../../utils'

export function Login() {
  const { user } = useAuth()
  const navigate = useNavigate()
  if (user) return <Navigate to={home(user)} replace />
  return (
    <div className="auth-box card">
      <h1>Log in or sign up</h1>
      <OtpLogin onDone={(u) => navigate(home(u))} />
    </div>
  )
}

export function StaffLogin() {
  const { user, signIn } = useAuth()
  const navigate = useNavigate()
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  if (user) return <Navigate to={home(user)} replace />

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      const res = await api.post<{ token: string; user: User }>('/api/auth/login', { phone, password })
      signIn(res.token, res.user)
      navigate(home(res.user))
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <form className="auth-box card stack" onSubmit={submit}>
      <h1>Staff login</h1>
      <label>Mobile number<input inputMode="numeric" value={phone} onChange={(e) => setPhone(e.target.value)} required /></label>
      <label>Password<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required /></label>
      <ErrorText error={error} />
      <button className="btn btn-primary">Log in</button>
    </form>
  )
}

export function home(u: User) {
  if (u.role === 'TECHNICIAN') return '/tech'
  if (u.role === 'CUSTOMER') return u.businessAccountId ? '/portal' : '/bookings'
  return u.permissions.includes('DASHBOARD') ? '/admin' : '/me'
}

export function Profile() {
  const { user, refreshUser } = useAuth()
  const [form, setForm] = useState({
    name: user?.name ?? '', email: user?.email ?? '', businessName: user?.businessName ?? '', gstin: user?.gstin ?? '',
  })
  const [msg, setMsg] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const { data: addresses } = useLoad(() => api.get<Address[]>('/api/addresses'))

  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    try {
      await api.put('/api/auth/me', { ...form, gstin: form.gstin.toUpperCase() })
      await refreshUser()
      setMsg('Saved')
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value })

  return (
    <div className="narrow stack">
      <h1>Profile</h1>
      <form className="card stack" onSubmit={save}>
        <p className="muted">Mobile: +91 {user?.phone}</p>
        <div className="grid-2">
          <label>Name<input value={form.name} onChange={set('name')} required /></label>
          <label>Email (for invoices)<input type="email" value={form.email} onChange={set('email')} /></label>
          <label>Business name<input value={form.businessName} onChange={set('businessName')} /></label>
          <label>GSTIN<input value={form.gstin} onChange={set('gstin')} maxLength={15} /></label>
        </div>
        <ErrorText error={error} />
        {msg && <p className="ok">{msg}</p>}
        <button className="btn btn-primary">Save</button>
      </form>
      <section className="card">
        <h3>Saved addresses</h3>
        {addresses?.length === 0 && <p className="muted">None yet. You can add one while booking.</p>}
        <ul className="plain">{addresses?.map((a) => <li key={a.id}>{a.label && <b>{a.label}: </b>}{a.full}</li>)}</ul>
      </section>
    </div>
  )
}
