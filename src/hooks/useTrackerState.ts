import { useState, useCallback } from 'react';
import { v4 as uuid } from 'uuid';
import { arrayMove } from '@dnd-kit/sortable';
import type { BlockTemplate, Curriculum, Pilot, Tracker, TrackerRow, BlockInstance } from '../types';
import * as store from '../store/store';
import { DEFAULT_BLOCKS } from '../store/defaults';
import { parseShorthand, parseRowShorthand } from '../utils/shorthand';
import { createBlankTracker, buildBlockInstance } from '../utils/tracker';

/** Backfill missing ids on BlockInstances from older data */
function migrateTracker(tracker: Tracker): Tracker {
  let changed = false;
  const rows = tracker.rows.map(row => {
    const blocks = row.blocks.map(b => {
      if (b.id) return b;
      changed = true;
      return { ...b, id: uuid() };
    });
    return changed ? { ...row, blocks } : row;
  });
  return changed ? { ...tracker, rows } : tracker;
}

function resolveBlockInstances(
  ids: string[],
  blocks: BlockTemplate[],
): { instances: BlockInstance[]; unresolved: string[] } {
  const instances: BlockInstance[] = [];
  const unresolved: string[] = [];
  for (const id of ids) {
    const tmpl = blocks.find(b => b.id === id);
    if (tmpl) {
      instances.push(buildBlockInstance(tmpl));
    } else {
      unresolved.push(id);
    }
  }
  return { instances, unresolved };
}

export interface TrackerActions {
  // Tracker CRUD
  createNewTracker: () => void;
  deleteTracker: (id: string) => Promise<void>;
  saveCurrentTracker: (updated: Tracker) => void;
  setCurrentTrackerId: (id: string | null) => void;

  // Row operations
  updateRow: (index: number, row: TrackerRow) => void;
  addEmptyRow: () => void;
  removeBlock: (rowIndex: number, blockIndex: number) => void;
  deleteRow: (rowIndex: number) => void;
  reorderBlocks: (rowIndex: number, oldIndex: number, newIndex: number) => void;
  saveRowAsCurriculum: (rowIndex: number, name: string) => void;

  // Shorthand
  handleRowShorthand: (rowIndex: number, shorthand: string) => void;
  handleGlobalShorthand: (shorthand: string) => void;

  // Block templates
  handleSaveBlock: (updated: BlockTemplate) => void;
  handleNewBlock: () => void;
  setEditingBlockId: (id: string | null) => void;

  // Pilots
  handleAddPilot: (name: string, airframe: string) => void;
  handleDeletePilot: (id: string) => void;

  // Curriculum
  handleDeleteCurriculum: (id: string) => void;

  // Import/Export
  handleExport: () => void;
  handleImport: () => void;

  // Reload
  reload: () => void;
}

export interface TrackerState {
  blocks: BlockTemplate[];
  pilots: Pilot[];
  curriculums: Curriculum[];
  trackers: Tracker[];
  currentTrackerId: string | null;
  currentTracker: Tracker | null;
  editingBlockId: string | null;
  editingBlock: BlockTemplate | null;
  menuOpen: boolean;
  setMenuOpen: (open: boolean) => void;
  libraryCollapsed: boolean;
  setLibraryCollapsed: (collapsed: boolean) => void;
  importing: boolean;
}

