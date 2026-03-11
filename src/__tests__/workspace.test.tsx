import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import AppShell from '../components/layout/AppShell';
import BlockEditor from '../components/editor/BlockEditor';
import { parseShorthand } from '../utils/shorthand';
import * as store from '../store/store';
import { DEFAULT_BLOCKS } from '../store/defaults';
import type { BlockTemplate } from '../types';

// Silence window.alert / window.confirm in tests
beforeEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
  vi.spyOn(window, 'alert').mockImplementation(() => {});
  vi.spyOn(window, 'confirm').mockReturnValue(true);
  vi.spyOn(window, 'prompt').mockReturnValue(null);
});

// ---------------------------------------------------------------------------
// 1. AppShell renders the workspace layout
// ---------------------------------------------------------------------------
describe('AppShell renders workspace layout', () => {
  it('renders without crashing and shows key UI regions', () => {
    render(<AppShell />);

    // TopBar — shows "No Tracker" initially
    expect(screen.getByText('No Tracker')).toBeInTheDocument();

    // Library panel with tabs
    expect(screen.getByText('Library')).toBeInTheDocument();
    expect(screen.getByText('Blocks')).toBeInTheDocument();
    expect(screen.getByText('Pilots')).toBeInTheDocument();
    expect(screen.getByText('Curricula')).toBeInTheDocument();

    // Canvas empty state
    expect(screen.getByText(/Drag blocks or pilots here/i)).toBeInTheDocument();

    // Add row button
    expect(screen.getByText('+ Add Pilot Row')).toBeInTheDocument();
  });

  it('seeds default blocks into localStorage on first mount', () => {
    render(<AppShell />);
    const blocks = store.getBlocks();
    expect(blocks.length).toBe(DEFAULT_BLOCKS.length);

    const abbreviations = blocks.map(b => b.abbreviation).sort();
    const expectedAbbreviations = DEFAULT_BLOCKS.map(b => b.abbreviation).sort();
    expect(abbreviations).toEqual(expectedAbbreviations);
  });

  it('renders default block thumbnails in the Blocks library tab', () => {
    render(<AppShell />);
    // Each abbreviation appears in both the SVG <text> and the <span> label,
    // so use getAllByText and verify at least one is a .library-block-label span.
    for (const b of DEFAULT_BLOCKS) {
      const matches = screen.getAllByText(b.abbreviation);
      const labelSpan = matches.find(el => el.classList.contains('library-block-label'));
      expect(labelSpan).toBeTruthy();
    }
  });
});

// ---------------------------------------------------------------------------
// 2. Creating a new tracker via "Add Pilot Row"
// ---------------------------------------------------------------------------
describe('Add Pilot Row creates a tracker and row', () => {
  it('clicking "+ Add Pilot Row" creates a tracker when none exists', async () => {
    render(<AppShell />);

    expect(store.getTrackers()).toHaveLength(0);

    fireEvent.click(screen.getByText('+ Add Pilot Row'));

    await waitFor(() => {
      const trackers = store.getTrackers();
      expect(trackers).toHaveLength(1);
      expect(trackers[0].rows).toHaveLength(0);
    });
  });

  it('clicking "+ Add Pilot Row" twice adds a row to the existing tracker', async () => {
    render(<AppShell />);

    // First click creates the tracker (no rows due to the early-return codepath)
    fireEvent.click(screen.getByText('+ Add Pilot Row'));

    await waitFor(() => {
      expect(store.getTrackers()).toHaveLength(1);
    });

    // Second click adds a row to the now-existing tracker
    fireEvent.click(screen.getByText('+ Add Pilot Row'));

    await waitFor(() => {
      const trackers = store.getTrackers();
      expect(trackers).toHaveLength(1);
      expect(trackers[0].rows).toHaveLength(1);
    });
  });

  it('shows pilot name and airframe inputs after adding a row', async () => {
    render(<AppShell />);

    // Create tracker + add row (two clicks)
    fireEvent.click(screen.getByText('+ Add Pilot Row'));
    await waitFor(() => expect(store.getTrackers()).toHaveLength(1));
    fireEvent.click(screen.getByText('+ Add Pilot Row'));

    await waitFor(() => {
      expect(screen.getByPlaceholderText('Pilot name')).toBeInTheDocument();
      expect(screen.getByPlaceholderText('Airframe')).toBeInTheDocument();
    });
  });
});

