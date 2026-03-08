import { v4 as uuid } from 'uuid'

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

    // Merge by name + airframe so pilots training on multiple airframes get separate rows
    const key = `${name.toLowerCase()}|||${airframe.toLowerCase()}`
    let pilot = pilotMap.get(key)
    if (!pilot) {
      pilot = { name, airframe, curriculumType, instructor, cka, events: [] }
      pilotMap.set(key, pilot)
    }
    // Always update to latest non-empty type (later months have more accurate labels)
    if (curriculumType) {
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

  // Filter out entries with no flight events (noise rows)
  return Array.from(pilotMap.values()).filter((p) => p.events.length > 0)
}

// ---------- Types for export data ----------

type CornerPosition = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'
type FieldStyle = 'underline' | 'box' | 'none'
type LabelPosition = 'above' | 'below' | 'inside'
type BorderStyle = 'solid' | 'dashed' | 'bold' | 'double'

interface CornerField {
  position: CornerPosition
  label: string
  fieldStyle: FieldStyle
  labelSize: number
  labelPosition: LabelPosition
  padding: number
  margin: number
  fieldWidth: number
  fieldHeight: number
}

interface BottomField {
  label: string
  fieldStyle: FieldStyle
}

interface BlockTemplate {
  id: string
  name: string
  abbreviation: string
  borderStyle: BorderStyle
  borderWidth: number
  cornerFields: CornerField[]
  checkboxes: string[]
  bottomField: BottomField
}

interface CurriculumSection {
  label: string
  blockIds: string[]
}

interface Curriculum {
  id: string
  name: string
  sections: CurriculumSection[]
}

interface Pilot {
  id: string
  name: string
  airframe: string
  unit?: string
  notes?: string
}

interface InfoColumnLabel {
  text: string
  fieldStyle: FieldStyle
  labelSize: number
}

interface InfoColumnConfig {
  width: number
  labels: InfoColumnLabel[]
}

interface BlockInstance {
  templateId: string
  cornerValues: Record<string, string>
  checkboxValues: Record<string, boolean>
  bottomFieldValue: string
}

interface TrackerRow {
  pilotId?: string
  pilotName: string
  airframe: string
  curriculumId: string
  blocks: BlockInstance[]
}

interface Tracker {
  id: string
  name: string
  createdDate: string
  infoColumnConfig: InfoColumnConfig
  rows: TrackerRow[]
}

export interface ExportData {
  blocks: BlockTemplate[]
  curriculums: Curriculum[]
  pilots: Pilot[]
  trackers: Tracker[]
}

// ---------- Constants ----------

const CORNER_FIELDS: CornerField[] = [
  { position: 'top-left', label: 'ST', fieldStyle: 'box', labelSize: 0.7, labelPosition: 'above', padding: 2, margin: 2, fieldWidth: 12, fieldHeight: 6 },
  { position: 'top-right', label: 'FT', fieldStyle: 'box', labelSize: 0.7, labelPosition: 'above', padding: 2, margin: 2, fieldWidth: 12, fieldHeight: 6 },
  { position: 'bottom-left', label: 'RT', fieldStyle: 'box', labelSize: 0.7, labelPosition: 'below', padding: 2, margin: 2, fieldWidth: 12, fieldHeight: 6 },
  { position: 'bottom-right', label: 'ET', fieldStyle: 'box', labelSize: 0.7, labelPosition: 'below', padding: 2, margin: 2, fieldWidth: 12, fieldHeight: 6 },
]

const SECTION_ORDER: { category: EventCategory; label: string }[] = [
  { category: 'flight', label: 'Flight Training' },
  { category: 'checkride', label: 'Checkride' },
  { category: 'flt-plus', label: 'FLT+' },
  { category: 'fire', label: 'Fire Training' },
  { category: 'cka', label: 'Agency Checkride' },
]

const BORDER_STYLES: Record<EventCategory, { style: BorderStyle; width: number }> = {
  flight: { style: 'solid', width: 2 },
  checkride: { style: 'bold', width: 4 },
  'flt-plus': { style: 'dashed', width: 2 },
  fire: { style: 'solid', width: 2 },
  cka: { style: 'double', width: 2 },
}

// ---------- Builder ----------

function flightPrefix(curriculumType: string): string {
  return curriculumType.toLowerCase().startsWith('rec') ? 'R' : 'I'
}

function abbreviationForCategory(
  category: EventCategory,
  index: number,
  curriculumType: string,
): string {
  switch (category) {
    case 'flight':
      return `${flightPrefix(curriculumType)}-${index + 1}`
    case 'checkride':
      return 'CK'
    case 'flt-plus':
      return 'FLT+'
    case 'fire':
      return `FIRE-${index + 1}`
    case 'cka':
      return 'CKA'
  }
}

