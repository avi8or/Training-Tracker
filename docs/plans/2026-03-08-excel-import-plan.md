# Excel Schedule Import — Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** One-off script that parses the Spring 2026 Excel schedule and outputs a JSON file importable via the Data page, auto-creating block templates, curriculums, pilots, and a tracker.

**Architecture:** Standalone TypeScript script run via `tsx`. Pure functions for event classification, Excel parsing, and data building — tested with vitest. Outputs an `ExportData`-compatible JSON file.

**Tech Stack:** `xlsx` (SheetJS) for Excel parsing, `tsx` for script execution, `uuid` for IDs, `vitest` for tests.

---

### Task 1: Install dependencies

**Step 1: Install xlsx and tsx**

Run: `npm install xlsx && npm install -D tsx`

**Step 2: Commit**

```bash
git add package.json package-lock.json
git commit -m "chore: add xlsx and tsx dependencies for schedule import"
```

---

### Task 2: Event classifier

**Files:**
- Create: `scripts/schedule-helpers.ts`
- Create: `scripts/__tests__/schedule-helpers.test.ts`

**Step 1: Write the failing test**

```typescript
// scripts/__tests__/schedule-helpers.test.ts
import { describe, it, expect } from 'vitest'
import { classifyEvent } from '../schedule-helpers'

describe('classifyEvent', () => {
  // Flight training
  it.each([
    'FLT 1', 'FLT 2', 'FLT 5 ',
    '135 Initial', '135 REC', '135 Rec', '135 training',
    'Rec 1', 'Rec 2', 'Rec 3',
    'PC12 IP', 'K100 IP',
  ])('classifies "%s" as flight', (val) => {
    expect(classifyEvent(val)).toBe('flight')
  })

  // Checkride
  it.each([
    'Check Rides', 'Checkride', 'Check Ride',
  ])('classifies "%s" as checkride', (val) => {
    expect(classifyEvent(val)).toBe('checkride')
  })

  // FLT+ (time build)
  it.each([
    'Time Build',
  ])('classifies "%s" as flt-plus', (val) => {
    expect(classifyEvent(val)).toBe('flt-plus')
  })

  // Fire training
  it.each([
    'Fire 1', 'Fire 2', 'Fire 3', 'Fire FLT',
  ])('classifies "%s" as fire', (val) => {
    expect(classifyEvent(val)).toBe('fire')
  })

  // Agency checkride / carding
  it.each([
    'CKA', 'K-100 CKA', 'K-100 CKA',
    'Card USFS', 'Card DOI', 'Card USFS/DOI', 'Card MSO',
    'Carding USFS', 'Carding BZN', 'Carding',
  ])('classifies "%s" as cka', (val) => {
    expect(classifyEvent(val)).toBe('cka')
  })

  // Excluded events return null
  it.each([
    '', 'T', 'Ground', 'Fire Ground', 'IP Ground',
    'CRM', 'Indoc', 'Sim', 'WX / MX', 'ALL HANDS',
    'ALL HANDS / Indoc', 'BH Diff', 'Mentor',
    'FLT Testing', 'Flight Testing', 'MOD',
    'Unavailable', 'X', 'Out of the country',
    'Denver For Baby Available by phone',
    'IP Meeting', 'IP Start', 'IP Training',
    'On Contract', 'START', 'Return PC12',
    'U',
  ])('excludes "%s" (returns null)', (val) => {
    expect(classifyEvent(val)).toBeNull()
  })
})
```

**Step 2: Run test to verify it fails**

Run: `npx vitest run scripts/__tests__/schedule-helpers.test.ts`
Expected: FAIL — `classifyEvent` does not exist

**Step 3: Implement classifyEvent**

