import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth'

export function Layout() {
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
        <Link to={role === 'ADMIN' ? '/admin' : role === 'TECHNICIAN' ? '/tech' : '/'} className="brand">
          <span className="brand-mark">🛡️</span> {config?.companyName?.replace(/ Pvt Ltd$/, '') ?? 'PestCare'}
        </Link>
        <nav className="nav">
          {role === 'ADMIN' && (
            <>
              <NavLink to="/admin" end>Dashboard</NavLink>
              <NavLink to="/admin/bookings">Bookings</NavLink>
              <NavLink to="/admin/amc">AMC</NavLink>
              <NavLink to="/admin/technicians">Technicians</NavLink>
              <NavLink to="/admin/customers">Customers</NavLink>
              <NavLink to="/admin/services">Services</NavLink>
              <NavLink to="/admin/invoices">Invoices</NavLink>
            </>
          )}
          {role === 'TECHNICIAN' && <NavLink to="/tech" end>My jobs</NavLink>}
          {role === 'CUSTOMER' && (
            <>
              <NavLink to="/" end>Services</NavLink>
              <NavLink to="/bookings">My bookings</NavLink>
              <NavLink to="/amc">Annual contracts</NavLink>
              <NavLink to="/profile">Profile</NavLink>
            </>
          )}
          {!user && (
            <>
              <NavLink to="/" end>Services</NavLink>
              <NavLink to="/business">For businesses</NavLink>
              <NavLink to="/login">Login</NavLink>
            </>
          )}
          {user && <button className="link nav-logout" onClick={logout}>Logout</button>}
        </nav>
      </header>
      <main className="container">
        <Outlet />
      </main>
      {role !== 'TECHNICIAN' && role !== 'ADMIN' && (
        <footer className="footer">
          <span>Need help? Call {config?.companyPhone}</span>
          <Link to="/staff">Staff login</Link>
        </footer>
      )}
    </div>
  )
}
