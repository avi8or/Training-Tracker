# Training Tracker Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build a single-file React app that generates printable SVG training trackers with configurable blocks, curriculums, pilot roster, and drag-and-drop editing.

**Architecture:** React SPA built with Vite, rendered to a single HTML file via vite-plugin-singlefile. All tracker visuals rendered as SVG with relative units for scale-independence. Data persisted in localStorage with JSON export/import for sharing.

**Tech Stack:** React 18, Vite, TypeScript, vite-plugin-singlefile, @dnd-kit/core + @dnd-kit/sortable, vitest + @testing-library/react, uuid

---

### Task 1: Project Scaffolding

**Files:**
- Create: `package.json`
- Create: `vite.config.ts`
- Create: `tsconfig.json`
- Create: `tsconfig.node.json`
- Create: `index.html`
- Create: `src/main.tsx`
- Create: `src/App.tsx`
- Create: `src/App.css`
- Create: `src/vite-env.d.ts`

**Step 1: Scaffold Vite + React + TypeScript project**

Run:
```bash
cd "/Users/tylermiller/Projects/Training Tracker"
npm create vite@latest . -- --template react-ts
```

If prompted about existing directory, select "Ignore files and continue".

**Step 2: Install dependencies**

```bash
npm install
npm install @dnd-kit/core @dnd-kit/sortable @dnd-kit/utilities uuid
npm install -D vite-plugin-singlefile @types/uuid vitest @testing-library/react @testing-library/jest-dom jsdom
```

**Step 3: Configure vite-plugin-singlefile**

Replace `vite.config.ts`:

```ts
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'

export default defineConfig(({ mode }) => ({
  plugins: [
    react(),
    ...(mode === 'singlefile' ? [viteSingleFile()] : []),
  ],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/test-setup.ts',
  },
}))
```

**Step 4: Create test setup file**

Create `src/test-setup.ts`:
```ts
import '@testing-library/jest-dom'
```

**Step 5: Add build:single script to package.json**

Add to `"scripts"`:
```json
{
  "build:single": "vite build --mode singlefile",
  "test": "vitest",
  "test:run": "vitest run"
}
```

**Step 6: Verify setup**

```bash
npm run dev
```
Expected: Dev server starts, default Vite React page loads.

```bash
npm run build:single
```
Expected: `dist/index.html` is a single self-contained file.

**Step 7: Initialize git and commit**

```bash
git init
echo "node_modules\ndist\n.DS_Store" > .gitignore
git add -A
git commit -m "chore: scaffold Vite + React + TypeScript project with single-file build"
```

---

### Task 2: Data Model Types

**Files:**
- Create: `src/types/block.ts`
- Create: `src/types/curriculum.ts`
- Create: `src/types/pilot.ts`
- Create: `src/types/tracker.ts`
- Create: `src/types/index.ts`

**Step 1: Create block types**

Create `src/types/block.ts`:
```ts
export type CornerPosition = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'
export type FieldStyle = 'underline' | 'box'
export type LabelPosition = 'above' | 'below' | 'inside'
export type BorderStyle = 'solid' | 'dashed' | 'bold' | 'double'

export interface CornerField {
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

export interface BottomField {
  label: string
  fieldStyle: FieldStyle
}

export interface BlockTemplate {
  id: string
  name: string
  abbreviation: string
  borderStyle: BorderStyle
  cornerFields: CornerField[]
  checkboxes: string[]
  bottomField: BottomField
}
```

**Step 2: Create curriculum types**

Create `src/types/curriculum.ts`:
```ts
export interface CurriculumSection {
  label: string
  blockIds: string[]
}

export interface Curriculum {
  id: string
  name: string
  sections: CurriculumSection[]
}
```

**Step 3: Create pilot types**

Create `src/types/pilot.ts`:
```ts
export interface Pilot {
  id: string
  name: string
  airframe: string
  unit?: string
  notes?: string
}
```

**Step 4: Create tracker types**

Create `src/types/tracker.ts`:
```ts
export type FieldStyle = 'underline' | 'box'

export interface InfoColumnLabel {
  text: string
  fieldStyle: FieldStyle
  labelSize: number
}

export interface InfoColumnConfig {
  width: number
  labels: InfoColumnLabel[]
}

export interface BlockInstance {
  templateId: string
  cornerValues: Record<string, string>
  checkboxValues: Record<string, boolean>
  bottomFieldValue: string
}

export interface TrackerRow {
  pilotId?: string
  pilotName: string
  airframe: string
  curriculumId: string
  blocks: BlockInstance[]
}

export interface Tracker {
  id: string
  name: string
  createdDate: string
  infoColumnConfig: InfoColumnConfig
  rows: TrackerRow[]
}
```

**Step 5: Create barrel export**

Create `src/types/index.ts`:
```ts
export * from './block'
export * from './curriculum'
export * from './pilot'
export type { InfoColumnConfig, InfoColumnLabel, BlockInstance, TrackerRow, Tracker } from './tracker'
```