```typescript
// scripts/schedule-helpers.ts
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

  // Checkride (before carding — "Check" should not match "Card")
  if (/check\s*ride/i.test(v)) return 'checkride'

  // Agency checkride / carding
  if (/^K?-?\d*\s*CKA$/i.test(v)) return 'cka'
  if (/card/i.test(v)) return 'cka'

  // Fire training
  if (/^Fire\s*(\d|FLT)/i.test(v)) return 'fire'

  // Time build → FLT+
  if (/time\s*build/i.test(v)) return 'flt-plus'

  return null
}
```

**Step 4: Run test to verify it passes**

Run: `npx vitest run scripts/__tests__/schedule-helpers.test.ts`
Expected: ALL PASS

**Step 5: Commit**

```bash
git add scripts/schedule-helpers.ts scripts/__tests__/schedule-helpers.test.ts
git commit -m "feat: add event classifier for schedule import"
```

---

### Task 3: Excel parser

**Files:**
- Modify: `scripts/schedule-helpers.ts`
- Modify: `scripts/__tests__/schedule-helpers.test.ts`

The parser reads the Excel and extracts structured pilot data. Each pilot has: name, airframe, curriculumType, and an ordered list of classified events across all months.

**Excel structure per month:**
- Row with month name in col[0]
- Header row: col[2]="Pilot", col[3]="Airframe", col[4]="Instructor", col[5]="CKA"
- Pilot rows: col[1]=curriculum type, col[2]=name, col[3]=airframe, col[7+]=daily events
- Aircraft rows (skip): col[1] is "Kodiak"/"PC-12"/"BE-350" or col[2] matches tail number pattern

**Step 1: Write the failing test**

```typescript
// Add to scripts/__tests__/schedule-helpers.test.ts
import { classifyEvent, parseScheduleRows } from '../schedule-helpers'
import type { RawPilotData } from '../schedule-helpers'

describe('parseScheduleRows', () => {
  it('extracts pilot data from a simple month section', () => {
    // Simulate a minimal month section as 2D string array
    const rows: (string | undefined)[][] = [
      ['MARCH', '', '', '', '', '', '', 'Sunday', 'Monday', 'Tuesday'],
      ['', '', 'Pilot', 'Airframe', 'Instructor', 'CKA', '', '1-Mar', '2-Mar', '3-Mar'],
      ['', 'Initial', 'John Doe', 'PC-12', '', '', '', 'FLT 1', '135 Initial', 'Ground'],
      ['', 'Recurrent', 'Jane Smith', 'K100', 'Yes', '', '', '135 REC', 'Check Rides', 'Time Build'],
      ['', '', '', '', '', '', '', '', '', ''],
      ['', 'Kodiak', 'N199KQ', '', '', '', '', '', '', ''],
    ]

    const pilots = parseScheduleRows(rows)
    expect(pilots).toHaveLength(2)

    expect(pilots[0].name).toBe('John Doe')
    expect(pilots[0].airframe).toBe('PC-12')
    expect(pilots[0].curriculumType).toBe('Initial')
    expect(pilots[0].events).toEqual([
      { category: 'flight', label: 'FLT 1' },
      { category: 'flight', label: '135 Initial' },
      // 'Ground' excluded
    ])

    expect(pilots[1].name).toBe('Jane Smith')
    expect(pilots[1].events).toEqual([
      { category: 'flight', label: '135 REC' },
      { category: 'checkride', label: 'Check Rides' },
      { category: 'flt-plus', label: 'Time Build' },
    ])
  })

  it('merges same pilot across multiple months', () => {
    const rows: (string | undefined)[][] = [
      ['MARCH', '', '', '', '', '', '', 'Monday'],
      ['', '', 'Pilot', 'Airframe', 'Instructor', 'CKA', '', '1-Mar'],
      ['', 'Initial', 'John Doe', 'PC-12', '', '', '', 'FLT 1'],
      ['', '', '', '', '', '', '', ''],
      ['APRIL', '', '', '', '', '', '', 'Tuesday'],
      ['', '', 'Pilot', 'Airframe', 'Instructor', 'CKA', '', '1-Apr'],
      ['', '', 'John Doe', 'PC-12', '', '', '', 'Fire 1'],
    ]

    const pilots = parseScheduleRows(rows)
    expect(pilots).toHaveLength(1)
    expect(pilots[0].events).toEqual([
      { category: 'flight', label: 'FLT 1' },
      { category: 'fire', label: 'Fire 1' },
    ])
  })

  it('skips aircraft rows', () => {
    const rows: (string | undefined)[][] = [
      ['MARCH', '', '', '', '', '', '', 'Monday'],
      ['', '', 'Pilot', 'Airframe', 'Instructor', 'CKA', '', '1-Mar'],
      ['', 'Initial', 'John Doe', 'PC-12', '', '', '', 'FLT 1'],
      ['', 'Kodiak', 'N199KQ', '', '', '', '', ''],
      ['', '', 'N200KQ', '', '', '', '', ''],
      ['', 'PC-12', 'N325FS', '', '', '', '', ''],
    ]

    const pilots = parseScheduleRows(rows)
    expect(pilots).toHaveLength(1)
    expect(pilots[0].name).toBe('John Doe')
  })
})
```

