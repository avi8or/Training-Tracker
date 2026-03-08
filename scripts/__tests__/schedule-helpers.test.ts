import { describe, it, expect } from 'vitest'
import { classifyEvent, parseScheduleRows, buildImportData } from '../schedule-helpers'
import type { RawPilotData } from '../schedule-helpers'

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

  it('uses latest curriculum type when it changes across months', () => {
    const rows: (string | undefined)[][] = [
      ['FEB', '', '', '', '', '', '', 'Monday'],
      ['', '', 'Pilot', 'Airframe', 'Instructor', 'CKA', '', '1-Feb'],
      ['', 'Initial', 'Steve P', 'PC-12', '', '', '', ''],
      ['', '', '', '', '', '', '', ''],
      ['MARCH', '', '', '', '', '', '', 'Monday'],
      ['', '', 'Pilot', 'Airframe', 'Instructor', 'CKA', '', '1-Mar'],
      ['', 'Transition', 'Steve P', 'PC-12', '', '', '', 'FLT 1'],
    ]

    const pilots = parseScheduleRows(rows)
    expect(pilots).toHaveLength(1)
    expect(pilots[0].curriculumType).toBe('Transition')
  })

  it('creates separate entries for same pilot with different airframes', () => {
    const rows: (string | undefined)[][] = [
      ['MARCH', '', '', '', '', '', '', 'Monday'],
      ['', '', 'Pilot', 'Airframe', 'Instructor', 'CKA', '', '1-Mar'],
      ['', 'Recurrent', 'Jamie Hiem', 'PC-12', 'Yes', '', '', 'PC12 IP'],
      ['', '', '', '', '', '', '', ''],
      ['MAY', '', '', '', '', '', '', 'Monday'],
      ['', '', 'Pilot', 'Airframe', 'Instructor', 'CKA', '', '1-May'],
      ['', '', 'Jamie Hiem', 'BE350', '', '', '', 'Rec 1'],
    ]

    const pilots = parseScheduleRows(rows)
    expect(pilots).toHaveLength(2)
    expect(pilots[0].airframe).toBe('PC-12')
    expect(pilots[0].events).toEqual([{ category: 'flight', label: 'PC12 IP' }])
    expect(pilots[1].airframe).toBe('BE350')
    expect(pilots[1].events).toEqual([{ category: 'flight', label: 'Rec 1' }])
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
    expect(sections).toHaveLength(2)
  })
})
