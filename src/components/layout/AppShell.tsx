import { lazy, Suspense, useState } from 'react';
import { DndContext, DragOverlay, pointerWithin } from '@dnd-kit/core';
import type { DragStartEvent, DragEndEvent } from '@dnd-kit/core';
import type { BlockTemplate, Curriculum, TrackerRow, BlockInstance, LayoutConfig } from '../../types';
import { useTrackerState } from '../../hooks/useTrackerState';
import { useToast } from '../../hooks/useToast';
import { useConfirmDialog } from '../../hooks/useConfirmDialog';
import { useInputDialog } from '../../hooks/useInputDialog';
import { createBlankTracker, buildBlockInstance } from '../../utils/tracker';
import * as store from '../../store/store';
import TopBar from './TopBar';
import HamburgerMenu from './HamburgerMenu';
import LibraryPanel from '../library/LibraryPanel';
import TrackerCanvas from '../canvas/TrackerCanvas';
import { ToastContainer } from '../ui/Toast';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { InputDialog } from '../ui/InputDialog';
import { SvgTracker } from '../svg/SvgTracker';
import { SvgBlock } from '../svg/SvgBlock';
import { getTemplateDimensions } from '../svg/layout';

const BlockEditor = lazy(() => import('../editor/BlockEditor'));

