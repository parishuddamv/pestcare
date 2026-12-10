import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { api, cachedGet, getToken, setToken, setUnauthorizedHandler } from './api'
import type { AppConfig, User } from './types'

interface AuthState {
  user: User | null
  loading: boolean
  config: AppConfig | null
  signIn: (token: string, user: User) => void
  signOut: () => void
  refreshUser: () => Promise<void>
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [config, setConfig] = useState<AppConfig | null>(null)

  const signOut = useCallback(() => {
    setToken(null)
    setUser(null)
  }, [])

  const refreshUser = useCallback(async () => {
    if (!getToken()) return
    setUser(await api.get<User>('/api/auth/me'))
  }, [])

  useEffect(() => {
    setUnauthorizedHandler(signOut)
    cachedGet<AppConfig>('/api/config').then(setConfig).catch(() => setConfig(null))
    if (getToken()) {
      api.get<User>('/api/auth/me')
        .then(setUser)
        .catch(signOut)
        .finally(() => setLoading(false))
    } else {
      setLoading(false)
    }
  }, [signOut])

  const signIn = (token: string, u: User) => {
    setToken(token)
    setUser(u)
  }

  return (
    <AuthContext.Provider value={{ user, loading, config, signIn, signOut, refreshUser }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}

/** True when the signed-in user's role grants the permission. */
export function useCan() {
  const { user } = useAuth()
  return (p: import('./types').Permission) => Boolean(user?.permissions?.includes(p))
}

export const isOffice = (role?: string) => role === 'ADMIN' || role === 'MANAGER' || role === 'DISPATCHER' || role === 'ACCOUNTANT'
