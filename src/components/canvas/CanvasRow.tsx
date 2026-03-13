import React, { useState, useMemo, memo } from 'react';
import { useDroppable } from '@dnd-kit/core';
import { SortableContext, useSortable, horizontalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { TrackerRow, BlockTemplate, BlockInstance } from '../../types';
import { useClickOrDrag } from '../../hooks/useClickOrDrag';
import { SvgBlock } from '../svg/SvgBlock';
import { getTemplateDimensions } from '../svg/layout';

interface CanvasRowProps {
  row: TrackerRow;
  rowIndex: number;
  blocks: BlockTemplate[];
  infoColumnWidth: number;
  blockGap: number;
  blockScale: number;
  rowGap: number;
  onUpdateRow: (index: number, row: TrackerRow) => void;
  onClickBlock: (templateId: string) => void;
  onRemoveBlock: (rowIndex: number, blockIndex: number) => void;
  onReorderBlocks: (rowIndex: number, oldIndex: number, newIndex: number) => void;
  onShorthandSubmit: (rowIndex: number, shorthand: string) => void;
  onContextMenu: (rowIndex: number, x: number, y: number) => void;
}

const SortableBlock = memo(function SortableBlock({
  inst,
  blockIndex,
  rowIndex,
  template,
  blockScale,
  onClickBlock,
  onRemove,
}: {
  inst: BlockInstance;
  blockIndex: number;
  rowIndex: number;
  template: BlockTemplate;
  blockScale: number;
  onClickBlock: (templateId: string) => void;
  onRemove: (rowIndex: number, blockIndex: number) => void;
}) {
  const dims = getTemplateDimensions(template);
  const scaledW = Math.round(dims.width * blockScale);
  const scaledH = Math.round(dims.totalHeight * blockScale);
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: inst.id,
    data: { type: 'sortable-block', rowIndex, blockIndex },
  });

  const style: React.CSSProperties = {
    transform: CSS.Translate.toString(transform),
    transition,
    opacity: isDragging ? 0.3 : 1,
  };

  const handlePointerDown = useClickOrDrag(
    () => onClickBlock(inst.templateId),
    (e) => listeners?.onPointerDown?.(e as unknown as React.PointerEvent<Element>),
  );

  return (
    <div
      ref={setNodeRef}
      className={`canvas-block${isDragging ? ' dragging-source' : ''}`}
      style={style}
      {...attributes}
      onPointerDown={handlePointerDown}
    >
      <svg width={scaledW} height={scaledH} viewBox={`0 0 ${dims.width} ${dims.totalHeight}`}>
        <SvgBlock template={template} x={0} y={0} />
      </svg>
      <button
        className="canvas-block-remove"
        onClick={e => { e.stopPropagation(); onRemove(rowIndex, blockIndex); }}
        onPointerDown={e => e.stopPropagation()}
      >×</button>
    </div>
  );
});

export default function CanvasRow(props: CanvasRowProps) {
  const { row, rowIndex, blocks, infoColumnWidth, blockGap, blockScale, rowGap, onUpdateRow, onClickBlock, onRemoveBlock, onShorthandSubmit, onContextMenu } = props;
  const [showShorthand, setShowShorthand] = useState(false);
  const [shorthandInput, setShorthandInput] = useState('');

  const { setNodeRef, isOver } = useDroppable({
    id: `canvas-row-${rowIndex}`,
    data: { type: 'row', rowIndex },
  });

  const blockMap = useMemo(() => new Map(blocks.map(b => [b.id, b])), [blocks]);
  const sortableIds = useMemo(() => row.blocks.map(inst => inst.id), [row.blocks]);
  const infoStyle = useMemo(() => ({ width: infoColumnWidth }), [infoColumnWidth]);
  const blocksStyle = useMemo<React.CSSProperties>(() => ({ gap: `${blockGap}px` }), [blockGap]);
  const rowStyle = useMemo<React.CSSProperties>(() => ({ marginBottom: `${rowGap}px` }), [rowGap]);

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
    <div ref={setNodeRef} className={`canvas-row ${isOver ? 'drop-target' : ''}`} style={rowStyle} onContextMenu={handleContextMenu}>
      <div className="canvas-row-info" style={infoStyle}>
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
      <div className="canvas-row-blocks" style={blocksStyle}>
        <SortableContext items={sortableIds} strategy={horizontalListSortingStrategy}>
          {row.blocks.map((inst, i) => {
            const template = blockMap.get(inst.templateId);
            if (!template) return <div key={inst.id} className="canvas-block missing">?</div>;
            return (
              <SortableBlock
                key={inst.id}
                inst={inst}
                blockIndex={i}
                rowIndex={rowIndex}
                template={template}
                blockScale={blockScale}
                onClickBlock={onClickBlock}
                onRemove={onRemoveBlock}
              />
            );
          })}
        </SortableContext>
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
