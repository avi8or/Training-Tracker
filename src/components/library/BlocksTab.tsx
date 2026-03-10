import React from 'react';
import { useDraggable } from '@dnd-kit/core';
import type { BlockTemplate } from '../../types';
import { SvgBlock } from '../svg/SvgBlock';
import { BLOCK } from '../svg/constants';

interface BlocksTabProps {
  blocks: BlockTemplate[];
  onClickBlock: (block: BlockTemplate) => void;
  onNewBlock: () => void;
}

function DraggableBlock({ block, onClick }: { block: BlockTemplate; onClick: () => void }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `library-block-${block.id}`,
    data: { type: 'block', blockId: block.id },
  });

  const handlePointerDown = (e: React.PointerEvent) => {
    // Track start position to distinguish clicks from drags
    const startX = e.clientX;
    const startY = e.clientY;
    const handlePointerUp = (upEvent: PointerEvent) => {
      const dx = Math.abs(upEvent.clientX - startX);
      const dy = Math.abs(upEvent.clientY - startY);
      if (dx < 5 && dy < 5) {
        onClick();
      }
      document.removeEventListener('pointerup', handlePointerUp);
    };
    document.addEventListener('pointerup', handlePointerUp);
    // Let dnd-kit handle the pointer down for dragging
    listeners?.onPointerDown?.(e as unknown as React.PointerEvent<Element>);
  };

  return (
    <div
      ref={setNodeRef}
      className={`library-block ${isDragging ? 'dragging' : ''}`}
      onPointerDown={handlePointerDown}
      {...attributes}
    >
      <svg width={60} height={60 * (BLOCK.height / BLOCK.width)} viewBox={`0 0 ${BLOCK.width} ${BLOCK.height}`}>
        <SvgBlock template={block} x={0} y={0} />
      </svg>
      <span className="library-block-label">{block.abbreviation}</span>
    </div>
  );
}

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
