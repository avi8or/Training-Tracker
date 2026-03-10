import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { SvgBlock } from '../SvgBlock'
import type { BlockTemplate } from '../../../types'

const baseTemplate: BlockTemplate = {
  id: 'b1',
  name: 'Test',
  abbreviation: 'IQ',
  borderStyle: 'solid',
  borderWidth: 2,
  cornerFields: [
    { position: 'top-left', label: 'ST', fieldStyle: 'box', labelSize: 0.7, labelPosition: 'above', padding: 2, margin: 2, fieldWidth: 12, fieldHeight: 6 },
    { position: 'top-right', label: 'FT', fieldStyle: 'underline', labelSize: 0.7, labelPosition: 'above', padding: 2, margin: 2, fieldWidth: 12, fieldHeight: 6 },
  ],
  checkboxes: ['Ground Complete', 'Flight Complete'],
  bottomField: { label: 'Instructor', fieldStyle: 'underline' },
  showCornerFields: true,
  showCheckboxes: true,
  showBottomField: true,
  showAbbreviation: true,
}

describe('SvgBlock', () => {
  it('renders abbreviation text', () => {
    const { container } = render(<svg><SvgBlock template={baseTemplate} x={0} y={0} /></svg>)
    const texts = container.querySelectorAll('text')
    const abbr = Array.from(texts).find((t) => t.textContent === 'IQ')
    expect(abbr).toBeTruthy()
  })

  it('renders corner labels', () => {
    const { container } = render(<svg><SvgBlock template={baseTemplate} x={0} y={0} /></svg>)
    const texts = Array.from(container.querySelectorAll('text'))
    expect(texts.find((t) => t.textContent === 'ST')).toBeTruthy()
    expect(texts.find((t) => t.textContent === 'FT')).toBeTruthy()
  })

  it('renders checkbox labels', () => {
    const { container } = render(<svg><SvgBlock template={baseTemplate} x={0} y={0} /></svg>)
    const texts = Array.from(container.querySelectorAll('text'))
    expect(texts.find((t) => t.textContent === 'Ground Complete')).toBeTruthy()
    expect(texts.find((t) => t.textContent === 'Flight Complete')).toBeTruthy()
  })

  it('renders bottom field label', () => {
    const { container } = render(<svg><SvgBlock template={baseTemplate} x={0} y={0} /></svg>)
    const texts = Array.from(container.querySelectorAll('text'))
    expect(texts.find((t) => t.textContent === 'Instructor')).toBeTruthy()
  })

  it('renders an empty block when all visibility flags are false', () => {
    const emptyTemplate: BlockTemplate = {
      ...baseTemplate,
      showCornerFields: false,
      showCheckboxes: false,
      showBottomField: false,
      showAbbreviation: false,
    };
    render(<svg><SvgBlock template={emptyTemplate} x={0} y={0} /></svg>);
    // Should have a border rect but no text elements
    expect(screen.queryByText(baseTemplate.abbreviation)).not.toBeInTheDocument();
  })
})
