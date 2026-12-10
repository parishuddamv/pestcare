import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { siteHref } from '../../mode'
import { SmartLink } from '../SmartLink'
import {
  ArrowRight, Bed, Briefcase, Bug, Building, Building2, CalendarCheck, Car, ChevronDown, Droplets, SprayCan, Utensils, ChevronRight, House, Landmark, Mail, MapPin, Menu, MessageCircle, Phone,
  Rat, ShieldCheck, Sparkles, User, X,
} from 'lucide-react'
import { api } from '../../api'
import { useAuth } from '../../auth'
import type { ServiceItem } from '../../types'
import { useLoad } from '../ui'
import { areaGroups, brandName, serviceAreas, telLink, waLink } from './bits'
import { useInspection } from './Inspection'

export function Logo({ light, href = '/' }: { light?: boolean; href?: string }) {
  const { config } = useAuth()
  return (
    <SmartLink to={href} className={`logo ${light ? 'logo-light' : ''}`}>
      <span className="logo-mark" aria-hidden><ShieldCheck size={38} strokeWidth={1.5} /><Bug size={15} className="logo-bug" /></span>
      <span className="logo-text"><b>{brandName(config)}</b><small>PEST CONTROL</small></span>
    </SmartLink>
  )
}

function useOutsideClose(onClose: () => void) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const close = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) onClose() }
    document.addEventListener('click', close)
    return () => document.removeEventListener('click', close)
  }, [onClose])
  return ref
}