**Step 2: Run test to verify it fails**

Run: `npx vitest run scripts/__tests__/schedule-helpers.test.ts`
Expected: FAIL — `parseScheduleRows` does not exist

**Step 3: Implement parseScheduleRows**

```typescript
// Add to scripts/schedule-helpers.ts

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
    // Header row starts a pilot section
    if (isHeaderRow(row)) {
      inPilotSection = true
      continue
    }

    // Skip aircraft rows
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

    // Get or create pilot entry
    const key = name.toLowerCase()
    let pilot = pilotMap.get(key)
    if (!pilot) {
      pilot = { name, airframe, curriculumType, instructor, cka, events: [] }
      pilotMap.set(key, pilot)
    }
    // Update curriculum type if this row has one (later months may omit it)
    if (curriculumType && !pilot.curriculumType) {
      pilot.curriculumType = curriculumType
    }

    // Extract events from col 7 onward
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
```

**Step 4: Run test to verify it passes**

Run: `npx vitest run scripts/__tests__/schedule-helpers.test.ts`
Expected: ALL PASS

**Step 5: Commit**

```bash
git add scripts/schedule-helpers.ts scripts/__tests__/schedule-helpers.test.ts
git commit -m "feat: add Excel schedule parser"
```

---

### Task 4: Import data builder

**Files:**
- Modify: `scripts/schedule-helpers.ts`
- Modify: `scripts/__tests__/schedule-helpers.test.ts`

Builds `ExportData` (BlockTemplates, Curriculums, Pilots, Tracker) from parsed pilot data.

**Step 1: Write the failing test**

