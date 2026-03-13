import React, { useState, useMemo } from 'react';
import { useDroppable } from '@dnd-kit/core';
import type { TrackerRow, BlockTemplate, Curriculum, LayoutConfig } from '../../types';
import CanvasRow from './CanvasRow';

interface TrackerCanvasProps {
  rows: TrackerRow[];
  blocks: BlockTemplate[];
  curriculums: Curriculum[];
  infoColumnWidth: number;
  layoutConfig?: LayoutConfig;
  onUpdateRow: (index: number, row: TrackerRow) => void;
  onAddRow: () => void;
  onClickBlock: (templateId: string) => void;
  onRemoveBlock: (rowIndex: number, blockIndex: number) => void;
  onReorderBlocks: (rowIndex: number, oldIndex: number, newIndex: number) => void;
  onShorthandSubmit: (rowIndex: number, shorthand: string) => void;
  onInfoColumnResize: (width: number) => void;
  onGlobalShorthand: (shorthand: string) => void;
  onRowContextMenu: (rowIndex: number, x: number, y: number) => void;
}

export default function TrackerCanvas(props: TrackerCanvasProps) {
  const {
    rows, blocks, infoColumnWidth, layoutConfig,
    onUpdateRow, onAddRow, onClickBlock, onRemoveBlock, onReorderBlocks,
    onShorthandSubmit, onInfoColumnResize, onGlobalShorthand, onRowContextMenu,
  } = props;
  const blockGap = layoutConfig?.blockGap ?? 2;
  const rowGap = layoutConfig?.rowGap ?? 4;
  const blockScale = layoutConfig?.blockScale ?? 1;
  const [globalInput, setGlobalInput] = useState('');
  const [showHelp, setShowHelp] = useState(false);
  const resizeStyle = useMemo(() => ({ left: infoColumnWidth }), [infoColumnWidth]);

  const { setNodeRef: addRowRef, isOver: isOverAddRow } = useDroppable({
    id: 'canvas-add-row',
    data: { type: 'add-row' },
  });

  function handleMouseDown(e: React.MouseEvent) {
    e.preventDefault();
    const startX = e.clientX;
    const startWidth = infoColumnWidth;

    function onMove(ev: MouseEvent) {
      const delta = ev.clientX - startX;
      onInfoColumnResize(Math.max(80, startWidth + delta));
    }

    function onUp() {
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
    }

    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
  }

  function handleGlobalKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Enter' && globalInput.trim()) {
      onGlobalShorthand(globalInput.trim());
      setGlobalInput('');
    }
  }

  return (
    <div className="tracker-canvas">
      <div className="canvas-global-bar">
        <div className="canvas-global-bar-row">
          <input
            className="canvas-global-input"
            value={globalInput}
            onChange={e => setGlobalInput(e.target.value)}
            onKeyDown={handleGlobalKeyDown}
            placeholder="Alice, PC-12: I-1 I-2 I-3 | CK | AO"
          />
          <button className="shorthand-help-btn" onClick={() => setShowHelp(!showHelp)} title="Shorthand syntax help">?</button>
        </div>
        {showHelp && (
          <div className="shorthand-help">
            <div className="shorthand-help-title">Shorthand Syntax</div>
            <div className="shorthand-help-row"><code>I-1 I-2 CK</code> — blocks by abbreviation (row shorthand)</div>
            <div className="shorthand-help-row"><code>I-1 I-2 | CK | AO</code> — pipe <code>|</code> separates sections</div>
            <div className="shorthand-help-row"><code>Alice, PC-12: I-1 I-2</code> — global: name, airframe: blocks</div>
            <div className="shorthand-help-row">Press <kbd>Enter</kbd> to submit, <kbd>Esc</kbd> to cancel</div>
          </div>
        )}
      </div>
      <div className="canvas-grid">
        <div className="canvas-resize-handle" style={resizeStyle} onMouseDown={handleMouseDown} />
        {rows.length === 0 ? (
          <div className="canvas-empty">
            <p>Drag blocks or pilots here to start building</p>
            <p>Or use the shorthand bar above</p>
          </div>
        ) : (
          rows.map((row, i) => (
            <CanvasRow
              key={i}
              row={row}
              rowIndex={i}
              blocks={blocks}
              infoColumnWidth={infoColumnWidth}
              blockGap={blockGap}
              blockScale={blockScale}
              rowGap={rowGap}
              onUpdateRow={onUpdateRow}
              onClickBlock={onClickBlock}
              onRemoveBlock={onRemoveBlock}
              onReorderBlocks={onReorderBlocks}
              onShorthandSubmit={onShorthandSubmit}
              onContextMenu={onRowContextMenu}
            />
          ))
        )}
        <div ref={addRowRef} className={`canvas-add-row ${isOverAddRow ? 'drop-target' : ''}`}>
          <button className="canvas-add-row-btn" onClick={onAddRow}>+ Add Pilot Row</button>
        </div>
      </div>
    </div>
  );
}
