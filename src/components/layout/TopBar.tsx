import React, { useState } from 'react';

interface TopBarProps {
  trackerName: string;
  onRenameTracker: (name: string) => void;
  onPrint: () => void;
  onMenuToggle: () => void;
}

export default function TopBar({ trackerName, onRenameTracker, onPrint, onMenuToggle }: TopBarProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(trackerName);

  function handleBlur() {
    setEditing(false);
    if (draft.trim()) onRenameTracker(draft.trim());
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
    if (e.key === 'Escape') { setDraft(trackerName); setEditing(false); }
  }

  return (
    <header className="top-bar">
      <button className="top-bar-menu" onClick={onMenuToggle} aria-label="Menu">
        <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2">
          <line x1="3" y1="5" x2="17" y2="5" />
          <line x1="3" y1="10" x2="17" y2="10" />
          <line x1="3" y1="15" x2="17" y2="15" />
        </svg>
      </button>
      <div className="top-bar-center">
        {editing ? (
          <input
            className="top-bar-name-input"
            value={draft}
            onChange={e => setDraft(e.target.value)}
            onBlur={handleBlur}
            onKeyDown={handleKeyDown}
            autoFocus
          />
        ) : (
          <button className="top-bar-name" onClick={() => { setDraft(trackerName); setEditing(true); }}>
            {trackerName}
          </button>
        )}
      </div>
      <button className="top-bar-print" onClick={onPrint}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <polyline points="6 9 6 2 18 2 18 9" />
          <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
          <rect x="6" y="14" width="12" height="8" />
        </svg>
        Print
      </button>
    </header>
  );
}
