import type { FieldStyle } from './block'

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
  id: string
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

export interface LayoutConfig {
  blockGap: number
  rowGap: number
  blockScale: number
}

export interface Tracker {
  id: string
  name: string
  createdDate: string
  infoColumnConfig: InfoColumnConfig
  rows: TrackerRow[]
  layoutConfig?: LayoutConfig
}
