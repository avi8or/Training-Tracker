import { useState, useEffect } from 'react'
import { v4 as uuid } from 'uuid'
import type { Pilot } from '../types'
import { getPilots, savePilot, deletePilot } from '../store/store'

const emptyForm = { name: '', airframe: '', unit: '', notes: '' }

export function PilotRosterPage() {
  const [pilots, setPilots] = useState<Pilot[]>([])
  const [form, setForm] = useState(emptyForm)
  const [editingId, setEditingId] = useState<string | null>(null)

  useEffect(() => {
    setPilots(getPilots())
  }, [])

  function reload() {
    setPilots(getPilots())
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.name.trim() || !form.airframe.trim()) return

    const pilot: Pilot = {
      id: editingId ?? uuid(),
      name: form.name.trim(),
      airframe: form.airframe.trim(),
      unit: form.unit.trim() || undefined,
      notes: form.notes.trim() || undefined,
    }

    savePilot(pilot)
    setForm(emptyForm)
    setEditingId(null)
    reload()
  }

  function handleEdit(pilot: Pilot) {
    setForm({
      name: pilot.name,
      airframe: pilot.airframe,
      unit: pilot.unit ?? '',
      notes: pilot.notes ?? '',
    })
    setEditingId(pilot.id)
  }

  function handleDelete(id: string) {
    if (!confirm('Delete this pilot?')) return
    deletePilot(id)
    if (editingId === id) {
      setForm(emptyForm)
      setEditingId(null)
    }
    reload()
  }

  function handleCancel() {
    setForm(emptyForm)
    setEditingId(null)
  }

  return (
    <div>
      <h2>Pilot Roster</h2>

      <form className="form-section" style={{ maxWidth: 400 }} onSubmit={handleSubmit}>
        <label>
          Name
          <input
            type="text"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            required
          />
        </label>
        <label>
          Airframe
          <input
            type="text"
            value={form.airframe}
            onChange={(e) => setForm({ ...form, airframe: e.target.value })}
            required
          />
        </label>
        <label>
          Unit
          <input
            type="text"
            value={form.unit}
            onChange={(e) => setForm({ ...form, unit: e.target.value })}
          />
        </label>
        <label>
          Notes
          <textarea
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
          />
        </label>
        <div className="form-actions">
          {editingId ? (
            <>
              <button type="submit">Update</button>
              <button type="button" onClick={handleCancel}>Cancel</button>
            </>
          ) : (
            <button type="submit">Add</button>
          )}
        </div>
      </form>

      {pilots.length === 0 ? (
        <p style={{ textAlign: 'center' }}>No pilots yet</p>
      ) : (
        <table className="roster-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Airframe</th>
              <th>Unit</th>
              <th>Notes</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {pilots.map((p) => (
              <tr key={p.id}>
                <td>{p.name}</td>
                <td>{p.airframe}</td>
                <td>{p.unit ?? ''}</td>
                <td>{p.notes ?? ''}</td>
                <td>
                  <button onClick={() => handleEdit(p)}>Edit</button>
                  <button onClick={() => handleDelete(p.id)}>Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}
