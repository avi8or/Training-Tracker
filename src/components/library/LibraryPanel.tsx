import React, { useState } from 'react';
import type { BlockTemplate, Pilot, Curriculum } from '../../types';
import BlocksTab from './BlocksTab';
import PilotsTab from './PilotsTab';
import CurriculaTab from './CurriculaTab';

type Tab = 'blocks' | 'pilots' | 'curricula';

interface LibraryPanelProps {
  blocks: BlockTemplate[];
  pilots: Pilot[];
  curriculums: Curriculum[];
  collapsed: boolean;
  onToggleCollapse: () => void;
  onClickBlock: (block: BlockTemplate) => void;
  onNewBlock: () => void;
  onAddPilot: (name: string, airframe: string) => void;
  onDeletePilot: (id: string) => void;
  onDeleteCurriculum: (id: string) => void;
}

export default function LibraryPanel({
  blocks, pilots, curriculums, collapsed,
  onToggleCollapse, onClickBlock, onNewBlock, onAddPilot, onDeletePilot, onDeleteCurriculum,
}: LibraryPanelProps) {
  const [tab, setTab] = useState<Tab>('blocks');

  if (collapsed) {
    return (
      <div className="library-panel collapsed">
        <button className="library-expand-btn" onClick={onToggleCollapse} aria-label="Expand library">
          &#9654;
        </button>
      </div>
    );
  }

  return (
    <div className="library-panel">
      <div className="library-header">
        <span className="library-title">Library</span>
        <button className="library-collapse-btn" onClick={onToggleCollapse} aria-label="Collapse library">&#9664;</button>
      </div>
      <div className="library-body">
        {tab === 'blocks' && (
          <BlocksTab blocks={blocks} onClickBlock={onClickBlock} onNewBlock={onNewBlock} />
        )}
        {tab === 'pilots' && <PilotsTab pilots={pilots} onAddPilot={onAddPilot} onDeletePilot={onDeletePilot} />}
        {tab === 'curricula' && <CurriculaTab curriculums={curriculums} blocks={blocks} onDeleteCurriculum={onDeleteCurriculum} />}
      </div>
      <div className="library-tabs">
        <button className={`library-tab ${tab === 'blocks' ? 'active' : ''}`} onClick={() => setTab('blocks')}>Blocks</button>
        <button className={`library-tab ${tab === 'pilots' ? 'active' : ''}`} onClick={() => setTab('pilots')}>Pilots</button>
        <button className={`library-tab ${tab === 'curricula' ? 'active' : ''}`} onClick={() => setTab('curricula')}>Curricula</button>
      </div>
    </div>
  );
}
