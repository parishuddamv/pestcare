import { lazy, type ReactNode } from 'react'
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { Lock } from 'lucide-react'
import { AuthProvider, isOffice, useAuth } from './auth'
import { Contained, Layout } from './components/Layout'
import { InspectionProvider } from './components/site/Inspection'
import { Loading } from './components/ui'
import { ToApp, ToSite } from './components/SmartLink'
import { MODE } from './mode'
import { SiteHome } from './pages/site/Home'
import type { Permission, Role } from './types'
import { getToken } from './api'

// Every page except the home page loads on demand, so the website never downloads staff screens.
const SiteCommercial = lazy(() => import('./pages/site/Commercial').then((m) => ({ default: m.SiteCommercial })))
const SiteResidential = lazy(() => import('./pages/site/Residential').then((m) => ({ default: m.SiteResidential })))
const AdminBookings = lazy(() => import('./pages/admin/Bookings').then((m) => ({ default: m.AdminBookings })))
const AdminBlog = lazy(() => import('./pages/admin/Business').then((m) => ({ default: m.AdminBlog })))
const AdminClients = lazy(() => import('./pages/admin/Business').then((m) => ({ default: m.AdminClients })))
const AdminInventory = lazy(() => import('./pages/admin/Business').then((m) => ({ default: m.AdminInventory })))
const AdminLiveMap = lazy(() => import('./pages/admin/Business').then((m) => ({ default: m.AdminLiveMap })))
const AdminDashboard = lazy(() => import('./pages/admin/Dashboard').then((m) => ({ default: m.AdminDashboard })))
const AdminNotifications = lazy(() => import('./pages/admin/Dashboard').then((m) => ({ default: m.AdminNotifications })))
const AdminEnquiries = lazy(() => import('./pages/admin/Enquiries').then((m) => ({ default: m.AdminEnquiries })))
const AdminExpenses = lazy(() => import('./pages/admin/Finance').then((m) => ({ default: m.AdminExpenses })))
const AdminReports = lazy(() => import('./pages/admin/Finance').then((m) => ({ default: m.AdminReports })))
const AdminAmc = lazy(() => import('./pages/admin/Manage').then((m) => ({ default: m.AdminAmc })))
const AdminCustomers = lazy(() => import('./pages/admin/Manage').then((m) => ({ default: m.AdminCustomers })))
const AdminInvoices = lazy(() => import('./pages/admin/Manage').then((m) => ({ default: m.AdminInvoices })))
const AdminServices = lazy(() => import('./pages/admin/Manage').then((m) => ({ default: m.AdminServices })))
const AdminTechnicians = lazy(() => import('./pages/admin/Manage').then((m) => ({ default: m.AdminTechnicians })))
const AdminAttendance = lazy(() => import('./pages/admin/Team').then((m) => ({ default: m.AdminAttendance })))
const AdminPayouts = lazy(() => import('./pages/admin/Team').then((m) => ({ default: m.AdminPayouts })))
const AdminStaff = lazy(() => import('./pages/admin/Team').then((m) => ({ default: m.AdminStaff })))
const Login = lazy(() => import('./pages/customer/Account').then((m) => ({ default: m.Login })))
const Profile = lazy(() => import('./pages/customer/Account').then((m) => ({ default: m.Profile })))
const StaffLogin = lazy(() => import('./pages/customer/Account').then((m) => ({ default: m.StaffLogin })))
const ContractDetail = lazy(() => import('./pages/customer/Amc').then((m) => ({ default: m.ContractDetail })))
const MyContracts = lazy(() => import('./pages/customer/Amc').then((m) => ({ default: m.MyContracts })))
const Book = lazy(() => import('./pages/customer/Book').then((m) => ({ default: m.Book })))
const BookingDetail = lazy(() => import('./pages/customer/Bookings').then((m) => ({ default: m.BookingDetail })))
const MyBookings = lazy(() => import('./pages/customer/Bookings').then((m) => ({ default: m.MyBookings })))
const AmcQuote = lazy(() => import('./pages/customer/AmcQuote').then((m) => ({ default: m.AmcQuote })))
const BusinessPortal = lazy(() => import('./pages/customer/Portal').then((m) => ({ default: m.BusinessPortal })))
const SiteAbout = lazy(() => import('./pages/site/About').then((m) => ({ default: m.SiteAbout })))
const SiteAmcPlans = lazy(() => import('./pages/site/AmcPlans').then((m) => ({ default: m.SiteAmcPlans })))
const SiteArticle = lazy(() => import('./pages/site/Blog').then((m) => ({ default: m.SiteArticle })))
const SiteBlog = lazy(() => import('./pages/site/Blog').then((m) => ({ default: m.SiteBlog })))
const SiteContact = lazy(() => import('./pages/site/Contact').then((m) => ({ default: m.SiteContact })))
const SitePrivacy = lazy(() => import('./pages/site/Legal').then((m) => ({ default: m.SitePrivacy })))
const SiteTerms = lazy(() => import('./pages/site/Legal').then((m) => ({ default: m.SiteTerms })))
const SiteQuickBook = lazy(() => import('./pages/site/QuickBook').then((m) => ({ default: m.SiteQuickBook })))
const SiteServiceDetail = lazy(() => import('./pages/site/ServiceDetail').then((m) => ({ default: m.SiteServiceDetail })))
const SiteServices = lazy(() => import('./pages/site/Services').then((m) => ({ default: m.SiteServices })))
const MyAttendance = lazy(() => import('./pages/staff/MyAttendance').then((m) => ({ default: m.MyAttendance })))
const TechJob = lazy(() => import('./pages/tech/Tech').then((m) => ({ default: m.TechJob })))
const TechJobs = lazy(() => import('./pages/tech/Tech').then((m) => ({ default: m.TechJobs })))

