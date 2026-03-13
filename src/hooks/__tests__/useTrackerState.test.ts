import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useTrackerState } from '../useTrackerState';
import { DEFAULT_BLOCKS } from '../../store/defaults';
import type { BlockTemplate, Tracker, TrackerRow } from '../../types';

function makeBlock(overrides: Partial<BlockTemplate> = {}): BlockTemplate {
  return {
    id: 'block-1',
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
  };
}

function makeTracker(overrides: Partial<Tracker> = {}): Tracker {
  return {
    id: 'tracker-1',
    name: 'Test Tracker',
    createdDate: new Date().toISOString(),
    infoColumnConfig: { width: 120, labels: [] },
    rows: [],
    ...overrides,
  };
}

function makeRow(overrides: Partial<TrackerRow> = {}): TrackerRow {
  return {
    pilotName: '',
    airframe: '',
    curriculumId: '',
    blocks: [],
    ...overrides,
  };
}

function seedLocalStorage(data: {
  blocks?: BlockTemplate[];
  trackers?: Tracker[];
  pilots?: Array<{ id: string; name: string; airframe: string }>;
  curriculums?: Array<{ id: string; name: string; sections: Array<{ label: string; blockIds: string[] }> }>;
}) {
  if (data.blocks) localStorage.setItem('tt-blocks', JSON.stringify(data.blocks));
  if (data.trackers) localStorage.setItem('tt-trackers', JSON.stringify(data.trackers));
  if (data.pilots) localStorage.setItem('tt-pilots', JSON.stringify(data.pilots));
  if (data.curriculums) localStorage.setItem('tt-curriculums', JSON.stringify(data.curriculums));
}

