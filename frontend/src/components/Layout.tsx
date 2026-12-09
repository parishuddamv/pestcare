import { useEffect } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth'
import { SiteFooter, SiteHeader } from './site/SiteChrome'

/** Scrolls to #anchors (e.g. /#process) after navigation, otherwise to the top of the new page. */
function ScrollManager() {
  const { pathname, hash } = useLocation()
  useEffect(() => {
    if (hash) {
      const t = setTimeout(() => document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 120)
      return () => clearTimeout(t)
    }
    window.scrollTo(0, 0)
  }, [pathname, hash])
  return null
}

export function Layout() {
  const { user } = useAuth()
  const staff = user?.role === 'ADMIN' || user?.role === 'TECHNICIAN'
  return (
    <>
      <ScrollManager />
      {staff ? <StaffLayout /> : (
        <div className="app site">
          <SiteHeader />
          <main className="site-main"><Outlet /></main>
          <SiteFooter />
        </div>
      )}
    </>
  )
}

/** Admin and technician screens keep the compact app bar. */
function StaffLayout() {
  const { user, signOut, config } = useAuth()
  const navigate = useNavigate()
  const role = user?.role

  const logout = () => {
    signOut()
    navigate('/')
  }

  return (
    <div className="app">
      <header className="topbar">
        <Link to={role === 'ADMIN' ? '/admin' : '/tech'} className="brand">
          <span className="brand-mark">🛡️</span> {config?.companyName?.replace(/ Pvt Ltd$/, '') ?? 'PestCare'}
        </Link>
        <nav className="nav">
          {role === 'ADMIN' && (
            <>
              <NavLink to="/admin" end>Dashboard</NavLink>
              <NavLink to="/admin/bookings">Bookings</NavLink>
              <NavLink to="/admin/enquiries">Enquiries</NavLink>
              <NavLink to="/admin/amc">AMC</NavLink>
              <NavLink to="/admin/technicians">Technicians</NavLink>
              <NavLink to="/admin/customers">Customers</NavLink>
              <NavLink to="/admin/services">Services</NavLink>
              <NavLink to="/admin/invoices">Invoices</NavLink>
            </>
          )}
          {role === 'TECHNICIAN' && <NavLink to="/tech" end>My jobs</NavLink>}
          <button className="link nav-logout" onClick={logout}>Logout</button>
        </nav>
      </header>
      <main className="container">
        <Outlet />
      </main>
    </div>
  )
}

/** Wraps app-style pages (booking, account) in the standard content width on the public site. */
export function Contained({ children }: { children: React.ReactNode }) {
  return <div className="container">{children}</div>
}
