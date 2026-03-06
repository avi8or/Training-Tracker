import { useState, useEffect } from 'react'
import { v4 as uuid } from 'uuid'
import type { Curriculum, Pilot, BlockTemplate, Tracker, TrackerRow, BlockInstance } from '../types'
import { getCurriculums, getPilots, getBlocks, saveTracker } from '../store/store'

interface CurriculumSlot {
  id: string
  curriculumId: string
  pilotCount: number
}

interface PilotAssignment {
  slotId: string
  curriculumId: string
  curriculumName: string
  index: number
  pilotId: string
  airframe: string
}

type Step = 'choose' | 'assign' | 'done'

export function GenerateTrackerPage() {
  const [curriculums, setCurriculums] = useState<Curriculum[]>([])
  const [pilots, setPilots] = useState<Pilot[]>([])
  const [blocks, setBlocks] = useState<BlockTemplate[]>([])

  const [trackerName, setTrackerName] = useState('')
  const [slots, setSlots] = useState<CurriculumSlot[]>([])
  const [assignments, setAssignments] = useState<PilotAssignment[]>([])
  const [step, setStep] = useState<Step>('choose')

  useEffect(() => {
    setCurriculums(getCurriculums())
    setPilots(getPilots())
    setBlocks(getBlocks())
  }, [])

  // --- Step 1 helpers ---

  function addSlot() {
    if (curriculums.length === 0) return
    setSlots([
      ...slots,
      { id: uuid(), curriculumId: curriculums[0].id, pilotCount: 1 },
    ])
  }

  function updateSlot(id: string, patch: Partial<CurriculumSlot>) {
    setSlots(slots.map((s) => (s.id === id ? { ...s, ...patch } : s)))
  }

  function removeSlot(id: string) {
    setSlots(slots.filter((s) => s.id !== id))
  }

  function goToAssign() {
    const newAssignments: PilotAssignment[] = []
    for (const slot of slots) {
      const curr = curriculums.find((c) => c.id === slot.curriculumId)
      if (!curr) continue
      for (let i = 0; i < slot.pilotCount; i++) {
        newAssignments.push({
          slotId: slot.id,
          curriculumId: slot.curriculumId,
          curriculumName: curr.name,
          index: i,
          pilotId: '',
          airframe: '',
        })
      }
    }
    setAssignments(newAssignments)
    setStep('assign')
  }

  // --- Step 2 helpers ---

  function updateAssignment(slotId: string, index: number, patch: Partial<PilotAssignment>) {
    setAssignments(
      assignments.map((a) =>
        a.slotId === slotId && a.index === index ? { ...a, ...patch } : a,
      ),
    )
  }

  function handlePilotSelect(slotId: string, index: number, pilotId: string) {
    const pilot = pilots.find((p) => p.id === pilotId)
    updateAssignment(slotId, index, {
      pilotId,
      airframe: pilot ? pilot.airframe : '',
    })
  }

  // --- Generation ---

  function buildBlockInstances(curriculum: Curriculum): BlockInstance[] {
    const instances: BlockInstance[] = []
    for (const section of curriculum.sections) {
      for (const blockId of section.blockIds) {
        const template = blocks.find((b) => b.id === blockId)
        if (!template) continue
        const cornerValues: Record<string, string> = {}
        for (const cf of template.cornerFields) {
          cornerValues[cf.position] = ''
        }
        const checkboxValues: Record<string, boolean> = {}
        for (const cb of template.checkboxes) {
          checkboxValues[cb] = false
        }
        instances.push({
          templateId: blockId,
          cornerValues,
          checkboxValues,
          bottomFieldValue: '',
        })
      }
    }
    return instances
  }

  function generateTracker() {
    const rows: TrackerRow[] = []
    for (const assignment of assignments) {
      const curriculum = curriculums.find((c) => c.id === assignment.curriculumId)
      if (!curriculum) continue
      const pilot = pilots.find((p) => p.id === assignment.pilotId)
      rows.push({
        pilotId: assignment.pilotId || undefined,
        pilotName: pilot ? pilot.name : '',
        airframe: assignment.airframe,
        curriculumId: assignment.curriculumId,
        blocks: buildBlockInstances(curriculum),
      })
    }

    const name =
      trackerName.trim() ||
      `Tracker ${new Date().toLocaleDateString()}`

    const tracker: Tracker = {
      id: uuid(),
      name,
      createdDate: new Date().toISOString(),
      infoColumnConfig: {
        width: 60,
        labels: [
          { text: 'Pilot Name', fieldStyle: 'underline', labelSize: 0.6 },
          { text: 'Airframe', fieldStyle: 'underline', labelSize: 0.6 },
          { text: 'Curriculum', fieldStyle: 'underline', labelSize: 0.6 },
        ],
      },
      rows,
    }

    saveTracker(tracker)
    setStep('done')
  }

  function resetForm() {
    setTrackerName('')
    setSlots([])
    setAssignments([])
    setStep('choose')
  }

  // --- Render ---

  if (curriculums.length === 0) {
    return (
      <div>
        <h2>Generate Tracker</h2>
        <p style={{ marginTop: 16 }}>
          No curriculums found. Please create a curriculum first using the
          Curriculum Builder.
        </p>
      </div>
    )
  }

  if (step === 'done') {
    return (
      <div>
        <h2>Generate Tracker</h2>
        <div className="form-section" style={{ maxWidth: 500, marginTop: 16 }}>
          <p style={{ marginBottom: 12, color: '#16a34a', fontWeight: 600 }}>
            Tracker generated successfully!
          </p>
          <button onClick={resetForm}>Generate Another</button>
        </div>
      </div>
    )
  }

  if (step === 'assign') {
    // Group assignments by curriculum
    const grouped = new Map<string, PilotAssignment[]>()
    for (const a of assignments) {
      const key = `${a.slotId}`
      if (!grouped.has(key)) grouped.set(key, [])
      grouped.get(key)!.push(a)
    }

    return (
      <div>
        <h2>Generate Tracker</h2>
        <p style={{ fontSize: 13, color: '#64748b', marginBottom: 16 }}>
          Step 2: Assign pilots to each slot
        </p>

        {Array.from(grouped.entries()).map(([slotId, group]) => (
          <div key={slotId} className="form-section" style={{ maxWidth: 600, marginBottom: 12 }}>
            <h3>{group[0].curriculumName}</h3>
            <table className="roster-table" style={{ marginTop: 8 }}>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Pilot</th>
                  <th>Airframe</th>
                </tr>
              </thead>
              <tbody>
                {group.map((a) => (
                  <tr key={a.index}>
                    <td>{a.index + 1}</td>
                    <td>
                      <select
                        value={a.pilotId}
                        onChange={(e) =>
                          handlePilotSelect(a.slotId, a.index, e.target.value)
                        }
                      >
                        <option value="">(Leave blank)</option>
                        {pilots.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <input
                        type="text"
                        value={a.airframe}
                        onChange={(e) =>
                          updateAssignment(a.slotId, a.index, {
                            airframe: e.target.value,
                          })
                        }
                        placeholder="Airframe"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}

        <div className="form-actions" style={{ marginTop: 16 }}>
          <button onClick={() => setStep('choose')}>Back</button>
          <button onClick={generateTracker}>Generate Tracker</button>
        </div>
      </div>
    )
  }

  // Step 1: Choose curriculums
  return (
    <div>
      <h2>Generate Tracker</h2>
      <p style={{ fontSize: 13, color: '#64748b', marginBottom: 16 }}>
        Step 1: Choose curriculums and pilot counts
      </p>

      <div className="form-section" style={{ maxWidth: 500 }}>
        <label>
          Tracker Name
          <input
            type="text"
            value={trackerName}
            onChange={(e) => setTrackerName(e.target.value)}
            placeholder={`Tracker ${new Date().toLocaleDateString()}`}
          />
        </label>
      </div>

      {slots.map((slot) => (
        <div
          key={slot.id}
          className="form-section"
          style={{ maxWidth: 500, display: 'flex', gap: 8, alignItems: 'center' }}
        >
          <label style={{ flex: 1, marginBottom: 0 }}>
            Curriculum
            <select
              value={slot.curriculumId}
              onChange={(e) => updateSlot(slot.id, { curriculumId: e.target.value })}
            >
              {curriculums.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label style={{ marginBottom: 0 }}>
            Pilots
            <input
              type="number"
              min={1}
              value={slot.pilotCount}
              onChange={(e) =>
                updateSlot(slot.id, {
                  pilotCount: Math.max(1, parseInt(e.target.value) || 1),
                })
              }
            />
          </label>
          <button onClick={() => removeSlot(slot.id)} style={{ alignSelf: 'flex-end' }}>
            Remove
          </button>
        </div>
      ))}

      <div className="form-actions">
        <button onClick={addSlot}>Add Curriculum</button>
        {slots.length > 0 && (
          <button onClick={goToAssign}>Next: Assign Pilots</button>
        )}
      </div>
    </div>
  )
}