// ---------------------------------------------------------------------------
// 3. BlockEditor opens when editingBlockId is set
// ---------------------------------------------------------------------------
describe('BlockEditor modal', () => {
  const testBlock: BlockTemplate = {
    id: 'test-editor-block',
    name: 'Test Block',
    abbreviation: 'TB',
    borderStyle: 'solid',
    borderWidth: 2,
    cornerFields: [
      { position: 'top-left', label: 'ST', fieldStyle: 'box', labelSize: 0.7, labelPosition: 'above', padding: 2, margin: 2, fieldWidth: 12, fieldHeight: 6 },
    ],
    checkboxes: ['Ground Complete'],
    bottomField: { label: 'Instructor', fieldStyle: 'underline' },
    showCornerFields: true,
    showCheckboxes: true,
    showBottomField: true,
    showAbbreviation: true,
  };

  it('renders the editor with the block name and abbreviation', () => {
    const onSave = vi.fn();
    const onClose = vi.fn();

    render(<BlockEditor template={testBlock} onSave={onSave} onClose={onClose} />);

    // The banner should mention the abbreviation
    expect(screen.getByText(/changes apply to all instances of "TB"/i)).toBeInTheDocument();

    // Name input should have the block name
    const nameInput = screen.getByDisplayValue('Test Block');
    expect(nameInput).toBeInTheDocument();

    // Abbreviation input
    const abbrInput = screen.getByDisplayValue('TB');
    expect(abbrInput).toBeInTheDocument();
  });

  it('calls onSave when a field is edited', () => {
    const onSave = vi.fn();
    const onClose = vi.fn();

    render(<BlockEditor template={testBlock} onSave={onSave} onClose={onClose} />);

    const nameInput = screen.getByDisplayValue('Test Block');
    fireEvent.change(nameInput, { target: { value: 'Updated Block' } });

    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Updated Block', abbreviation: 'TB' })
    );
  });

  it('calls onClose when the close button is clicked', () => {
    const onSave = vi.fn();
    const onClose = vi.fn();

    render(<BlockEditor template={testBlock} onSave={onSave} onClose={onClose} />);

    const closeBtn = document.querySelector('.block-editor-close')!;
    expect(closeBtn).toBeTruthy();
    fireEvent.click(closeBtn);

    expect(onClose).toHaveBeenCalled();
  });

  it('shows visibility toggles and they work', () => {
    const onSave = vi.fn();
    const onClose = vi.fn();

    render(<BlockEditor template={testBlock} onSave={onSave} onClose={onClose} />);

    // Visibility checkboxes
    const cornerToggle = screen.getByLabelText('Corner Fields');
    expect(cornerToggle).toBeChecked();

    fireEvent.click(cornerToggle);

    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({ showCornerFields: false })
    );
  });
});

// ---------------------------------------------------------------------------
// 4. Shorthand integration with default blocks
// ---------------------------------------------------------------------------
describe('Shorthand parser with default blocks', () => {
  // Use actual DEFAULT_BLOCKS to verify abbreviations resolve correctly
  // DEFAULT_BLOCKS has: IQ, RC, CK, AO

  it('resolves all default abbreviations', () => {
    const result = parseShorthand('IQ RC CK AO', DEFAULT_BLOCKS);
    expect(result.unrecognized).toEqual([]);
    expect(result.sections).toHaveLength(1);
    expect(result.sections[0].blockIds).toHaveLength(4);

    // Each resolved id should match a DEFAULT_BLOCKS entry
    for (const id of result.sections[0].blockIds) {
      expect(DEFAULT_BLOCKS.find(b => b.id === id)).toBeTruthy();
    }
  });

  it('resolves abbreviations case-insensitively with default blocks', () => {
    const result = parseShorthand('iq rc ck ao', DEFAULT_BLOCKS);
    expect(result.unrecognized).toEqual([]);
    expect(result.sections[0].blockIds).toHaveLength(4);
  });

  it('uses pipe to create sections from default blocks', () => {
    const result = parseShorthand('IQ RC | CK | AO', DEFAULT_BLOCKS);
    expect(result.sections).toHaveLength(3);
    expect(result.sections[0].blockIds).toHaveLength(2);
    expect(result.sections[1].blockIds).toHaveLength(1);
    expect(result.sections[2].blockIds).toHaveLength(1);

    // Verify section labels
    expect(result.sections[0].label).toBe('Section 1');
    expect(result.sections[1].label).toBe('Section 2');
    expect(result.sections[2].label).toBe('Section 3');
  });

  it('identifies unrecognized abbreviations among defaults', () => {
    const result = parseShorthand('IQ BOGUS CK', DEFAULT_BLOCKS);
    expect(result.unrecognized).toEqual(['BOGUS']);
    expect(result.sections[0].blockIds).toHaveLength(2);
  });

  it('handles repeated default block abbreviations', () => {
    const result = parseShorthand('IQ IQ IQ CK', DEFAULT_BLOCKS);
    expect(result.sections[0].blockIds).toHaveLength(4);

    const iqBlock = DEFAULT_BLOCKS.find(b => b.abbreviation === 'IQ')!;
    expect(result.sections[0].blockIds[0]).toBe(iqBlock.id);
    expect(result.sections[0].blockIds[1]).toBe(iqBlock.id);
    expect(result.sections[0].blockIds[2]).toBe(iqBlock.id);
  });
});
