import { useState, useEffect } from 'react'
import type { Tracker, BlockTemplate, Curriculum } from '../types'
import { getTrackers, getBlocks, getCurriculums, deleteTracker } from '../store/store'
import { SvgTracker } from '../components/svg/SvgTracker'

type Mode = { kind: 'list' } | { kind: 'view'; tracker: Tracker }

export function TrackerViewPage() {
  const [trackers, setTrackers] = useState<Tracker[]>([])
  const [blocks, setBlocks] = useState<BlockTemplate[]>([])
  const [curriculums, setCurriculums] = useState<Curriculum[]>([])
  const [mode, setMode] = useState<Mode>({ kind: 'list' })

  useEffect(() => {
    setTrackers(getTrackers())
    setBlocks(getBlocks())
    setCurriculums(getCurriculums())
  }, [])

  function reload() {
    setTrackers(getTrackers())
  }

  function handleView(tracker: Tracker) {
    setMode({ kind: 'view', tracker })
  }

  function handleDelete(id: string) {
    if (!confirm('Delete this tracker?')) return
    deleteTracker(id)
    reload()
  }

  function handleBack() {
    setMode({ kind: 'list' })
  }

  function handleExportSvg(name: string) {
    const svgEl = document.getElementById('tracker-svg-output')
    if (!svgEl) return
    const serializer = new XMLSerializer()
    const svgString = serializer.serializeToString(svgEl)
    const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${name}.svg`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  function handlePrint() {
    window.print()
  }

  if (mode.kind === 'view') {
    const { tracker } = mode
    return (
      <div>
        <div className="page-header">
          <h2>{tracker.name}</h2>
          <div style={{ display: 'flex', gap: 4 }}>
            <button onClick={() => handleExportSvg(tracker.name)}>Export SVG</button>
            <button onClick={handlePrint}>Print</button>
            <button onClick={handleBack}>Back to List</button>
          </div>
        </div>
        <div className="tracker-view">
          <SvgTracker
            tracker={tracker}
            blocks={blocks}
            curriculums={curriculums}
          />
        </div>
      </div>
    )
  }

  return (
    <div>
      <div className="page-header">
        <h2>Trackers</h2>
      </div>
      {trackers.length === 0 ? (
        <p>No trackers yet. Generate one first.</p>
      ) : (
        <div className="curriculum-list">
          {trackers.map((t) => (
            <div
              key={t.id}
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
                <strong>{t.name}</strong>
                <span style={{ marginLeft: 12, fontSize: 13, color: '#64748b' }}>
                  {t.rows.length} row{t.rows.length !== 1 ? 's' : ''}
                  {' \u2022 '}
                  {t.createdDate}
                </span>
              </div>
              <div style={{ display: 'flex', gap: 4 }}>
                <button onClick={() => handleView(t)}>View</button>
                <button onClick={() => handleDelete(t.id)}>Delete</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
