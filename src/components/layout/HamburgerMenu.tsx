import React from 'react';
import type { Tracker } from '../../types';

interface HamburgerMenuProps {
  open: boolean;
  onClose: () => void;
  trackers: Tracker[];
  currentTrackerId: string | null;
  onSelectTracker: (id: string) => void;
  onNewTracker: () => void;
  onDeleteTracker: (id: string) => void;
  onExport: () => void;
  onImport: () => void;
}

export default function HamburgerMenu({
  open, onClose, trackers, currentTrackerId,
  onSelectTracker, onNewTracker, onDeleteTracker,
  onExport, onImport,
}: HamburgerMenuProps) {
  if (!open) return null;

  return (
    <>
      <div className="menu-backdrop" onClick={onClose} />
      <aside className="hamburger-menu">
        <div className="menu-section">
          <h3>Trackers</h3>
          <button className="menu-item menu-item-accent" onClick={onNewTracker}>
            + New Tracker
          </button>
          {trackers.map(t => (
            <div
              key={t.id}
              className={`menu-tracker-item ${t.id === currentTrackerId ? 'active' : ''}`}
            >
              <button className="menu-item" onClick={() => onSelectTracker(t.id)}>
                {t.name}
                <span className="menu-item-meta">{t.rows.length} pilots</span>
              </button>
              <button
                className="menu-tracker-delete"
                onClick={() => onDeleteTracker(t.id)}
                aria-label={`Delete ${t.name}`}
              >×</button>
            </div>
          ))}
        </div>
        <div className="menu-section">
          <h3>Data</h3>
          <button className="menu-item" onClick={onExport}>Export All Data</button>
          <button className="menu-item" onClick={onImport}>Import Data</button>
        </div>
      </aside>
    </>
  );
}