export default function AppShell() {
  const { toasts, show: showToast, dismiss: dismissToast } = useToast();
  const { state: confirmState, confirm, handleConfirm, handleCancel } = useConfirmDialog();
  const { state: inputState, prompt, handleSubmit: handleInputSubmit, handleCancel: handleInputCancel } = useInputDialog();

  const t = useTrackerState(showToast, confirm);
  const [activeDragBlock, setActiveDragBlock] = useState<BlockTemplate | null>(null);
  const [contextMenu, setContextMenu] = useState<{ rowIndex: number; x: number; y: number } | null>(null);

  // --- Drag & drop ---
  function handleDragStart(event: DragStartEvent) {
    const data = event.active.data.current;
    if (data?.type === 'sortable-block') {
      const tracker = t.currentTracker;
      if (!tracker) return;
      const row = tracker.rows[data.rowIndex as number];
      const inst = row?.blocks[data.blockIndex as number];
      if (inst) {
        const tmpl = t.blocks.find(b => b.id === inst.templateId);
        setActiveDragBlock(tmpl ?? null);
      }
    } else if (data?.type === 'block') {
      const tmpl = t.blocks.find(b => b.id === data.blockId);
      setActiveDragBlock(tmpl ?? null);
    } else {
      setActiveDragBlock(null);
    }
  }

  function handleDragEnd(event: DragEndEvent) {
    setActiveDragBlock(null);
    const { active, over } = event;
    if (!over) return;

    const activeData = active.data.current;
    const overData = over.data.current;

    // Sortable block reorder within a row
    if (activeData?.type === 'sortable-block' && overData?.type === 'sortable-block') {
      if (active.id === over.id) return;
      t.reorderBlocks(
        activeData.rowIndex as number,
        activeData.blockIndex as number,
        overData.blockIndex as number,
      );
      return;
    }

    // If no tracker exists, create one first
    let tracker = t.currentTracker;
    if (!tracker) {
      tracker = createBlankTracker();
      store.saveTracker(tracker);
      t.reload();
      t.setCurrentTrackerId(tracker.id);
    }

    // Block dropped on a row
    if (activeData?.type === 'block' && overData?.type === 'row') {
      const template = t.blocks.find(b => b.id === activeData.blockId);
      if (!template) return;
      const rowIndex = overData.rowIndex as number;
      const rows = [...tracker.rows];
      rows[rowIndex] = {
        ...rows[rowIndex],
        blocks: [...rows[rowIndex].blocks, buildBlockInstance(template)],
      };
      const updated = { ...tracker, rows };
      t.saveCurrentTracker(updated);
    }

    // Pilot dropped on canvas
    if (activeData?.type === 'pilot') {
      const newRow: TrackerRow = {
        pilotId: activeData.pilotId as string,
        pilotName: activeData.pilotName as string,
        airframe: activeData.airframe as string,
        curriculumId: '',
        blocks: [],
      };
      const updated = { ...tracker, rows: [...tracker.rows, newRow] };
      t.saveCurrentTracker(updated);
    }

    // Curriculum dropped on a row
    if (activeData?.type === 'curriculum' && overData?.type === 'row') {
      handleCurriculumDrop(tracker, activeData, overData);
    }
  }

  async function handleCurriculumDrop(
    tracker: NonNullable<typeof t.currentTracker>,
    activeData: Record<string, unknown>,
    overData: Record<string, unknown>,
  ) {
    const curriculum = t.curriculums.find((c: Curriculum) => c.id === activeData.curriculumId);
    if (!curriculum) return;
    const rowIndex = overData.rowIndex as number;
    const existingRow = tracker.rows[rowIndex];
    if (existingRow.blocks.length > 0 && !(await confirm('Replace existing blocks on this row?'))) return;
    const newBlocks: BlockInstance[] = curriculum.sections.flatMap(s =>
      s.blockIds.map(id => {
        const tmpl = t.blocks.find(b => b.id === id);
        if (!tmpl) return null;
        return buildBlockInstance(tmpl);
      }).filter((b): b is BlockInstance => b !== null)
    );
    const rows = [...tracker.rows];
    rows[rowIndex] = { ...rows[rowIndex], curriculumId: curriculum.id, blocks: newBlocks };
    t.saveCurrentTracker({ ...tracker, rows });
  }

  // --- Context Menu ---
  function handleRowContextMenu(rowIndex: number, x: number, y: number) {
    setContextMenu({ rowIndex, x, y });
  }

  async function handleSaveAsCurriculum(rowIndex: number) {
    setContextMenu(null);
    const name = await prompt('Curriculum name:');
    if (name) {
      t.saveRowAsCurriculum(rowIndex, name);
    }
  }

  return (
    <DndContext collisionDetection={pointerWithin} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
      <div className="workspace">
        <TopBar
          trackerName={t.currentTracker?.name ?? 'No Tracker'}
          layoutConfig={t.currentTracker?.layoutConfig}
          onRenameTracker={name => t.currentTracker && t.saveCurrentTracker({ ...t.currentTracker, name })}
          onLayoutChange={(lc: LayoutConfig) => t.currentTracker && t.saveCurrentTracker({ ...t.currentTracker, layoutConfig: lc })}
          onPrint={() => window.print()}
          onMenuToggle={() => t.setMenuOpen(!t.menuOpen)}
        />
        <div className="workspace-body">
          <LibraryPanel
            blocks={t.blocks}
            pilots={t.pilots}
            curriculums={t.curriculums}
            collapsed={t.libraryCollapsed}
            onToggleCollapse={() => t.setLibraryCollapsed(!t.libraryCollapsed)}
            onClickBlock={b => t.setEditingBlockId(b.id)}
            onNewBlock={t.handleNewBlock}
            onAddPilot={t.handleAddPilot}
            onDeletePilot={t.handleDeletePilot}
            onDeleteCurriculum={t.handleDeleteCurriculum}
          />
          <TrackerCanvas
            rows={t.currentTracker?.rows ?? []}
            blocks={t.blocks}
            curriculums={t.curriculums}
            infoColumnWidth={t.currentTracker?.infoColumnConfig.width ?? 120}
            layoutConfig={t.currentTracker?.layoutConfig}
            onUpdateRow={t.updateRow}
            onAddRow={t.addEmptyRow}
            onClickBlock={templateId => t.setEditingBlockId(templateId)}
            onRemoveBlock={t.removeBlock}
            onReorderBlocks={t.reorderBlocks}
            onShorthandSubmit={t.handleRowShorthand}
            onInfoColumnResize={width => t.currentTracker && t.saveCurrentTracker({
              ...t.currentTracker,
              infoColumnConfig: { ...t.currentTracker.infoColumnConfig, width },
            })}
            onGlobalShorthand={t.handleGlobalShorthand}
            onRowContextMenu={handleRowContextMenu}
          />
        </div>
      </div>

      {/* Hamburger Menu */}
      <HamburgerMenu
        open={t.menuOpen}
        onClose={() => t.setMenuOpen(false)}
        trackers={t.trackers}
        currentTrackerId={t.currentTrackerId}
        onSelectTracker={id => { t.setCurrentTrackerId(id); t.setMenuOpen(false); }}
        onNewTracker={t.createNewTracker}
        onDeleteTracker={t.deleteTracker}
        onExport={t.handleExport}
        onImport={t.handleImport}
      />

      {/* WYSIWYG Block Editor (lazy-loaded) */}
      <Suspense fallback={null}>
        {t.editingBlock && (
          <BlockEditor
            template={t.editingBlock}
            onSave={t.handleSaveBlock}
            onClose={() => t.setEditingBlockId(null)}
          />
        )}
      </Suspense>

      {/* Import loading overlay */}
      {t.importing && (
        <div className="import-overlay">
          <div className="import-spinner" />
          <span>Importing…</span>
        </div>
      )}

      {/* Context Menu */}
      {contextMenu && (
        <>
          <div className="context-backdrop" onClick={() => setContextMenu(null)} />
          <div className="context-menu" style={{ left: contextMenu.x, top: contextMenu.y }}>
            <button className="context-menu-item" onClick={() => handleSaveAsCurriculum(contextMenu.rowIndex)}>
              Save as Curriculum
            </button>
            <button className="context-menu-item danger" onClick={() => {
              t.deleteRow(contextMenu.rowIndex);
              setContextMenu(null);
            }}>Delete Row</button>
          </div>
        </>
      )}

      {/* Print-only SVG output */}
      {t.currentTracker && (
        <div className="print-only">
          <SvgTracker
            tracker={t.currentTracker}
            blocks={t.blocks}
            curriculums={t.curriculums}
            scale={t.currentTracker.layoutConfig?.blockScale}
          />
        </div>
      )}

      {/* Drag overlay */}
      <DragOverlay dropAnimation={null}>
        {activeDragBlock ? (
          <div className="canvas-block drag-overlay">
            {(() => { const d = getTemplateDimensions(activeDragBlock); return (
              <svg width={d.width} height={d.totalHeight} viewBox={`0 0 ${d.width} ${d.totalHeight}`}>
                <SvgBlock template={activeDragBlock} x={0} y={0} />
              </svg>
            ); })()}
          </div>
        ) : null}
      </DragOverlay>

      {/* Toast notifications */}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />

      {/* Confirm dialog */}
      <ConfirmDialog state={confirmState} onConfirm={handleConfirm} onCancel={handleCancel} />

      {/* Input dialog (replaces window.prompt) */}
      <InputDialog state={inputState} onSubmit={handleInputSubmit} onCancel={handleInputCancel} />
    </DndContext>
  );
}