function RequireRole({ role, children }: { role: Role; children: ReactNode }) {
  const { user, loading } = useAuth()
  const location = useLocation()
  if (loading) return <Loading />
  if (!user) return <Navigate to={role === 'CUSTOMER' ? '/login' : '/staff'} state={{ from: location }} replace />
  if (user.role !== role) return <NoAccess need={role === 'CUSTOMER' ? 'a customer account' : role === 'TECHNICIAN' ? 'a technician account' : undefined} />
  return role === 'CUSTOMER' ? <Contained>{children}</Contained> : <>{children}</>
}

/** Office screens: allowed when the role grants any of the permissions. */
function RequirePerm({ perm, children }: { perm: Permission | Permission[]; children: ReactNode }) {
  const { user, loading } = useAuth()
  if (loading) return <Loading />
  if (!user) return <Navigate to="/staff" replace />
  const perms = Array.isArray(perm) ? perm : [perm]
  if (!perms.some((p) => user.permissions?.includes(p))) return <NoAccess />
  return <>{children}</>
}

const ROLE_NAMES: Record<Role, string> = {
  CUSTOMER: 'Customer', ADMIN: 'Admin', MANAGER: 'Manager', DISPATCHER: 'Dispatcher', ACCOUNTANT: 'Accountant', TECHNICIAN: 'Technician',
}

/** Shown when a signed-in user opens a page their role does not allow. */
function NoAccess({ need }: { need?: string }) {
  const { user, signOut } = useAuth()
  return (
    <Contained>
      <div className="no-access" role="alert">
        <span className="no-access-icon"><Lock size={28} /></span>
        <h1>You don&apos;t have access to this page</h1>
        <p>You&apos;re signed in as <b>{user?.name}</b> ({user ? ROLE_NAMES[user.role] : ''}).
          {need ? ` This page needs ${need}.`
            : user?.role === 'CUSTOMER' ? ' This page is for PestCare staff.'
            : ' Your role does not include this section. Ask your admin if you need it.'}</p>
        <div className="row wrap" style={{ justifyContent: 'center' }}>
          <Link to="/" className="btn btn-primary">Go to my home</Link>
          <button className="btn btn-outline" onClick={signOut}>Sign out</button>
        </div>
      </div>
    </Contained>
  )
}

function HomeRoute() {
  const { user, loading } = useAuth()
  // No saved login: nobody to redirect, so show the website straight away (no spinner, no layout jump).
  if (loading && MODE !== 'app' && !getToken()) return <SiteHome />
  if (loading) return <Loading />
  if (user && isOffice(user.role)) return <Navigate to={user.permissions.includes('DASHBOARD') ? '/admin' : '/me'} replace />
  if (user?.role === 'TECHNICIAN') return <Navigate to="/tech" replace />
  if (MODE === 'app') return <Navigate to={user ? (user.businessAccountId ? '/portal' : '/bookings') : '/login'} replace />
  return <SiteHome />
}

/** Public website pages (www). In the app build they redirect to the website. */
const siteRoutes = (el: (page: ReactNode) => ReactNode) => [
  <Route key="services" path="/services" element={el(<SiteServices />)} />,
  <Route key="service" path="/services/:slug" element={el(<SiteServiceDetail />)} />,
  <Route key="about" path="/about" element={el(<SiteAbout />)} />,
  <Route key="contact" path="/contact" element={el(<SiteContact />)} />,
  <Route key="book-now" path="/book-now" element={el(<SiteQuickBook />)} />,
  <Route key="amc-plans" path="/amc-plans" element={el(<SiteAmcPlans />)} />,
  <Route key="business" path="/business" element={el(<Navigate to="/commercial-pest-control" replace />)} />,
  <Route key="commercial" path="/commercial-pest-control" element={el(<SiteCommercial />)} />,
  <Route key="residential" path="/residential-pest-control" element={el(<SiteResidential />)} />,
  <Route key="tips" path="/tips" element={el(<SiteBlog />)} />,
  <Route key="tip" path="/tips/:slug" element={el(<SiteArticle />)} />,
  <Route key="privacy" path="/privacy" element={el(<SitePrivacy />)} />,
  <Route key="terms" path="/terms" element={el(<SiteTerms />)} />,
]

