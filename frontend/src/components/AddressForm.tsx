import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../auth'
import { currentLocationAddress, mapsEnabled, mountAutocomplete } from '../lib/maps'
import type { AddressInput } from '../types'

const EMPTY: AddressInput = { label: '', line1: '', line2: '', city: '', state: '', pincode: '' }

/** Address entry with Google Places search and "use my location". Fields stay editable. */
export function AddressForm({ value, onChange, optional = false }: {
  value?: AddressInput
  onChange: (a: AddressInput) => void
  /** When true no field is required (e.g. a technician's base location). */
  optional?: boolean
}) {
  const { config } = useAuth()
  const [a, setA] = useState<AddressInput>(value ?? EMPTY)
  const [locating, setLocating] = useState(false)
  const searchRef = useRef<HTMLDivElement>(null)

  const update = (patch: Partial<AddressInput>) => {
    setA((prev) => {
      const next = { ...prev, ...Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined && v !== '')) }
      onChange(next)
      return next
    })
  }

  useEffect(() => {
    if (!searchRef.current) return
    let cleanup = () => {}
    mountAutocomplete(searchRef.current, update).then((c) => (cleanup = c))
    return () => cleanup()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const useLocation = async () => {
    setLocating(true)
    const res = await currentLocationAddress()
    setLocating(false)
    if (res) update(res)
  }

  const field = (key: keyof AddressInput) => ({
    value: (a[key] as string | undefined) ?? '',
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
      const next = { ...a, [key]: e.target.value }
      setA(next)
      onChange(next)
    },
  })

  return (
    <div className="stack">
      {mapsEnabled() && (
        <label>
          Search your address
          <div ref={searchRef} className="places-search" />
        </label>
      )}
      <button type="button" className="btn btn-ghost btn-sm" onClick={useLocation} disabled={locating}>
        📍 {locating ? 'Finding you…' : 'Use my current location'}
      </button>
      {a.lat != null && <p className="hint">Location pinned for the technician's navigation.</p>}
      <div className="grid-2">
        <label>Flat / House no., Building<input {...field('line1')} required={!optional} maxLength={250} /></label>
        <label>Area / Landmark<input {...field('line2')} maxLength={250} /></label>
        <label>City<input {...field('city')} required={!optional} maxLength={80} /></label>
        <label>
          State
          <select {...field('state')} required={!optional}>
            <option value="">Select state</option>
            {config?.states.map((s) => <option key={s}>{s}</option>)}
          </select>
        </label>
        <label>PIN code<input {...field('pincode')} required={!optional} inputMode="numeric" pattern="[1-9][0-9]{5}" maxLength={6} /></label>
        <label>Save as (optional)<input {...field('label')} placeholder="Home, Office, Shop 2…" maxLength={40} /></label>
      </div>
    </div>
  )
}
