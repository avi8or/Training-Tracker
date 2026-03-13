import React, { memo } from 'react';
import { useDraggable } from '@dnd-kit/core';
import type { BlockTemplate } from '../../types';
import { useClickOrDrag } from '../../hooks/useClickOrDrag';
import { SvgBlock } from '../svg/SvgBlock';
import { getTemplateDimensions } from '../svg/layout';

interface BlocksTabProps {
  blocks: BlockTemplate[];
  onClickBlock: (block: BlockTemplate) => void;
  onNewBlock: () => void;
}

const DraggableBlock = memo(function DraggableBlock({ block, onClick }: { block: BlockTemplate; onClick: () => void }) {
  const dims = getTemplateDimensions(block);
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `library-block-${block.id}`,
    data: { type: 'block', blockId: block.id },
  });

  const handlePointerDown = useClickOrDrag(
    onClick,
    (e) => listeners?.onPointerDown?.(e as unknown as React.PointerEvent<Element>),
  );

  return (
    <div
      ref={setNodeRef}
      className={`library-block ${isDragging ? 'dragging' : ''}`}
      onPointerDown={handlePointerDown}
      {...attributes}
    >
      <svg width={60} height={60 * (dims.totalHeight / dims.width)} viewBox={`0 0 ${dims.width} ${dims.totalHeight}`}>
        <SvgBlock template={block} x={0} y={0} />
      </svg>
      <span className="library-block-label">{block.abbreviation}</span>
    </div>
  );
});

export default function BlocksTab({ blocks, onClickBlock, onNewBlock }: BlocksTabProps) {
  return (
    <div className="library-tab-content">
      <div className="library-block-grid">
        {blocks.map(b => (
          <DraggableBlock key={b.id} block={b} onClick={() => onClickBlock(b)} />
        ))}
      </div>
      <button className="library-add-btn" onClick={onNewBlock}>+ New Block</button>
    </div>
  );
}
