import { useRef } from 'react'
import {
  exportAll,
  importAll,
  getBlocks,
  getCurriculums,
  getPilots,
  getTrackers,
  type ExportData,
} from '../store/store'

function downloadJson(data: unknown, filename: string) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

export function DataPage() {
  const fileInputRef = useRef<HTMLInputElement>(null)

  function handleImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result as string)

        if (data.blocks || data.curriculums || data.pilots || data.trackers) {
          importAll(data as ExportData)
          alert('Full backup imported successfully.')
          return
        }

        if (Array.isArray(data) && data.length > 0) {
          const first = data[0]

          if ('abbreviation' in first) {
            importAll({ blocks: data, curriculums: [], pilots: [], trackers: [] })
            alert('Block templates imported successfully.')
            return
          }

          if ('sections' in first) {
            importAll({ blocks: [], curriculums: data, pilots: [], trackers: [] })
            alert('Curriculums imported successfully.')
            return
          }

          if ('airframe' in first && !('curriculumId' in first)) {
            importAll({ blocks: [], curriculums: [], pilots: data, trackers: [] })
            alert('Pilot roster imported successfully.')
            return
          }

          if ('rows' in first) {
            importAll({ blocks: [], curriculums: [], pilots: [], trackers: data })
            alert('Trackers imported successfully.')
            return
          }
        }

        alert('Unrecognized format. Could not determine data type.')
      } catch {
        alert('Error reading file. Make sure it is valid JSON.')
      }
    }
    reader.readAsText(file)

    // Reset the input so the same file can be re-selected
    e.target.value = ''
  }

  return (
    <div>
      <h2>Import / Export</h2>

      <div className="form-section" style={{ maxWidth: 400 }}>
        <h3>Export</h3>

        <button onClick={() => downloadJson(exportAll(), 'training-tracker-backup.json')}>
          Export Everything (full backup)
        </button>

        <button onClick={() => downloadJson(getBlocks(), 'blocks.json')}>
          Export Block Templates
        </button>

        <button onClick={() => downloadJson(getCurriculums(), 'curriculums.json')}>
          Export Curriculums
        </button>

        <button onClick={() => downloadJson(getPilots(), 'pilots.json')}>
          Export Pilot Roster
        </button>

        <button onClick={() => downloadJson(getTrackers(), 'trackers.json')}>
          Export Trackers
        </button>
      </div>

      <div className="form-section" style={{ maxWidth: 400 }}>
        <h3>Import</h3>

        <p>
          Import a previously exported JSON file. The importer will automatically detect whether
          the file is a full backup or a single entity type (blocks, curriculums, pilots, or
          trackers). Existing records with matching IDs will be overwritten.
        </p>

        <input
          ref={fileInputRef}
          type="file"
          accept=".json"
          style={{ display: 'none' }}
          onChange={handleImport}
        />

        <button onClick={() => fileInputRef.current?.click()}>
          Import JSON File
        </button>
      </div>
    </div>
  )
}
