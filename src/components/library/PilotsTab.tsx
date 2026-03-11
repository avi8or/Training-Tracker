import { useState, memo } from 'react';
import { useDraggable } from '@dnd-kit/core';
import type { Pilot } from '../../types';

interface PilotsTabProps {
  pilots: Pilot[];
  onAddPilot: (name: string, airframe: string) => void;
  onDeletePilot: (id: string) => void;
}

const DraggablePilot = memo(function DraggablePilot({ pilot }: { pilot: Pilot }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `library-pilot-${pilot.id}`,
    data: { type: 'pilot', pilotId: pilot.id, pilotName: pilot.name, airframe: pilot.airframe },
  });

  return (
    <div
      ref={setNodeRef}
      className={`library-pilot ${isDragging ? 'dragging' : ''}`}
      {...listeners}
      {...attributes}
    >
      <span className="library-pilot-name">{pilot.name}</span>
      <span className="library-pilot-airframe">{pilot.airframe}</span>
    </div>
  );
});

export default function PilotsTab({ pilots, onAddPilot }: PilotsTabProps) {
  const [name, setName] = useState('');
  const [airframe, setAirframe] = useState('');

  function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !airframe.trim()) return;
    onAddPilot(name.trim(), airframe.trim());
    setName('');
    setAirframe('');
  }

  return (
    <div className="library-tab-content">
      <div className="library-pilot-list">
        {pilots.map(p => (
          <DraggablePilot key={p.id} pilot={p} />
        ))}
      </div>
      <form className="library-pilot-form" onSubmit={handleAdd}>
        <input placeholder="Name" value={name} onChange={e => setName(e.target.value)} className="library-input" />
        <input placeholder="Airframe" value={airframe} onChange={e => setAirframe(e.target.value)} className="library-input" />
        <button type="submit" className="library-add-btn">+ Add</button>
      </form>
    </div>
  );
}
