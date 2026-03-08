import { describe, it, expect } from 'vitest'
import { classifyEvent, parseScheduleRows } from '../schedule-helpers'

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

describe('parseScheduleRows', () => {
  it('extracts pilot data from a simple month section', () => {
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