export function useTrackerState(
  showToast: (message: string, type: 'success' | 'error' | 'info') => void,
  confirm: (message: string) => Promise<boolean>,
): TrackerState & TrackerActions {
  const [blocks, setBlocks] = useState<BlockTemplate[]>(() => {
    let b = store.getBlocks();
    if (b.length === 0) {
      for (const d of DEFAULT_BLOCKS) store.saveBlock(d);
      b = store.getBlocks();
    }
    return b;
  });
  const [pilots, setPilots] = useState<Pilot[]>(() => store.getPilots());
  const [curriculums, setCurriculums] = useState<Curriculum[]>(() => store.getCurriculums());
  const [trackers, setTrackers] = useState<Tracker[]>(() => {
    const t = store.getTrackers().map(migrateTracker);
    for (const tr of t) store.saveTracker(tr);
    return t;
  });
  const [currentTrackerId, setCurrentTrackerId] = useState<string | null>(() => {
    const t = store.getTrackers();
    return t.length > 0 ? t[t.length - 1].id : null;
  });
  const [menuOpen, setMenuOpen] = useState(false);
  const [libraryCollapsed, setLibraryCollapsed] = useState(false);
  const [editingBlockId, setEditingBlockId] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);

  const reload = useCallback(() => {
    setBlocks(store.getBlocks());
    setPilots(store.getPilots());
    setCurriculums(store.getCurriculums());
    setTrackers(store.getTrackers());
  }, []);

  const currentTracker = trackers.find(t => t.id === currentTrackerId) ?? null;
  const editingBlock = editingBlockId ? blocks.find(b => b.id === editingBlockId) ?? null : null;

  // --- Tracker CRUD ---
  function saveCurrentTracker(updated: Tracker) {
    store.saveTracker(updated);
    setTrackers(prev => prev.map(t => t.id === updated.id ? updated : t));
  }

  function createNewTracker() {
    const tracker = createBlankTracker();
    store.saveTracker(tracker);
    setTrackers(prev => [...prev, tracker]);
    setCurrentTrackerId(tracker.id);
    setMenuOpen(false);
  }

  async function doDeleteTracker(id: string) {
    if (!(await confirm('Delete this tracker?'))) return;
    store.deleteTracker(id);
    const remaining = trackers.filter(t => t.id !== id);
    setTrackers(remaining);
    if (currentTrackerId === id) {
      setCurrentTrackerId(remaining.length > 0 ? remaining[remaining.length - 1].id : null);
    }
  }

  // --- Row operations ---
  function updateRow(index: number, row: TrackerRow) {
    if (!currentTracker) return;
    const rows = [...currentTracker.rows];
    rows[index] = row;
    saveCurrentTracker({ ...currentTracker, rows });
  }

  function addEmptyRow() {
    if (!currentTracker) {
      createNewTracker();
      return;
    }
    const newRow: TrackerRow = {
      pilotName: '',
      airframe: '',
      curriculumId: '',
      blocks: [],
    };
    saveCurrentTracker({ ...currentTracker, rows: [...currentTracker.rows, newRow] });
  }

  function removeBlock(rowIndex: number, blockIndex: number) {
    if (!currentTracker) return;
    const rows = [...currentTracker.rows];
    rows[rowIndex] = {
      ...rows[rowIndex],
      blocks: rows[rowIndex].blocks.filter((_, i) => i !== blockIndex),
    };
    saveCurrentTracker({ ...currentTracker, rows });
  }

  function deleteRow(rowIndex: number) {
    if (!currentTracker) return;
    saveCurrentTracker({
      ...currentTracker,
      rows: currentTracker.rows.filter((_, i) => i !== rowIndex),
    });
  }

  function reorderBlocks(rowIndex: number, oldIndex: number, newIndex: number) {
    if (!currentTracker) return;
    const rows = [...currentTracker.rows];
    rows[rowIndex] = {
      ...rows[rowIndex],
      blocks: arrayMove(rows[rowIndex].blocks, oldIndex, newIndex),
    };
    saveCurrentTracker({ ...currentTracker, rows });
  }

  function saveRowAsCurriculum(rowIndex: number, name: string) {
    if (!currentTracker) return;
    const row = currentTracker.rows[rowIndex];
    const curriculum: Curriculum = {
      id: uuid(),
      name,
      sections: [{ label: 'Section 1', blockIds: row.blocks.map(b => b.templateId) }],
    };
    store.saveCurriculum(curriculum);
    setCurriculums(store.getCurriculums());
  }

  // --- Auto-create missing blocks ---
  function autoCreateBlocks(abbreviations: string[]): BlockTemplate[] {
    const created: BlockTemplate[] = [];
    for (const abbr of abbreviations) {
      const newBlock: BlockTemplate = {
        id: uuid(),
        name: abbr,
        abbreviation: abbr,
        borderStyle: 'solid',
        borderWidth: 1,
        cornerFields: [],
        checkboxes: [],
        bottomField: { label: '', fieldStyle: 'none' },
        showCornerFields: false,
        showCheckboxes: false,
        showBottomField: false,
        showAbbreviation: true,
      };
      store.saveBlock(newBlock);
      created.push(newBlock);
    }
    return created;
  }

  /** Parse shorthand, auto-creating any missing block templates. Returns updated blocks list. */
  function parseWithAutoCreate(shorthand: string, currentBlocks: BlockTemplate[]) {
    const first = parseShorthand(shorthand, currentBlocks);
    if (first.unrecognized.length === 0) {
      return { result: first, blocks: currentBlocks };
    }
    const created = autoCreateBlocks(first.unrecognized);
    const updatedBlocks = [...currentBlocks, ...created];
    setBlocks(updatedBlocks);
    showToast(`Created blocks: ${first.unrecognized.join(', ')}`, 'info');
    const result = parseShorthand(shorthand, updatedBlocks);
    return { result, blocks: updatedBlocks };
  }

  // --- Shorthand ---
  function handleRowShorthand(rowIndex: number, shorthand: string) {
    if (!currentTracker) return;
    const { result, blocks: updatedBlocks } = parseWithAutoCreate(shorthand, blocks);
    const allIds = result.sections.flatMap(s => s.blockIds);
    const { instances } = resolveBlockInstances(allIds, updatedBlocks);
    const rows = [...currentTracker.rows];
    rows[rowIndex] = { ...rows[rowIndex], blocks: [...rows[rowIndex].blocks, ...instances] };
    saveCurrentTracker({ ...currentTracker, rows });
  }

  function handleGlobalShorthand(shorthand: string) {
    const { result, blocks: updatedBlocks } = parseWithAutoCreate(shorthand, blocks);
    const rowResult = parseRowShorthand(shorthand, updatedBlocks);
    const allIds = result.sections.flatMap(s => s.blockIds);
    const { instances } = resolveBlockInstances(allIds, updatedBlocks);
    const newRow: TrackerRow = {
      pilotName: rowResult.pilotName,
      airframe: rowResult.airframe,
      curriculumId: '',
      blocks: instances,
    };
    if (!currentTracker) {
      const tracker = createBlankTracker([newRow]);
      store.saveTracker(tracker);
      setTrackers(prev => [...prev, tracker]);
      setCurrentTrackerId(tracker.id);
      return;
    }
    saveCurrentTracker({ ...currentTracker, rows: [...currentTracker.rows, newRow] });
  }

  // --- Block template editing ---
  function handleSaveBlock(updated: BlockTemplate) {
    try {
      store.saveBlock(updated);
      setBlocks(store.getBlocks());
    } catch (e) {
      showToast((e as Error).message, 'error');
    }
  }

  function handleNewBlock() {
    const newBlock: BlockTemplate = {
      id: uuid(),
      name: 'New Block',
      abbreviation: `B${Date.now().toString(36).slice(-3).toUpperCase()}`,
      borderStyle: 'solid',
      borderWidth: 1,
      cornerFields: [
        { position: 'top-left', label: 'TL', fieldStyle: 'box', labelSize: 0.5, labelPosition: 'above', padding: 1, margin: 1, fieldWidth: 8, fieldHeight: 4 },
        { position: 'top-right', label: 'TR', fieldStyle: 'box', labelSize: 0.5, labelPosition: 'above', padding: 1, margin: 1, fieldWidth: 8, fieldHeight: 4 },
        { position: 'bottom-left', label: 'BL', fieldStyle: 'box', labelSize: 0.5, labelPosition: 'below', padding: 1, margin: 1, fieldWidth: 8, fieldHeight: 4 },
        { position: 'bottom-right', label: 'BR', fieldStyle: 'box', labelSize: 0.5, labelPosition: 'below', padding: 1, margin: 1, fieldWidth: 8, fieldHeight: 4 },
      ],
      checkboxes: ['Ground', 'Flight'],
      bottomField: { label: 'Instructor', fieldStyle: 'underline', position: 'outside', spacing: 1 },
      showCornerFields: true,
      showCheckboxes: true,
      showBottomField: true,
      showAbbreviation: true,
    };
    store.saveBlock(newBlock);
    setBlocks(store.getBlocks());
    setEditingBlockId(newBlock.id);
  }

  // --- Pilot operations ---
  function handleAddPilot(name: string, airframe: string) {
    const pilot: Pilot = { id: uuid(), name, airframe };
    store.savePilot(pilot);
    setPilots(store.getPilots());
  }

  function handleDeletePilot(id: string) {
    store.deletePilot(id);
    setPilots(store.getPilots());
  }

  function handleDeleteCurriculum(id: string) {
    store.deleteCurriculum(id);
    setCurriculums(store.getCurriculums());
  }

  // --- Import/Export ---
  function handleExport() {
    const data = store.exportAll();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'training-tracker-backup.json';
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleImport() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.onchange = (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;
      setImporting(true);
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const data: unknown = JSON.parse(reader.result as string);
          if (!store.validateExportData(data)) {
            showToast('Invalid data format.', 'error');
            return;
          }
          store.importAll(data);
          reload();
          showToast('Data imported successfully.', 'success');
        } catch {
          showToast('Failed to import data.', 'error');
        } finally {
          setImporting(false);
        }
      };
      reader.onerror = () => {
        setImporting(false);
        showToast('Failed to read file.', 'error');
      };
      reader.readAsText(file);
    };
    input.click();
  }

  return {
    // State
    blocks,
    pilots,
    curriculums,
    trackers,
    currentTrackerId,
    currentTracker,
    editingBlockId,
    editingBlock,
    menuOpen,
    setMenuOpen,
    libraryCollapsed,
    setLibraryCollapsed,
    importing,

    // Actions
    createNewTracker,
    deleteTracker: doDeleteTracker,
    saveCurrentTracker,
    setCurrentTrackerId,
    updateRow,
    addEmptyRow,
    removeBlock,
    deleteRow,
    reorderBlocks,
    saveRowAsCurriculum,
    handleRowShorthand,
    handleGlobalShorthand,
    handleSaveBlock,
    handleNewBlock,
    setEditingBlockId,
    handleAddPilot,
    handleDeletePilot,
    handleDeleteCurriculum,
    handleExport,
    handleImport,
    reload,
  };
}
