import type { BlockTemplate, Curriculum, Pilot, Tracker } from '../types'

const KEYS = {
  blocks: 'tt-blocks',
  curriculums: 'tt-curriculums',
  pilots: 'tt-pilots',
  trackers: 'tt-trackers',
} as const

function read<T>(key: string): T[] {
  const raw = localStorage.getItem(key)
  if (!raw) return []
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed as T[]
  } catch {
    return []
  }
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

function migrateBlock(b: Record<string, unknown>): BlockTemplate {
  return {
    ...b,
    showCornerFields: b.showCornerFields ?? true,
    showCheckboxes: b.showCheckboxes ?? true,
    showBottomField: b.showBottomField ?? true,
    showAbbreviation: b.showAbbreviation ?? true,
  } as BlockTemplate
}

export const getBlocks = () => read<Record<string, unknown>>(KEYS.blocks).map(migrateBlock)
export function saveBlock(b: BlockTemplate): void {
  const existing = getBlocks()
  const conflict = existing.find(
    (e) => e.id !== b.id && e.abbreviation.toLowerCase() === b.abbreviation.toLowerCase()
  )
  if (conflict) {
    throw new Error(`A block with abbreviation "${b.abbreviation}" already exists.`)
  }
  saveEntity(KEYS.blocks, b)
}
export const deleteBlock = (id: string) => deleteEntity<BlockTemplate>(KEYS.blocks, id)

export const getCurriculums = () => read<Curriculum>(KEYS.curriculums)
export const saveCurriculum = (c: Curriculum) => saveEntity(KEYS.curriculums, c)
export const deleteCurriculum = (id: string) => deleteEntity<Curriculum>(KEYS.curriculums, id)

export const getPilots = () => read<Pilot>(KEYS.pilots)
export const savePilot = (p: Pilot) => saveEntity(KEYS.pilots, p)
export const deletePilot = (id: string) => deleteEntity<Pilot>(KEYS.pilots, id)

export const getTrackers = () => read<Tracker>(KEYS.trackers)
export const saveTracker = (t: Tracker) => saveEntity(KEYS.trackers, t)
export const deleteTracker = (id: string) => deleteEntity<Tracker>(KEYS.trackers, id)

export interface ExportData {
  blocks: BlockTemplate[]
  curriculums: Curriculum[]
  pilots: Pilot[]
  trackers: Tracker[]
}

/** Validates that imported data has the expected shape */
export function validateExportData(data: unknown): data is ExportData {
  if (typeof data !== 'object' || data === null) return false
  const d = data as Record<string, unknown>
  const hasValidArray = (key: string) =>
    !d[key] || (Array.isArray(d[key]) && (d[key] as unknown[]).every(
      item => typeof item === 'object' && item !== null && 'id' in item
    ))
  return hasValidArray('blocks')
    && hasValidArray('curriculums')
    && hasValidArray('pilots')
    && hasValidArray('trackers')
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
