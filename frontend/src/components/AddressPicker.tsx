import { useEffect, useState } from 'react'
import { api } from '../api'
import type { Address, AddressInput } from '../types'
import { errorMessage } from '../utils'
import { AddressForm } from './AddressForm'
import { ErrorText } from './ui'

/** Pick one of the customer's saved addresses, or add a new one. */
export function AddressPicker({ value, onChange }: { value?: number; onChange: (id: number, a: Address) => void }) {
  const [list, setList] = useState<Address[]>([])
  const [adding, setAdding] = useState(false)
  const [draft, setDraft] = useState<AddressInput>()
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    api.get<Address[]>('/api/addresses').then((l) => {
      setList(l)
      if (l.length === 0) setAdding(true)
      else if (!value) onChange(l[0].id, l[0])
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const save = async () => {
    if (!draft) return
    setSaving(true)
    setError(null)
    try {
      const a = await api.post<Address>('/api/addresses', draft)
      setList([a, ...list])
      onChange(a.id, a)
      setAdding(false)
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="stack">
      {list.map((a) => (
        <label key={a.id} className={`choice ${value === a.id ? 'choice-on' : ''}`}>
          <input type="radio" name="address" checked={value === a.id} onChange={() => onChange(a.id, a)} />
          <span>
            {a.label && <b>{a.label}: </b>}
            {a.full}
          </span>
        </label>
      ))}
      {adding ? (
        <div className="card card-inset">
          <AddressForm onChange={setDraft} />
          <ErrorText error={error} />
          <div className="row">
            <button type="button" className="btn btn-primary btn-sm" onClick={save} disabled={saving}>
              {saving ? 'Saving…' : 'Save address'}
            </button>
            {list.length > 0 && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setAdding(false)}>Cancel</button>}
          </div>
        </div>
      ) : (
        <button type="button" className="link" onClick={() => setAdding(true)}>+ Add a new address</button>
      )}
    </div>
  )
}
