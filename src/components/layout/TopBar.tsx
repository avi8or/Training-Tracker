import React, { useState, useRef, useEffect } from 'react';
import type { LayoutConfig } from '../../types';

const DEFAULT_LAYOUT: LayoutConfig = { blockGap: 2, rowGap: 4, blockScale: 1 };

interface TopBarProps {
  trackerName: string;
  layoutConfig?: LayoutConfig;
  onRenameTracker: (name: string) => void;
  onLayoutChange: (config: LayoutConfig) => void;
  onPrint: () => void;
  onMenuToggle: () => void;
}

export default function TopBar({ trackerName, layoutConfig, onRenameTracker, onLayoutChange, onPrint, onMenuToggle }: TopBarProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(trackerName);
  const [showSettings, setShowSettings] = useState(false);
  const settingsRef = useRef<HTMLDivElement>(null);

  const lc = layoutConfig ?? DEFAULT_LAYOUT;

  // Close popover on outside click
  useEffect(() => {
    if (!showSettings) return;
    function handleClick(e: MouseEvent) {
      if (settingsRef.current && !settingsRef.current.contains(e.target as Node)) {
        setShowSettings(false);
      }
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [showSettings]);

  function handleBlur() {
    setEditing(false);
    if (draft.trim()) onRenameTracker(draft.trim());
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
    if (e.key === 'Escape') { setDraft(trackerName); setEditing(false); }
  }

  function updateLayout(partial: Partial<LayoutConfig>) {
    onLayoutChange({ ...lc, ...partial });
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
      <div className="top-bar-settings-wrap" ref={settingsRef}>
        <button className="top-bar-settings" onClick={() => setShowSettings(!showSettings)} title="Layout settings">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
          </svg>
        </button>
        {showSettings && (
          <div className="layout-settings-popover">
            <div className="layout-settings-title">Layout</div>
            <label className="layout-settings-row">
              <span>Block Scale</span>
              <input type="number" value={lc.blockScale} min={0.5} max={3} step={0.1}
                onChange={e => updateLayout({ blockScale: Number(e.target.value) })} />
            </label>
            <label className="layout-settings-row">
              <span>Block Gap</span>
              <input type="number" value={lc.blockGap} min={0} max={20} step={1}
                onChange={e => updateLayout({ blockGap: Number(e.target.value) })} />
            </label>
            <label className="layout-settings-row">
              <span>Row Gap</span>
              <input type="number" value={lc.rowGap} min={0} max={20} step={1}
                onChange={e => updateLayout({ rowGap: Number(e.target.value) })} />
            </label>
          </div>
        )}
      </div>
      <button className="top-bar-print" onClick={onPrint}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <polyline points="6 9 6 2 18 2 18 9" />
          <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
          <rect x="6" y="14" width="12" height="8" />
        </svg>
        <span>Print</span>
      </button>
    </header>
  );
}