```typescript
// Add to scripts/__tests__/schedule-helpers.test.ts
import { classifyEvent, parseScheduleRows, buildImportData } from '../schedule-helpers'
import type { RawPilotData } from '../schedule-helpers'

describe('buildImportData', () => {
  const pilots: RawPilotData[] = [
    {
      name: 'Alice',
      airframe: 'PC-12',
      curriculumType: 'Initial',
      instructor: false,
      cka: false,
      events: [
        { category: 'flight', label: 'FLT 1' },
        { category: 'flight', label: '135 Initial' },
        { category: 'checkride', label: 'Check Rides' },
        { category: 'flt-plus', label: 'Time Build' },
        { category: 'fire', label: 'Fire 1' },
        { category: 'fire', label: 'Fire 2' },
        { category: 'cka', label: 'Card USFS' },
      ],
    },
    {
      name: 'Bob',
      airframe: 'PC-12',
      curriculumType: 'Initial',
      instructor: false,
      cka: false,
      events: [
        { category: 'flight', label: 'FLT 1' },
        { category: 'flight', label: '135 Initial' },
        { category: 'checkride', label: 'Check Rides' },
        { category: 'flt-plus', label: 'Time Build' },
        { category: 'fire', label: 'Fire 1' },
        { category: 'fire', label: 'Fire 2' },
        { category: 'cka', label: 'Card USFS' },
      ],
    },
  ]

  it('creates correct number of block templates', () => {
    const data = buildImportData(pilots, 'Test Tracker')
    // I-1, I-2 (flight), CK (checkride), FLT+ (flt-plus), FIRE-1, FIRE-2 (fire), CKA (cka)
    expect(data.blocks.length).toBe(7)
  })

  it('labels flight training blocks with I- prefix for Initial', () => {
    const data = buildImportData(pilots, 'Test Tracker')
    const fltBlocks = data.blocks.filter((b) => b.abbreviation.startsWith('I-'))
    expect(fltBlocks.map((b) => b.abbreviation)).toEqual(['I-1', 'I-2'])
  })

  it('creates one curriculum for the group', () => {
    const data = buildImportData(pilots, 'Test Tracker')
    expect(data.curriculums).toHaveLength(1)
    expect(data.curriculums[0].name).toBe('PC-12 Initial')
    expect(data.curriculums[0].sections).toHaveLength(5)
  })

  it('creates correct section block counts', () => {
    const data = buildImportData(pilots, 'Test Tracker')
    const sections = data.curriculums[0].sections
    expect(sections[0].label).toBe('Flight Training')
    expect(sections[0].blockIds).toHaveLength(2)
    expect(sections[1].label).toBe('Checkride')
    expect(sections[1].blockIds).toHaveLength(1)
    expect(sections[2].label).toBe('FLT+')
    expect(sections[2].blockIds).toHaveLength(1)
    expect(sections[3].label).toBe('Fire Training')
    expect(sections[3].blockIds).toHaveLength(2)
    expect(sections[4].label).toBe('Agency Checkride')
    expect(sections[4].blockIds).toHaveLength(1)
  })

  it('creates pilots', () => {
    const data = buildImportData(pilots, 'Test Tracker')
    expect(data.pilots).toHaveLength(2)
    expect(data.pilots[0].name).toBe('Alice')
    expect(data.pilots[0].airframe).toBe('PC-12')
  })

  it('creates tracker with rows for each pilot', () => {
    const data = buildImportData(pilots, 'Test Tracker')
    expect(data.trackers).toHaveLength(1)
    expect(data.trackers[0].rows).toHaveLength(2)
    expect(data.trackers[0].rows[0].pilotName).toBe('Alice')
  })

  it('uses R- prefix for Recurrent pilots', () => {
    const recPilots: RawPilotData[] = [{
      name: 'Carol',
      airframe: 'K100',
      curriculumType: 'Recurrent',
      instructor: false,
      cka: false,
      events: [
        { category: 'flight', label: '135 REC' },
        { category: 'flight', label: '135 REC' },
      ],
    }]
    const data = buildImportData(recPilots, 'Test')
    const fltBlocks = data.blocks.filter((b) => b.abbreviation.startsWith('R-'))
    expect(fltBlocks.map((b) => b.abbreviation)).toEqual(['R-1', 'R-2'])
  })

  it('omits empty sections', () => {
    const simplePilots: RawPilotData[] = [{
      name: 'Dan',
      airframe: 'PC-12',
      curriculumType: 'Initial',
      instructor: false,
      cka: false,
      events: [
        { category: 'flight', label: 'FLT 1' },
        { category: 'checkride', label: 'Check Rides' },
      ],
    }]
    const data = buildImportData(simplePilots, 'Test')
    const sections = data.curriculums[0].sections
    // Only Flight Training and Checkride — no FLT+, Fire, or CKA sections
    expect(sections).toHaveLength(2)
  })
})
```

**Step 2: Run test to verify it fails**

Run: `npx vitest run scripts/__tests__/schedule-helpers.test.ts`
Expected: FAIL — `buildImportData` does not exist

**Step 3: Implement buildImportData**

Add to `scripts/schedule-helpers.ts`:

