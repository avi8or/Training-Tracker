import { describe, it, expect } from 'vitest'
import { render } from '@testing-library/react'
import { getBlockHeight, getRowWidth } from '../layout'
import { SvgRow } from '../SvgRow'
import { SvgTracker } from '../SvgTracker'
import type { BlockTemplate, Curriculum, TrackerRow, Tracker, InfoColumnConfig } from '../../../types'

// ---------------------------------------------------------------------------
// Shared test data
// ---------------------------------------------------------------------------

const mockBlock: BlockTemplate = {
  id: 'b1',
  name: 'Test',
  abbreviation: 'T1',
  borderStyle: 'solid',
  borderWidth: 2,
  cornerFields: [],
  checkboxes: [],
  bottomField: { label: '', fieldStyle: 'none' },
  showCornerFields: true,
  showCheckboxes: true,
  showBottomField: true,
  showAbbreviation: true,
}

const mockBlock2: BlockTemplate = {
  ...mockBlock,
  id: 'b2',
  abbreviation: 'T2',
}

const mockInfoColumnConfig: InfoColumnConfig = {
  width: 120,
  labels: [],
}

const mockCurriculum: Curriculum = {
  id: 'c1',
  name: 'Test Curriculum',
  sections: [{ label: 'Section 1', blockIds: ['b1'] }],
}

const mockRow: TrackerRow = {
  pilotName: 'Alice',
  airframe: 'PC-12',
  curriculumId: 'c1',
  blocks: [
    {
      id: 'inst1',
      templateId: 'b1',
      cornerValues: {},
      checkboxValues: {},
      bottomFieldValue: '',
    },
  ],
}

const mockTracker: Tracker = {
  id: 't1',
  name: 'Test Tracker',
  createdDate: '2026-01-01',
  infoColumnConfig: mockInfoColumnConfig,
  rows: [mockRow],
}

// ---------------------------------------------------------------------------
// layout.ts — pure function tests
// ---------------------------------------------------------------------------

describe('getBlockHeight', () => {
  it('returns the correct default height (134)', () => {
    // BLOCK.height=100 + checkboxAreaHeight=20 + bottomFieldHeight=14 = 134
    expect(getBlockHeight()).toBe(134)
  })

  it('respects scale factor', () => {
    expect(getBlockHeight(2)).toBe(268)
    expect(getBlockHeight(0.5)).toBe(67)
  })
})

describe('getRowWidth', () => {
  it('computes width for a single section with a single block', () => {
    const curriculum: Curriculum = {
      id: 'c1',
      name: 'C',
      sections: [{ label: 'S1', blockIds: ['b1'] }],
    }
    const config: InfoColumnConfig = { width: 120, labels: [] }
    // infoW=120  gap=2  1 block * 80 = 80  no inter-block gaps  no section dividers
    // total = 120 + 2 + 80 = 202
    expect(getRowWidth(curriculum, config)).toBe(202)
  })

  it('computes width with multiple sections', () => {
    const curriculum: Curriculum = {
      id: 'c2',
      name: 'C',
      sections: [
        { label: 'S1', blockIds: ['b1', 'b2'] },
        { label: 'S2', blockIds: ['b3'] },
      ],
    }
    const config: InfoColumnConfig = { width: 120, labels: [] }
    // totalBlocks = 3
    // infoW=120, gap=2, blocks=3*80=240, inter-block gaps=(3-1)*2=4,
    // section dividers=1*(4+2*2)=8
    // total = 120 + 2 + 240 + 4 + 8 = 374
    expect(getRowWidth(curriculum, config)).toBe(374)
  })

  it('computes width for an empty curriculum (no sections)', () => {
    const curriculum: Curriculum = {
      id: 'c0',
      name: 'Empty',
      sections: [],
    }
    const config: InfoColumnConfig = { width: 120, labels: [] }
    // infoW=120, gap=2, 0 blocks, no dividers
    // total = 120 + 2 + 0 + 0 + 0 = 122
    expect(getRowWidth(curriculum, config)).toBe(122)
  })

  it('respects scale factor', () => {
    const curriculum: Curriculum = {
      id: 'c1',
      name: 'C',
      sections: [{ label: 'S1', blockIds: ['b1'] }],
    }
    const config: InfoColumnConfig = { width: 120, labels: [] }
    // At scale 1 = 202, so at scale 2 = 404
    expect(getRowWidth(curriculum, config, 2)).toBe(404)
  })
})

// ---------------------------------------------------------------------------
// SvgRow — component tests
// ---------------------------------------------------------------------------

