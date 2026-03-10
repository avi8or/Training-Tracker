import { describe, it, expect, beforeEach } from 'vitest'
import {
  getBlocks, saveBlock, deleteBlock,
  getCurriculums, saveCurriculum,
  getPilots, savePilot, deletePilot,
  exportAll, importAll,
} from '../store'
import type { BlockTemplate, Pilot, Curriculum } from '../../types'

beforeEach(() => {
  localStorage.clear()
})

function makeTestBlock(overrides: Partial<BlockTemplate> = {}): BlockTemplate {
  return {
    id: 'b1',
    name: 'Test Block',
    abbreviation: 'TB',
    borderStyle: 'solid',
    borderWidth: 2,
    cornerFields: [
      { position: 'top-left', label: 'ST', fieldStyle: 'underline', labelSize: 1, labelPosition: 'above', padding: 2, margin: 2, fieldWidth: 10, fieldHeight: 5 },
    ],
    checkboxes: ['Ground Complete'],
    bottomField: { label: 'Instructor', fieldStyle: 'underline' },
    showCornerFields: true,
    showCheckboxes: true,
    showBottomField: true,
    showAbbreviation: true,
    ...overrides,
  }
}

const block: BlockTemplate = makeTestBlock()

describe('block storage', () => {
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

describe('block abbreviation uniqueness', () => {
  it('rejects duplicate abbreviation (case-insensitive)', () => {
    const block1 = makeTestBlock({ id: 'b1', abbreviation: 'IQ' });
    const block2 = makeTestBlock({ id: 'b2', abbreviation: 'iq' });
    saveBlock(block1);
    expect(() => saveBlock(block2)).toThrow('abbreviation');
  });

  it('allows updating a block with same abbreviation', () => {
    const block1 = makeTestBlock({ id: 'b1', abbreviation: 'IQ' });
    saveBlock(block1);
    expect(() => saveBlock({ ...block1, name: 'Updated' })).not.toThrow();
  });
})

describe('pilot storage', () => {
  const pilot: Pilot = { id: 'p1', name: 'John', airframe: 'AH-64E' }

  it('saves and retrieves pilots', () => {
    savePilot(pilot)
    expect(getPilots()).toEqual([pilot])
  })

  it('deletes a pilot', () => {
    savePilot(pilot)
    deletePilot('p1')
    expect(getPilots()).toEqual([])
  })
})

describe('curriculum storage', () => {
  const curriculum: Curriculum = { id: 'c1', name: 'Test', sections: [{ label: 'S1', blockIds: ['b1'] }] }

  it('saves and retrieves', () => {
    saveCurriculum(curriculum)
    expect(getCurriculums()).toEqual([curriculum])
  })
})

describe('block migration', () => {
  it('migrates old blocks to include visibility flags', () => {
    const oldBlock = {
      id: 'test-1',
      name: 'Test',
      abbreviation: 'T',
      borderStyle: 'solid' as const,
      borderWidth: 2,
      cornerFields: [],
      checkboxes: [],
      bottomField: { label: '', fieldStyle: 'none' as const },
    };
    localStorage.setItem('tt-blocks', JSON.stringify([oldBlock]));
    const blocks = getBlocks();
    expect(blocks[0].showCornerFields).toBe(true);
    expect(blocks[0].showCheckboxes).toBe(true);
    expect(blocks[0].showBottomField).toBe(true);
    expect(blocks[0].showAbbreviation).toBe(true);
  });
})

describe('export/import', () => {
  it('exports all data and imports it back', () => {
    saveBlock(block)
    const exported = exportAll()
    localStorage.clear()
    expect(getBlocks()).toEqual([])
    importAll(exported)
    expect(getBlocks()).toEqual([block])
  })
})