/** Public website header: marketing navigation and lead CTAs only. No login or account links. */
export function SiteHeader() {
  const { config } = useAuth()
  const { open } = useInspection()
  const location = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  const [drop, setDrop] = useState<'services' | 'areas' | null>(null)
  const { data: services } = useLoad(() => api.get<ServiceItem[]>('/api/catalog/services'))
  const navRef = useOutsideClose(() => setDrop(null))

  useEffect(() => {
    setMenuOpen(false)
    setDrop(null)
  }, [location.pathname, location.hash])

  const canHover = () => window.matchMedia('(hover: hover) and (min-width: 1201px)').matches
  const toggle = (d: 'services' | 'areas') => (e: React.MouseEvent) => {
    e.stopPropagation()
    // With a mouse, hovering already opened it, so a click keeps it open; on touch/mobile a tap toggles.
    setDrop(canHover() ? d : drop === d ? null : d)
  }
  // Desktop: open on hover too (touch screens and the mobile menu use tap).
  const hover = (d: 'services' | 'areas') => ({
    onMouseEnter: () => { if (canHover()) setDrop(d) },
    onMouseLeave: () => { if (canHover()) setDrop(null) },
  })
  // Built-in menu; once the catalogue loads, hide any service that isn't offered and show starting prices.
  const bySlug = new Map((services ?? []).map((s) => [s.slug, s]))
  const visible = (items: MenuItem[]) => (services?.length ? items.filter((m) => bySlug.has(m.slug)) : items)
  const fromPrice = (slug: string) => {
    const s = bySlug.get(slug)
    return s && s.basePrice > 0 ? ` · from ₹${Math.round(s.basePrice).toLocaleString('en-IN')}` : ''
  }

  return (
    <header className="site-header">
      <div className="site-header-inner" ref={navRef}>
        <Logo />
        <nav className={`site-nav ${menuOpen ? 'site-nav-open' : ''}`} aria-label="Main">
          <NavLink to="/" end>Home</NavLink>
          <div className="nav-drop nav-drop-wide" {...hover('services')}>
            <button type="button" className={location.pathname.startsWith('/services') ? 'active' : ''}
              aria-expanded={drop === 'services'} onClick={toggle('services')}>Services <ChevronDown size={16} /></button>
            {drop === 'services' && (
              <div className="nav-drop-panel mega-panel">
                <div className="mega-col">
                  <span className="drop-title">Got a pest problem?</span>
                  {visible(BY_PEST).map((m) => (
                    <Link key={m.slug} to={`/services/${m.slug}`} className="mega-item">
                      <span className="mega-icon">{m.icon}</span>
                      <span><b>{m.title}</b><small>{m.text}{fromPrice(m.slug)}</small></span>
                    </Link>
                  ))}
                </div>
                <div className="mega-col">
                  <span className="drop-title">Pest control for your place</span>
                  {visible(BY_PLACE).map((m) => (
                    <Link key={m.slug} to={`/services/${m.slug}`} className="mega-item">
                      <span className="mega-icon">{m.icon}</span>
                      <span><b>{m.title}</b><small>{m.text}</small></span>
                    </Link>
                  ))}
                  <Link to="/amc-plans" className="mega-item">
                    <span className="mega-icon mega-icon-orange"><CalendarCheck size={18} /></span>
                    <span><b>Annual contracts (AMC)</b><small>Scheduled visits for businesses &amp; societies</small></span>
                  </Link>
                </div>
                <div className="mega-help">
                  <b>Not sure which treatment you need?</b>
                  <p>An expert inspects your place, finds the pest and recommends the right treatment. Free, no obligation.</p>
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => { setDrop(null); open() }}>Book free inspection</button>
                  <a href={telLink(config)} className="mega-contact"><Phone size={15} /> {config?.companyPhone ?? 'Call us'}</a>
                  <a href={waLink(config)} target="_blank" rel="noreferrer" className="mega-contact"><MessageCircle size={15} /> WhatsApp us</a>
                </div>
                <Link to="/services" className="drop-all">View all services &amp; prices <ArrowRight size={14} /></Link>
              </div>
            )}
          </div>
          <NavLink to="/about">About Us</NavLink>
          <div className="nav-drop nav-drop-wide" {...hover('areas')}>
            <button type="button" className={location.hash === '#areas' ? 'active' : ''}
              aria-expanded={drop === 'areas'} onClick={toggle('areas')}>Areas We Serve <ChevronDown size={16} /></button>
            {drop === 'areas' && (
              <div className="nav-drop-panel areas-panel">
                <p className="areas-lead"><MapPin size={16} className="text-orange" /> We serve all of {config?.region ?? 'Bengaluru'}. Pick your area to book a free inspection.</p>
                {areaGroups(config).map((g) => (
                  <div key={g.zone} className="areas-zone">
                    <span className="drop-title">{g.zone}</span>
                    {g.areas.map((a) => (
                      <button key={a} type="button" className="area-link" onClick={() => { setDrop(null); open(undefined, a) }}>{a}</button>
                    ))}
                  </div>
                ))}
                <div className="areas-foot">
                  <span>Don&apos;t see your area? We probably cover it.</span>
                  <a href={waLink(config, 'Hi, do you provide pest control in my area?')} target="_blank" rel="noreferrer"><MessageCircle size={14} /> Ask on WhatsApp</a>
                  <Link to="/contact#areas">See the map <ArrowRight size={14} /></Link>
                </div>
              </div>
            )}
          </div>
          <NavLink to="/amc-plans">AMC Plans</NavLink>
          <NavLink to="/tips">Pest Tips</NavLink>
          <NavLink to="/contact">Contact Us</NavLink>
          <div className="nav-mobile-extra">
            <button className="btn btn-primary" onClick={() => open()}>Book Inspection</button>
            <a className="btn btn-outline" href={telLink(config)}><Phone size={16} /> {config?.companyPhone}</a>
            <a className="btn btn-ghost" href={waLink(config)} target="_blank" rel="noreferrer"><MessageCircle size={16} /> WhatsApp us</a>
          </div>
        </nav>

        <div className="site-header-actions">
          <span className="eco-badge"><ShieldCheck size={26} /> <span>100% Safe &amp;<br />Eco-Friendly</span></span>
          <a className="phone-pill" href={telLink(config)}><Phone size={17} /> {config?.companyPhone}</a>
          <button className="btn btn-primary header-cta" onClick={() => open()}>Book Inspection</button>
          <button className="menu-btn" aria-label={menuOpen ? 'Close menu' : 'Open menu'} onClick={(e) => { e.stopPropagation(); setMenuOpen(!menuOpen) }}>
            {menuOpen ? <X /> : <Menu />}
          </button>
        </div>
      </div>
    </header>
  )
}

