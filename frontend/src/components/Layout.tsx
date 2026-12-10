import { Suspense, useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  BarChart3, BookOpen, Boxes, Briefcase, CalendarCheck, CalendarDays, ClipboardList, FileText, Inbox, LayoutDashboard,
  LogOut, Map, Menu, ReceiptIndianRupee, ShieldCheck, Tag, UserCog, Users, Wallet, Wrench, X,
} from 'lucide-react'
import { useAuth, useCan } from '../auth'
import type { Permission } from '../types'
import { MODE, isSitePath } from '../mode'
import { AppFooter, AppHeader, MobileActionBar, SiteFooter, SiteHeader } from './site/SiteChrome'
import { useReveal } from './site/useReveal'
import { SkeletonPage } from './site/bits'
import { Loading } from './ui'

/** Scrolls to #anchors (e.g. /#process) after navigation, otherwise to the top of the new page. */
function ScrollManager() {
  const { pathname, hash } = useLocation()
  useEffect(() => {
    if (hash) {
      const t = setTimeout(() => document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 150)
      return () => clearTimeout(t)
    }
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior }) // no smooth scroll on page change
  }, [pathname, hash])
  return null
}

export function Layout() {
  const { user } = useAuth()
  const { pathname } = useLocation()
  const staff = user && user.role !== 'CUSTOMER'
  const publicPage = MODE !== 'app' && isSitePath(pathname)
  useReveal(publicPage ? '.site .site-main' : '', pathname)
  let chrome
  if (publicPage) {
    // Public website: marketing header/footer, never login links
    chrome = (
      <div className={`app site ${pathname === '/' ? 'theme-coral' : ''}`}>
        <SiteHeader />
        <main className="site-main"><Suspense fallback={<SkeletonPage />}><Outlet /></Suspense></main>
        <SiteFooter />
        <MobileActionBar />
      </div>
    )
  } else if (staff) {
    chrome = user.role === 'TECHNICIAN' ? <TechLayout /> : <OfficeLayout />
  } else {
    // App portal: login pages and customer account pages
    chrome = (
      <div className="app site app-portal">
        <AppHeader />
        <main className="site-main"><Suspense fallback={<SkeletonPage />}><Outlet /></Suspense></main>
        <AppFooter />
      </div>
    )
  }
  return (
    <>
      <ScrollManager />
      {chrome}
    </>
  )
}

interface NavItem { to: string; label: string; icon: React.ReactNode; perm: Permission | Permission[]; end?: boolean }

const NAV: { group: string; items: NavItem[] }[] = [
  { group: 'Operations', items: [
    { to: '/admin', label: 'Dashboard', icon: <LayoutDashboard size={18} />, perm: 'DASHBOARD', end: true },
    { to: '/admin/bookings', label: 'Bookings', icon: <ClipboardList size={18} />, perm: 'DISPATCH' },
    { to: '/admin/enquiries', label: 'Enquiries', icon: <Inbox size={18} />, perm: 'DISPATCH' },
    { to: '/admin/live', label: 'Live map', icon: <Map size={18} />, perm: 'DISPATCH' },
    { to: '/admin/customers', label: 'Customers', icon: <Users size={18} />, perm: 'DISPATCH' },
  ] },
  { group: 'Business', items: [
    { to: '/admin/amc', label: 'AMC contracts', icon: <ShieldCheck size={18} />, perm: 'AMC' },
    { to: '/admin/clients', label: 'Business clients', icon: <Briefcase size={18} />, perm: 'AMC' },
    { to: '/admin/inventory', label: 'Inventory', icon: <Boxes size={18} />, perm: 'INVENTORY' },
    { to: '/admin/services', label: 'Services & prices', icon: <Tag size={18} />, perm: 'CATALOG' },
    { to: '/admin/blog', label: 'Pest tips blog', icon: <BookOpen size={18} />, perm: 'CATALOG' },
  ] },
  { group: 'Finance', items: [
    { to: '/admin/reports', label: 'Profit & loss', icon: <BarChart3 size={18} />, perm: 'FINANCE' },
    { to: '/admin/expenses', label: 'Expenses', icon: <Wallet size={18} />, perm: 'FINANCE' },
    { to: '/admin/invoices', label: 'GST invoices', icon: <FileText size={18} />, perm: 'FINANCE' },
    { to: '/admin/payouts', label: 'Payouts', icon: <ReceiptIndianRupee size={18} />, perm: 'FINANCE' },
  ] },
  { group: 'Team', items: [
    { to: '/admin/technicians', label: 'Technicians', icon: <Wrench size={18} />, perm: 'STAFF' },
    { to: '/admin/attendance', label: 'Attendance & leave', icon: <CalendarCheck size={18} />, perm: ['DISPATCH', 'LEAVES', 'STAFF'] },
    { to: '/admin/staff', label: 'Staff & roles', icon: <UserCog size={18} />, perm: 'STAFF' },
    { to: '/me', label: 'My attendance', icon: <CalendarDays size={18} />, perm: 'SELF' },
  ] },
]

