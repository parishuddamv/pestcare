import type { ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AuthProvider, useAuth } from './auth'
import { Layout } from './components/Layout'
import { Loading } from './components/ui'
import { AdminBookings } from './pages/admin/Bookings'
import { AdminDashboard, AdminNotifications } from './pages/admin/Dashboard'
import { AdminAmc, AdminCustomers, AdminInvoices, AdminServices, AdminTechnicians } from './pages/admin/Manage'
import { Login, Profile, StaffLogin } from './pages/customer/Account'
import { Business, ContractDetail, MyContracts } from './pages/customer/Amc'
import { Book } from './pages/customer/Book'
import { BookingDetail, MyBookings } from './pages/customer/Bookings'
import { Home } from './pages/customer/Home'
import { TechJob, TechJobs } from './pages/tech/Tech'
import type { Role } from './types'

function RequireRole({ role, children }: { role: Role; children: ReactNode }) {
  const { user, loading } = useAuth()
  const location = useLocation()
  if (loading) return <Loading />
  if (!user) return <Navigate to={role === 'CUSTOMER' ? '/login' : '/staff'} state={{ from: location }} replace />
  if (user.role !== role) return <Navigate to="/" replace />
  return <>{children}</>
}

function HomeRoute() {
  const { user, loading } = useAuth()
  if (loading) return <Loading />
  if (user?.role === 'ADMIN') return <Navigate to="/admin" replace />
  if (user?.role === 'TECHNICIAN') return <Navigate to="/tech" replace />
  return <Home />
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<HomeRoute />} />
            <Route path="/book/:serviceId" element={<Book />} />
            <Route path="/business" element={<Business />} />
            <Route path="/login" element={<Login />} />
            <Route path="/staff" element={<StaffLogin />} />

            <Route path="/bookings" element={<RequireRole role="CUSTOMER"><MyBookings /></RequireRole>} />
            <Route path="/bookings/:id" element={<RequireRole role="CUSTOMER"><BookingDetail /></RequireRole>} />
            <Route path="/amc" element={<RequireRole role="CUSTOMER"><MyContracts /></RequireRole>} />
            <Route path="/amc/:id" element={<RequireRole role="CUSTOMER"><ContractDetail /></RequireRole>} />
            <Route path="/profile" element={<RequireRole role="CUSTOMER"><Profile /></RequireRole>} />

            <Route path="/admin" element={<RequireRole role="ADMIN"><AdminDashboard /></RequireRole>} />
            <Route path="/admin/bookings" element={<RequireRole role="ADMIN"><AdminBookings /></RequireRole>} />
            <Route path="/admin/amc" element={<RequireRole role="ADMIN"><AdminAmc /></RequireRole>} />
            <Route path="/admin/amc/:id" element={<RequireRole role="ADMIN"><ContractDetail admin /></RequireRole>} />
            <Route path="/admin/technicians" element={<RequireRole role="ADMIN"><AdminTechnicians /></RequireRole>} />
            <Route path="/admin/customers" element={<RequireRole role="ADMIN"><AdminCustomers /></RequireRole>} />
            <Route path="/admin/services" element={<RequireRole role="ADMIN"><AdminServices /></RequireRole>} />
            <Route path="/admin/invoices" element={<RequireRole role="ADMIN"><AdminInvoices /></RequireRole>} />
            <Route path="/admin/notifications" element={<RequireRole role="ADMIN"><AdminNotifications /></RequireRole>} />

            <Route path="/tech" element={<RequireRole role="TECHNICIAN"><TechJobs /></RequireRole>} />
            <Route path="/tech/jobs/:id" element={<RequireRole role="TECHNICIAN"><TechJob /></RequireRole>} />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}
