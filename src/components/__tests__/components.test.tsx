import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { DndContext } from '@dnd-kit/core';
import type { BlockTemplate, TrackerRow, Pilot, Curriculum } from '../../types';
import type { Toast as ToastType } from '../../hooks/useToast';
import type { ConfirmState } from '../../hooks/useConfirmDialog';
import CanvasRow from '../canvas/CanvasRow';
import PilotsTab from '../library/PilotsTab';
import CurriculaTab from '../library/CurriculaTab';
import { ToastContainer } from '../ui/Toast';
import { ConfirmDialog } from '../ui/ConfirmDialog';

// ---------------------------------------------------------------------------
// Test data
// ---------------------------------------------------------------------------

const mockBlock: BlockTemplate = {
  id: 'b1',
  name: 'Initial',
  abbreviation: 'I-1',
  borderStyle: 'solid',
  borderWidth: 2,
  cornerFields: [],
  checkboxes: [],
  bottomField: { label: '', fieldStyle: 'none' },
  showCornerFields: true,
  showCheckboxes: true,
  showBottomField: true,
  showAbbreviation: true,
};

const mockRow: TrackerRow = {
  pilotName: 'Alice',
  airframe: 'PC-12',
  curriculumId: '',
  blocks: [
    {
      id: 'inst1',
      templateId: 'b1',
      cornerValues: {},
      checkboxValues: {},
      bottomFieldValue: '',
    },
  ],
};

const mockPilot: Pilot = { id: 'p1', name: 'Bob', airframe: 'C-130' };

const mockCurriculum: Curriculum = {
  id: 'c1',
  name: 'Basic',
  sections: [{ label: 'S1', blockIds: ['b1'] }],
};

// ---------------------------------------------------------------------------
// CanvasRow
// ---------------------------------------------------------------------------

describe('CanvasRow', () => {
  const defaultProps = {
    row: mockRow,
    rowIndex: 0,
    blocks: [mockBlock],
    infoColumnWidth: 120,
    blockGap: 2,
    blockScale: 1,
    rowGap: 4,
    onUpdateRow: vi.fn(),
    onClickBlock: vi.fn(),
    onRemoveBlock: vi.fn(),
    onReorderBlocks: vi.fn(),
    onShorthandSubmit: vi.fn(),
    onContextMenu: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders pilot name and airframe inputs', () => {
    render(
      <DndContext>
        <CanvasRow {...defaultProps} />
      </DndContext>,
    );

    const nameInput = screen.getByPlaceholderText('Pilot name') as HTMLInputElement;
    const airframeInput = screen.getByPlaceholderText('Airframe') as HTMLInputElement;

    expect(nameInput.value).toBe('Alice');
    expect(airframeInput.value).toBe('PC-12');
  });

  it('renders blocks from the row', () => {
    render(
      <DndContext>
        <CanvasRow {...defaultProps} />
      </DndContext>,
    );

    const blockEls = document.querySelectorAll('.canvas-block');
    expect(blockEls.length).toBe(1);
  });

  it('shows "?" for blocks with unknown templateId', () => {
    const rowWithUnknown: TrackerRow = {
      ...mockRow,
      blocks: [
        {
          id: 'inst-unknown',
          templateId: 'nonexistent',
          cornerValues: {},
          checkboxValues: {},
          bottomFieldValue: '',
        },
      ],
    };

    render(
      <DndContext>
        <CanvasRow {...defaultProps} row={rowWithUnknown} />
      </DndContext>,
    );

    const missingBlock = document.querySelector('.canvas-block.missing');
    expect(missingBlock).not.toBeNull();
    expect(missingBlock!.textContent).toBe('?');
  });

  it('toggling shorthand input shows/hides the shorthand bar', () => {
    render(
      <DndContext>
        <CanvasRow {...defaultProps} />
      </DndContext>,
    );

    // shorthand bar should not be present initially
    expect(document.querySelector('.canvas-shorthand-bar')).toBeNull();

    // click the toggle button
    const toggleBtn = screen.getByTitle('Shorthand input');
    fireEvent.click(toggleBtn);

    expect(document.querySelector('.canvas-shorthand-bar')).not.toBeNull();

    // click again to hide
    fireEvent.click(toggleBtn);
    expect(document.querySelector('.canvas-shorthand-bar')).toBeNull();
  });

  it('shorthand submit calls onShorthandSubmit', () => {
    render(
      <DndContext>
        <CanvasRow {...defaultProps} />
      </DndContext>,
    );

    // open shorthand bar
    fireEvent.click(screen.getByTitle('Shorthand input'));

    const input = screen.getByPlaceholderText('I-1 I-2 I-3 | CK | AO');
    fireEvent.change(input, { target: { value: 'I-1 I-2' } });
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(defaultProps.onShorthandSubmit).toHaveBeenCalledWith(0, 'I-1 I-2');
  });
});

// ---------------------------------------------------------------------------
// PilotsTab
// ---------------------------------------------------------------------------