```typescript
import { v4 as uuid } from 'uuid'

// Types matching src/types (duplicated to avoid import path issues with script)
interface BlockTemplate {
  id: string
  name: string
  abbreviation: string
  borderStyle: 'solid' | 'dashed' | 'bold' | 'double'
  borderWidth: number
  cornerFields: {
    position: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'
    label: string
    fieldStyle: 'box' | 'underline' | 'none'
    labelSize: number
    labelPosition: 'above' | 'below' | 'inside'
    padding: number
    margin: number
    fieldWidth: number
    fieldHeight: number
  }[]
  checkboxes: string[]
  bottomField: { label: string; fieldStyle: 'underline' | 'box' | 'none' }
}

interface Curriculum {
  id: string
  name: string
  sections: { label: string; blockIds: string[] }[]
}

interface Pilot {
  id: string
  name: string
  airframe: string
}

interface BlockInstance {
  templateId: string
  cornerValues: Record<string, string>
  checkboxValues: Record<string, boolean>
  bottomFieldValue: string
}

interface TrackerRow {
  pilotId: string
  pilotName: string
  airframe: string
  curriculumId: string
  blocks: BlockInstance[]
}

interface Tracker {
  id: string
  name: string
  createdDate: string
  infoColumnConfig: {
    width: number
    labels: { text: string; fieldStyle: 'underline' | 'box' | 'none'; labelSize: number }[]
  }
  rows: TrackerRow[]
}

export interface ExportData {
  blocks: BlockTemplate[]
  curriculums: Curriculum[]
  pilots: Pilot[]
  trackers: Tracker[]
}

const SECTION_ORDER: { category: EventCategory; label: string }[] = [
  { category: 'flight', label: 'Flight Training' },
  { category: 'checkride', label: 'Checkride' },
  { category: 'flt-plus', label: 'FLT+' },
  { category: 'fire', label: 'Fire Training' },
  { category: 'cka', label: 'Agency Checkride' },
]

const BORDER_STYLES: Record<EventCategory, { style: 'solid' | 'dashed' | 'bold' | 'double'; width: number }> = {
  flight: { style: 'solid', width: 2 },
  checkride: { style: 'bold', width: 4 },
  'flt-plus': { style: 'dashed', width: 2 },
  fire: { style: 'solid', width: 2 },
  cka: { style: 'double', width: 2 },
}

function makeCornerFields(): BlockTemplate['cornerFields'] {
  return [
    { position: 'top-left', label: 'ST', fieldStyle: 'box', labelSize: 0.7, labelPosition: 'above', padding: 2, margin: 2, fieldWidth: 12, fieldHeight: 6 },
    { position: 'top-right', label: 'FT', fieldStyle: 'box', labelSize: 0.7, labelPosition: 'above', padding: 2, margin: 2, fieldWidth: 12, fieldHeight: 6 },
    { position: 'bottom-left', label: 'RT', fieldStyle: 'box', labelSize: 0.7, labelPosition: 'below', padding: 2, margin: 2, fieldWidth: 12, fieldHeight: 6 },
    { position: 'bottom-right', label: 'ET', fieldStyle: 'box', labelSize: 0.7, labelPosition: 'below', padding: 2, margin: 2, fieldWidth: 12, fieldHeight: 6 },
  ]
}

function flightPrefix(curriculumType: string): string {
  return curriculumType.trim().toLowerCase() === 'recurrent' ? 'R' : 'I'
}

export function buildImportData(pilots: RawPilotData[], trackerName: string): ExportData {
  // Group pilots by curriculum type + airframe
  const groups = new Map<string, RawPilotData[]>()
  for (const p of pilots) {
    const key = `${p.airframe}|||${p.curriculumType}`
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key)!.push(p)
  }

  const allBlocks: BlockTemplate[] = []
  const allCurriculums: Curriculum[] = []
  const allPilots: Pilot[] = []
  const allRows: TrackerRow[] = []

  // Track created templates by abbreviation to avoid duplicates across groups
  const templatesByAbbrev = new Map<string, BlockTemplate>()

  function getOrCreateTemplate(abbrev: string, name: string, category: EventCategory): BlockTemplate {
    if (templatesByAbbrev.has(abbrev)) return templatesByAbbrev.get(abbrev)!
    const { style, width } = BORDER_STYLES[category]
    const tmpl: BlockTemplate = {
      id: uuid(),
      name,
      abbreviation: abbrev,
      borderStyle: style,
      borderWidth: width,
      cornerFields: makeCornerFields(),
      checkboxes: [],
      bottomField: { label: 'Instructor', fieldStyle: 'underline' },
    }
    templatesByAbbrev.set(abbrev, tmpl)
    allBlocks.push(tmpl)
    return tmpl
  }

  for (const [key, group] of groups) {
    const [airframe, curriculumType] = key.split('|||')
    const representative = group[0]
    const prefix = flightPrefix(curriculumType)

    // Count events per category from representative pilot
    const eventsByCategory = new Map<EventCategory, number>()
    for (const ev of representative.events) {
      eventsByCategory.set(ev.category, (eventsByCategory.get(ev.category) ?? 0) + 1)
    }

    // Build sections and block IDs
    const sections: { label: string; blockIds: string[] }[] = []
    for (const { category, label } of SECTION_ORDER) {
      const count = eventsByCategory.get(category) ?? 0
      if (count === 0) continue

      const blockIds: string[] = []
      for (let i = 1; i <= count; i++) {
        let abbrev: string
        let tmplName: string
        if (category === 'flight') {
          abbrev = `${prefix}-${i}`
          tmplName = `${curriculumType} Flight ${i}`
        } else if (category === 'fire') {
          abbrev = `FIRE-${i}`
          tmplName = `Fire Training ${i}`
        } else if (category === 'checkride') {
          abbrev = 'CK'
          tmplName = 'Checkride'
        } else if (category === 'flt-plus') {
          abbrev = 'FLT+'
          tmplName = 'Extra Flight'
        } else {
          abbrev = 'CKA'
          tmplName = 'Agency Checkride'
        }

        const tmpl = getOrCreateTemplate(abbrev, tmplName, category)
        blockIds.push(tmpl.id)
      }
      sections.push({ label, blockIds })
    }

    // Create curriculum
    const curriculum: Curriculum = {
      id: uuid(),
      name: `${airframe} ${curriculumType}`.trim(),
      sections,
    }
    allCurriculums.push(curriculum)

    // Create pilots and tracker rows
    for (const p of group) {
      const pilotId = uuid()
      allPilots.push({ id: pilotId, name: p.name, airframe: p.airframe })

      // Build block instances from curriculum sections
      const blocks: BlockInstance[] = []
      for (const section of sections) {
        for (const templateId of section.blockIds) {
          blocks.push({
            templateId,
            cornerValues: {
              'top-left': '',
              'top-right': '',
              'bottom-left': '',
              'bottom-right': '',
            },
            checkboxValues: {},
            bottomFieldValue: '',
          })
        }
      }

      allRows.push({
        pilotId,
        pilotName: p.name,
        airframe: p.airframe,
        curriculumId: curriculum.id,
        blocks,
      })
    }
  }

  const tracker: Tracker = {
    id: uuid(),
    name: trackerName,
    createdDate: new Date().toISOString(),
    infoColumnConfig: {
      width: 60,
      labels: [
        { text: 'Pilot Name', fieldStyle: 'underline', labelSize: 0.6 },
        { text: 'Airframe', fieldStyle: 'underline', labelSize: 0.6 },
        { text: 'Curriculum', fieldStyle: 'underline', labelSize: 0.6 },
      ],
    },
    rows: allRows,
  }

  return {
    blocks: allBlocks,
    curriculums: allCurriculums,
    pilots: allPilots,
    trackers: [tracker],
  }
}
```

