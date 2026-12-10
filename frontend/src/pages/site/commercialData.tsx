import type { ReactNode } from 'react'
import {
  Briefcase, Bug, Building, Building2, CalendarCheck, ClipboardCheck, ClipboardList, Droplets, Factory, GraduationCap,
  Hospital, House, Rat, Search, ShieldCheck, ShoppingBag, Utensils, Warehouse,
} from 'lucide-react'

export interface Industry {
  id: string
  title: string
  short: string
  text: string
  points: string[]
  /** Photo name under /images/site/photos/ (without extension). */
  photo: string
  icon: ReactNode
}

/** Industries We Serve: used by the header menu, homepage and the Commercial Pest Control page. */
export const INDUSTRIES: Industry[] = [
  {
    id: 'offices', title: 'Office Pest Control', short: 'Offices & IT parks', photo: 'services/commercial-pest-management', icon: <Briefcase size={20} />,
    text: 'After-hours treatments for offices, co-working spaces and IT parks, with no disruption to your teams.',
    points: ['Pantry and washroom treatment', 'Cable-tray and false-ceiling checks', 'Weekend or night visits'],
  },
  {
    id: 'restaurants-hotels', title: 'Restaurant & Hotel Pest Control', short: 'Restaurants & hotels', photo: 'blog/cockroach', icon: <Utensils size={20} />,
    text: 'Kitchen-safe cockroach and rodent programmes, guest-room bed bug checks and audit-ready service records.',
    points: ['Odourless kitchen gel and bait', 'Room-by-room bed bug inspection', 'FSSAI-ready logbook'],
  },
  {
    id: 'healthcare', title: 'Hospital & Healthcare Pest Control', short: 'Hospitals & clinics', photo: 'services/disinfection-sanitisation', icon: <Hospital size={20} />,
    text: 'Low-odour, patient-safe treatments and disinfection for hospitals, clinics, labs and diagnostic centres.',
    points: ['Zone-wise treatment schedule', 'Low-toxicity products', 'Disinfection on request'],
  },
  {
    id: 'warehouses-industrial', title: 'Warehouse & Industrial Pest Control', short: 'Warehouses & factories', photo: 'services/commercial-termite-treatment', icon: <Warehouse size={20} />,
    text: 'Rodent perimeter programmes, termite protection and stored-product pest control for warehouses and plants.',
    points: ['Numbered bait-station network', 'Perimeter termite barrier', 'Stock-safe treatments'],
  },
  {
    id: 'retail', title: 'Retail Store & Shopping Centre Pest Control', short: 'Retail stores & malls', photo: 'blog/rodent', icon: <ShoppingBag size={20} />,
    text: 'Discreet treatments for stores, supermarkets and malls, scheduled before opening or after closing.',
    points: ['Before-opening visits', 'Food-court and back-of-house focus', 'Discreet, unbranded service'],
  },
  {
    id: 'education', title: 'School & Educational Institution Pest Control', short: 'Schools & colleges', photo: 'blog/mosquito', icon: <GraduationCap size={20} />,
    text: 'Child-safe products and holiday-timed treatments for schools, colleges, hostels and campuses.',
    points: ['Treatments during holidays', 'Mosquito control around campus', 'Hostel and canteen programmes'],
  },
  {
    id: 'residential-complexes', title: 'Apartment & Large Residential Complex Pest Control', short: 'Apartments & gated communities', photo: 'services/apartment-society-pest-control', icon: <Building size={20} />,
    text: 'Common-area programmes for societies and gated communities: basements, drains, gardens and clubhouses.',
    points: ['Common-area schedule for the association', 'Drain and basement treatment', 'Optional discounted flat visits'],
  },
  {
    id: 'food-processing', title: 'Food Processing & Storage Facility Pest Control', short: 'Food processing & storage', photo: 'services/restaurant-pest-management', icon: <Factory size={20} />,
    text: 'Integrated pest management aligned with food-safety audits, with trend reports and corrective actions.',
    points: ['Audit-ready documentation', 'Trend analysis and corrective actions', 'Stored-product insect control'],
  },
]

export interface CommercialService { title: string; text: string; icon: ReactNode; link?: string }

/** What a commercial pest management programme includes. */
export const COMMERCIAL_SERVICES: CommercialService[] = [
  { title: 'Professional commercial pest inspection', icon: <Search size={22} />, text: 'An expert surveys your premises, maps risk areas and entry points, and documents the findings.' },
  { title: 'Customised pest management programmes', icon: <ClipboardList size={22} />, text: 'A written programme for your property type, pests, compliance needs and operating hours.' },
  { title: 'Preventive pest control', icon: <ShieldCheck size={22} />, text: 'Proofing, sanitation advice and barrier treatments that stop infestations before they start.' },
  { title: 'Regular maintenance & scheduled treatments', icon: <CalendarCheck size={22} />, text: 'Monthly, bi-monthly or quarterly visits at times that suit your business, with reminders.' },
  { title: 'Pest monitoring & reporting', icon: <ClipboardCheck size={22} />, text: 'Service reports after every visit, activity trends and recommendations for your records and audits.' },
  { title: 'Termite management', icon: <House size={22} />, text: 'Pre- and post-construction anti-termite treatment with annual inspections.', link: '/services/commercial-termite-treatment' },
  { title: 'Rodent & cockroach control', icon: <Rat size={22} />, text: 'Tamper-proof bait stations, gel baiting and crack-and-crevice treatment.', link: '/services/rodent-control' },
  { title: 'Mosquito management', icon: <Droplets size={22} />, text: 'Larval control, indoor residual spray and outdoor fogging for campuses and premises.', link: '/services/mosquito-control' },
  { title: 'Property-specific treatment plans', icon: <Building2 size={22} />, text: 'Plans designed around your floor plan, kitchens, storage and sensitive areas.' },
]

/** Pests we commonly treat in commercial premises (for quick links). */
export const COMMERCIAL_PESTS = [
  { label: 'Cockroaches', icon: <Bug size={16} />, link: '/services/cockroach-control' },
  { label: 'Rodents', icon: <Rat size={16} />, link: '/services/rodent-control' },
  { label: 'Termites', icon: <House size={16} />, link: '/services/commercial-termite-treatment' },
  { label: 'Mosquitoes', icon: <Droplets size={16} />, link: '/services/mosquito-control' },
]

export const sitePhotoUrl = (name: string) => `/images/site/photos/${name}.webp`
