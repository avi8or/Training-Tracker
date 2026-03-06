import { useState, useEffect } from 'react'
import type { BlockTemplate, Curriculum } from '../types'
import { getBlocks, getCurriculums, saveCurriculum, deleteCurriculum } from '../store/store'
import { CurriculumForm } from '../components/forms/CurriculumForm'

type Mode = { kind: 'list' } | { kind: 'edit'; curriculum?: Curriculum }

export function CurriculumBuilderPage() {
  const [blocks, setBlocks] = useState<BlockTemplate[]>([])
  const [curriculums, setCurriculums] = useState<Curriculum[]>([])
  const [mode, setMode] = useState<Mode>({ kind: 'list' })

  useEffect(() => {
    setBlocks(getBlocks())
    setCurriculums(getCurriculums())
  }, [])

  function reload() {
    setCurriculums(getCurriculums())
  }

  function handleNew() {
    setMode({ kind: 'edit' })
  }

  function handleEdit(curriculum: Curriculum) {
    setMode({ kind: 'edit', curriculum })
  }

  function handleDelete(id: string) {
    if (!confirm('Delete this curriculum?')) return
    deleteCurriculum(id)
    reload()
  }

  function handleSave(curriculum: Curriculum) {
    saveCurriculum(curriculum)
    reload()
    setMode({ kind: 'list' })
  }

  function handleCancel() {
    setMode({ kind: 'list' })
  }

  function sectionSummary(c: Curriculum): string {
    const count = c.sections.length
    const blockCount = c.sections.reduce((sum, s) => sum + s.blockIds.length, 0)
    return `${count} section${count !== 1 ? 's' : ''}, ${blockCount} block${blockCount !== 1 ? 's' : ''}`
  }

  if (mode.kind === 'edit') {
    return (
      <div>
        <div className="page-header">
          <h2>{mode.curriculum ? 'Edit Curriculum' : 'New Curriculum'}</h2>
        </div>
        <CurriculumForm
          initial={mode.curriculum}
          blocks={blocks}
          onSave={handleSave}
          onCancel={handleCancel}
        />
      </div>
    )
  }

  return (
    <div>
      <div className="page-header">
        <h2>Curriculum Builder</h2>
        <button onClick={handleNew}>New Curriculum</button>
      </div>
      {curriculums.length === 0 ? (
        <p>No curriculums yet. Create one to get started.</p>
      ) : (
        <div className="curriculum-list">
          {curriculums.map((c) => (
            <div
              key={c.id}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '12px',
                background: 'white',
                border: '1px solid #e2e8f0',
                borderRadius: '6px',
              }}
            >
              <div>
                <strong>{c.name}</strong>
                <span style={{ marginLeft: 12, fontSize: 13, color: '#64748b' }}>
                  {sectionSummary(c)}
                </span>
              </div>
              <div style={{ display: 'flex', gap: 4 }}>
                <button onClick={() => handleEdit(c)}>Edit</button>
                <button onClick={() => handleDelete(c.id)}>Delete</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
