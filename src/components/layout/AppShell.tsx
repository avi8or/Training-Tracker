import React, { useState, useEffect, useCallback } from 'react';
import { DndContext, pointerWithin } from '@dnd-kit/core';
import type { DragEndEvent } from '@dnd-kit/core';
import { v4 as uuid } from 'uuid';
import type { BlockTemplate, Curriculum, Pilot, Tracker, TrackerRow, BlockInstance } from '../../types';
import * as store from '../../store/store';
import { DEFAULT_BLOCKS } from '../../store/defaults';
import { parseShorthand, parseRowShorthand } from '../../utils/shorthand';
import TopBar from './TopBar';
import HamburgerMenu from './HamburgerMenu';
import LibraryPanel from '../library/LibraryPanel';
import TrackerCanvas from '../canvas/TrackerCanvas';
import BlockEditor from '../editor/BlockEditor';
import { SvgTracker } from '../svg/SvgTracker';

function buildBlockInstance(template: BlockTemplate): BlockInstance {
  return {
    templateId: template.id,
    cornerValues: Object.fromEntries(template.cornerFields.map(f => [f.position, ''])),
    checkboxValues: Object.fromEntries(template.checkboxes.map(cb => [cb, false])),
    bottomFieldValue: '',
  };
}

export default function AppShell() {
  const [blocks, setBlocks] = useState<BlockTemplate[]>([]);
  const [pilots, setPilots] = useState<Pilot[]>([]);
  const [curriculums, setCurriculums] = useState<Curriculum[]>([]);
  const [trackers, setTrackers] = useState<Tracker[]>([]);
  const [currentTrackerId, setCurrentTrackerId] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [libraryCollapsed, setLibraryCollapsed] = useState(false);
  const [editingBlockId, setEditingBlockId] = useState<string | null>(null);
  const [contextMenu, setContextMenu] = useState<{ rowIndex: number; x: number; y: number } | null>(null);

  // Load all data on mount
  useEffect(() => {
    let b = store.getBlocks();
    if (b.length === 0) {
      for (const d of DEFAULT_BLOCKS) {
        store.saveBlock(d);
      }
      b = store.getBlocks();
    }
    setBlocks(b);
    setPilots(store.getPilots());
    setCurriculums(store.getCurriculums());
    const t = store.getTrackers();
    setTrackers(t);
    if (t.length > 0) setCurrentTrackerId(t[t.length - 1].id);
  }, []);

  const reload = useCallback(() => {
    setBlocks(store.getBlocks());
    setPilots(store.getPilots());
    setCurriculums(store.getCurriculums());
    setTrackers(store.getTrackers());
  }, []);

  const currentTracker = trackers.find(t => t.id === currentTrackerId) ?? null;

  // --- Tracker CRUD ---
  function saveCurrentTracker(updated: Tracker) {
    store.saveTracker(updated);
    setTrackers(prev => prev.map(t => t.id === updated.id ? updated : t));
  }

  function createNewTracker() {
    const tracker: Tracker = {
      id: uuid(),
      name: `Tracker ${new Date().toLocaleDateString()}`,
      createdDate: new Date().toISOString(),
      infoColumnConfig: { width: 120, labels: [] },
      rows: [],
    };
    store.saveTracker(tracker);
    setTrackers(prev => [...prev, tracker]);
    setCurrentTrackerId(tracker.id);
    setMenuOpen(false);
  }

  function deleteTracker(id: string) {
    if (!confirm('Delete this tracker?')) return;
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

  // --- Shorthand ---
  function handleRowShorthand(rowIndex: number, shorthand: string) {
    if (!currentTracker) return;
    const result = parseShorthand(shorthand, blocks);
    if (result.unrecognized.length > 0) {
      alert(`Unrecognized abbreviations: ${result.unrecognized.join(', ')}`);
    }
    const newBlocks: BlockInstance[] = result.sections.flatMap(s =>
      s.blockIds.map(id => {
        const tmpl = blocks.find(b => b.id === id)!;
        return buildBlockInstance(tmpl);
      })
    );
    const rows = [...currentTracker.rows];
    rows[rowIndex] = { ...rows[rowIndex], blocks: [...rows[rowIndex].blocks, ...newBlocks] };
    saveCurrentTracker({ ...currentTracker, rows });
  }

  function handleGlobalShorthand(shorthand: string) {
    const result = parseRowShorthand(shorthand, blocks);
    if (result.unrecognized.length > 0) {
      alert(`Unrecognized abbreviations: ${result.unrecognized.join(', ')}`);
    }
    const newBlocks: BlockInstance[] = result.sections.flatMap(s =>
      s.blockIds.map(id => {
        const tmpl = blocks.find(b => b.id === id)!;
        return buildBlockInstance(tmpl);
      })
    );
    const newRow: TrackerRow = {
      pilotName: result.pilotName,
      airframe: result.airframe,
      curriculumId: '',
      blocks: newBlocks,
    };
    if (!currentTracker) {
      const tracker: Tracker = {
        id: uuid(),
        name: `Tracker ${new Date().toLocaleDateString()}`,
        createdDate: new Date().toISOString(),
        infoColumnConfig: { width: 120, labels: [] },
        rows: [newRow],
      };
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
      alert((e as Error).message);
    }
  }

  function handleNewBlock() {
    const newBlock: BlockTemplate = {
      id: uuid(),
      name: 'New Block',
      abbreviation: `B${Date.now().toString(36).slice(-3).toUpperCase()}`,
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

  // --- Drag & drop ---
  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over) return;

    const activeData = active.data.current;
    const overData = over.data.current;

    // If no tracker exists, create one first
    let tracker = currentTracker;
    if (!tracker) {
      const newTracker: Tracker = {
        id: uuid(),
        name: `Tracker ${new Date().toLocaleDateString()}`,
        createdDate: new Date().toISOString(),
        infoColumnConfig: { width: 120, labels: [] },
        rows: [],
      };
      store.saveTracker(newTracker);
      setTrackers(prev => [...prev, newTracker]);
      setCurrentTrackerId(newTracker.id);
      tracker = newTracker;
    }

    // Block dropped on a row
    if (activeData?.type === 'block' && overData?.type === 'row') {
      const template = blocks.find(b => b.id === activeData.blockId);
      if (!template) return;
      const rowIndex = overData.rowIndex as number;
      const rows = [...tracker.rows];
      rows[rowIndex] = {
        ...rows[rowIndex],
        blocks: [...rows[rowIndex].blocks, buildBlockInstance(template)],
      };
      const updated = { ...tracker, rows };
      store.saveTracker(updated);
      setTrackers(prev => prev.map(t => t.id === updated.id ? updated : t));
    }

    // Pilot dropped on canvas (add-row zone or existing row)
    if (activeData?.type === 'pilot') {
      const newRow: TrackerRow = {
        pilotId: activeData.pilotId as string,
        pilotName: activeData.pilotName as string,
        airframe: activeData.airframe as string,
        curriculumId: '',
        blocks: [],
      };
      const updated = { ...tracker, rows: [...tracker.rows, newRow] };
      store.saveTracker(updated);
      setTrackers(prev => prev.map(t => t.id === updated.id ? updated : t));
    }

    // Curriculum dropped on a row
    if (activeData?.type === 'curriculum' && overData?.type === 'row') {
      const curriculum = curriculums.find(c => c.id === activeData.curriculumId);
      if (!curriculum) return;
      const rowIndex = overData.rowIndex as number;
      const existingRow = tracker.rows[rowIndex];
      if (existingRow.blocks.length > 0 && !confirm('Replace existing blocks on this row?')) return;
      const newBlocks: BlockInstance[] = curriculum.sections.flatMap(s =>
        s.blockIds.map(id => {
          const tmpl = blocks.find(b => b.id === id);
          if (!tmpl) return null;
          return buildBlockInstance(tmpl);
        }).filter(Boolean) as BlockInstance[]
      );
      const rows = [...tracker.rows];
      rows[rowIndex] = { ...rows[rowIndex], curriculumId: curriculum.id, blocks: newBlocks };
      const updated = { ...tracker, rows };
      store.saveTracker(updated);
      setTrackers(prev => prev.map(t => t.id === updated.id ? updated : t));
    }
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
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const data = JSON.parse(reader.result as string);
          store.importAll(data);
          reload();
          alert('Data imported successfully.');
        } catch {
          alert('Failed to import data.');
        }
      };
      reader.readAsText(file);
    };
    input.click();
  }

  // --- Context Menu ---
  function handleRowContextMenu(rowIndex: number, x: number, y: number) {
    setContextMenu({ rowIndex, x, y });
  }

  // --- Render ---
  const editingBlock = editingBlockId ? blocks.find(b => b.id === editingBlockId) : null;

  return (
    <DndContext collisionDetection={pointerWithin} onDragEnd={handleDragEnd}>
      <div className="workspace">
        <TopBar
          trackerName={currentTracker?.name ?? 'No Tracker'}
          onRenameTracker={name => currentTracker && saveCurrentTracker({ ...currentTracker, name })}
          onPrint={() => window.print()}
          onMenuToggle={() => setMenuOpen(!menuOpen)}
        />
        <div className="workspace-body">
          <LibraryPanel
            blocks={blocks}
            pilots={pilots}
            curriculums={curriculums}
            collapsed={libraryCollapsed}
            onToggleCollapse={() => setLibraryCollapsed(!libraryCollapsed)}
            onClickBlock={b => setEditingBlockId(b.id)}
            onNewBlock={handleNewBlock}
            onAddPilot={handleAddPilot}
            onDeletePilot={handleDeletePilot}
            onDeleteCurriculum={id => { store.deleteCurriculum(id); setCurriculums(store.getCurriculums()); }}
          />
          <TrackerCanvas
            rows={currentTracker?.rows ?? []}
            blocks={blocks}
            curriculums={curriculums}
            infoColumnWidth={currentTracker?.infoColumnConfig.width ?? 120}
            onUpdateRow={updateRow}
            onAddRow={addEmptyRow}
            onClickBlock={templateId => setEditingBlockId(templateId)}
            onRemoveBlock={removeBlock}
            onShorthandSubmit={handleRowShorthand}
            onInfoColumnResize={width => currentTracker && saveCurrentTracker({
              ...currentTracker,
              infoColumnConfig: { ...currentTracker.infoColumnConfig, width },
            })}
            onGlobalShorthand={handleGlobalShorthand}
            onRowContextMenu={handleRowContextMenu}
          />
        </div>
      </div>

      {/* Hamburger Menu */}
      <HamburgerMenu
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        trackers={trackers}
        currentTrackerId={currentTrackerId}
        onSelectTracker={id => { setCurrentTrackerId(id); setMenuOpen(false); }}
        onNewTracker={createNewTracker}
        onDeleteTracker={deleteTracker}
        onExport={handleExport}
        onImport={handleImport}
      />

      {/* WYSIWYG Block Editor */}
      {editingBlock && (
        <BlockEditor
          template={editingBlock}
          onSave={handleSaveBlock}
          onClose={() => setEditingBlockId(null)}
        />
      )}

      {/* Context Menu */}
      {contextMenu && (
        <>
          <div className="context-backdrop" onClick={() => setContextMenu(null)} />
          <div className="context-menu" style={{ left: contextMenu.x, top: contextMenu.y }}>
            <button className="context-menu-item" onClick={() => {
              const name = prompt('Curriculum name:');
              if (name) {
                saveRowAsCurriculum(contextMenu.rowIndex, name);
                setContextMenu(null);
              }
            }}>Save as Curriculum</button>
            <button className="context-menu-item danger" onClick={() => {
              deleteRow(contextMenu.rowIndex);
              setContextMenu(null);
            }}>Delete Row</button>
          </div>
        </>
      )}

      {/* Print-only SVG output */}
      {currentTracker && (
        <div className="print-only">
          <SvgTracker
            tracker={currentTracker}
            blocks={blocks}
            curriculums={curriculums}
          />
        </div>
      )}
    </DndContext>
  );
}
