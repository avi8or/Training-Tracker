import { describe, it, expect } from 'vitest';
import { parseShorthand, parseRowShorthand } from '../shorthand';
import type { BlockTemplate } from '../../types';

const mockBlocks: BlockTemplate[] = [
  { id: 'b1', abbreviation: 'I-1', name: 'Initial 1' } as BlockTemplate,
  { id: 'b2', abbreviation: 'I-2', name: 'Initial 2' } as BlockTemplate,
  { id: 'b3', abbreviation: 'CK', name: 'Checkride' } as BlockTemplate,
  { id: 'b4', abbreviation: 'AO', name: 'Agency Obs' } as BlockTemplate,
];

describe('parseShorthand', () => {
  it('parses simple shorthand into sections', () => {
    const result = parseShorthand('I-1 I-2 | CK | AO', mockBlocks);
    expect(result.sections).toHaveLength(3);
    expect(result.sections[0].blockIds).toEqual(['b1', 'b2']);
    expect(result.sections[1].blockIds).toEqual(['b3']);
    expect(result.sections[2].blockIds).toEqual(['b4']);
    expect(result.unrecognized).toEqual([]);
  });

  it('is case-insensitive', () => {
    const result = parseShorthand('i-1 ck', mockBlocks);
    expect(result.sections[0].blockIds).toEqual(['b1', 'b3']);
  });

  it('reports unrecognized abbreviations', () => {
    const result = parseShorthand('I-1 UNKNOWN CK', mockBlocks);
    expect(result.sections[0].blockIds).toEqual(['b1', 'b3']);
    expect(result.unrecognized).toEqual(['UNKNOWN']);
  });

  it('handles repeated blocks', () => {
    const result = parseShorthand('I-1 I-1 I-1', mockBlocks);
    expect(result.sections[0].blockIds).toEqual(['b1', 'b1', 'b1']);
  });

  it('handles empty input', () => {
    const result = parseShorthand('', mockBlocks);
    expect(result.sections).toEqual([]);
    expect(result.unrecognized).toEqual([]);
  });

  it('auto-labels sections as Section 1, Section 2, etc.', () => {
    const result = parseShorthand('I-1 | CK', mockBlocks);
    expect(result.sections[0].label).toBe('Section 1');
    expect(result.sections[1].label).toBe('Section 2');
  });
});

describe('parseRowShorthand', () => {
  it('parses pilot info and blocks', () => {
    const result = parseRowShorthand('Alice, PC-12: I-1 I-2 | CK', mockBlocks);
    expect(result.pilotName).toBe('Alice');
    expect(result.airframe).toBe('PC-12');
    expect(result.sections).toHaveLength(2);
  });

  it('handles name without airframe', () => {
    const result = parseRowShorthand('Alice: I-1 I-2', mockBlocks);
    expect(result.pilotName).toBe('Alice');
    expect(result.airframe).toBe('');
    expect(result.sections).toHaveLength(1);
  });

  it('falls back to block-only parsing when no colon', () => {
    const result = parseRowShorthand('I-1 I-2 | CK', mockBlocks);
    expect(result.pilotName).toBe('');
    expect(result.airframe).toBe('');
    expect(result.sections).toHaveLength(2);
  });
});