**Step 4: Run test to verify it passes**

Run: `npx vitest run scripts/__tests__/schedule-helpers.test.ts`
Expected: ALL PASS

**Step 5: Commit**

```bash
git add scripts/schedule-helpers.ts scripts/__tests__/schedule-helpers.test.ts
git commit -m "feat: add import data builder for schedule import"
```

---

### Task 5: Main import script

**Files:**
- Create: `scripts/import-schedule.ts`

**Step 1: Write the main script**

```typescript
// scripts/import-schedule.ts
import * as XLSX from 'xlsx'
import * as fs from 'fs'
import * as path from 'path'
import { parseScheduleRows, buildImportData } from './schedule-helpers'

const EXCEL_PATH = path.resolve(__dirname, '../docs/Draft Spring Training Schedule 2026.xlsx')
const OUTPUT_PATH = path.resolve(__dirname, 'import-output.json')

function main() {
  console.log('Reading Excel file...')
  const workbook = XLSX.readFile(EXCEL_PATH)
  const sheet = workbook.Sheets[workbook.SheetNames[0]]
  const rows: (string | undefined)[][] = XLSX.utils.sheet_to_json(sheet, {
    header: 1,
    defval: '',
    raw: false,
  })

  console.log(`Parsed ${rows.length} rows from sheet "${workbook.SheetNames[0]}"`)

  const pilots = parseScheduleRows(rows)
  console.log(`Found ${pilots.length} pilots:`)
  for (const p of pilots) {
    const flightCount = p.events.length
    console.log(`  ${p.name} (${p.airframe}, ${p.curriculumType || 'unknown'}) — ${flightCount} flight events`)
  }

  const data = buildImportData(pilots, 'Spring 2026')
  console.log(`\nGenerated:`)
  console.log(`  ${data.blocks.length} block templates`)
  console.log(`  ${data.curriculums.length} curriculums`)
  console.log(`  ${data.pilots.length} pilots`)
  console.log(`  ${data.trackers[0].rows.length} tracker rows`)

  for (const c of data.curriculums) {
    const blockCount = c.sections.reduce((sum, s) => sum + s.blockIds.length, 0)
    console.log(`  Curriculum "${c.name}": ${c.sections.length} sections, ${blockCount} blocks`)
  }

  fs.writeFileSync(OUTPUT_PATH, JSON.stringify(data, null, 2))
  console.log(`\nOutput written to: ${OUTPUT_PATH}`)
  console.log('Import this file via the Data page in the app.')
}

main()
```

