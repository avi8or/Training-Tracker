import { useMemo, memo } from 'react';
import { useDraggable } from '@dnd-kit/core';
import type { Curriculum, BlockTemplate } from '../../types';

interface CurriculaTabProps {
  curriculums: Curriculum[];
  blocks: BlockTemplate[];
  onDeleteCurriculum: (id: string) => void;
}

const DraggableCurriculum = memo(function DraggableCurriculum({ curriculum, blocks }: { curriculum: Curriculum; blocks: BlockTemplate[] }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `library-curriculum-${curriculum.id}`,
    data: { type: 'curriculum', curriculumId: curriculum.id },
  });

  const { blockCount, shorthand } = useMemo(() => {
    const count = curriculum.sections.reduce((sum, s) => sum + s.blockIds.length, 0);
    const bMap = new Map(blocks.map(b => [b.id, b]));
    const sh = curriculum.sections
      .map(s => s.blockIds.map(id => bMap.get(id)?.abbreviation ?? '?').join(' '))
      .join(' | ');
    return { blockCount: count, shorthand: sh };
  }, [curriculum, blocks]);

  return (
    <div
      ref={setNodeRef}
      className={`library-curriculum ${isDragging ? 'dragging' : ''}`}
      {...listeners}
      {...attributes}
    >
      <div className="library-curriculum-name">{curriculum.name}</div>
      <div className="library-curriculum-meta">{curriculum.sections.length} sections · {blockCount} blocks</div>
      <div className="library-curriculum-shorthand">{shorthand}</div>
    </div>
  );
});

export default function CurriculaTab({ curriculums, blocks }: CurriculaTabProps) {
  return (
    <div className="library-tab-content">
      {curriculums.length === 0 ? (
        <p className="library-placeholder">No curricula saved yet. Right-click a row to save as curriculum.</p>
      ) : (
        <div className="library-curriculum-list">
          {curriculums.map(c => (
            <DraggableCurriculum key={c.id} curriculum={c} blocks={blocks} />
          ))}
        </div>
      )}
    </div>
  );
}