describe('useTrackerState', () => {
  let showToast: ReturnType<typeof vi.fn>;
  let confirm: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    localStorage.clear();
    showToast = vi.fn();
    confirm = vi.fn().mockResolvedValue(true);
  });

  function renderTrackerHook() {
    return renderHook(() => useTrackerState(
      showToast as (message: string, type: 'success' | 'error' | 'info') => void,
      confirm as (message: string) => Promise<boolean>,
    ));
  }

  // ── Initialization ──────────────────────────────────────────────────

  describe('initialization', () => {
    it('seeds default blocks when localStorage is empty', () => {
      const { result } = renderTrackerHook();

      expect(result.current.blocks.length).toBe(DEFAULT_BLOCKS.length);
      const abbreviations = result.current.blocks.map(b => b.abbreviation);
      for (const d of DEFAULT_BLOCKS) {
        expect(abbreviations).toContain(d.abbreviation);
      }
      // Verify they were persisted
      const stored = JSON.parse(localStorage.getItem('tt-blocks')!);
      expect(stored.length).toBe(DEFAULT_BLOCKS.length);
    });

    it('loads existing blocks/pilots/curriculums/trackers from localStorage', () => {
      const block = makeBlock();
      const tracker = makeTracker();
      const pilot = { id: 'p1', name: 'Maverick', airframe: 'F-18' };
      const curriculum = { id: 'c1', name: 'IQT', sections: [{ label: 'S1', blockIds: ['block-1'] }] };

      seedLocalStorage({
        blocks: [block],
        trackers: [tracker],
        pilots: [pilot],
        curriculums: [curriculum],
      });

      const { result } = renderTrackerHook();

      expect(result.current.blocks).toHaveLength(1);
      expect(result.current.blocks[0].abbreviation).toBe('TB');
      expect(result.current.trackers).toHaveLength(1);
      expect(result.current.pilots).toHaveLength(1);
      expect(result.current.pilots[0].name).toBe('Maverick');
      expect(result.current.curriculums).toHaveLength(1);
      expect(result.current.curriculums[0].name).toBe('IQT');
    });

    it('sets currentTrackerId to the last tracker on init', () => {
      const t1 = makeTracker({ id: 'first' });
      const t2 = makeTracker({ id: 'second' });
      seedLocalStorage({ blocks: [makeBlock()], trackers: [t1, t2] });

      const { result } = renderTrackerHook();

      expect(result.current.currentTrackerId).toBe('second');
    });
  });

  // ── Tracker CRUD ────────────────────────────────────────────────────

  describe('tracker CRUD', () => {
    it('createNewTracker creates and persists a tracker', () => {
      const { result } = renderTrackerHook();

      act(() => {
        result.current.createNewTracker();
      });

      expect(result.current.trackers).toHaveLength(1);
      expect(result.current.currentTrackerId).toBe(result.current.trackers[0].id);
      // Persisted to localStorage
      const stored = JSON.parse(localStorage.getItem('tt-trackers')!);
      expect(stored).toHaveLength(1);
    });

    it('deleteTracker removes a tracker when confirm returns true', async () => {
      const tracker = makeTracker();
      seedLocalStorage({ blocks: [makeBlock()], trackers: [tracker] });

      const { result } = renderTrackerHook();
      expect(result.current.trackers).toHaveLength(1);

      await act(async () => {
        await result.current.deleteTracker('tracker-1');
      });

      expect(confirm).toHaveBeenCalledWith('Delete this tracker?');
      expect(result.current.trackers).toHaveLength(0);
      expect(result.current.currentTrackerId).toBeNull();
    });

    it('deleteTracker does nothing when confirm returns false', async () => {
      confirm.mockResolvedValue(false);
      const tracker = makeTracker();
      seedLocalStorage({ blocks: [makeBlock()], trackers: [tracker] });

      const { result } = renderTrackerHook();

      await act(async () => {
        await result.current.deleteTracker('tracker-1');
      });

      expect(result.current.trackers).toHaveLength(1);
    });

    it('saveCurrentTracker updates an existing tracker', () => {
      const tracker = makeTracker();
      seedLocalStorage({ blocks: [makeBlock()], trackers: [tracker] });

      const { result } = renderTrackerHook();

      act(() => {
        result.current.saveCurrentTracker({ ...tracker, name: 'Updated Name' });
      });

      expect(result.current.trackers[0].name).toBe('Updated Name');
      const stored = JSON.parse(localStorage.getItem('tt-trackers')!);
      expect(stored[0].name).toBe('Updated Name');
    });
  });

  // ── Row operations ──────────────────────────────────────────────────

  describe('row operations', () => {
    it('addEmptyRow adds a row to current tracker', () => {
      const tracker = makeTracker();
      seedLocalStorage({ blocks: [makeBlock()], trackers: [tracker] });

      const { result } = renderTrackerHook();
      expect(result.current.currentTracker!.rows).toHaveLength(0);

      act(() => {
        result.current.addEmptyRow();
      });

      expect(result.current.currentTracker!.rows).toHaveLength(1);
      expect(result.current.currentTracker!.rows[0].pilotName).toBe('');
      expect(result.current.currentTracker!.rows[0].blocks).toEqual([]);
    });

    it('addEmptyRow creates a new tracker if none exists', () => {
      const { result } = renderTrackerHook();
      expect(result.current.currentTracker).toBeNull();

      act(() => {
        result.current.addEmptyRow();
      });

      expect(result.current.trackers).toHaveLength(1);
      expect(result.current.currentTrackerId).toBe(result.current.trackers[0].id);
    });

    it('updateRow updates a specific row', () => {
      const row = makeRow({ pilotName: 'Original' });
      const tracker = makeTracker({ rows: [row] });
      seedLocalStorage({ blocks: [makeBlock()], trackers: [tracker] });

      const { result } = renderTrackerHook();

      act(() => {
        result.current.updateRow(0, { ...row, pilotName: 'Updated' });
      });

      expect(result.current.currentTracker!.rows[0].pilotName).toBe('Updated');
    });

    it('deleteRow removes a row', () => {
      const rows = [makeRow({ pilotName: 'A' }), makeRow({ pilotName: 'B' })];
      const tracker = makeTracker({ rows });
      seedLocalStorage({ blocks: [makeBlock()], trackers: [tracker] });

      const { result } = renderTrackerHook();
      expect(result.current.currentTracker!.rows).toHaveLength(2);

      act(() => {
        result.current.deleteRow(0);
      });

      expect(result.current.currentTracker!.rows).toHaveLength(1);
      expect(result.current.currentTracker!.rows[0].pilotName).toBe('B');
    });

    it('reorderBlocks moves blocks within a row', () => {
      const block = makeBlock();
      const block2 = makeBlock({ id: 'block-2', abbreviation: 'T2' });
      const block3 = makeBlock({ id: 'block-3', abbreviation: 'T3' });
      const row = makeRow({
        blocks: [
          { id: 'bi-1', templateId: 'block-1', cornerValues: {}, checkboxValues: {}, bottomFieldValue: '' },
          { id: 'bi-2', templateId: 'block-2', cornerValues: {}, checkboxValues: {}, bottomFieldValue: '' },
          { id: 'bi-3', templateId: 'block-3', cornerValues: {}, checkboxValues: {}, bottomFieldValue: '' },
        ],
      });
      const tracker = makeTracker({ rows: [row] });
      seedLocalStorage({ blocks: [block, block2, block3], trackers: [tracker] });

      const { result } = renderTrackerHook();

      act(() => {
        // Move block at index 0 to index 2
        result.current.reorderBlocks(0, 0, 2);
      });

      const reordered = result.current.currentTracker!.rows[0].blocks;
      expect(reordered[0].templateId).toBe('block-2');
      expect(reordered[1].templateId).toBe('block-3');
      expect(reordered[2].templateId).toBe('block-1');
    });
  });

  // ── Shorthand ───────────────────────────────────────────────────────

  describe('shorthand', () => {
    it('handleRowShorthand adds blocks from shorthand text', () => {
      const block = makeBlock({ id: 'iq-id', abbreviation: 'IQ' });
      const row = makeRow();
      const tracker = makeTracker({ rows: [row] });
      seedLocalStorage({ blocks: [block], trackers: [tracker] });

      const { result } = renderTrackerHook();

      act(() => {
        result.current.handleRowShorthand(0, 'IQ');
      });

      expect(result.current.currentTracker!.rows[0].blocks).toHaveLength(1);
      expect(result.current.currentTracker!.rows[0].blocks[0].templateId).toBe('iq-id');
    });

    it('handleRowShorthand auto-creates blocks for unknown abbreviations', () => {
      const block = makeBlock({ id: 'iq-id', abbreviation: 'IQ' });
      const row = makeRow();
      const tracker = makeTracker({ rows: [row] });
      seedLocalStorage({ blocks: [block], trackers: [tracker] });

      const { result } = renderTrackerHook();

      act(() => {
        result.current.handleRowShorthand(0, 'IQ UNKNOWN XYZ');
      });

      // Should show info toast about created blocks, not error
      expect(showToast).toHaveBeenCalledWith(
        expect.stringContaining('UNKNOWN'),
        'info',
      );
      // All 3 blocks should be added (IQ + 2 auto-created)
      expect(result.current.currentTracker!.rows[0].blocks).toHaveLength(3);
      // New block templates should exist
      expect(result.current.blocks.find(b => b.abbreviation === 'UNKNOWN')).toBeDefined();
      expect(result.current.blocks.find(b => b.abbreviation === 'XYZ')).toBeDefined();
    });
  });

  // ── Block templates ─────────────────────────────────────────────────

  describe('block templates', () => {
    it('handleNewBlock creates a new block and opens editor', () => {
      const { result } = renderTrackerHook();
      const initialCount = result.current.blocks.length;

      act(() => {
        result.current.handleNewBlock();
      });

      expect(result.current.blocks.length).toBe(initialCount + 1);
      const newBlock = result.current.blocks.find(b => b.name === 'New Block');
      expect(newBlock).toBeDefined();
      expect(result.current.editingBlockId).toBe(newBlock!.id);
      expect(result.current.editingBlock).toBeTruthy();
    });

    it('handleSaveBlock persists block changes', () => {
      const block = makeBlock();
      seedLocalStorage({ blocks: [block] });

      const { result } = renderTrackerHook();

      act(() => {
        result.current.handleSaveBlock({ ...block, name: 'Renamed Block' });
      });

      expect(result.current.blocks[0].name).toBe('Renamed Block');
      const stored = JSON.parse(localStorage.getItem('tt-blocks')!);
      expect(stored[0].name).toBe('Renamed Block');
    });

    it('handleSaveBlock shows error toast on duplicate abbreviation', () => {
      const block1 = makeBlock({ id: 'b1', abbreviation: 'TB' });
      const block2 = makeBlock({ id: 'b2', abbreviation: 'OTHER' });
      seedLocalStorage({ blocks: [block1, block2] });

      const { result } = renderTrackerHook();

      act(() => {
        // Try to change block2's abbreviation to match block1's
        result.current.handleSaveBlock({ ...block2, abbreviation: 'TB' });
      });

      expect(showToast).toHaveBeenCalledWith(
        expect.stringContaining('TB'),
        'error',
      );
      // Original should be unchanged
      expect(result.current.blocks.find(b => b.id === 'b2')!.abbreviation).toBe('OTHER');
    });
  });

  // ── Import/Export ───────────────────────────────────────────────────

  describe('import/export', () => {
    it('handleExport creates a downloadable blob', () => {
      const block = makeBlock();
      seedLocalStorage({ blocks: [block] });

      const { result } = renderTrackerHook();

      // Spy after renderHook so createElement isn't mocked during React rendering
      const clickSpy = vi.fn();
      const originalCreateElement = document.createElement.bind(document);
      const createElementSpy = vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
        if (tag === 'a') {
          return { href: '', download: '', click: clickSpy } as unknown as HTMLAnchorElement;
        }
        return originalCreateElement(tag);
      });
      const createObjectURLSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:test');
      const revokeObjectURLSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

      act(() => {
        result.current.handleExport();
      });

      expect(createObjectURLSpy).toHaveBeenCalledWith(expect.any(Blob));
      expect(clickSpy).toHaveBeenCalled();
      expect(revokeObjectURLSpy).toHaveBeenCalledWith('blob:test');

      createElementSpy.mockRestore();
      createObjectURLSpy.mockRestore();
      revokeObjectURLSpy.mockRestore();
    });
  });
});
