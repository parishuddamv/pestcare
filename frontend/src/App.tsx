import type { ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AuthProvider, isOffice, useAuth } from './auth'
import { Contained, Layout } from './components/Layout'
import { InspectionProvider } from './components/site/Inspection'
import { Loading } from './components/ui'
import { AdminBookings } from './pages/admin/Bookings'
import { AdminBlog, AdminClients, AdminInventory, AdminLiveMap } from './pages/admin/Business'
import { AdminDashboard, AdminNotifications } from './pages/admin/Dashboard'
import { AdminEnquiries } from './pages/admin/Enquiries'
import { AdminExpenses, AdminReports } from './pages/admin/Finance'
import { AdminAmc, AdminCustomers, AdminInvoices, AdminServices, AdminTechnicians } from './pages/admin/Manage'
import { AdminAttendance, AdminPayouts, AdminStaff } from './pages/admin/Team'
import { Login, Profile, StaffLogin } from './pages/customer/Account'
import { ContractDetail, MyContracts } from './pages/customer/Amc'
import { Book } from './pages/customer/Book'
import { BookingDetail, MyBookings } from './pages/customer/Bookings'
import { AmcQuote } from './pages/customer/AmcQuote'
import { ToApp, ToSite } from './components/SmartLink'
import { MODE } from './mode'
import { BusinessPortal } from './pages/customer/Portal'
import { SiteAbout } from './pages/site/About'
import { SiteAmcPlans } from './pages/site/AmcPlans'
import { SiteArticle, SiteBlog } from './pages/site/Blog'
import { SiteContact } from './pages/site/Contact'
import { SiteHome } from './pages/site/Home'
import { SitePrivacy, SiteTerms } from './pages/site/Legal'
import { SiteQuickBook } from './pages/site/QuickBook'
import { SiteServiceDetail } from './pages/site/ServiceDetail'
import { SiteServices } from './pages/site/Services'
import { MyAttendance } from './pages/staff/MyAttendance'
import { TechJob, TechJobs } from './pages/tech/Tech'
import type { Permission, Role } from './types'

function RequireRole({ role, children }: { role: Role; children: ReactNode }) {
  const { user, loading } = useAuth()
  const location = useLocation()
  if (loading) return <Loading />
  if (!user) return <Navigate to={role === 'CUSTOMER' ? '/login' : '/staff'} state={{ from: location }} replace />
  if (user.role !== role) return <Navigate to="/" replace />
  return role === 'CUSTOMER' ? <Contained>{children}</Contained> : <>{children}</>
}

/** Office screens: allowed when the role grants any of the permissions. */
function RequirePerm({ perm, children }: { perm: Permission | Permission[]; children: ReactNode }) {
  const { user, loading } = useAuth()
  if (loading) return <Loading />
  if (!user) return <Navigate to="/staff" replace />
  const perms = Array.isArray(perm) ? perm : [perm]
  if (!perms.some((p) => user.permissions?.includes(p))) return <Navigate to="/" replace />
  return <>{children}</>
}

function HomeRoute() {
  const { user, loading } = useAuth()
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
  <Route key="business" path="/business" element={el(<Navigate to="/amc-plans" replace />)} />,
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