interface MenuItem { slug: string; title: string; text: string; icon: React.ReactNode }
const BY_PEST: MenuItem[] = [
  { slug: 'cockroach-control', title: 'Cockroaches', text: 'Odourless gel, kitchen-safe', icon: <Bug size={18} /> },
  { slug: 'termite-treatment', title: 'Termites', text: 'Drill-fill-seal, long warranty', icon: <House size={18} /> },
  { slug: 'bed-bug-treatment', title: 'Bed bugs', text: 'Two-visit treatment', icon: <Bed size={18} /> },
  { slug: 'mosquito-control', title: 'Mosquitoes', text: 'Indoor spray & outdoor fogging', icon: <Droplets size={18} /> },
  { slug: 'rodent-control', title: 'Rats & mice', text: 'Bait stations & proofing', icon: <Rat size={18} /> },
  { slug: 'general-pest-control', title: 'General pests', text: 'Ants, spiders, silverfish & more', icon: <SprayCan size={18} /> },
]
const BY_PLACE: MenuItem[] = [
  { slug: 'apartment-society-pest-control', title: 'Apartments & societies', text: 'Flats, villas and common areas', icon: <Building size={18} /> },
  { slug: 'commercial-pest-management', title: 'Offices & shops', text: 'After-hours, no disruption', icon: <Briefcase size={18} /> },
  { slug: 'restaurant-pest-management', title: 'Restaurants & kitchens', text: 'FSSAI audit-ready records', icon: <Utensils size={18} /> },
  { slug: 'disinfection-sanitisation', title: 'Disinfection', text: 'Homes, offices, hospitals', icon: <Sparkles size={18} /> },
  { slug: 'vehicle-pest-control', title: 'Cars & vehicles', text: 'Cockroach & rodent treatment', icon: <Car size={18} /> },
]

const FOOTER_ICONS: Record<string, React.ReactNode> = {
  GENERAL: <House size={17} />, COCKROACH: <Bug size={17} />, TERMITE: <Bug size={17} />, BEDBUG: <Bed size={17} />,
  RODENT: <Rat size={17} />, MOSQUITO: <Bug size={17} />, DISINFECTION: <Sparkles size={17} />,
}

