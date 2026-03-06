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
    borderWidth: 1,
    cornerFields: makeCornerFields(),
    checkboxes: ['Ground Complete', 'Flight Complete'],
    bottomField: { label: 'Instructor', fieldStyle: 'underline' },
  },
  {
    id: uuid(),
    name: 'Recurrent',
    abbreviation: 'RC',
    borderStyle: 'solid',
    borderWidth: 1,
    cornerFields: makeCornerFields(),
    checkboxes: ['Ground Complete', 'Flight Complete'],
    bottomField: { label: 'Instructor', fieldStyle: 'underline' },
  },
  {
    id: uuid(),
    name: 'Checkride',
    abbreviation: 'CK',
    borderStyle: 'bold',
    borderWidth: 3,
    cornerFields: makeCornerFields(),
    checkboxes: ['Ground Complete', 'Flight Complete'],
    bottomField: { label: 'Check Pilot', fieldStyle: 'underline' },
  },
  {
    id: uuid(),
    name: 'Agency Observation',
    abbreviation: 'AO',
    borderStyle: 'double',
    borderWidth: 1,
    cornerFields: makeCornerFields(),
    checkboxes: ['Ground Complete', 'Flight Complete'],
    bottomField: { label: 'Observer', fieldStyle: 'underline' },
  },
]