function makeBlockTemplate(abbreviation: string, category: EventCategory): BlockTemplate {
  const border = BORDER_STYLES[category]
  return {
    id: uuid(),
    name: abbreviation,
    abbreviation,
    borderStyle: border.style,
    borderWidth: border.width,
    cornerFields: CORNER_FIELDS.map((f) => ({ ...f })),
    checkboxes: [],
    bottomField: { label: 'Instructor', fieldStyle: 'underline' },
  }
}

export function buildImportData(pilots: RawPilotData[], trackerName: string): ExportData {
  // Group pilots by curriculum key (curriculumType + airframe)
  const groups = new Map<string, RawPilotData[]>()
  for (const p of pilots) {
    const key = `${p.curriculumType}||${p.airframe}`
    const arr = groups.get(key) ?? []
    arr.push(p)
    groups.set(key, arr)
  }

  // Shared block template registry: abbreviation -> BlockTemplate
  const templateMap = new Map<string, BlockTemplate>()

  const curriculums: Curriculum[] = []
  // Map group key -> curriculum for reliable lookup
  const curriculumByKey = new Map<string, Curriculum>()

  for (const [groupKey, groupPilots] of groups) {
    const representative = groupPilots[0]
    const currName = `${representative.airframe} ${representative.curriculumType}`.trim()

    // Count events per category from the representative pilot
    const categoryEvents = new Map<EventCategory, number>()
    for (const ev of representative.events) {
      const count = categoryEvents.get(ev.category) ?? 0
      categoryEvents.set(ev.category, count + 1)
    }

    // Build sections in defined order, skipping empty ones
    const sections: CurriculumSection[] = []
    for (const sec of SECTION_ORDER) {
      const count = categoryEvents.get(sec.category) ?? 0
      if (count === 0) continue

      const blockIds: string[] = []

      if (sec.category === 'checkride' || sec.category === 'flt-plus' || sec.category === 'cka') {
        // Single-template categories — reuse one template regardless of count
        const abbr = abbreviationForCategory(sec.category, 0, representative.curriculumType)
        if (!templateMap.has(abbr)) {
          templateMap.set(abbr, makeBlockTemplate(abbr, sec.category))
        }
        for (let i = 0; i < count; i++) {
          blockIds.push(templateMap.get(abbr)!.id)
        }
      } else {
        // Numbered categories (flight, fire) — one template per index
        for (let i = 0; i < count; i++) {
          const abbr = abbreviationForCategory(sec.category, i, representative.curriculumType)
          if (!templateMap.has(abbr)) {
            templateMap.set(abbr, makeBlockTemplate(abbr, sec.category))
          }
          blockIds.push(templateMap.get(abbr)!.id)
        }
      }

      sections.push({ label: sec.label, blockIds })
    }

    const curriculum: Curriculum = {
      id: uuid(),
      name: currName,
      sections,
    }
    curriculums.push(curriculum)
    curriculumByKey.set(groupKey, curriculum)
  }

  // Build pilot entities
  const pilotEntities: Pilot[] = pilots.map((p) => ({
    id: uuid(),
    name: p.name,
    airframe: p.airframe,
  }))

  // Build tracker rows
  const rows: TrackerRow[] = pilots.map((p, idx) => {
    const key = `${p.curriculumType}||${p.airframe}`
    const curriculum = curriculumByKey.get(key)!

    // Collect all block template IDs from the curriculum sections
    const allBlockIds = curriculum.sections.flatMap((s) => s.blockIds)

    const blocks: BlockInstance[] = allBlockIds.map((templateId) => ({
      templateId,
      cornerValues: {},
      checkboxValues: {},
      bottomFieldValue: '',
    }))

    return {
      pilotId: pilotEntities[idx].id,
      pilotName: p.name,
      airframe: p.airframe,
      curriculumId: curriculum.id,
      blocks,
    }
  })

  const tracker: Tracker = {
    id: uuid(),
    name: trackerName,
    createdDate: new Date().toISOString().split('T')[0],
    infoColumnConfig: {
      width: 120,
      labels: [
        { text: 'Name', fieldStyle: 'none', labelSize: 1 },
        { text: 'Airframe', fieldStyle: 'none', labelSize: 0.8 },
      ],
    },
    rows,
  }

  return {
    blocks: Array.from(templateMap.values()),
    curriculums,
    pilots: pilotEntities,
    trackers: [tracker],
  }
}