/** Office screens: sidebar showing only what the signed-in role may use. */
function OfficeLayout() {
  const { user, signOut, config } = useAuth()
  const can = useCan()
  const navigate = useNavigate()
  const location = useLocation()
  const [open, setOpen] = useState(false)
  useEffect(() => setOpen(false), [location.pathname])

  const allowed = (p: Permission | Permission[]) => (Array.isArray(p) ? p.some(can) : can(p))

  return (
    <div className={`office ${open ? 'office-nav-open' : ''}`}>
      <aside className="office-side">
        <Link to="/admin" className="office-brand"><ShieldCheck size={26} /> {config?.companyName?.replace(/ (Services )?Pvt Ltd$/, '') ?? 'PestCare'}</Link>
        <nav>
          {NAV.map((g) => {
            const items = g.items.filter((i) => allowed(i.perm))
            if (items.length === 0) return null
            return (
              <div key={g.group} className="office-group">
                <span>{g.group}</span>
                {items.map((i) => <NavLink key={i.to} to={i.to} end={i.end}>{i.icon} {i.label}</NavLink>)}
              </div>
            )
          })}
        </nav>
        <div className="office-user">
          <b>{user?.name}</b>
          <small>{user?.role?.toLowerCase()}</small>
          <button className="link" onClick={() => { signOut(); navigate('/') }}><LogOut size={15} /> Logout</button>
        </div>
      </aside>
      <div className="office-main">
        <header className="office-top">
          <button className="menu-btn" onClick={() => setOpen(!open)} aria-label="Menu">{open ? <X /> : <Menu />}</button>
          <span className="muted small">Signed in as {user?.name}</span>
        </header>
        <main className="container"><Suspense fallback={<Loading />}><Outlet /></Suspense></main>
      </div>
    </div>
  )
}

function TechLayout() {
  const { signOut, config } = useAuth()
  const navigate = useNavigate()
  return (
    <div className="app">
      <header className="topbar">
        <Link to="/tech" className="brand"><ShieldCheck size={20} /> {config?.companyName?.replace(/ (Services )?Pvt Ltd$/, '') ?? 'PestCare'}</Link>
        <nav className="nav">
          <NavLink to="/tech" end>Jobs</NavLink>
          <NavLink to="/tech/me">Me</NavLink>
          <button className="link nav-logout" onClick={() => { signOut(); navigate('/') }}>Logout</button>
        </nav>
      </header>
      <main className="container"><Suspense fallback={<Loading />}><Outlet /></Suspense></main>
    </div>
  )
}

/** Wraps app-style pages (booking, account) in the standard content width on the public site. */
export function Contained({ children }: { children: React.ReactNode }) {
  return <div className="container">{children}</div>
}