export function SiteFooter() {
  const { config } = useAuth()
  const { data: services } = useLoad(() => api.get<ServiceItem[]>('/api/catalog/services'))
  const year = new Date().getFullYear()
  const social = config?.social ?? {}
  const list = (services ?? []).slice(0, 8)

  return (
    <footer className="site-footer">
      <div className="footer-top">
        <div>
          <Logo light />
          <p className="footer-tagline">Protecting Homes. Healthy Lives.</p>
          <span className="underline-bar" />
          <p className="footer-about">{brandName(config)} provides safe, effective and eco-friendly pest management for homes and
            businesses across {config?.region}.</p>
        </div>
        <div className="footer-col">
          <h4>Services</h4>
          {list.map((s) => (
            <Link key={s.id} to={`/services/${s.slug}`}>
              {s.category === 'COMMERCIAL' ? <Building2 size={17} /> : FOOTER_ICONS[s.pestType] ?? <ShieldCheck size={17} />} {s.name}
            </Link>
          ))}
        </div>
        <div className="footer-col">
          <h4>Quick Links</h4>
          <Link to="/about"><ChevronRight size={15} /> About Us</Link>
          <Link to="/#process"><ChevronRight size={15} /> Our Process</Link>
          <Link to="/amc-plans"><ChevronRight size={15} /> AMC Plans</Link>
          <Link to="/tips"><ChevronRight size={15} /> Pest Tips</Link>
          <Link to="/book-now"><ChevronRight size={15} /> Book a Service</Link>
          <Link to="/contact"><ChevronRight size={15} /> Contact Us</Link>
          <Link to="/privacy"><ChevronRight size={15} /> Privacy Policy</Link>
          <Link to="/terms"><ChevronRight size={15} /> Terms &amp; Conditions</Link>
        </div>
        <div className="footer-col">
          <h4>Contact Info</h4>
          <a href={telLink(config)}><Phone size={17} /> {config?.companyPhone}</a>
          <a href={waLink(config)} target="_blank" rel="noreferrer"><MessageCircle size={17} /> +91 {config?.whatsapp} (WhatsApp)</a>
          <a href={`mailto:${config?.companyEmail}`}><Mail size={17} /> {config?.companyEmail}</a>
          <span><MapPin size={17} /> {config?.hours}</span>
        </div>
        <div className="footer-col">
          <h4>Our Service City</h4>
          <Link to="/contact#areas" className="city-card">
            <Landmark size={34} strokeWidth={1.3} />
            <span><b>{config?.region}</b><small>Pest Control Services</small></span>
          </Link>
          <p className="footer-areas">{serviceAreas(config).join(' • ')}</p>
        </div>
      </div>
      <div className="footer-bottom">
        <span className="socials">
          {Object.keys(social).length > 0 && <>Follow us on</>}
          {social.facebook && <a href={social.facebook} target="_blank" rel="noreferrer">Facebook</a>}
          {social.instagram && <a href={social.instagram} target="_blank" rel="noreferrer">Instagram</a>}
          {social.youtube && <a href={social.youtube} target="_blank" rel="noreferrer">YouTube</a>}
        </span>
        <span><ShieldCheck size={16} /> © {year} {config?.companyName}. All Rights Reserved.</span>
        <span><ShieldCheck size={16} /> Safe. Effective. Reliable.</span>
      </div>
    </footer>
  )
}

/** Sticky Call / WhatsApp bar on phones, as in the mobile designs. */
export function MobileActionBar() {
  const { config } = useAuth()
  return (
    <div className="mobile-bar">
      <a className="call" href={telLink(config)}><Phone size={18} /> Call Now</a>
      <a className="wa" href={waLink(config)} target="_blank" rel="noreferrer"><MessageCircle size={18} /> WhatsApp</a>
    </div>
  )
}

/**
 * App portal header (app.yourdomain.com): customer account navigation. The logo returns to the public website.
 */
export function AppHeader() {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const customer = user?.role === 'CUSTOMER'
  return (
    <header className="site-header app-header">
      <div className="site-header-inner">
        <Logo href={siteHref('/')} />
        <span className="app-tag">{customer ? 'My account' : 'Customer & staff login'}</span>
        <nav className="app-nav" aria-label="Account">
          {customer ? (
            <>
              <NavLink to="/bookings">My bookings</NavLink>
              <NavLink to="/amc">Annual contracts</NavLink>
              <NavLink to="/portal">Business</NavLink>
              <NavLink to="/profile"><User size={16} /> {user.name.split(' ')[0]}</NavLink>
              <button className="link" onClick={() => { signOut(); navigate('/login') }}>Logout</button>
            </>
          ) : (
            <SmartLink to={siteHref('/')}>← Back to website</SmartLink>
          )}
        </nav>
      </div>
    </header>
  )
}

export function AppFooter() {
  const { config } = useAuth()
  return (
    <footer className="app-footer">
      <span>© {new Date().getFullYear()} {config?.companyName}</span>
      <span className="row wrap">
        <a href={telLink(config)}><Phone size={14} /> {config?.companyPhone}</a>
        <SmartLink to={siteHref('/privacy')}>Privacy</SmartLink>
        <SmartLink to={siteHref('/terms')}>Terms</SmartLink>
        <SmartLink to={siteHref('/')}>Website</SmartLink>
      </span>
    </footer>
  )
}
