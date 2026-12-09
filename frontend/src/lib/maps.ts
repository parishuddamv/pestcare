/**
 * Google Maps JS loader. Uses the Places API (New) PlaceAutocompleteElement, which is what new
 * Google Cloud projects get. Without VITE_GOOGLE_MAPS_API_KEY the app falls back to manual address entry.
 */
import type { AddressInput } from '../types'

declare global {
  interface Window {
    __pcMapsReady?: () => void
  }
}

const KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined
let loading: Promise<boolean> | null = null

export const mapsEnabled = () => Boolean(KEY)

export function loadMaps(): Promise<boolean> {
  if (!KEY) return Promise.resolve(false)
  if (typeof window.google?.maps?.importLibrary === 'function') return Promise.resolve(true)
  if (!loading) {
    loading = new Promise((resolve) => {
      window.__pcMapsReady = () => resolve(true)
      const s = document.createElement('script')
      s.src =
        `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(KEY)}` +
        '&v=weekly&loading=async&libraries=places&region=IN&language=en&callback=__pcMapsReady'
      s.async = true
      s.onerror = () => resolve(false)
      document.head.appendChild(s)
    })
  }
  return loading
}

interface Component {
  longText?: string | null
  shortText?: string | null
  types: string[]
}

/** Converts Google address components to our address fields. */
export function componentsToAddress(components: Component[], formatted: string): Partial<AddressInput> {
  const get = (type: string) => components.find((c) => c.types.includes(type))?.longText ?? ''
  const line1 = [get('premise'), get('street_number'), get('route')].filter(Boolean).join(', ')
  const line2 = [get('sublocality_level_2'), get('sublocality_level_1') || get('neighborhood')].filter(Boolean).join(', ')
  return {
    line1: line1 || formatted.split(',').slice(0, 2).join(',').trim(),
    line2,
    city: get('locality') || get('administrative_area_level_3') || get('administrative_area_level_2'),
    state: get('administrative_area_level_1'),
    pincode: get('postal_code'),
  }
}

/**
 * Mounts a Places autocomplete input into `container`. Calls onPick with the parsed address and coordinates.
 * Returns a cleanup function.
 */
export async function mountAutocomplete(
  container: HTMLElement,
  onPick: (a: Partial<AddressInput>) => void,
): Promise<() => void> {
  const ok = await loadMaps()
  if (!ok) return () => {}
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const places = (await google.maps.importLibrary('places')) as any
  const el = new places.PlaceAutocompleteElement({ includedRegionCodes: ['in'] })
  el.style.width = '100%'
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const handler = async (ev: any) => {
    const place = ev.placePrediction.toPlace()
    await place.fetchFields({ fields: ['formattedAddress', 'location', 'addressComponents'] })
    const parsed = componentsToAddress(place.addressComponents ?? [], place.formattedAddress ?? '')
    onPick({ ...parsed, lat: place.location?.lat(), lng: place.location?.lng() })
  }
  el.addEventListener('gmp-select', handler)
  container.appendChild(el)
  return () => {
    el.removeEventListener('gmp-select', handler)
    el.remove()
  }
}

/** Reverse-geocodes the device location. Returns null if not possible. */
export async function currentLocationAddress(): Promise<Partial<AddressInput> | null> {
  const pos = await new Promise<GeolocationPosition | null>((resolve) => {
    if (!navigator.geolocation) return resolve(null)
    navigator.geolocation.getCurrentPosition(resolve, () => resolve(null), { enableHighAccuracy: true, timeout: 10000 })
  })
  if (!pos) return null
  const lat = pos.coords.latitude
  const lng = pos.coords.longitude
  if (!(await loadMaps())) return { lat, lng }
  const { Geocoder } = (await google.maps.importLibrary('geocoding')) as google.maps.GeocodingLibrary
  const res = await new Geocoder().geocode({ location: { lat, lng } }).catch(() => null)
  const best = res?.results?.[0]
  if (!best) return { lat, lng }
  const comps = best.address_components.map((c) => ({ longText: c.long_name, shortText: c.short_name, types: c.types }))
  return { ...componentsToAddress(comps, best.formatted_address), lat, lng }
}

/** Google Maps directions link (works on phones without an API key). */
export function directionsUrl(stops: { lat?: number; lng?: number; full: string }[]) {
  const enc = (s: { lat?: number; lng?: number; full: string }) =>
    s.lat != null && s.lng != null ? `${s.lat},${s.lng}` : encodeURIComponent(s.full)
  if (stops.length === 0) return ''
  const dest = enc(stops[stops.length - 1])
  const waypoints = stops.slice(0, -1).map(enc).join('|')
  return (
    `https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=${dest}` +
    (waypoints ? `&waypoints=${waypoints}` : '')
  )
}