Note: Re-export tracker types selectively to avoid `FieldStyle` name collision (it's defined in both block.ts and tracker.ts). Alternatively, remove `FieldStyle` from tracker.ts and import from block.ts:

Actually, fix this by removing the duplicate. Edit `src/types/tracker.ts` to import from block:
```ts
import type { FieldStyle } from './block'
```
And remove the local `FieldStyle` type.

Then `src/types/index.ts` becomes:
```ts
export * from './block'
export * from './curriculum'
export * from './pilot'
export * from './tracker'
```

**Step 6: Commit**

```bash
git add src/types
git commit -m "feat: add TypeScript data model types"
```

---

### Task 3: localStorage Persistence Layer

**Files:**
- Create: `src/hooks/useLocalStorage.ts`
- Create: `src/store/defaults.ts`
- Create: `src/store/store.ts`
- Create: `src/store/__tests__/store.test.ts`

**Step 1: Write failing test for storage**

Create `src/store/__tests__/store.test.ts`:
```ts
import { describe, it, expect, beforeEach } from 'vitest'
import {
  getBlocks,
  saveBlock,
  deleteBlock,
  getCurriculums,
  saveCurriculum,
  deleteCurriculum,
  getPilots,
  savePilot,
  deletePilot,
  getTrackers,
  saveTracker,
  deleteTracker,
  exportAll,
  importAll,
} from '../store'
import type { BlockTemplate } from '../../types'

beforeEach(() => {
  localStorage.clear()
})

describe('block storage', () => {
  const block: BlockTemplate = {
    id: 'b1',
    name: 'Test Block',
    abbreviation: 'TB',
    borderStyle: 'solid',
    cornerFields: [
      {
        position: 'top-left',
        label: 'ST',
        fieldStyle: 'underline',
        labelSize: 1,
        labelPosition: 'above',
        padding: 2,
        margin: 2,
        fieldWidth: 10,
        fieldHeight: 5,
      },
    ],
    checkboxes: ['Ground Complete'],
    bottomField: { label: 'Instructor', fieldStyle: 'underline' },
  }

  it('saves and retrieves blocks', () => {
    saveBlock(block)
    expect(getBlocks()).toEqual([block])
  })

  it('deletes a block by id', () => {
    saveBlock(block)
    deleteBlock('b1')
    expect(getBlocks()).toEqual([])
  })

  it('updates an existing block', () => {
    saveBlock(block)
    const updated = { ...block, name: 'Updated' }
    saveBlock(updated)
    expect(getBlocks()).toEqual([updated])
  })
})

describe('export/import', () => {
  it('exports all data and imports it back', () => {
    const block: BlockTemplate = {
      id: 'b1',
      name: 'Test',
      abbreviation: 'T',
      borderStyle: 'solid',
      cornerFields: [],
      checkboxes: [],
      bottomField: { label: 'Instructor', fieldStyle: 'underline' },
    }
    saveBlock(block)

    const exported = exportAll()
    localStorage.clear()
    expect(getBlocks()).toEqual([])

    importAll(exported)
    expect(getBlocks()).toEqual([block])
  })
})
```

**Step 2: Run test to verify it fails**

```bash
npm run test:run
```
Expected: FAIL — modules not found.

**Step 3: Implement store**

Create `src/store/store.ts`:
```ts
import type { BlockTemplate, Curriculum, Pilot, Tracker } from '../types'

const KEYS = {
  blocks: 'tt-blocks',
  curriculums: 'tt-curriculums',
  pilots: 'tt-pilots',
  trackers: 'tt-trackers',
} as const

function read<T>(key: string): T[] {
  const raw = localStorage.getItem(key)
  return raw ? JSON.parse(raw) : []
}

function write<T>(key: string, data: T[]): void {
  localStorage.setItem(key, JSON.stringify(data))
}

function saveEntity<T extends { id: string }>(key: string, entity: T): void {
  const list = read<T>(key)
  const idx = list.findIndex((e) => e.id === entity.id)
  if (idx >= 0) list[idx] = entity
  else list.push(entity)
  write(key, list)
}

function deleteEntity<T extends { id: string }>(key: string, id: string): void {
  const list = read<T>(key)
  write(key, list.filter((e) => e.id !== id))
}

// Blocks
export const getBlocks = () => read<BlockTemplate>(KEYS.blocks)
export const saveBlock = (b: BlockTemplate) => saveEntity(KEYS.blocks, b)
export const deleteBlock = (id: string) => deleteEntity<BlockTemplate>(KEYS.blocks, id)

// Curriculums
export const getCurriculums = () => read<Curriculum>(KEYS.curriculums)
export const saveCurriculum = (c: Curriculum) => saveEntity(KEYS.curriculums, c)
export const deleteCurriculum = (id: string) => deleteEntity<Curriculum>(KEYS.curriculums, id)

// Pilots
export const getPilots = () => read<Pilot>(KEYS.pilots)
export const savePilot = (p: Pilot) => saveEntity(KEYS.pilots, p)
export const deletePilot = (id: string) => deleteEntity<Pilot>(KEYS.pilots, id)

// Trackers
export const getTrackers = () => read<Tracker>(KEYS.trackers)
export const saveTracker = (t: Tracker) => saveEntity(KEYS.trackers, t)
export const deleteTracker = (id: string) => deleteEntity<Tracker>(KEYS.trackers, id)

// Export/Import
export interface ExportData {
  blocks: BlockTemplate[]
  curriculums: Curriculum[]
  pilots: Pilot[]
  trackers: Tracker[]
}

export function exportAll(): ExportData {
  return {
    blocks: getBlocks(),
    curriculums: getCurriculums(),
    pilots: getPilots(),
    trackers: getTrackers(),
  }
}

export function importAll(data: ExportData): void {
  if (data.blocks) data.blocks.forEach(saveBlock)
  if (data.curriculums) data.curriculums.forEach(saveCurriculum)
  if (data.pilots) data.pilots.forEach(savePilot)
  if (data.trackers) data.trackers.forEach(saveTracker)
}
```

**Step 4: Run tests to verify they pass**

```bash
npm run test:run
```
Expected: All PASS.

**Step 5: Create default block templates**

Create `src/store/defaults.ts`:
```ts
import { v4 as uuid } from 'uuid'
import type { BlockTemplate } from '../types'

function makeCornerFields() {
  return [
    { position: 'top-left' as const, label: 'ST', fieldStyle: 'box' as const, labelSize: 0.7, labelPosition: 'above' as const, padding: 2, margin: 2, fieldWidth: 12, fieldHeight: 6 },
    { position: 'top-right' as const, label: 'FT', fieldStyle: 'box' as const, labelSize: 0.7, labelPosition: 'above' as const, padding: 2, margin: 2, fieldWidth: 12, fieldHeight: 6 },
    { position: 'bottom-left' as const, label: 'RT', fieldStyle: 'box' as const, labelSize: 0.7, labelPosition: 'below' as const, padding: 2, margin: 2, fieldWidth: 12, fieldHeight: 6 },
    { position: 'bottom-right' as const, label: 'ET', fieldStyle: 'box' as const, labelSize: 0.7, labelPosition: 'below' as const, padding: 2, margin: 2, fieldWidth: 12, fieldHeight: 6 },
  ]
}

export const DEFAULT_BLOCKS: BlockTemplate[] = [
  {
    id: uuid(),
    name: 'Initial Qualification',
    abbreviation: 'IQ',
    borderStyle: 'solid',
    cornerFields: makeCornerFields(),
    checkboxes: ['Ground Complete', 'Flight Complete'],
    bottomField: { label: 'Instructor', fieldStyle: 'underline' },
  },
  {
    id: uuid(),
    name: 'Recurrent',
    abbreviation: 'RC',
    borderStyle: 'solid',
    cornerFields: makeCornerFields(),
    checkboxes: ['Ground Complete', 'Flight Complete'],
    bottomField: { label: 'Instructor', fieldStyle: 'underline' },
  },
  {
    id: uuid(),
    name: 'Checkride',
    abbreviation: 'CK',
    borderStyle: 'bold',
    cornerFields: makeCornerFields(),
    checkboxes: ['Ground Complete', 'Flight Complete'],
    bottomField: { label: 'Check Pilot', fieldStyle: 'underline' },
  },
  {
    id: uuid(),
    name: 'Agency Observation',
    abbreviation: 'AO',
    borderStyle: 'double',
    cornerFields: makeCornerFields(),
    checkboxes: ['Ground Complete', 'Flight Complete'],
    bottomField: { label: 'Observer', fieldStyle: 'underline' },
  },
]
```

**Step 6: Commit**

```bash
git add src/store src/types
git commit -m "feat: add localStorage persistence layer with tests"
```

---

### Task 4: SVG Block Renderer

This is the core visual component. Everything else builds on this.

**Files:**
- Create: `src/components/svg/SvgBlock.tsx`
- Create: `src/components/svg/SvgRow.tsx`
- Create: `src/components/svg/SvgInfoColumn.tsx`
- Create: `src/components/svg/SvgTracker.tsx`
- Create: `src/components/svg/constants.ts`
- Create: `src/components/svg/__tests__/SvgBlock.test.tsx`

**Step 1: Define SVG layout constants**

Create `src/components/svg/constants.ts`:
```ts
// All values in relative SVG units. These are base values;
// actual rendering multiplies by a configurable scale factor.

export const BLOCK = {
  width: 80,
  height: 100,
  checkboxAreaHeight: 20,
  bottomFieldHeight: 14,
  borderWidth: {
    solid: 1,
    dashed: 1,
    bold: 3,
    double: 1,
  },
  doubleBorderGap: 3,
}

export const ROW = {
  gap: 2,          // gap between blocks
  pipeWidth: 4,    // width of section divider
}

export const FONT = {
  abbreviation: 8,
  cornerLabel: 4,
  checkbox: 4,
  bottomField: 4,
}
```

**Step 2: Write failing test for SvgBlock**

Create `src/components/svg/__tests__/SvgBlock.test.tsx`:
```ts
import { describe, it, expect } from 'vitest'
import { render } from '@testing-library/react'
import { SvgBlock } from '../SvgBlock'
import type { BlockTemplate } from '../../../types'

const template: BlockTemplate = {
  id: 'b1',
  name: 'Test',
  abbreviation: 'IQ',
  borderStyle: 'solid',
  cornerFields: [
    { position: 'top-left', label: 'ST', fieldStyle: 'box', labelSize: 0.7, labelPosition: 'above', padding: 2, margin: 2, fieldWidth: 12, fieldHeight: 6 },
    { position: 'top-right', label: 'FT', fieldStyle: 'underline', labelSize: 0.7, labelPosition: 'above', padding: 2, margin: 2, fieldWidth: 12, fieldHeight: 6 },
  ],
  checkboxes: ['Ground Complete', 'Flight Complete'],
  bottomField: { label: 'Instructor', fieldStyle: 'underline' },
}

describe('SvgBlock', () => {
  it('renders abbreviation text', () => {
    const { container } = render(
      <svg>
        <SvgBlock template={template} x={0} y={0} />
      </svg>
    )
    const texts = container.querySelectorAll('text')
    const abbr = Array.from(texts).find((t) => t.textContent === 'IQ')
    expect(abbr).toBeTruthy()
  })

  it('renders corner labels', () => {
    const { container } = render(
      <svg>
        <SvgBlock template={template} x={0} y={0} />
      </svg>
    )
    const texts = Array.from(container.querySelectorAll('text'))
    expect(texts.find((t) => t.textContent === 'ST')).toBeTruthy()
    expect(texts.find((t) => t.textContent === 'FT')).toBeTruthy()
  })

  it('renders checkbox labels', () => {
    const { container } = render(
      <svg>
        <SvgBlock template={template} x={0} y={0} />
      </svg>
    )
    const texts = Array.from(container.querySelectorAll('text'))
    expect(texts.find((t) => t.textContent === 'Ground Complete')).toBeTruthy()
    expect(texts.find((t) => t.textContent === 'Flight Complete')).toBeTruthy()
  })

  it('renders bottom field label', () => {
    const { container } = render(
      <svg>
        <SvgBlock template={template} x={0} y={0} />
      </svg>
    )
    const texts = Array.from(container.querySelectorAll('text'))
    expect(texts.find((t) => t.textContent === 'Instructor')).toBeTruthy()
  })
})
```

**Step 3: Run test to verify it fails**

```bash
npm run test:run
```
Expected: FAIL — SvgBlock not found.

**Step 4: Implement SvgBlock**

Create `src/components/svg/SvgBlock.tsx`:
```tsx
import type { BlockTemplate, CornerField, FieldStyle, BorderStyle } from '../../types'
import { BLOCK, FONT } from './constants'

interface Props {
  template: BlockTemplate
  x: number
  y: number
  scale?: number
}

function borderProps(style: BorderStyle) {
  const w = BLOCK.borderWidth[style]
  const base = { strokeWidth: w, fill: 'none', stroke: 'black' }
  if (style === 'dashed') return { ...base, strokeDasharray: '4 2' }
  return base
}

function CornerFieldSvg({ field, x, y }: { field: CornerField; x: number; y: number }) {
  const { label, fieldStyle, labelSize, labelPosition, fieldWidth, fieldHeight } = field

  const labelY = labelPosition === 'above' ? y - 1 : labelPosition === 'below' ? y + fieldHeight + labelSize * 5 + 1 : y + fieldHeight / 2
  const fontSize = labelSize * 5

  return (
    <g>
      <text x={x} y={labelY} fontSize={fontSize} fontFamily="sans-serif" fill="black">
        {label}
      </text>
      {fieldStyle === 'box' ? (
        <rect x={x} y={y} width={fieldWidth} height={fieldHeight} fill="none" stroke="black" strokeWidth={0.5} />
      ) : (
        <line x1={x} y1={y + fieldHeight} x2={x + fieldWidth} y2={y + fieldHeight} stroke="black" strokeWidth={0.5} />
      )}
    </g>
  )
}

export function SvgBlock({ template, x, y, scale = 1 }: Props) {
  const { abbreviation, borderStyle, cornerFields, checkboxes, bottomField } = template
  const w = BLOCK.width * scale
  const mainH = (BLOCK.height - BLOCK.checkboxAreaHeight - BLOCK.bottomFieldHeight) * scale
  const cbH = BLOCK.checkboxAreaHeight * scale
  const bfH = BLOCK.bottomFieldHeight * scale
  const totalH = mainH + cbH + bfH

  const corners: Record<string, { cx: number; cy: number }> = {
    'top-left': { cx: x + 4 * scale, cy: y + 6 * scale },
    'top-right': { cx: x + w - 18 * scale, cy: y + 6 * scale },
    'bottom-left': { cx: x + 4 * scale, cy: y + mainH - 14 * scale },
    'bottom-right': { cx: x + w - 18 * scale, cy: y + mainH - 14 * scale },
  }

  return (
    <g>
      {/* Outer border */}
      {borderStyle === 'double' ? (
        <>
          <rect x={x} y={y} width={w} height={totalH} {...borderProps('solid')} />
          <rect
            x={x + BLOCK.doubleBorderGap}
            y={y + BLOCK.doubleBorderGap}
            width={w - BLOCK.doubleBorderGap * 2}
            height={totalH - BLOCK.doubleBorderGap * 2}
            {...borderProps('solid')}
          />
        </>
      ) : (
        <rect x={x} y={y} width={w} height={totalH} {...borderProps(borderStyle)} />
      )}

      {/* Corner fields */}
      {cornerFields.map((cf) => {
        const pos = corners[cf.position]
        if (!pos) return null
        return (
          <CornerFieldSvg
            key={cf.position}
            field={{ ...cf, fieldWidth: cf.fieldWidth * scale, fieldHeight: cf.fieldHeight * scale }}
            x={pos.cx}
            y={pos.cy}
          />
        )
      })}

      {/* Center abbreviation */}
      <text
        x={x + w / 2}
        y={y + mainH / 2}
        fontSize={FONT.abbreviation * scale}
        fontFamily="sans-serif"
        fontWeight="bold"
        textAnchor="middle"
        dominantBaseline="central"
        fill="black"
      >
        {abbreviation}
      </text>

      {/* Divider line above checkboxes */}
      <line x1={x} y1={y + mainH} x2={x + w} y2={y + mainH} stroke="black" strokeWidth={0.5} />

      {/* Checkboxes */}
      {checkboxes.map((label, i) => {
        const cbY = y + mainH + 4 * scale + i * (cbH / checkboxes.length)
        const boxSize = 4 * scale
        return (
          <g key={label}>
            <rect x={x + 4 * scale} y={cbY} width={boxSize} height={boxSize} fill="none" stroke="black" strokeWidth={0.5} />
            <text
              x={x + 10 * scale}
              y={cbY + boxSize / 2}
              fontSize={FONT.checkbox * scale}
              fontFamily="sans-serif"
              dominantBaseline="central"
              fill="black"
            >
              {label}
            </text>
          </g>
        )
      })}

      {/* Divider line above bottom field */}
      <line x1={x} y1={y + mainH + cbH} x2={x + w} y2={y + mainH + cbH} stroke="black" strokeWidth={0.5} />

      {/* Bottom field */}
      <text
        x={x + 4 * scale}
        y={y + mainH + cbH + bfH / 2}
        fontSize={FONT.bottomField * scale}
        fontFamily="sans-serif"
        dominantBaseline="central"
        fill="black"
      >
        {bottomField.label}
      </text>
      {bottomField.fieldStyle === 'underline' ? (
        <line
          x1={x + 4 * scale + bottomField.label.length * FONT.bottomField * scale * 0.6}
          y1={y + mainH + cbH + bfH - 2 * scale}
          x2={x + w - 4 * scale}
          y2={y + mainH + cbH + bfH - 2 * scale}
          stroke="black"
          strokeWidth={0.5}
        />
      ) : (
        <rect
          x={x + 4 * scale + bottomField.label.length * FONT.bottomField * scale * 0.6}
          y={y + mainH + cbH + 2 * scale}
          width={w - 8 * scale - bottomField.label.length * FONT.bottomField * scale * 0.6}
          height={bfH - 4 * scale}
          fill="none"
          stroke="black"
          strokeWidth={0.5}
        />
      )}
    </g>
  )
}
```

**Step 5: Run tests to verify they pass**

```bash
npm run test:run
```
Expected: All PASS.

**Step 6: Implement SvgInfoColumn**

Create `src/components/svg/SvgInfoColumn.tsx`:
```tsx
import type { InfoColumnConfig } from '../../types'

interface Props {
  config: InfoColumnConfig
  x: number
  y: number
  height: number
  pilotName?: string
  airframe?: string
  curriculum?: string
  scale?: number
}

export function SvgInfoColumn({ config, x, y, height, pilotName, airframe, curriculum, scale = 1 }: Props) {
  const w = config.width * scale
  const values = [pilotName || '', airframe || '', curriculum || '']
  const sectionHeight = height / config.labels.length

  return (
    <g>
      <rect x={x} y={y} width={w} height={height} fill="none" stroke="black" strokeWidth={1} />

      {config.labels.map((label, i) => {
        const sy = y + i * sectionHeight
        const fontSize = label.labelSize * 5 * scale
        const value = values[i] || ''

        return (
          <g key={label.text}>
            {i > 0 && (
              <line x1={x} y1={sy} x2={x + w} y2={sy} stroke="black" strokeWidth={0.5} strokeDasharray="2 1" />
            )}
            <text
              x={x + 4 * scale}
              y={sy + fontSize + 2 * scale}
              fontSize={fontSize}
              fontFamily="sans-serif"
              fill="#666"
            >
              {label.text}
            </text>
            {value && (
              <text
                x={x + 4 * scale}
                y={sy + sectionHeight / 2 + fontSize / 2}
                fontSize={fontSize * 1.2}
                fontFamily="sans-serif"
                fill="black"
              >
                {value}
              </text>
            )}
            {label.fieldStyle === 'underline' ? (
              <line
                x1={x + 4 * scale}
                y1={sy + sectionHeight - 4 * scale}
                x2={x + w - 4 * scale}
                y2={sy + sectionHeight - 4 * scale}
                stroke="black"
                strokeWidth={0.5}
              />
            ) : (
              <rect
                x={x + 4 * scale}
                y={sy + fontSize + 4 * scale}
                width={w - 8 * scale}
                height={sectionHeight - fontSize - 8 * scale}
                fill="none"
                stroke="black"
                strokeWidth={0.5}
              />
            )}
          </g>
        )
      })}
    </g>
  )
}
```

**Step 7: Implement SvgRow**

Create `src/components/svg/SvgRow.tsx`:
```tsx
import type { BlockTemplate, Curriculum, TrackerRow, InfoColumnConfig } from '../../types'
import { SvgBlock } from './SvgBlock'
import { SvgInfoColumn } from './SvgInfoColumn'
import { BLOCK, ROW } from './constants'

interface Props {
  row: TrackerRow
  blocks: BlockTemplate[]
  curriculum: Curriculum
  infoColumnConfig: InfoColumnConfig
  x: number
  y: number
  scale?: number
}

export function getBlockHeight(scale: number = 1) {
  return BLOCK.height * scale
}

export function getRowWidth(curriculum: Curriculum, infoColumnConfig: InfoColumnConfig, scale: number = 1) {
  const infoW = infoColumnConfig.width * scale
  let blockCount = 0
  let sectionDividers = 0
  curriculum.sections.forEach((s, i) => {
    blockCount += s.blockIds.length
    if (i < curriculum.sections.length - 1) sectionDividers++
  })
  const blocksW = blockCount * (BLOCK.width + ROW.gap) * scale
  const pipesW = sectionDividers * ROW.pipeWidth * scale
  return infoW + blocksW + pipesW
}

export function SvgRow({ row, blocks, curriculum, infoColumnConfig, x, y, scale = 1 }: Props) {
  const h = getBlockHeight(scale)
  const infoW = infoColumnConfig.width * scale

  let cursorX = x + infoW

  return (
    <g>
      <SvgInfoColumn
        config={infoColumnConfig}
        x={x}
        y={y}
        height={h}
        pilotName={row.pilotName}
        airframe={row.airframe}
        curriculum={curriculum.name}
        scale={scale}
      />

      {curriculum.sections.map((section, si) => (
        <g key={si}>
          {section.blockIds.map((blockId, bi) => {
            const template = blocks.find((b) => b.id === blockId)
            if (!template) return null
            const bx = cursorX
            cursorX += (BLOCK.width + ROW.gap) * scale
            return <SvgBlock key={`${si}-${bi}`} template={template} x={bx} y={y} scale={scale} />
          })}
          {si < curriculum.sections.length - 1 && (
            <>
              <line
                x1={cursorX}
                y1={y}
                x2={cursorX}
                y2={y + h}
                stroke="black"
                strokeWidth={2}
              />
              <line
                x1={cursorX + ROW.pipeWidth * scale}
                y1={y}
                x2={cursorX + ROW.pipeWidth * scale}
                y2={y + h}
                stroke="black"
                strokeWidth={2}
              />
              {(() => { cursorX += ROW.pipeWidth * scale; return null })()}
            </>
          )}
        </g>
      ))}
    </g>
  )
}
```

Note: The cursor mutation pattern inside JSX is not ideal. This will be refactored in a later task to pre-compute positions. For now it works.

**Step 8: Implement SvgTracker**

Create `src/components/svg/SvgTracker.tsx`:
```tsx
import type { Tracker, BlockTemplate, Curriculum } from '../../types'
import { SvgRow, getBlockHeight, getRowWidth } from './SvgRow'

interface Props {
  tracker: Tracker
  blocks: BlockTemplate[]
  curriculums: Curriculum[]
  scale?: number
}

export function SvgTracker({ tracker, blocks, curriculums, scale = 1 }: Props) {
  const rowH = getBlockHeight(scale)
  const rowGap = 4 * scale

  // Calculate max width across all rows
  let maxWidth = 0
  tracker.rows.forEach((row) => {
    const curriculum = curriculums.find((c) => c.id === row.curriculumId)
    if (curriculum) {
      const w = getRowWidth(curriculum, tracker.infoColumnConfig, scale)
      if (w > maxWidth) maxWidth = w
    }
  })

  const totalHeight = tracker.rows.length * (rowH + rowGap)

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 ${maxWidth} ${totalHeight}`}
      width="100%"
      style={{ background: 'white' }}
    >
      {tracker.rows.map((row, i) => {
        const curriculum = curriculums.find((c) => c.id === row.curriculumId)
        if (!curriculum) return null
        return (
          <SvgRow
            key={i}
            row={row}
            blocks={blocks}
            curriculum={curriculum}
            infoColumnConfig={tracker.infoColumnConfig}
            x={0}
            y={i * (rowH + rowGap)}
            scale={scale}
          />
        )
      })}
    </svg>
  )
}
```

**Step 9: Run all tests**

```bash
npm run test:run
```
Expected: All PASS.

**Step 10: Commit**

```bash
git add src/components/svg
git commit -m "feat: add SVG rendering components (block, row, info column, tracker)"
```

---

### Task 5: App Shell with Navigation

**Files:**
- Create: `src/components/layout/AppShell.tsx`
- Create: `src/components/layout/Sidebar.tsx`
- Modify: `src/App.tsx`
- Modify: `src/App.css`

**Step 1: Create Sidebar**

Create `src/components/layout/Sidebar.tsx`:
```tsx
interface Props {
  activePage: string
  onNavigate: (page: string) => void
}