**Step 2: Run the script**

Run: `npx tsx scripts/import-schedule.ts`

Review console output. Verify:
- All expected pilots are detected
- Event counts look reasonable
- No pilots are missing or duplicated
- Curriculum groups make sense

**Step 3: Inspect the output file**

Run: `cat scripts/import-output.json | head -100` — spot-check structure

**Step 4: Commit**

```bash
git add scripts/import-schedule.ts
git commit -m "feat: add main schedule import script"
```

---

### Task 6: Import and verify

**Step 1: Start the dev server**

Run: `npm run dev`

**Step 2: Import the JSON**

1. Open the app in browser
2. Navigate to Import / Export page
3. Click "Import JSON File"
4. Select `scripts/import-output.json`
5. Should see "Full backup imported successfully."

**Step 3: Verify in app**

1. Check Block Editor — should see all generated templates (I-1, I-2, ..., CK, FLT+, FIRE-1, ..., CKA)
2. Check Curriculum Builder — should see curriculum groups (PC-12 Initial, K100 Recurrent, etc.)
3. Check Pilot Roster — should see all pilots
4. Check Trackers — should see "Spring 2026" with rows for each pilot

**Step 4: Final commit**

```bash
git add -A
git commit -m "feat: complete schedule import with output data"
```

---

## Notes

- `scripts/import-schedule.ts` is kept for reference — not wired into the app build.
- If any curriculum grouping looks wrong after import, edit via Curriculum Builder.
- If block labels need adjusting, edit via Block Editor.
- The `scripts/import-output.json` file is gitignored (generated artifact) — add to `.gitignore` if desired.