const office = (perm: Permission | Permission[], el: ReactNode) => <RequirePerm perm={perm}>{el}</RequirePerm>

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <InspectionProvider>
          <Routes>
            <Route element={<Layout />}>
              <Route path="/" element={<HomeRoute />} />
              {siteRoutes((page) => (MODE === 'app' ? <ToSite /> : page))}
              {MODE === 'site' ? (
                // Public website build: every app URL goes to the app subdomain
                <Route path="*" element={<ToApp />} />
              ) : (
              <>
              {/* app portal: login and signed-in application */}
              <Route path="/book/:serviceId" element={<Contained><Book /></Contained>} />
              <Route path="/amc-quote" element={<Contained><AmcQuote /></Contained>} />
              <Route path="/login" element={<Contained><Login /></Contained>} />
              <Route path="/staff" element={<Contained><StaffLogin /></Contained>} />

              {/* customers */}
              <Route path="/bookings" element={<RequireRole role="CUSTOMER"><MyBookings /></RequireRole>} />
              <Route path="/bookings/:id" element={<RequireRole role="CUSTOMER"><BookingDetail /></RequireRole>} />
              <Route path="/amc" element={<RequireRole role="CUSTOMER"><MyContracts /></RequireRole>} />
              <Route path="/amc/:id" element={<RequireRole role="CUSTOMER"><ContractDetail /></RequireRole>} />
              <Route path="/portal" element={<RequireRole role="CUSTOMER"><BusinessPortal /></RequireRole>} />
              <Route path="/profile" element={<RequireRole role="CUSTOMER"><Profile /></RequireRole>} />

              {/* office */}
              <Route path="/admin" element={office('DASHBOARD', <AdminDashboard />)} />
              <Route path="/admin/bookings" element={office('DISPATCH', <AdminBookings />)} />
              <Route path="/admin/enquiries" element={office('DISPATCH', <AdminEnquiries />)} />
              <Route path="/admin/live" element={office('DISPATCH', <AdminLiveMap />)} />
              <Route path="/admin/customers" element={office('DISPATCH', <AdminCustomers />)} />
              <Route path="/admin/amc" element={office('AMC', <AdminAmc />)} />
              <Route path="/admin/amc/:id" element={office('AMC', <ContractDetail admin />)} />
              <Route path="/admin/clients" element={office('AMC', <AdminClients />)} />
              <Route path="/admin/inventory" element={office('INVENTORY', <AdminInventory />)} />
              <Route path="/admin/services" element={office('CATALOG', <AdminServices />)} />
              <Route path="/admin/blog" element={office('CATALOG', <AdminBlog />)} />
              <Route path="/admin/reports" element={office('FINANCE', <AdminReports />)} />
              <Route path="/admin/expenses" element={office('FINANCE', <AdminExpenses />)} />
              <Route path="/admin/invoices" element={office('FINANCE', <AdminInvoices />)} />
              <Route path="/admin/payouts" element={office('FINANCE', <AdminPayouts />)} />
              <Route path="/admin/technicians" element={office('STAFF', <AdminTechnicians />)} />
              <Route path="/admin/attendance" element={office(['DISPATCH', 'LEAVES', 'STAFF'], <AdminAttendance />)} />
              <Route path="/admin/staff" element={office('STAFF', <AdminStaff />)} />
              <Route path="/admin/notifications" element={office('DASHBOARD', <AdminNotifications />)} />
              <Route path="/me" element={office('SELF', <MyAttendance />)} />

              {/* technicians */}
              <Route path="/tech" element={<RequireRole role="TECHNICIAN"><TechJobs /></RequireRole>} />
              <Route path="/tech/jobs/:id" element={<RequireRole role="TECHNICIAN"><TechJob /></RequireRole>} />
              <Route path="/tech/me" element={<RequireRole role="TECHNICIAN"><MyAttendance /></RequireRole>} />

              <Route path="*" element={<Navigate to="/" replace />} />
              </>
              )}
            </Route>
          </Routes>
        </InspectionProvider>
      </BrowserRouter>
    </AuthProvider>
  )
}
