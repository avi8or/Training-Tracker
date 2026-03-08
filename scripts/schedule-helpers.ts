export type EventCategory = 'flight' | 'checkride' | 'flt-plus' | 'fire' | 'cka'

export function classifyEvent(cellValue: string): EventCategory | null {
  const v = cellValue.trim()
  if (!v) return null

  // Flight training
  if (/^FLT\s*\d/i.test(v)) return 'flight'
  if (/^135\s*(Initial|REC|Rec|training)/i.test(v)) return 'flight'
  if (/^Rec\s*\d/i.test(v)) return 'flight'
  if (/^PC12\s*IP$/i.test(v)) return 'flight'
  if (/^K100\s*IP$/i.test(v)) return 'flight'

  // Checkride (before carding -- "Check" should not match "Card")
  if (/check\s*ride/i.test(v)) return 'checkride'

  // Agency checkride / carding
  if (/^K?-?\d*\s*CKA$/i.test(v)) return 'cka'
  if (/card/i.test(v)) return 'cka'

  // Fire training
  if (/^Fire\s*(\d|FLT)/i.test(v)) return 'fire'

  // Time build -> FLT+
  if (/time\s*build/i.test(v)) return 'flt-plus'

  return null
}

export interface PilotEvent {
  category: EventCategory
  label: string
}

export interface RawPilotData {
  name: string
  airframe: string
  curriculumType: string
  instructor: boolean
  cka: boolean
  events: PilotEvent[]
}

const AIRCRAFT_TYPES = ['kodiak', 'pc-12', 'be-350', 'be350']
const TAIL_PATTERN = /^N?\d{3}/

function isAircraftRow(row: (string | undefined)[]): boolean {
  const col1 = (row[1] ?? '').trim().toLowerCase()
  const col2 = (row[2] ?? '').trim()
  if (AIRCRAFT_TYPES.includes(col1)) return true
  if (TAIL_PATTERN.test(col2)) return true
  return false
}

function isHeaderRow(row: (string | undefined)[]): boolean {
  return (row[2] ?? '').trim() === 'Pilot'
}

export function parseScheduleRows(rows: (string | undefined)[][]): RawPilotData[] {
  const pilotMap = new Map<string, RawPilotData>()
  let inPilotSection = false

  for (const row of rows) {
    if (isHeaderRow(row)) {
      inPilotSection = true
      continue
    }

    if (isAircraftRow(row)) {
      inPilotSection = false
      continue
    }

    if (!inPilotSection) continue

    const name = (row[2] ?? '').trim()
    if (!name) continue

    const curriculumType = (row[1] ?? '').trim()
    const airframe = (row[3] ?? '').trim()
    const instructor = (row[4] ?? '').trim().toLowerCase() === 'yes'
    const cka = (row[5] ?? '').trim().toLowerCase() === 'yes'

    const key = name.toLowerCase()
    let pilot = pilotMap.get(key)
    if (!pilot) {
      pilot = { name, airframe, curriculumType, instructor, cka, events: [] }
      pilotMap.set(key, pilot)
    }
    if (curriculumType && !pilot.curriculumType) {
      pilot.curriculumType = curriculumType
    }

    for (let i = 7; i < row.length; i++) {
      const cell = (row[i] ?? '').trim()
      if (!cell) continue
      const category = classifyEvent(cell)
      if (category) {
        pilot.events.push({ category, label: cell })
      }
    }
  }

  return Array.from(pilotMap.values())
}
