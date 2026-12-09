export type Role = 'CUSTOMER' | 'ADMIN' | 'MANAGER' | 'DISPATCHER' | 'ACCOUNTANT' | 'TECHNICIAN'
export type Permission = 'DASHBOARD' | 'DISPATCH' | 'AMC' | 'CATALOG' | 'FINANCE' | 'INVENTORY' | 'LEAVES' | 'STAFF' | 'SELF'

export interface User {
  id: number
  name: string
  phone: string
  email?: string
  role: Role
  businessName?: string
  gstin?: string
  active: boolean
  permissions: Permission[]
  businessAccountId?: number
  businessOwner: boolean
}

export interface Address {
  id: number
  label?: string
  line1: string
  line2?: string
  city: string
  state: string
  pincode: string
  lat?: number
  lng?: number
  full: string
  siteName?: string
  businessAccountId?: number
}

export type AddressInput = Omit<Address, 'id' | 'full'>

export type Category = 'RESIDENTIAL' | 'COMMERCIAL' | 'BOTH'
export type PricingUnit = 'FLAT' | 'PER_BHK' | 'PER_SQFT'

export interface ServiceItem {
  id: number
  code: string
  name: string
  description?: string
  pestType: string
  category: Category
  pricingUnit: PricingUnit
  basePrice: number
  unitPrice: number
  gstRate: number
  durationMinutes: number
  warrantyDays: number
  chemicals?: string
  active: boolean
  slug: string
  tagline?: string
  signs?: string
  inclusions?: string
  imageUrl?: string
  processSteps?: string
  highlights?: string
  tips?: string
}

export interface Quote {
  subtotal: number
  gstRate: number
  gstAmount: number
  total: number
}

export type BookingStatus = 'PENDING_PAYMENT' | 'CONFIRMED' | 'ASSIGNED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED'
export type PaymentStatus = 'PENDING' | 'PAID' | 'COVERED' | 'REFUND_PENDING' | 'REFUNDED'
export type PaymentMode = 'ONLINE' | 'CASH' | 'UPI_DIRECT' | 'BANK_TRANSFER' | 'CONTRACT'

export interface Booking {
  id: number
  bookingNo: string
  serviceId: number
  serviceName: string
  pestType: string
  warrantyDays: number
  durationMinutes: number
  customerId: number
  customerName: string
  customerPhone: string
  address: Address
  technicianId?: number
  technicianName?: string
  technicianPhone?: string
  contractId?: number
  contractNo?: string
  visitNo?: number
  propertyType: string
  bhk?: number
  areaSqft?: number
  scheduledDate: string
  timeSlot: string
  status: BookingStatus
  paymentStatus: PaymentStatus
  paymentMode?: PaymentMode
  subtotal: number
  gstAmount: number
  totalAmount: number
  customerNotes?: string
  chemicalsUsed?: string
  technicianRemarks?: string
  hasSignature: boolean
  photos: { id: number; kind: 'BEFORE' | 'AFTER' }[]
  rating?: number
  feedback?: string
  startedAt?: string
  completedAt?: string
  createdAt: string
  invoiceId?: number
  invoiceNo?: string
  onTheWayAt?: string
  siteName?: string
}

export type Frequency = 'MONTHLY' | 'BIMONTHLY' | 'QUARTERLY' | 'HALF_YEARLY'
export type ContractStatus = 'QUOTED' | 'ACTIVE' | 'EXPIRED' | 'CANCELLED'

export interface Contract {
  id: number
  contractNo: string
  customerId: number
  customerName: string
  customerPhone: string
  businessName?: string
  gstin?: string
  address: Address
  serviceId: number
  serviceName: string
  propertyType: string
  bhk?: number
  areaSqft?: number
  frequency: Frequency
  visitsPerYear: number
  startDate: string
  endDate: string
  contractValue: number
  gstAmount: number
  totalAmount: number
  status: ContractStatus
  paymentStatus: PaymentStatus
  notes?: string
  createdAt: string
  invoiceId?: number
  invoiceNo?: string
  completedVisits: number
  visits: {
    bookingId: number
    bookingNo: string
    visitNo: number
    scheduledDate: string
    timeSlot: string
    status: BookingStatus
    technicianName?: string
  }[]
}

export interface Technician {
  userId: number
  name: string
  phone: string
  active: boolean
  available: boolean
  skills?: string
  baseArea?: string
  baseLat?: number
  baseLng?: number
  licenseNo?: string
}

export interface TechnicianSuggestion {
  technicianId: number
  name: string
  phone: string
  distanceKm?: number
  jobsThatDay: number
  slotConflict: boolean
  skillMatch: boolean
}

export interface Invoice {
  id: number
  invoiceNo: string
  customerName: string
  customerGstin?: string
  placeOfSupply: string
  description: string
  taxableAmount: number
  cgst: number
  sgst: number
  igst: number
  totalAmount: number
  invoiceDate: string
}

export interface AppConfig {
  companyName: string
  companyPhone: string
  companyEmail: string
  whatsapp: string
  hours: string
  region: string
  cities: string[]
  certifications: string[]
  social: { facebook?: string; instagram?: string; youtube?: string }
  razorpayKeyId?: string
  paymentsMock: boolean
  devMode: boolean
  timeSlots: string[]
  propertyTypes: { value: string; commercial: boolean }[]
  frequencies: { value: Frequency; visitsPerYear: number }[]
  states: string[]
}

export interface PublicReview {
  name: string
  city: string
  rating: number
  text: string
  service: string
  date?: string
}

export interface ReviewSummary {
  averageRating: number
  reviewCount: number
  homesServed: number
  reviews: PublicReview[]
}

export type EnquiryStatus = 'NEW' | 'CONTACTED' | 'CONVERTED' | 'CLOSED'

export interface Enquiry {
  id: number
  reference: string
  name: string
  phone: string
  city?: string
  pestType?: string
  message?: string
  source: 'CONTACT' | 'INSPECTION'
  preferredDate?: string
  status: EnquiryStatus
  adminNotes?: string
  createdAt: string
}

export interface BlogSummary {
  id: number
  slug: string
  title: string
  excerpt?: string
  category: BlogCategory
  coverImageUrl?: string
  readMinutes: number
  publishedAt?: string
}

export type BlogCategory = 'COCKROACH' | 'MOSQUITO' | 'TERMITE' | 'RODENT' | 'GENERAL' | 'MONSOON'

export interface BlogPost extends BlogSummary {
  content: string
  status: 'DRAFT' | 'PUBLISHED'
  updatedAt: string
}

export interface StockLine {
  itemId: number
  name: string
  unit: string
  quantity: number
}