const pages = [
  { id: 'blocks', label: 'Block Editor' },
  { id: 'curriculums', label: 'Curriculum Builder' },
  { id: 'pilots', label: 'Pilot Roster' },
  { id: 'generate', label: 'Generate Tracker' },
  { id: 'trackers', label: 'View Trackers' },
  { id: 'data', label: 'Import / Export' },
]

export function Sidebar({ activePage, onNavigate }: Props) {
  return (
    <nav className="sidebar">
      <h1 className="sidebar-title">Training Tracker</h1>
      <ul className="sidebar-nav">
        {pages.map((p) => (
          <li key={p.id}>
            <button
              className={`sidebar-link ${activePage === p.id ? 'active' : ''}`}
              onClick={() => onNavigate(p.id)}
            >
              {p.label}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  )
}
```

**Step 2: Create AppShell**

Create `src/components/layout/AppShell.tsx`:
```tsx
import { useState } from 'react'
import { Sidebar } from './Sidebar'

interface Props {
  children: (activePage: string) => React.ReactNode
}

export function AppShell({ children }: Props) {
  const [activePage, setActivePage] = useState('blocks')

  return (
    <div className="app-shell">
      <Sidebar activePage={activePage} onNavigate={setActivePage} />
      <main className="app-main">
        {children(activePage)}
      </main>
    </div>
  )
}
```

**Step 3: Update App.tsx**

Replace `src/App.tsx`:
```tsx
import { AppShell } from './components/layout/AppShell'
import './App.css'

function App() {
  return (
    <AppShell>
      {(page) => (
        <div>
          <h2>{page}</h2>
          <p>Coming soon...</p>
        </div>
      )}
    </AppShell>
  )
}

export default App
```

**Step 4: Update App.css**

Replace `src/App.css`:
```css
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

body {
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  background: #f5f5f5;
  color: #1a1a1a;
}

.app-shell {
  display: flex;
  height: 100vh;
}

.sidebar {
  width: 220px;
  background: #1e293b;
  color: white;
  padding: 16px 0;
  flex-shrink: 0;
}

.sidebar-title {
  font-size: 16px;
  padding: 0 16px 16px;
  border-bottom: 1px solid #334155;
  margin-bottom: 8px;
}

.sidebar-nav {
  list-style: none;
}

.sidebar-link {
  display: block;
  width: 100%;
  padding: 10px 16px;
  background: none;
  border: none;
  color: #94a3b8;
  font-size: 14px;
  text-align: left;
  cursor: pointer;
  transition: background 0.15s, color 0.15s;
}

.sidebar-link:hover {
  background: #334155;
  color: white;
}

.sidebar-link.active {
  background: #334155;
  color: white;
  font-weight: 600;
}

.app-main {
  flex: 1;
  padding: 24px;
  overflow-y: auto;
}
```

**Step 5: Verify**

```bash
npm run dev
```
Expected: App loads with sidebar navigation, clicking items switches content area.

**Step 6: Commit**

```bash
git add -A
git commit -m "feat: add app shell with sidebar navigation"
```

---

### Task 6: Block Editor UI

**Files:**
- Create: `src/pages/BlockEditorPage.tsx`
- Create: `src/components/forms/BlockForm.tsx`
- Modify: `src/App.tsx`

**Step 1: Create BlockForm**

Create `src/components/forms/BlockForm.tsx`:
```tsx
import { useState } from 'react'
import { v4 as uuid } from 'uuid'
import type { BlockTemplate, CornerField, BorderStyle, FieldStyle, LabelPosition } from '../../types'

interface Props {
  initial?: BlockTemplate
  onSave: (block: BlockTemplate) => void
  onCancel: () => void
}

function defaultCornerField(position: CornerField['position'], label: string): CornerField {
  return {
    position,
    label,
    fieldStyle: 'box',
    labelSize: 0.7,
    labelPosition: 'above',
    padding: 2,
    margin: 2,
    fieldWidth: 12,
    fieldHeight: 6,
  }
}

function createEmptyBlock(): BlockTemplate {
  return {
    id: uuid(),
    name: '',
    abbreviation: '',
    borderStyle: 'solid',
    cornerFields: [
      defaultCornerField('top-left', 'ST'),
      defaultCornerField('top-right', 'FT'),
      defaultCornerField('bottom-left', 'RT'),
      defaultCornerField('bottom-right', 'ET'),
    ],
    checkboxes: ['Ground Complete', 'Flight Complete'],
    bottomField: { label: 'Instructor', fieldStyle: 'underline' },
  }
}

export function BlockForm({ initial, onSave, onCancel }: Props) {
  const [block, setBlock] = useState<BlockTemplate>(initial || createEmptyBlock())

  const update = (partial: Partial<BlockTemplate>) => setBlock((b) => ({ ...b, ...partial }))

  const updateCornerField = (idx: number, partial: Partial<CornerField>) => {
    setBlock((b) => ({
      ...b,
      cornerFields: b.cornerFields.map((cf, i) => (i === idx ? { ...cf, ...partial } : cf)),
    }))
  }

  return (
    <div className="block-form">
      <div className="form-section">
        <h3>Block Info</h3>
        <label>
          Name
          <input value={block.name} onChange={(e) => update({ name: e.target.value })} />
        </label>
        <label>
          Abbreviation
          <input value={block.abbreviation} onChange={(e) => update({ abbreviation: e.target.value })} maxLength={4} />
        </label>
        <label>
          Border Style
          <select value={block.borderStyle} onChange={(e) => update({ borderStyle: e.target.value as BorderStyle })}>
            <option value="solid">Solid</option>
            <option value="dashed">Dashed</option>
            <option value="bold">Bold</option>
            <option value="double">Double</option>
          </select>
        </label>
      </div>

      <div className="form-section">
        <h3>Corner Fields</h3>
        {block.cornerFields.map((cf, i) => (
          <fieldset key={cf.position} className="corner-fieldset">
            <legend>{cf.position}</legend>
            <label>
              Label
              <input value={cf.label} onChange={(e) => updateCornerField(i, { label: e.target.value })} />
            </label>
            <label>
              Style
              <select value={cf.fieldStyle} onChange={(e) => updateCornerField(i, { fieldStyle: e.target.value as FieldStyle })}>
                <option value="box">Box</option>
                <option value="underline">Underline</option>
              </select>
            </label>
            <label>
              Label Position
              <select value={cf.labelPosition} onChange={(e) => updateCornerField(i, { labelPosition: e.target.value as LabelPosition })}>
                <option value="above">Above</option>
                <option value="below">Below</option>
                <option value="inside">Inside</option>
              </select>
            </label>
            <label>
              Padding <input type="number" value={cf.padding} min={0} onChange={(e) => updateCornerField(i, { padding: +e.target.value })} />
            </label>
            <label>
              Margin <input type="number" value={cf.margin} min={0} onChange={(e) => updateCornerField(i, { margin: +e.target.value })} />
            </label>
            <label>
              Field Width <input type="number" value={cf.fieldWidth} min={1} onChange={(e) => updateCornerField(i, { fieldWidth: +e.target.value })} />
            </label>
            <label>
              Field Height <input type="number" value={cf.fieldHeight} min={1} onChange={(e) => updateCornerField(i, { fieldHeight: +e.target.value })} />
            </label>
            <label>
              Label Size <input type="number" value={cf.labelSize} min={0.1} step={0.1} onChange={(e) => updateCornerField(i, { labelSize: +e.target.value })} />
            </label>
          </fieldset>
        ))}
      </div>

      <div className="form-section">
        <h3>Checkboxes</h3>
        {block.checkboxes.map((cb, i) => (
          <div key={i} className="checkbox-row">
            <input
              value={cb}
              onChange={(e) => {
                const updated = [...block.checkboxes]
                updated[i] = e.target.value
                update({ checkboxes: updated })
              }}
            />
            <button type="button" onClick={() => update({ checkboxes: block.checkboxes.filter((_, j) => j !== i) })}>
              Remove
            </button>
          </div>
        ))}
        <button type="button" onClick={() => update({ checkboxes: [...block.checkboxes, ''] })}>
          Add Checkbox
        </button>
      </div>

      <div className="form-section">
        <h3>Bottom Field</h3>
        <label>
          Label
          <input
            value={block.bottomField.label}
            onChange={(e) => update({ bottomField: { ...block.bottomField, label: e.target.value } })}
          />
        </label>
        <label>
          Style
          <select
            value={block.bottomField.fieldStyle}
            onChange={(e) => update({ bottomField: { ...block.bottomField, fieldStyle: e.target.value as FieldStyle } })}
          >
            <option value="underline">Underline</option>
            <option value="box">Box</option>
          </select>
        </label>
      </div>

      <div className="form-actions">
        <button onClick={() => onSave(block)}>Save Block</button>
        <button onClick={onCancel}>Cancel</button>
      </div>
    </div>
  )
}
```

**Step 2: Create BlockEditorPage**

Create `src/pages/BlockEditorPage.tsx`:
```tsx
import { useState, useEffect } from 'react'
import { getBlocks, saveBlock, deleteBlock } from '../store/store'
import { DEFAULT_BLOCKS } from '../store/defaults'
import { BlockForm } from '../components/forms/BlockForm'
import { SvgBlock } from '../components/svg/SvgBlock'
import type { BlockTemplate } from '../types'

export function BlockEditorPage() {
  const [blocks, setBlocks] = useState<BlockTemplate[]>([])
  const [editing, setEditing] = useState<BlockTemplate | null>(null)
  const [creating, setCreating] = useState(false)

  useEffect(() => {
    const stored = getBlocks()
    if (stored.length === 0) {
      DEFAULT_BLOCKS.forEach(saveBlock)
      setBlocks(DEFAULT_BLOCKS)
    } else {
      setBlocks(stored)
    }
  }, [])

  const refresh = () => setBlocks(getBlocks())

  const handleSave = (block: BlockTemplate) => {
    saveBlock(block)
    refresh()
    setEditing(null)
    setCreating(false)
  }

  const handleDelete = (id: string) => {
    if (confirm('Delete this block template?')) {
      deleteBlock(id)
      refresh()
    }
  }

  if (editing || creating) {
    return (
      <div className="page-split">
        <div className="page-form">
          <h2>{editing ? 'Edit Block' : 'New Block'}</h2>
          <BlockForm
            initial={editing || undefined}
            onSave={handleSave}
            onCancel={() => { setEditing(null); setCreating(false) }}
          />
        </div>
        <div className="page-preview">
          <h3>Preview</h3>
          <svg viewBox="0 0 80 100" width="240">
            <SvgBlock template={editing || ({} as BlockTemplate)} x={0} y={0} />
          </svg>
        </div>
      </div>
    )
  }

  return (
    <div>
      <div className="page-header">
        <h2>Block Templates</h2>
        <button onClick={() => setCreating(true)}>New Block</button>
      </div>
      <div className="block-grid">
        {blocks.map((b) => (
          <div key={b.id} className="block-card">
            <svg viewBox="0 0 80 100" width="160">
              <SvgBlock template={b} x={0} y={0} />
            </svg>
            <div className="block-card-info">
              <strong>{b.name}</strong>
              <span>{b.abbreviation}</span>
            </div>
            <div className="block-card-actions">
              <button onClick={() => setEditing(b)}>Edit</button>
              <button onClick={() => handleDelete(b.id)}>Delete</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
```

**Step 3: Wire into App.tsx**

Update `src/App.tsx` to import and render BlockEditorPage when `page === 'blocks'`:
```tsx
import { AppShell } from './components/layout/AppShell'
import { BlockEditorPage } from './pages/BlockEditorPage'
import './App.css'

function App() {
  return (
    <AppShell>
      {(page) => {
        switch (page) {
          case 'blocks': return <BlockEditorPage />
          default: return <div><h2>{page}</h2><p>Coming soon...</p></div>
        }
      }}
    </AppShell>
  )
}

export default App
```

**Step 4: Add page CSS to App.css**

Append to `src/App.css`:
```css
/* Page layout */
.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.page-split {
  display: flex;
  gap: 24px;
}

.page-form {
  flex: 1;
  max-width: 500px;
}

.page-preview {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding-top: 32px;
}

/* Forms */
.form-section {
  margin-bottom: 16px;
  padding: 12px;
  background: white;
  border-radius: 6px;
  border: 1px solid #e2e8f0;
}

.form-section h3 {
  font-size: 14px;
  margin-bottom: 8px;
  color: #475569;
}

.form-section label {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 13px;
  margin-bottom: 6px;
  color: #334155;
}

.form-section input,
.form-section select {
  padding: 4px 8px;
  border: 1px solid #cbd5e1;
  border-radius: 4px;
  font-size: 13px;
  width: 140px;
}

.form-section input[type="number"] {
  width: 70px;
}

.corner-fieldset {
  border: 1px solid #e2e8f0;
  border-radius: 4px;
  padding: 8px;
  margin-bottom: 8px;
}

.corner-fieldset legend {
  font-size: 12px;
  font-weight: 600;
  color: #64748b;
  padding: 0 4px;
}

.checkbox-row {
  display: flex;
  gap: 8px;
  margin-bottom: 4px;
}

.form-actions {
  display: flex;
  gap: 8px;
  margin-top: 16px;
}

/* Buttons */
button {
  padding: 6px 14px;
  border: 1px solid #cbd5e1;
  border-radius: 4px;
  background: white;
  cursor: pointer;
  font-size: 13px;
}

button:hover {
  background: #f1f5f9;
}

/* Block grid */
.block-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
  gap: 16px;
}

.block-card {
  background: white;
  border: 1px solid #e2e8f0;
  border-radius: 6px;
  padding: 12px;
  text-align: center;
}

.block-card-info {
  margin: 8px 0;
  display: flex;
  flex-direction: column;
  font-size: 13px;
}

.block-card-actions {
  display: flex;
  gap: 4px;
  justify-content: center;
}
```

**Step 5: Verify**

```bash
npm run dev
```
Expected: Block Editor page shows default blocks in a grid. Click "New Block" to see form with live preview. Edit/delete work.

**Step 6: Commit**

```bash
git add -A
git commit -m "feat: add block editor page with form and live SVG preview"
```

---

### Task 7: Pilot Roster Manager

**Files:**
- Create: `src/pages/PilotRosterPage.tsx`
- Modify: `src/App.tsx`

**Step 1: Create PilotRosterPage**

Create `src/pages/PilotRosterPage.tsx`:
```tsx
import { useState, useEffect } from 'react'
import { v4 as uuid } from 'uuid'
import { getPilots, savePilot, deletePilot } from '../store/store'
import type { Pilot } from '../types'

export function PilotRosterPage() {
  const [pilots, setPilots] = useState<Pilot[]>([])
  const [editing, setEditing] = useState<Pilot | null>(null)
  const [form, setForm] = useState({ name: '', airframe: '', unit: '', notes: '' })

  useEffect(() => { setPilots(getPilots()) }, [])
  const refresh = () => setPilots(getPilots())

  const startEdit = (p: Pilot) => {
    setEditing(p)
    setForm({ name: p.name, airframe: p.airframe, unit: p.unit || '', notes: p.notes || '' })
  }

  const startNew = () => {
    setEditing(null)
    setForm({ name: '', airframe: '', unit: '', notes: '' })
  }

  const handleSave = () => {
    if (!form.name.trim()) return
    const pilot: Pilot = {
      id: editing?.id || uuid(),
      name: form.name.trim(),
      airframe: form.airframe.trim(),
      unit: form.unit.trim() || undefined,
      notes: form.notes.trim() || undefined,
    }
    savePilot(pilot)
    refresh()
    setForm({ name: '', airframe: '', unit: '', notes: '' })
    setEditing(null)
  }

  const handleDelete = (id: string) => {
    if (confirm('Delete this pilot?')) {
      deletePilot(id)
      refresh()
    }
  }

  return (
    <div>
      <h2>Pilot Roster</h2>

      <div className="form-section" style={{ maxWidth: 400, marginBottom: 16 }}>
        <h3>{editing ? 'Edit Pilot' : 'Add Pilot'}</h3>
        <label>Name <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
        <label>Airframe <input value={form.airframe} onChange={(e) => setForm({ ...form, airframe: e.target.value })} /></label>
        <label>Unit <input value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} /></label>
        <label>Notes <input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></label>
        <div className="form-actions">
          <button onClick={handleSave}>{editing ? 'Update' : 'Add'}</button>
          {editing && <button onClick={startNew}>Cancel</button>}
        </div>
      </div>

      <table className="roster-table">
        <thead>
          <tr><th>Name</th><th>Airframe</th><th>Unit</th><th>Notes</th><th>Actions</th></tr>
        </thead>
        <tbody>
          {pilots.map((p) => (
            <tr key={p.id}>
              <td>{p.name}</td>
              <td>{p.airframe}</td>
              <td>{p.unit || '-'}</td>
              <td>{p.notes || '-'}</td>
              <td>
                <button onClick={() => startEdit(p)}>Edit</button>
                <button onClick={() => handleDelete(p.id)}>Delete</button>
              </td>
            </tr>
          ))}
          {pilots.length === 0 && <tr><td colSpan={5} style={{ textAlign: 'center', color: '#94a3b8' }}>No pilots yet</td></tr>}
        </tbody>
      </table>
    </div>
  )
}
```

**Step 2: Add table CSS to App.css**

Append:
```css
.roster-table {
  width: 100%;
  border-collapse: collapse;
  background: white;
  border-radius: 6px;
  overflow: hidden;
  border: 1px solid #e2e8f0;
}

.roster-table th,
.roster-table td {
  padding: 8px 12px;
  text-align: left;
  font-size: 13px;
  border-bottom: 1px solid #e2e8f0;
}

.roster-table th {
  background: #f8fafc;
  font-weight: 600;
  color: #475569;
}

.roster-table td button {
  margin-right: 4px;
}
```

**Step 3: Wire into App.tsx**

Add to the switch statement in App.tsx:
```tsx
case 'pilots': return <PilotRosterPage />
```

And add the import at the top.

**Step 4: Verify and commit**

```bash
npm run dev
```
Expected: Pilot roster page allows CRUD operations on pilots.

```bash
git add -A
git commit -m "feat: add pilot roster manager page"
```

---

### Task 8: Curriculum Builder with Drag-and-Drop

**Files:**
- Create: `src/pages/CurriculumBuilderPage.tsx`
- Create: `src/components/forms/CurriculumForm.tsx`
- Modify: `src/App.tsx`

**Step 1: Create CurriculumForm**

Create `src/components/forms/CurriculumForm.tsx`:
```tsx
import { useState } from 'react'
import { v4 as uuid } from 'uuid'
import { DndContext, closestCenter, DragEndEvent } from '@dnd-kit/core'
import { SortableContext, horizontalListSortingStrategy, useSortable, arrayMove } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import type { Curriculum, CurriculumSection, BlockTemplate } from '../../types'
import { SvgBlock } from '../svg/SvgBlock'

interface Props {
  initial?: Curriculum
  blocks: BlockTemplate[]
  onSave: (curriculum: Curriculum) => void
  onCancel: () => void
}

function SortableBlock({ id, template, onRemove }: { id: string; template: BlockTemplate; onRemove: () => void }) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id })
  const style = { transform: CSS.Transform.toString(transform), transition, cursor: 'grab' }

  return (
    <div ref={setNodeRef} style={style} {...attributes} {...listeners} className="sortable-block">
      <svg viewBox="0 0 80 100" width="80">
        <SvgBlock template={template} x={0} y={0} />
      </svg>
      <span className="sortable-block-label">{template.abbreviation}</span>
      <button className="sortable-block-remove" onClick={onRemove} onPointerDown={(e) => e.stopPropagation()}>x</button>
    </div>
  )
}

export function CurriculumForm({ initial, blocks, onSave, onCancel }: Props) {
  const [name, setName] = useState(initial?.name || '')
  const [sections, setSections] = useState<(CurriculumSection & { _keys: string[] })[]>(
    initial?.sections.map((s) => ({ ...s, _keys: s.blockIds.map(() => uuid()) })) || [{ label: 'Section 1', blockIds: [], _keys: [] }]
  )

  const addSection = () => {
    setSections([...sections, { label: `Section ${sections.length + 1}`, blockIds: [], _keys: [] }])
  }

  const removeSection = (idx: number) => {
    setSections(sections.filter((_, i) => i !== idx))
  }

  const addBlockToSection = (sectionIdx: number, blockId: string) => {
    setSections(sections.map((s, i) =>
      i === sectionIdx ? { ...s, blockIds: [...s.blockIds, blockId], _keys: [...s._keys, uuid()] } : s
    ))
  }

  const removeBlockFromSection = (sectionIdx: number, blockIdx: number) => {
    setSections(sections.map((s, i) =>
      i === sectionIdx
        ? { ...s, blockIds: s.blockIds.filter((_, j) => j !== blockIdx), _keys: s._keys.filter((_, j) => j !== blockIdx) }
        : s
    ))
  }

  const handleDragEnd = (sectionIdx: number) => (event: DragEndEvent) => {
    const { active, over } = event
    if (!over || active.id === over.id) return
    setSections(sections.map((s, i) => {
      if (i !== sectionIdx) return s
      const oldIndex = s._keys.indexOf(active.id as string)
      const newIndex = s._keys.indexOf(over.id as string)
      return {
        ...s,
        blockIds: arrayMove(s.blockIds, oldIndex, newIndex),
        _keys: arrayMove(s._keys, oldIndex, newIndex),
      }
    }))
  }

  const handleSave = () => {
    if (!name.trim()) return
    onSave({
      id: initial?.id || uuid(),
      name: name.trim(),
      sections: sections.map(({ _keys, ...s }) => s),
    })
  }

  return (
    <div className="curriculum-form">
      <label>
        Curriculum Name
        <input value={name} onChange={(e) => setName(e.target.value)} style={{ width: 250 }} />
      </label>

      <div className="form-section">
        <h3>Available Blocks (click to add)</h3>
        <div className="block-palette">
          {blocks.map((b) => (
            <button key={b.id} className="palette-block" title={b.name}>
              {b.abbreviation}
              <select
                className="palette-section-select"
                onChange={(e) => { addBlockToSection(+e.target.value, b.id); e.target.value = '' }}
                value=""
              >
                <option value="" disabled>+ Section</option>
                {sections.map((s, i) => (
                  <option key={i} value={i}>{s.label}</option>
                ))}
              </select>
            </button>
          ))}
        </div>
      </div>

      {sections.map((section, si) => (
        <div key={si} className="form-section">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <input
              value={section.label}
              onChange={(e) => setSections(sections.map((s, i) => i === si ? { ...s, label: e.target.value } : s))}
              style={{ fontWeight: 600, border: 'none', fontSize: 14 }}
            />
            {sections.length > 1 && <button onClick={() => removeSection(si)}>Remove Section</button>}
          </div>
          <DndContext collisionDetection={closestCenter} onDragEnd={handleDragEnd(si)}>
            <SortableContext items={section._keys} strategy={horizontalListSortingStrategy}>
              <div className="sortable-row">
                {section.blockIds.map((blockId, bi) => {
                  const template = blocks.find((b) => b.id === blockId)
                  if (!template) return null
                  return (
                    <SortableBlock
                      key={section._keys[bi]}
                      id={section._keys[bi]}
                      template={template}
                      onRemove={() => removeBlockFromSection(si, bi)}
                    />
                  )
                })}
                {section.blockIds.length === 0 && (
                  <span style={{ color: '#94a3b8', fontSize: 13, padding: 8 }}>
                    Add blocks from the palette above
                  </span>
                )}
              </div>
            </SortableContext>
          </DndContext>
        </div>
      ))}

      <button onClick={addSection} style={{ marginBottom: 16 }}>Add Section</button>

      <div className="form-actions">
        <button onClick={handleSave}>Save Curriculum</button>
        <button onClick={onCancel}>Cancel</button>
      </div>
    </div>
  )
}
```

**Step 2: Create CurriculumBuilderPage**

Create `src/pages/CurriculumBuilderPage.tsx`:
```tsx
import { useState, useEffect } from 'react'
import { getBlocks } from '../store/store'
import { getCurriculums, saveCurriculum, deleteCurriculum } from '../store/store'
import { CurriculumForm } from '../components/forms/CurriculumForm'
import type { BlockTemplate, Curriculum } from '../types'

export function CurriculumBuilderPage() {
  const [blocks, setBlocks] = useState<BlockTemplate[]>([])
  const [curriculums, setCurriculums] = useState<Curriculum[]>([])
  const [editing, setEditing] = useState<Curriculum | null>(null)
  const [creating, setCreating] = useState(false)

  useEffect(() => {
    setBlocks(getBlocks())
    setCurriculums(getCurriculums())
  }, [])

  const refresh = () => setCurriculums(getCurriculums())

  const handleSave = (c: Curriculum) => {
    saveCurriculum(c)
    refresh()
    setEditing(null)
    setCreating(false)
  }

  const handleDelete = (id: string) => {
    if (confirm('Delete this curriculum?')) {
      deleteCurriculum(id)
      refresh()
    }
  }

  if (editing || creating) {
    return (
      <div>
        <h2>{editing ? 'Edit Curriculum' : 'New Curriculum'}</h2>
        <CurriculumForm
          initial={editing || undefined}
          blocks={blocks}
          onSave={handleSave}
          onCancel={() => { setEditing(null); setCreating(false) }}
        />
      </div>
    )
  }

  return (
    <div>
      <div className="page-header">
        <h2>Curriculums</h2>
        <button onClick={() => setCreating(true)}>New Curriculum</button>
      </div>
      <div className="curriculum-list">
        {curriculums.map((c) => (
          <div key={c.id} className="form-section">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong>{c.name}</strong>
              <div>
                <button onClick={() => setEditing(c)}>Edit</button>
                <button onClick={() => handleDelete(c.id)} style={{ marginLeft: 4 }}>Delete</button>
              </div>
            </div>
            <div style={{ fontSize: 13, color: '#64748b', marginTop: 4 }}>
              {c.sections.map((s) => `${s.label} (${s.blockIds.length} blocks)`).join(' | ')}
            </div>
          </div>
        ))}
        {curriculums.length === 0 && <p style={{ color: '#94a3b8' }}>No curriculums yet. Create one to get started.</p>}
      </div>
    </div>
  )
}
```

**Step 3: Add CSS for curriculum builder**

Append to `src/App.css`:
```css
.block-palette {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.palette-block {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 8px;
  font-weight: 600;
  font-size: 14px;
  min-width: 50px;
}

.palette-section-select {
  margin-top: 4px;
  font-size: 11px;
  padding: 2px;
}

.sortable-row {
  display: flex;
  gap: 8px;
  padding: 8px;
  min-height: 80px;
  border: 1px dashed #cbd5e1;
  border-radius: 4px;
  margin-top: 8px;
  overflow-x: auto;
}

.sortable-block {
  display: flex;
  flex-direction: column;
  align-items: center;
  position: relative;
  padding: 4px;
  background: white;
  border: 1px solid #e2e8f0;
  border-radius: 4px;
}

.sortable-block-label {
  font-size: 11px;
  color: #64748b;
}

.sortable-block-remove {
  position: absolute;
  top: -4px;
  right: -4px;
  width: 18px;
  height: 18px;
  padding: 0;
  font-size: 10px;
  line-height: 1;
  border-radius: 50%;
  background: #ef4444;
  color: white;
  border: none;
  cursor: pointer;
}

.curriculum-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
```

**Step 4: Wire into App.tsx**

Add to switch:
```tsx
case 'curriculums': return <CurriculumBuilderPage />
```

**Step 5: Verify and commit**

```bash
npm run dev
```
Expected: Curriculum builder shows palette of saved blocks, drag-and-drop reordering within sections, section management.

```bash
git add -A
git commit -m "feat: add curriculum builder with drag-and-drop"
```

---

### Task 9: Tracker Generator

**Files:**
- Create: `src/pages/GenerateTrackerPage.tsx`
- Modify: `src/App.tsx`

**Step 1: Create GenerateTrackerPage**

Create `src/pages/GenerateTrackerPage.tsx`:
```tsx
import { useState, useEffect } from 'react'
import { v4 as uuid } from 'uuid'
import { getCurriculums, getPilots, getBlocks, saveTracker } from '../store/store'
import type { Curriculum, Pilot, BlockTemplate, Tracker, TrackerRow, BlockInstance } from '../types'

interface CurriculumSlot {
  curriculumId: string
  count: number
}

interface PilotAssignment {
  curriculumId: string
  pilotId: string
  airframeOverride: string
}

export function GenerateTrackerPage() {
  const [curriculums, setCurriculums] = useState<Curriculum[]>([])
  const [pilots, setPilots] = useState<Pilot[]>([])
  const [blocks, setBlocks] = useState<BlockTemplate[]>([])
  const [step, setStep] = useState<1 | 2>(1)
  const [trackerName, setTrackerName] = useState('')
  const [slots, setSlots] = useState<CurriculumSlot[]>([])
  const [assignments, setAssignments] = useState<PilotAssignment[]>([])
  const [generated, setGenerated] = useState(false)

  useEffect(() => {
    setCurriculums(getCurriculums())
    setPilots(getPilots())
    setBlocks(getBlocks())
  }, [])

  const addSlot = () => {
    if (curriculums.length === 0) return
    setSlots([...slots, { curriculumId: curriculums[0].id, count: 1 }])
  }

  const updateSlot = (idx: number, partial: Partial<CurriculumSlot>) => {
    setSlots(slots.map((s, i) => i === idx ? { ...s, ...partial } : s))
  }

  const removeSlot = (idx: number) => {
    setSlots(slots.filter((_, i) => i !== idx))
  }

  const goToStep2 = () => {
    const newAssignments: PilotAssignment[] = []
    slots.forEach((slot) => {
      for (let i = 0; i < slot.count; i++) {
        newAssignments.push({ curriculumId: slot.curriculumId, pilotId: '', airframeOverride: '' })
      }
    })
    setAssignments(newAssignments)
    setStep(2)
  }

  const updateAssignment = (idx: number, partial: Partial<PilotAssignment>) => {
    setAssignments(assignments.map((a, i) => {
      if (i !== idx) return a
      const updated = { ...a, ...partial }
      if (partial.pilotId) {
        const pilot = pilots.find((p) => p.id === partial.pilotId)
        if (pilot && !updated.airframeOverride) {
          updated.airframeOverride = pilot.airframe
        }
      }
      return updated
    }))
  }

  const generate = () => {
    const rows: TrackerRow[] = assignments.map((a) => {
      const pilot = pilots.find((p) => p.id === a.pilotId)
      const curriculum = curriculums.find((c) => c.id === a.curriculumId)
      const blockInstances: BlockInstance[] = []
      curriculum?.sections.forEach((section) => {
        section.blockIds.forEach((blockId) => {
          const template = blocks.find((b) => b.id === blockId)
          if (!template) return
          const cornerValues: Record<string, string> = {}
          template.cornerFields.forEach((cf) => { cornerValues[cf.position] = '' })
          const checkboxValues: Record<string, boolean> = {}
          template.checkboxes.forEach((cb) => { checkboxValues[cb] = false })
          blockInstances.push({ templateId: blockId, cornerValues, checkboxValues, bottomFieldValue: '' })
        })
      })

      return {
        pilotId: a.pilotId || undefined,
        pilotName: pilot?.name || '',
        airframe: a.airframeOverride || pilot?.airframe || '',
        curriculumId: a.curriculumId,
        blocks: blockInstances,
      }
    })

    const tracker: Tracker = {
      id: uuid(),
      name: trackerName || `Tracker ${new Date().toLocaleDateString()}`,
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
    setGenerated(true)
  }

  if (generated) {
    return (
      <div>
        <h2>Tracker Generated!</h2>
        <p>Your tracker has been saved. Go to "View Trackers" to see it.</p>
        <button onClick={() => { setGenerated(false); setStep(1); setSlots([]); setAssignments([]) }}>
          Generate Another
        </button>
      </div>
    )
  }

  if (curriculums.length === 0) {
    return (
      <div>
        <h2>Generate Tracker</h2>
        <p style={{ color: '#94a3b8' }}>Create at least one curriculum before generating a tracker.</p>
      </div>
    )
  }

  return (
    <div>
      <h2>Generate Tracker</h2>

      <label style={{ display: 'block', marginBottom: 16 }}>
        Tracker Name
        <input
          value={trackerName}
          onChange={(e) => setTrackerName(e.target.value)}
          placeholder="e.g. Q2 2026 Training"
          style={{ marginLeft: 8, width: 250 }}
        />
      </label>

      {step === 1 && (
        <div>
          <h3>Step 1: Choose Curriculums</h3>
          {slots.map((slot, i) => (
            <div key={i} className="form-section" style={{ display: 'flex', gap: 12, alignItems: 'center', maxWidth: 500 }}>
              <select
                value={slot.curriculumId}
                onChange={(e) => updateSlot(i, { curriculumId: e.target.value })}
                style={{ flex: 1 }}
              >
                {curriculums.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
              <label style={{ margin: 0 }}>
                Pilots: <input type="number" min={1} max={50} value={slot.count} onChange={(e) => updateSlot(i, { count: +e.target.value })} style={{ width: 60 }} />
              </label>
              <button onClick={() => removeSlot(i)}>Remove</button>
            </div>
          ))}
          <div className="form-actions">
            <button onClick={addSlot}>Add Curriculum</button>
            {slots.length > 0 && <button onClick={goToStep2}>Next: Assign Pilots</button>}
          </div>
        </div>
      )}

      {step === 2 && (
        <div>
          <h3>Step 2: Assign Pilots</h3>
          {(() => {
            let lastCurriculumId = ''
            return assignments.map((a, i) => {
              const curriculum = curriculums.find((c) => c.id === a.curriculumId)
              const showHeader = a.curriculumId !== lastCurriculumId
              lastCurriculumId = a.curriculumId
              return (
                <div key={i}>
                  {showHeader && <h4 style={{ marginTop: 16, marginBottom: 8 }}>{curriculum?.name}</h4>}
                  <div style={{ display: 'flex', gap: 8, marginBottom: 4, alignItems: 'center' }}>
                    <span style={{ width: 30, fontSize: 13, color: '#64748b' }}>
                      {assignments.filter((aa, j) => j <= i && aa.curriculumId === a.curriculumId).length}.
                    </span>
                    <select
                      value={a.pilotId}
                      onChange={(e) => updateAssignment(i, { pilotId: e.target.value })}
                      style={{ width: 200 }}
                    >
                      <option value="">(Leave blank)</option>
                      {pilots.map((p) => (
                        <option key={p.id} value={p.id}>{p.name}</option>
                      ))}
                    </select>
                    <input
                      value={a.airframeOverride}
                      onChange={(e) => updateAssignment(i, { airframeOverride: e.target.value })}
                      placeholder="Airframe"
                      style={{ width: 120 }}
                    />
                  </div>
                </div>
              )
            })
          })()}
          <div className="form-actions" style={{ marginTop: 16 }}>
            <button onClick={() => setStep(1)}>Back</button>
            <button onClick={generate}>Generate Tracker</button>
          </div>
        </div>
      )}
    </div>
  )
}
```

**Step 2: Wire into App.tsx**

Add to switch:
```tsx
case 'generate': return <GenerateTrackerPage />
```

**Step 3: Verify and commit**

```bash
npm run dev
```
Expected: Two-step workflow — select curriculums with counts, assign pilots from roster, generate.

```bash
git add -A
git commit -m "feat: add tracker generator with two-step curriculum/pilot workflow"
```

---

### Task 10: Tracker View / Editor

**Files:**
- Create: `src/pages/TrackerViewPage.tsx`
- Modify: `src/App.tsx`

**Step 1: Create TrackerViewPage**

Create `src/pages/TrackerViewPage.tsx`:
```tsx
import { useState, useEffect } from 'react'
import { getTrackers, getBlocks, getCurriculums, deleteTracker } from '../store/store'
import { SvgTracker } from '../components/svg/SvgTracker'
import type { Tracker, BlockTemplate, Curriculum } from '../types'

export function TrackerViewPage() {
  const [trackers, setTrackers] = useState<Tracker[]>([])
  const [blocks, setBlocks] = useState<BlockTemplate[]>([])
  const [curriculums, setCurriculums] = useState<Curriculum[]>([])
  const [selected, setSelected] = useState<Tracker | null>(null)

  useEffect(() => {
    setTrackers(getTrackers())
    setBlocks(getBlocks())
    setCurriculums(getCurriculums())
  }, [])

  const refresh = () => setTrackers(getTrackers())

  const handleDelete = (id: string) => {
    if (confirm('Delete this tracker?')) {
      deleteTracker(id)
      refresh()
      if (selected?.id === id) setSelected(null)
    }
  }

  const handleExportSvg = () => {
    if (!selected) return
    const svgEl = document.getElementById('tracker-svg-output')
    if (!svgEl) return
    const svgData = new XMLSerializer().serializeToString(svgEl)
    const blob = new Blob([svgData], { type: 'image/svg+xml' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${selected.name}.svg`
    a.click()
    URL.revokeObjectURL(url)
  }

  if (selected) {
    return (
      <div>
        <div className="page-header">
          <h2>{selected.name}</h2>
          <div style={{ display: 'flex', gap: 8 }}>
            <button onClick={handleExportSvg}>Export SVG</button>
            <button onClick={() => window.print()}>Print</button>
            <button onClick={() => setSelected(null)}>Back to List</button>
          </div>
        </div>
        <div className="tracker-view" id="tracker-svg-wrapper">
          <div id="tracker-svg-output-wrapper">
            <SvgTracker
              tracker={selected}
              blocks={blocks}
              curriculums={curriculums}
            />
          </div>
        </div>
      </div>
    )
  }

  return (
    <div>
      <h2>Saved Trackers</h2>
      {trackers.length === 0 && <p style={{ color: '#94a3b8' }}>No trackers yet. Generate one first.</p>}
      <div className="curriculum-list">
        {trackers.map((t) => (
          <div key={t.id} className="form-section">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <strong>{t.name}</strong>
                <div style={{ fontSize: 12, color: '#64748b' }}>
                  {t.rows.length} rows | Created {new Date(t.createdDate).toLocaleDateString()}
                </div>
              </div>
              <div>
                <button onClick={() => setSelected(t)}>View</button>
                <button onClick={() => handleDelete(t.id)} style={{ marginLeft: 4 }}>Delete</button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
```

**Step 2: Add SvgTracker id for export**

Update `src/components/svg/SvgTracker.tsx` — add `id="tracker-svg-output"` to the `<svg>` element.

**Step 3: Add print CSS**

Append to `src/App.css`:
```css
.tracker-view {
  overflow-x: auto;
  background: white;
  padding: 16px;
  border-radius: 6px;
  border: 1px solid #e2e8f0;
}

@media print {
  .sidebar, .page-header { display: none !important; }
  .app-main { padding: 0; }
  .tracker-view { border: none; padding: 0; overflow: visible; }
}
```

**Step 4: Wire into App.tsx**

Add to switch:
```tsx
case 'trackers': return <TrackerViewPage />
```

**Step 5: Verify and commit**

```bash
npm run dev
```
Expected: Tracker list shows saved trackers. Clicking "View" shows full SVG. Export SVG downloads file. Print hides UI chrome.

```bash
git add -A
git commit -m "feat: add tracker view page with SVG export and print support"
```

---

### Task 11: Import / Export Page

**Files:**
- Create: `src/pages/DataPage.tsx`
- Modify: `src/App.tsx`

**Step 1: Create DataPage**

Create `src/pages/DataPage.tsx`:
```tsx
import { useRef } from 'react'
import { exportAll, importAll, getBlocks, getCurriculums, getPilots, getTrackers } from '../store/store'
import type { ExportData } from '../store/store'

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
  const fileRef = useRef<HTMLInputElement>(null)

  const handleExportAll = () => {
    downloadJson(exportAll(), 'training-tracker-backup.json')
  }

  const handleExportBlocks = () => downloadJson(getBlocks(), 'blocks.json')
  const handleExportCurriculums = () => downloadJson(getCurriculums(), 'curriculums.json')
  const handleExportPilots = () => downloadJson(getPilots(), 'pilots.json')
  const handleExportTrackers = () => downloadJson(getTrackers(), 'trackers.json')

  const handleImport = () => {
    fileRef.current?.click()
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result as string)
        // Detect format: full export vs individual entity array
        if (data.blocks || data.curriculums || data.pilots || data.trackers) {
          importAll(data as ExportData)
          alert('Import complete!')
        } else if (Array.isArray(data)) {
          // Try to detect entity type from first item
          const first = data[0]
          if (!first) { alert('Empty array'); return }
          if ('abbreviation' in first) importAll({ blocks: data, curriculums: [], pilots: [], trackers: [] })
          else if ('sections' in first) importAll({ blocks: [], curriculums: data, pilots: [], trackers: [] })
          else if ('airframe' in first && !('curriculumId' in first)) importAll({ blocks: [], curriculums: [], pilots: data, trackers: [] })
          else if ('rows' in first) importAll({ blocks: [], curriculums: [], pilots: [], trackers: data })
          else alert('Unrecognized data format')
          alert('Import complete!')
        } else {
          alert('Unrecognized file format')
        }
      } catch {
        alert('Invalid JSON file')
      }
    }
    reader.readAsText(file)
    e.target.value = ''
  }

  return (
    <div>
      <h2>Import / Export</h2>

      <div className="form-section" style={{ maxWidth: 400 }}>
        <h3>Export</h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <button onClick={handleExportAll}>Export Everything (full backup)</button>
          <button onClick={handleExportBlocks}>Export Block Templates</button>
          <button onClick={handleExportCurriculums}>Export Curriculums</button>
          <button onClick={handleExportPilots}>Export Pilot Roster</button>
          <button onClick={handleExportTrackers}>Export Trackers</button>
        </div>
      </div>

      <div className="form-section" style={{ maxWidth: 400, marginTop: 16 }}>
        <h3>Import</h3>
        <p style={{ fontSize: 13, color: '#64748b', marginBottom: 8 }}>
          Import a JSON file exported from Training Tracker. Existing items with the same ID will be overwritten.
        </p>
        <button onClick={handleImport}>Import JSON File</button>
        <input ref={fileRef} type="file" accept=".json" onChange={handleFileChange} style={{ display: 'none' }} />
      </div>
    </div>
  )
}
```

**Step 2: Wire into App.tsx**

Final App.tsx switch:
```tsx
case 'data': return <DataPage />
```

**Step 3: Verify and commit**

```bash
npm run dev
```
Expected: Export buttons download JSON files. Import reads them back.

```bash
git add -A
git commit -m "feat: add import/export data management page"
```

---

### Task 12: Final Integration and Single-File Build

**Step 1: Update final App.tsx with all pages**

Ensure `src/App.tsx` has all imports and switch cases:
```tsx
import { AppShell } from './components/layout/AppShell'
import { BlockEditorPage } from './pages/BlockEditorPage'
import { CurriculumBuilderPage } from './pages/CurriculumBuilderPage'
import { PilotRosterPage } from './pages/PilotRosterPage'
import { GenerateTrackerPage } from './pages/GenerateTrackerPage'
import { TrackerViewPage } from './pages/TrackerViewPage'
import { DataPage } from './pages/DataPage'
import './App.css'

function App() {
  return (
    <AppShell>
      {(page) => {
        switch (page) {
          case 'blocks': return <BlockEditorPage />
          case 'curriculums': return <CurriculumBuilderPage />
          case 'pilots': return <PilotRosterPage />
          case 'generate': return <GenerateTrackerPage />
          case 'trackers': return <TrackerViewPage />
          case 'data': return <DataPage />
          default: return <div><h2>{page}</h2></div>
        }
      }}
    </AppShell>
  )
}

export default App
```

**Step 2: Run all tests**

```bash
npm run test:run
```
Expected: All PASS.

**Step 3: Test single-file build**

```bash
npm run build:single
```
Expected: `dist/index.html` is produced as a single file.

**Step 4: Verify single file works**

```bash
open dist/index.html
```
Expected: Full app loads from the single file in the browser. All pages functional.

**Step 5: Clean up Vite default files**

Remove any leftover Vite boilerplate files (e.g., `src/assets/react.svg`, default `index.css` if unused).

**Step 6: Final commit**

```bash
git add -A
git commit -m "feat: complete training tracker MVP with single-file build"
```

---

## Task Summary

| Task | Description | Dependencies |
|------|-------------|--------------|
| 1 | Project scaffolding | None |
| 2 | Data model types | 1 |
| 3 | localStorage persistence | 2 |
| 4 | SVG block renderer | 2 |
| 5 | App shell + navigation | 1 |
| 6 | Block editor page | 3, 4, 5 |
| 7 | Pilot roster page | 3, 5 |
| 8 | Curriculum builder + DnD | 3, 4, 5, 6 |
| 9 | Tracker generator | 3, 7, 8 |
| 10 | Tracker view + export | 4, 9 |
| 11 | Import/export page | 3, 5 |
| 12 | Final integration + build | All |

## Parallelizable Tasks

After Tasks 1-5 are complete:
- Tasks 6, 7, 11 can run in parallel
- Task 8 depends on 6
- Task 9 depends on 7, 8
- Task 10 depends on 9
- Task 12 is always last
