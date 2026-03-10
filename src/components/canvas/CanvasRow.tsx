import React, { useState } from 'react';
import { useDroppable } from '@dnd-kit/core';
import type { TrackerRow, BlockTemplate } from '../../types';
import { SvgBlock } from '../svg/SvgBlock';
import { BLOCK } from '../svg/constants';

interface CanvasRowProps {
  row: TrackerRow;
  rowIndex: number;
  blocks: BlockTemplate[];
  infoColumnWidth: number;
  onUpdateRow: (index: number, row: TrackerRow) => void;
  onClickBlock: (templateId: string) => void;
  onRemoveBlock: (rowIndex: number, blockIndex: number) => void;
  onShorthandSubmit: (rowIndex: number, shorthand: string) => void;
  onContextMenu: (rowIndex: number, x: number, y: number) => void;
}

export default function CanvasRow(props: CanvasRowProps) {
  const { row, rowIndex, blocks, infoColumnWidth, onUpdateRow, onClickBlock, onRemoveBlock, onShorthandSubmit, onContextMenu } = props;
  const [showShorthand, setShowShorthand] = useState(false);
  const [shorthandInput, setShorthandInput] = useState('');

  const { setNodeRef, isOver } = useDroppable({
    id: `canvas-row-${rowIndex}`,
    data: { type: 'row', rowIndex },
  });

  const blockMap = new Map(blocks.map(b => [b.id, b]));

  function handleShorthand(e: React.KeyboardEvent) {
    if (e.key === 'Enter' && shorthandInput.trim()) {
      onShorthandSubmit(rowIndex, shorthandInput.trim());
      setShorthandInput('');
      setShowShorthand(false);
    }
    if (e.key === 'Escape') {
      setShowShorthand(false);
      setShorthandInput('');
    }
  }

  function handleContextMenu(e: React.MouseEvent) {
    e.preventDefault();
    onContextMenu(rowIndex, e.clientX, e.clientY);
  }

  return (
    <div ref={setNodeRef} className={`canvas-row ${isOver ? 'drop-target' : ''}`} onContextMenu={handleContextMenu}>
      <div className="canvas-row-info" style={{ width: infoColumnWidth }}>
        <input
          className="canvas-pilot-name"
          value={row.pilotName}
          onChange={e => onUpdateRow(rowIndex, { ...row, pilotName: e.target.value })}
          placeholder="Pilot name"
        />
        <input
          className="canvas-pilot-airframe"
          value={row.airframe}
          onChange={e => onUpdateRow(rowIndex, { ...row, airframe: e.target.value })}
          placeholder="Airframe"
        />
      </div>
      <div className="canvas-row-blocks">
        {row.blocks.map((inst, i) => {
          const template = blockMap.get(inst.templateId);
          if (!template) return <div key={i} className="canvas-block missing">?</div>;
          return (
            <div
              key={`${inst.templateId}-${i}`}
              className="canvas-block"
              onClick={() => onClickBlock(inst.templateId)}
            >
              <svg width={BLOCK.width} height={BLOCK.height} viewBox={`0 0 ${BLOCK.width} ${BLOCK.height}`}>
                <SvgBlock template={template} x={0} y={0} />
              </svg>
            </div>
          );
        })}
        <button className="canvas-shorthand-toggle" onClick={() => setShowShorthand(!showShorthand)} title="Shorthand input">
          &gt;_
        </button>
      </div>
      {showShorthand && (
        <div className="canvas-shorthand-bar">
          <input
            className="canvas-shorthand-input"
            value={shorthandInput}
            onChange={e => setShorthandInput(e.target.value)}
            onKeyDown={handleShorthand}
            placeholder="I-1 I-2 I-3 | CK | AO"
            autoFocus
          />
        </div>
      )}
    </div>
  );
}