describe('PilotsTab', () => {
  const defaultProps = {
    pilots: [mockPilot],
    onAddPilot: vi.fn(),
    onDeletePilot: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders list of pilots', () => {
    render(
      <DndContext>
        <PilotsTab {...defaultProps} />
      </DndContext>,
    );

    expect(screen.getByText('Bob')).toBeTruthy();
    expect(screen.getByText('C-130')).toBeTruthy();
  });

  it('shows add pilot form', () => {
    render(
      <DndContext>
        <PilotsTab {...defaultProps} />
      </DndContext>,
    );

    expect(screen.getByPlaceholderText('Name')).toBeTruthy();
    expect(screen.getByPlaceholderText('Airframe')).toBeTruthy();
    expect(screen.getByText('+ Add')).toBeTruthy();
  });

  it('submitting form calls onAddPilot', () => {
    render(
      <DndContext>
        <PilotsTab {...defaultProps} />
      </DndContext>,
    );

    fireEvent.change(screen.getByPlaceholderText('Name'), {
      target: { value: 'Charlie' },
    });
    fireEvent.change(screen.getByPlaceholderText('Airframe'), {
      target: { value: 'F-16' },
    });
    fireEvent.submit(screen.getByText('+ Add').closest('form')!);

    expect(defaultProps.onAddPilot).toHaveBeenCalledWith('Charlie', 'F-16');
  });

  it('form clears after submission', () => {
    render(
      <DndContext>
        <PilotsTab {...defaultProps} />
      </DndContext>,
    );

    const nameInput = screen.getByPlaceholderText('Name') as HTMLInputElement;
    const airframeInput = screen.getByPlaceholderText('Airframe') as HTMLInputElement;

    fireEvent.change(nameInput, { target: { value: 'Charlie' } });
    fireEvent.change(airframeInput, { target: { value: 'F-16' } });
    fireEvent.submit(screen.getByText('+ Add').closest('form')!);

    expect(nameInput.value).toBe('');
    expect(airframeInput.value).toBe('');
  });
});

// ---------------------------------------------------------------------------
// CurriculaTab
// ---------------------------------------------------------------------------

describe('CurriculaTab', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows placeholder when no curricula', () => {
    render(
      <DndContext>
        <CurriculaTab curriculums={[]} blocks={[]} onDeleteCurriculum={vi.fn()} />
      </DndContext>,
    );

    expect(
      screen.getByText('No curricula saved yet. Right-click a row to save as curriculum.'),
    ).toBeTruthy();
  });

  it('renders curricula list with name, meta, and shorthand', () => {
    render(
      <DndContext>
        <CurriculaTab
          curriculums={[mockCurriculum]}
          blocks={[mockBlock]}
          onDeleteCurriculum={vi.fn()}
        />
      </DndContext>,
    );

    expect(screen.getByText('Basic')).toBeTruthy();
    expect(screen.getByText('1 sections · 1 blocks')).toBeTruthy();
  });

  it('displays block abbreviations in shorthand preview', () => {
    render(
      <DndContext>
        <CurriculaTab
          curriculums={[mockCurriculum]}
          blocks={[mockBlock]}
          onDeleteCurriculum={vi.fn()}
        />
      </DndContext>,
    );

    // The shorthand for a single section with block 'b1' whose abbreviation is 'I-1'
    expect(screen.getByText('I-1')).toBeTruthy();
  });

  it('shows "?" for blocks not found in template list', () => {
    const curriculumWithMissing: Curriculum = {
      id: 'c2',
      name: 'Mystery',
      sections: [{ label: 'S1', blockIds: ['nonexistent'] }],
    };

    render(
      <DndContext>
        <CurriculaTab
          curriculums={[curriculumWithMissing]}
          blocks={[mockBlock]}
          onDeleteCurriculum={vi.fn()}
        />
      </DndContext>,
    );

    const shorthandEl = document.querySelector('.library-curriculum-shorthand');
    expect(shorthandEl?.textContent).toBe('?');
  });
});

// ---------------------------------------------------------------------------
// ToastContainer
// ---------------------------------------------------------------------------

describe('ToastContainer', () => {
  it('renders nothing with empty array', () => {
    const { container } = render(
      <ToastContainer toasts={[]} onDismiss={vi.fn()} />,
    );

    expect(container.innerHTML).toBe('');
  });

  it('renders toasts with correct classes', () => {
    const toasts: ToastType[] = [
      { id: 't1', message: 'Saved', type: 'success' },
      { id: 't2', message: 'Oops', type: 'error' },
    ];

    render(<ToastContainer toasts={toasts} onDismiss={vi.fn()} />);

    expect(screen.getByText('Saved')).toBeTruthy();
    expect(screen.getByText('Oops')).toBeTruthy();

    const savedEl = screen.getByText('Saved');
    expect(savedEl.className).toContain('toast-success');

    const oopsEl = screen.getByText('Oops');
    expect(oopsEl.className).toContain('toast-error');
  });
});

// ---------------------------------------------------------------------------
// ConfirmDialog
// ---------------------------------------------------------------------------

describe('ConfirmDialog', () => {
  it('renders nothing when state is null', () => {
    const { container } = render(
      <ConfirmDialog state={null} onConfirm={vi.fn()} onCancel={vi.fn()} />,
    );

    expect(container.innerHTML).toBe('');
  });

  it('shows message and buttons when state provided', () => {
    const state: ConfirmState = { message: 'Delete this row?' };

    render(
      <ConfirmDialog state={state} onConfirm={vi.fn()} onCancel={vi.fn()} />,
    );

    expect(screen.getByText('Delete this row?')).toBeTruthy();
    expect(screen.getByText('OK')).toBeTruthy();
    expect(screen.getByText('Cancel')).toBeTruthy();
  });

  it('clicking OK calls onConfirm', () => {
    const onConfirm = vi.fn();
    const state: ConfirmState = { message: 'Proceed?' };

    render(
      <ConfirmDialog state={state} onConfirm={onConfirm} onCancel={vi.fn()} />,
    );

    fireEvent.click(screen.getByText('OK'));
    expect(onConfirm).toHaveBeenCalledOnce();
  });

  it('clicking Cancel calls onCancel', () => {
    const onCancel = vi.fn();
    const state: ConfirmState = { message: 'Proceed?' };

    render(
      <ConfirmDialog state={state} onConfirm={vi.fn()} onCancel={onCancel} />,
    );

    fireEvent.click(screen.getByText('Cancel'));
    expect(onCancel).toHaveBeenCalledOnce();
  });
});