describe('SvgRow', () => {
  it('renders SVG content (g elements in the DOM)', () => {
    const { container } = render(
      <svg>
        <SvgRow
          row={mockRow}
          blocks={[mockBlock]}
          curriculum={mockCurriculum}
          infoColumnConfig={mockInfoColumnConfig}
          x={0}
          y={0}
        />
      </svg>,
    )
    // SvgRow renders a <g> wrapper containing child elements
    const groups = container.querySelectorAll('g')
    expect(groups.length).toBeGreaterThan(0)
  })

  it('renders the correct number of blocks', () => {
    const multiBlockCurriculum: Curriculum = {
      id: 'c2',
      name: 'Multi',
      sections: [{ label: 'S1', blockIds: ['b1', 'b2'] }],
    }
    const row: TrackerRow = {
      pilotName: 'Bob',
      airframe: 'PC-12',
      curriculumId: 'c2',
      blocks: [
        { id: 'i1', templateId: 'b1', cornerValues: {}, checkboxValues: {}, bottomFieldValue: '' },
        { id: 'i2', templateId: 'b2', cornerValues: {}, checkboxValues: {}, bottomFieldValue: '' },
      ],
    }

    const { container } = render(
      <svg>
        <SvgRow
          row={row}
          blocks={[mockBlock, mockBlock2]}
          curriculum={multiBlockCurriculum}
          infoColumnConfig={mockInfoColumnConfig}
          x={0}
          y={0}
        />
      </svg>,
    )
    // Each SvgBlock renders a <rect> for the border. The info column also
    // renders rects. Count text elements for abbreviations as a proxy.
    const texts = Array.from(container.querySelectorAll('text'))
    const abbrs = texts.filter(
      (t) => t.textContent === 'T1' || t.textContent === 'T2',
    )
    expect(abbrs).toHaveLength(2)
  })

  it('renders the info column with pilot name when labels are configured', () => {
    const configWithLabels: InfoColumnConfig = {
      width: 120,
      labels: [{ text: 'Pilot', fieldStyle: 'underline', labelSize: 1 }],
    }
    const { container } = render(
      <svg>
        <SvgRow
          row={mockRow}
          blocks={[mockBlock]}
          curriculum={mockCurriculum}
          infoColumnConfig={configWithLabels}
          x={0}
          y={0}
        />
      </svg>,
    )
    const texts = Array.from(container.querySelectorAll('text'))
    const pilotText = texts.find((t) => t.textContent === 'Alice')
    expect(pilotText).toBeTruthy()
  })
})

// ---------------------------------------------------------------------------
// SvgTracker — component tests
// ---------------------------------------------------------------------------

describe('SvgTracker', () => {
  it('renders with a valid curriculum', () => {
    const { container } = render(
      <SvgTracker
        tracker={mockTracker}
        blocks={[mockBlock]}
        curriculums={[mockCurriculum]}
      />,
    )
    const svg = container.querySelector('svg')
    expect(svg).toBeTruthy()
    // Should contain at least one <g> for the row
    const groups = container.querySelectorAll('g')
    expect(groups.length).toBeGreaterThan(0)
  })

  it('skips rows with no matching curriculum', () => {
    const configWithLabels: InfoColumnConfig = {
      width: 120,
      labels: [{ text: 'Pilot', fieldStyle: 'underline', labelSize: 1 }],
    }
    const rowWithBadCurriculum: TrackerRow = {
      pilotName: 'Ghost',
      airframe: 'F-16',
      curriculumId: 'nonexistent',
      blocks: [],
    }
    const trackerWithLabels: Tracker = {
      ...mockTracker,
      infoColumnConfig: configWithLabels,
      rows: [rowWithBadCurriculum, mockRow],
    }

    const { container } = render(
      <SvgTracker
        tracker={trackerWithLabels}
        blocks={[mockBlock]}
        curriculums={[mockCurriculum]}
      />,
    )
    // "Ghost" should not appear — its curriculum is missing
    const texts = Array.from(container.querySelectorAll('text'))
    expect(texts.find((t) => t.textContent === 'Ghost')).toBeFalsy()
    // "Alice" should still be rendered
    expect(texts.find((t) => t.textContent === 'Alice')).toBeTruthy()
  })

  it('renders correct SVG dimensions', () => {
    const { container } = render(
      <SvgTracker
        tracker={mockTracker}
        blocks={[mockBlock]}
        curriculums={[mockCurriculum]}
      />,
    )
    const svg = container.querySelector('svg')!
    // Single row: width = getRowWidth + padding*2, height = getBlockHeight + padding*2
    const expectedWidth = getRowWidth(mockCurriculum, mockInfoColumnConfig) + 4 * 2
    const expectedHeight = getBlockHeight() + 4 * 2
    expect(svg.getAttribute('width')).toBe(String(expectedWidth))
    expect(svg.getAttribute('height')).toBe(String(expectedHeight))
  })
})
