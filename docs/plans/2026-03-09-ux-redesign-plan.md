# UX Redesign: Tracker-Centric Visual Builder — Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Replace the 6-page app with a single tracker canvas workspace featuring drag-and-drop, WYSIWYG block editing, shorthand input, and live template propagation.

**Architecture:** Single-page canvas layout with a collapsible left panel (library tabs: Blocks, Pilots, Curricula), a top bar (tracker name, print, menu), and a central tracker canvas. Block templates are live-referenced (never snapshot-copied). WYSIWYG block editor appears as a modal overlay. Shorthand input parses abbreviation strings into block rows.

**Tech Stack:** React 19, TypeScript, @dnd-kit (extended from current usage), SVG rendering (existing pipeline), localStorage (existing store), Vite

**Design Doc:** `docs/plans/2026-03-09-ux-redesign-design.md`

---

## Task 1: Data Model Updates — Block Template Visibility Flags

Add per-element visibility flags to BlockTemplate so blocks can be empty inside.

**Files:**
- Modify: `src/types/block.ts`
- Modify: `src/store/defaults.ts`
- Modify: `src/store/store.ts`
- Test: `src/store/__tests__/store.test.ts`

**Step 1: Write the failing test**

Add a test in `src/store/__tests__/store.test.ts`:

```typescript
it('migrates old blocks to include visibility flags', () => {
  const oldBlock = {
    id: 'test-1',
    name: 'Test',
    abbreviation: 'T',
    borderStyle: 'solid' as const,
    borderWidth: 2,
    cornerFields: [],
    checkboxes: [],
    bottomField: { label: '', fieldStyle: 'none' as const },
  };
  localStorage.setItem('tt-blocks', JSON.stringify([oldBlock]));
  const blocks = getBlocks();
  expect(blocks[0].showCornerFields).toBe(true);
  expect(blocks[0].showCheckboxes).toBe(true);
  expect(blocks[0].showBottomField).toBe(true);
  expect(blocks[0].showAbbreviation).toBe(true);
});
```

**Step 2: Run test to verify it fails**

Run: `npx vitest run src/store/__tests__/store.test.ts`
Expected: FAIL — `showCornerFields` is undefined

**Step 3: Update BlockTemplate type**

In `src/types/block.ts`, add to BlockTemplate interface:

```typescript
interface BlockTemplate {
  // ... existing fields ...
  showCornerFields: boolean
  showCheckboxes: boolean
  showBottomField: boolean
  showAbbreviation: boolean
}
```

**Step 4: Add migration helper to store**

In `src/store/store.ts`, add a `migrateBlock` function that defaults visibility flags to `true` for blocks that don't have them:

```typescript
function migrateBlock(b: Record<string, unknown>): BlockTemplate {
  return {
    ...b,
    showCornerFields: b.showCornerFields ?? true,
    showCheckboxes: b.showCheckboxes ?? true,
    showBottomField: b.showBottomField ?? true,
    showAbbreviation: b.showAbbreviation ?? true,
  } as BlockTemplate;
}
```

Update `getBlocks()` to map through `migrateBlock`.

**Step 5: Update defaults.ts**

Add `showCornerFields: true, showCheckboxes: true, showBottomField: true, showAbbreviation: true` to each default block template.

**Step 6: Run test to verify it passes**

Run: `npx vitest run src/store/__tests__/store.test.ts`
Expected: PASS

**Step 7: Commit**

```bash
git add src/types/block.ts src/store/store.ts src/store/defaults.ts src/store/__tests__/store.test.ts
git commit -m "feat: add visibility flags to BlockTemplate for empty-block support"
```

---

## Task 2: Enforce Unique Abbreviations

Abbreviation becomes the shorthand key. Enforce uniqueness (case-insensitive) in the store.

**Files:**
- Modify: `src/store/store.ts`
- Test: `src/store/__tests__/store.test.ts`

**Step 1: Write the failing test**

```typescript
it('rejects duplicate abbreviation (case-insensitive)', () => {
  const block1 = { ...makeTestBlock(), id: 'b1', abbreviation: 'IQ' };
  const block2 = { ...makeTestBlock(), id: 'b2', abbreviation: 'iq' };
  saveBlock(block1);
  expect(() => saveBlock(block2)).toThrow('abbreviation');
});

it('allows updating a block with same abbreviation', () => {
  const block1 = { ...makeTestBlock(), id: 'b1', abbreviation: 'IQ' };
  saveBlock(block1);
  expect(() => saveBlock({ ...block1, name: 'Updated' })).not.toThrow();
});
```

**Step 2: Run test to verify it fails**

Run: `npx vitest run src/store/__tests__/store.test.ts`
Expected: FAIL — no throw on duplicate

**Step 3: Add uniqueness check to saveBlock**

In `src/store/store.ts`, modify `saveBlock()`:

```typescript
export function saveBlock(block: BlockTemplate): void {
  const existing = getBlocks();
  const conflict = existing.find(
    b => b.id !== block.id && b.abbreviation.toLowerCase() === block.abbreviation.toLowerCase()
  );
  if (conflict) {
    throw new Error(`A block with abbreviation "${block.abbreviation}" already exists.`);
  }
  saveEntity<BlockTemplate>(KEYS.blocks, block);
}
```

**Step 4: Run test to verify it passes**

Run: `npx vitest run src/store/__tests__/store.test.ts`
Expected: PASS

**Step 5: Commit**

```bash
git add src/store/store.ts src/store/__tests__/store.test.ts
git commit -m "feat: enforce unique block abbreviations for shorthand support"
```

---

## Task 3: Shorthand Parser Utility

Parse shorthand strings like `"I-1 I-2 I-3 | CK | AO"` into section/block structures.

**Files:**
- Create: `src/utils/shorthand.ts`
- Create: `src/utils/__tests__/shorthand.test.ts`

**Step 1: Write the failing tests**

```typescript
import { parseShorthand } from '../shorthand';
import { BlockTemplate } from '../../types';

const mockBlocks: BlockTemplate[] = [
  { id: 'b1', abbreviation: 'I-1', name: 'Initial 1' } as BlockTemplate,
  { id: 'b2', abbreviation: 'I-2', name: 'Initial 2' } as BlockTemplate,
  { id: 'b3', abbreviation: 'CK', name: 'Checkride' } as BlockTemplate,
  { id: 'b4', abbreviation: 'AO', name: 'Agency Obs' } as BlockTemplate,
];

describe('parseShorthand', () => {
  it('parses simple shorthand into sections', () => {
    const result = parseShorthand('I-1 I-2 | CK | AO', mockBlocks);
    expect(result.sections).toHaveLength(3);
    expect(result.sections[0].blockIds).toEqual(['b1', 'b2']);
    expect(result.sections[1].blockIds).toEqual(['b3']);
    expect(result.sections[2].blockIds).toEqual(['b4']);
    expect(result.unrecognized).toEqual([]);
  });

  it('is case-insensitive', () => {
    const result = parseShorthand('i-1 ck', mockBlocks);
    expect(result.sections[0].blockIds).toEqual(['b1', 'b3']);
  });

  it('reports unrecognized abbreviations', () => {
    const result = parseShorthand('I-1 UNKNOWN CK', mockBlocks);
    expect(result.sections[0].blockIds).toEqual(['b1', 'b3']);
    expect(result.unrecognized).toEqual(['UNKNOWN']);
  });

  it('handles repeated blocks', () => {
    const result = parseShorthand('I-1 I-1 I-1', mockBlocks);
    expect(result.sections[0].blockIds).toEqual(['b1', 'b1', 'b1']);
  });

  it('handles empty input', () => {
    const result = parseShorthand('', mockBlocks);
    expect(result.sections).toEqual([]);
    expect(result.unrecognized).toEqual([]);
  });

  it('auto-labels sections as Section 1, Section 2, etc.', () => {
    const result = parseShorthand('I-1 | CK', mockBlocks);
    expect(result.sections[0].label).toBe('Section 1');
    expect(result.sections[1].label).toBe('Section 2');
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npx vitest run src/utils/__tests__/shorthand.test.ts`
Expected: FAIL — module not found

**Step 3: Implement parseShorthand**

Create `src/utils/shorthand.ts`:

```typescript
import { BlockTemplate, CurriculumSection } from '../types';

export interface ShorthandResult {
  sections: CurriculumSection[];
  unrecognized: string[];
}

export function parseShorthand(input: string, blocks: BlockTemplate[]): ShorthandResult {
  const trimmed = input.trim();
  if (!trimmed) return { sections: [], unrecognized: [] };

  const abbrMap = new Map<string, string>();
  for (const b of blocks) {
    abbrMap.set(b.abbreviation.toLowerCase(), b.id);
  }

  const rawSections = trimmed.split('|').map(s => s.trim()).filter(Boolean);
  const unrecognized: string[] = [];
  const sections: CurriculumSection[] = [];

  rawSections.forEach((raw, i) => {
    const tokens = raw.split(/\s+/).filter(Boolean);
    const blockIds: string[] = [];
    for (const token of tokens) {
      const id = abbrMap.get(token.toLowerCase());
      if (id) {
        blockIds.push(id);
      } else {
        unrecognized.push(token);
      }
    }
    if (blockIds.length > 0) {
      sections.push({ label: `Section ${i + 1}`, blockIds });
    }
  });

  return { sections, unrecognized };
}
```

**Step 4: Run test to verify it passes**

Run: `npx vitest run src/utils/__tests__/shorthand.test.ts`
Expected: PASS

**Step 5: Commit**

```bash
git add src/utils/shorthand.ts src/utils/__tests__/shorthand.test.ts
git commit -m "feat: add shorthand parser for abbreviation-based curriculum input"
```

---

## Task 4: Row Shorthand Parser (Global Input)

Parse the global shorthand format: `"Alice, PC-12: I-1 I-2 | CK | AO"` into pilot info + sections.

**Files:**
- Modify: `src/utils/shorthand.ts`
- Modify: `src/utils/__tests__/shorthand.test.ts`

**Step 1: Write the failing tests**

```typescript
import { parseRowShorthand } from '../shorthand';

describe('parseRowShorthand', () => {
  it('parses pilot info and blocks', () => {
    const result = parseRowShorthand('Alice, PC-12: I-1 I-2 | CK', mockBlocks);
    expect(result.pilotName).toBe('Alice');
    expect(result.airframe).toBe('PC-12');
    expect(result.sections).toHaveLength(2);
  });

  it('handles name without airframe', () => {
    const result = parseRowShorthand('Alice: I-1 I-2', mockBlocks);
    expect(result.pilotName).toBe('Alice');
    expect(result.airframe).toBe('');
    expect(result.sections).toHaveLength(1);
  });

  it('falls back to block-only parsing when no colon', () => {
    const result = parseRowShorthand('I-1 I-2 | CK', mockBlocks);
    expect(result.pilotName).toBe('');
    expect(result.airframe).toBe('');
    expect(result.sections).toHaveLength(2);
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npx vitest run src/utils/__tests__/shorthand.test.ts`
Expected: FAIL — `parseRowShorthand` not found

**Step 3: Implement parseRowShorthand**

Add to `src/utils/shorthand.ts`:

```typescript
export interface RowShorthandResult extends ShorthandResult {
  pilotName: string;
  airframe: string;
}

export function parseRowShorthand(input: string, blocks: BlockTemplate[]): RowShorthandResult {
  const colonIdx = input.indexOf(':');
  if (colonIdx === -1) {
    const parsed = parseShorthand(input, blocks);
    return { ...parsed, pilotName: '', airframe: '' };
  }

  const header = input.slice(0, colonIdx).trim();
  const body = input.slice(colonIdx + 1).trim();
  const parsed = parseShorthand(body, blocks);

  const commaIdx = header.indexOf(',');
  if (commaIdx === -1) {
    return { ...parsed, pilotName: header, airframe: '' };
  }

  return {
    ...parsed,
    pilotName: header.slice(0, commaIdx).trim(),
    airframe: header.slice(commaIdx + 1).trim(),
  };
}
```

**Step 4: Run test to verify it passes**

Run: `npx vitest run src/utils/__tests__/shorthand.test.ts`
Expected: PASS

**Step 5: Commit**

```bash
git add src/utils/shorthand.ts src/utils/__tests__/shorthand.test.ts
git commit -m "feat: add row shorthand parser for global input bar"
```

---

## Task 5: SvgBlock — Respect Visibility Flags

Update the SVG block renderer to hide elements when their visibility flag is false.

**Files:**
- Modify: `src/components/svg/SvgBlock.tsx`
- Modify: `src/components/svg/__tests__/SvgBlock.test.tsx`

**Step 1: Write the failing test**

```typescript
it('renders an empty block when all visibility flags are false', () => {
  const emptyTemplate: BlockTemplate = {
    ...baseTemplate,
    showCornerFields: false,
    showCheckboxes: false,
    showBottomField: false,
    showAbbreviation: false,
  };
  render(<svg><SvgBlock template={emptyTemplate} x={0} y={0} /></svg>);
  // Should have a border rect but no text elements
  expect(screen.queryByText(baseTemplate.abbreviation)).not.toBeInTheDocument();
});
```

**Step 2: Run test to verify it fails**

Run: `npx vitest run src/components/svg/__tests__/SvgBlock.test.tsx`
Expected: FAIL — abbreviation still renders

**Step 3: Add visibility checks to SvgBlock**

In `SvgBlock.tsx`, wrap each section in visibility checks:

- Abbreviation text: `{template.showAbbreviation && <text ...>}`
- Corner fields loop: `{template.showCornerFields && cornerFields.map(...)}`
- Checkbox area: `{template.showCheckboxes && checkboxes.length > 0 && <g>...</g>}`
- Bottom field: `{template.showBottomField && <g>...</g>}`

Also adjust the `mainAreaHeight` calculation: when checkboxes are hidden, the checkbox area height should be 0. Same for bottom field. The border height adjusts accordingly.

**Step 4: Run test to verify it passes**

Run: `npx vitest run src/components/svg/__tests__/SvgBlock.test.tsx`
Expected: PASS

**Step 5: Commit**

```bash
git add src/components/svg/SvgBlock.tsx src/components/svg/__tests__/SvgBlock.test.tsx
git commit -m "feat: SvgBlock respects visibility flags for empty block support"
```

---

## Task 6: Top Bar Component

Build the top bar with tracker name (editable), print button, and hamburger menu.

**Files:**
- Create: `src/components/layout/TopBar.tsx`
- Modify: `src/App.css`

**Step 1: Build the TopBar component**

```typescript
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
```

**Step 2: Add CSS for the top bar**

Add to `src/App.css`:

```css
.top-bar {
  display: flex;
  align-items: center;
  height: 48px;
  padding: 0 16px;
  background: var(--nav-bg);
  color: #fff;
  gap: 12px;
  flex-shrink: 0;
}

.top-bar-menu {
  background: none;
  border: none;
  color: #fff;
  cursor: pointer;
  padding: 4px;
  border-radius: var(--radius-sm);
}

.top-bar-menu:hover {
  background: rgba(255,255,255,0.1);
}

.top-bar-center {
  flex: 1;
  text-align: center;
}

.top-bar-name {
  background: none;
  border: none;
  color: #fff;
  font-size: 16px;
  font-weight: 600;
  cursor: pointer;
  padding: 4px 8px;
  border-radius: var(--radius-sm);
}

.top-bar-name:hover {
  background: rgba(255,255,255,0.1);
}

.top-bar-name-input {
  background: rgba(255,255,255,0.15);
  border: 1px solid rgba(255,255,255,0.3);
  color: #fff;
  font-size: 16px;
  font-weight: 600;
  padding: 4px 8px;
  border-radius: var(--radius-sm);
  text-align: center;
  outline: none;
  width: 300px;
}

.top-bar-print {
  display: flex;
  align-items: center;
  gap: 6px;
  background: var(--accent);
  color: #fff;
  border: none;
  padding: 6px 14px;
  border-radius: var(--radius-sm);
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
}

.top-bar-print:hover {
  filter: brightness(1.1);
}
```

**Step 3: Commit**

```bash
git add src/components/layout/TopBar.tsx src/App.css
git commit -m "feat: add TopBar component with editable tracker name and print button"
```

---

## Task 7: Hamburger Menu Component

Build the slide-out menu for tracker management, import/export, and new tracker creation.

**Files:**
- Create: `src/components/layout/HamburgerMenu.tsx`
- Modify: `src/App.css`

**Step 1: Build the HamburgerMenu component**

```typescript
import React from 'react';
import { Tracker } from '../../types';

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
```

**Step 2: Add CSS for the hamburger menu**

Add to `src/App.css`:

```css
.menu-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0,0,0,0.3);
  z-index: 100;
}

.hamburger-menu {
  position: fixed;
  top: 0;
  left: 0;
  width: 280px;
  height: 100vh;
  background: var(--nav-bg);
  color: #fff;
  z-index: 101;
  padding: 20px 0;
  overflow-y: auto;
  box-shadow: 4px 0 20px rgba(0,0,0,0.3);
}

.menu-section {
  padding: 0 16px;
  margin-bottom: 24px;
}

.menu-section h3 {
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: rgba(255,255,255,0.5);
  margin: 0 0 8px;
  padding: 0 8px;
}

.menu-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  padding: 8px 12px;
  background: none;
  border: none;
  color: #fff;
  font-size: 14px;
  cursor: pointer;
  border-radius: var(--radius-sm);
  text-align: left;
}

.menu-item:hover {
  background: rgba(255,255,255,0.1);
}

.menu-item-accent {
  color: var(--accent);
  font-weight: 500;
}

.menu-item-meta {
  font-size: 12px;
  color: rgba(255,255,255,0.4);
}

.menu-tracker-item {
  display: flex;
  align-items: center;
}

.menu-tracker-item.active .menu-item {
  background: rgba(255,255,255,0.08);
}

.menu-tracker-delete {
  background: none;
  border: none;
  color: rgba(255,255,255,0.3);
  font-size: 18px;
  cursor: pointer;
  padding: 4px 8px;
  border-radius: var(--radius-sm);
}

.menu-tracker-delete:hover {
  color: var(--danger);
  background: rgba(255,255,255,0.05);
}
```

**Step 3: Commit**

```bash
git add src/components/layout/HamburgerMenu.tsx src/App.css
git commit -m "feat: add HamburgerMenu for tracker management and data operations"
```

---

## Task 8: Library Panel — Block Tab

Build the left panel with the Blocks tab showing draggable block thumbnails.

**Files:**
- Create: `src/components/library/LibraryPanel.tsx`
- Create: `src/components/library/BlocksTab.tsx`
- Modify: `src/App.css`

**Step 1: Build BlocksTab component**

The BlocksTab renders a grid of block SVG thumbnails. Each block is draggable (using dnd-kit's `useDraggable`). Click opens the WYSIWYG editor. "+ New Block" button at the bottom.

```typescript
// src/components/library/BlocksTab.tsx
import React from 'react';
import { useDraggable } from '@dnd-kit/core';
import { BlockTemplate } from '../../types';
import SvgBlock from '../svg/SvgBlock';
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

  const thumbScale = 60 / BLOCK.width;

  return (
    <div
      ref={setNodeRef}
      className={`library-block ${isDragging ? 'dragging' : ''}`}
      onClick={onClick}
      {...listeners}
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
```

**Step 2: Build LibraryPanel shell**

```typescript
// src/components/library/LibraryPanel.tsx
import React, { useState } from 'react';
import { BlockTemplate, Pilot, Curriculum } from '../../types';
import BlocksTab from './BlocksTab';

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
  onDragCurriculum?: (curriculumId: string) => void;
}

export default function LibraryPanel({
  blocks, pilots, curriculums, collapsed,
  onToggleCollapse, onClickBlock, onNewBlock, onAddPilot,
}: LibraryPanelProps) {
  const [tab, setTab] = useState<Tab>('blocks');

  if (collapsed) {
    return (
      <div className="library-panel collapsed">
        <button className="library-expand-btn" onClick={onToggleCollapse} aria-label="Expand library">
          ▶
        </button>
      </div>
    );
  }

  return (
    <div className="library-panel">
      <div className="library-header">
        <span className="library-title">Library</span>
        <button className="library-collapse-btn" onClick={onToggleCollapse} aria-label="Collapse library">◀</button>
      </div>
      <div className="library-body">
        {tab === 'blocks' && (
          <BlocksTab blocks={blocks} onClickBlock={onClickBlock} onNewBlock={onNewBlock} />
        )}
        {tab === 'pilots' && <PilotsTabPlaceholder />}
        {tab === 'curricula' && <CurriculaTabPlaceholder />}
      </div>
      <div className="library-tabs">
        <button className={`library-tab ${tab === 'blocks' ? 'active' : ''}`} onClick={() => setTab('blocks')}>Blocks</button>
        <button className={`library-tab ${tab === 'pilots' ? 'active' : ''}`} onClick={() => setTab('pilots')}>Pilots</button>
        <button className={`library-tab ${tab === 'curricula' ? 'active' : ''}`} onClick={() => setTab('curricula')}>Curricula</button>
      </div>
    </div>
  );
}

function PilotsTabPlaceholder() {
  return <div className="library-tab-content"><p className="library-placeholder">Pilots tab — coming in Task 9</p></div>;
}

function CurriculaTabPlaceholder() {
  return <div className="library-tab-content"><p className="library-placeholder">Curricula tab — coming in Task 10</p></div>;
}
```

**Step 3: Add CSS for the library panel**

Add to `src/App.css`:

```css
.library-panel {
  width: 200px;
  display: flex;
  flex-direction: column;
  background: #f1f3f5;
  border-right: 1px solid #e0e3e8;
  flex-shrink: 0;
  height: 100%;
}

.library-panel.collapsed {
  width: 36px;
  align-items: center;
  padding-top: 12px;
}

.library-expand-btn, .library-collapse-btn {
  background: none;
  border: none;
  cursor: pointer;
  color: #666;
  font-size: 12px;
  padding: 4px;
}

.library-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 12px 8px;
}

.library-title {
  font-size: 13px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: #666;
}

.library-body {
  flex: 1;
  overflow-y: auto;
  padding: 0 8px;
}

.library-tabs {
  display: flex;
  border-top: 1px solid #e0e3e8;
}

.library-tab {
  flex: 1;
  padding: 8px 0;
  background: none;
  border: none;
  font-size: 11px;
  font-weight: 500;
  color: #888;
  cursor: pointer;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.library-tab.active {
  color: var(--accent);
  box-shadow: inset 0 2px 0 var(--accent);
}

.library-tab:hover {
  background: rgba(0,0,0,0.03);
}

.library-tab-content {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 4px 0;
}

.library-block-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 8px;
}

.library-block {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 6px;
  border: 1px solid #e0e3e8;
  border-radius: var(--radius-sm);
  background: #fff;
  cursor: grab;
  transition: box-shadow 0.15s;
}

.library-block:hover {
  box-shadow: 0 2px 8px rgba(0,0,0,0.1);
}

.library-block.dragging {
  opacity: 0.5;
}

.library-block-label {
  font-size: 11px;
  font-weight: 500;
  color: #555;
}

.library-add-btn {
  width: 100%;
  padding: 8px;
  background: none;
  border: 1px dashed #ccc;
  border-radius: var(--radius-sm);
  color: var(--accent);
  font-size: 13px;
  cursor: pointer;
}

.library-add-btn:hover {
  background: rgba(13, 148, 136, 0.05);
  border-color: var(--accent);
}

.library-placeholder {
  font-size: 12px;
  color: #999;
  text-align: center;
  padding: 20px 0;
}
```

**Step 4: Commit**

```bash
git add src/components/library/LibraryPanel.tsx src/components/library/BlocksTab.tsx src/App.css
git commit -m "feat: add LibraryPanel with draggable BlocksTab"
```

---

## Task 9: Library Panel — Pilots Tab

Build the Pilots tab with inline add form and draggable pilot items.

**Files:**
- Create: `src/components/library/PilotsTab.tsx`
- Modify: `src/components/library/LibraryPanel.tsx`

**Step 1: Build PilotsTab**

```typescript
// src/components/library/PilotsTab.tsx
import React, { useState } from 'react';
import { useDraggable } from '@dnd-kit/core';
import { Pilot } from '../../types';

interface PilotsTabProps {
  pilots: Pilot[];
  onAddPilot: (name: string, airframe: string) => void;
  onDeletePilot: (id: string) => void;
}

function DraggablePilot({ pilot }: { pilot: Pilot }) {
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
}

export default function PilotsTab({ pilots, onAddPilot, onDeletePilot }: PilotsTabProps) {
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
```

**Step 2: Wire PilotsTab into LibraryPanel**

Replace `PilotsTabPlaceholder` import with real `PilotsTab` component. Pass `pilots`, `onAddPilot`, `onDeletePilot` props through.

**Step 3: Add CSS**

```css
.library-pilot-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.library-pilot {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 6px 8px;
  border: 1px solid #e0e3e8;
  border-radius: var(--radius-sm);
  background: #fff;
  cursor: grab;
  font-size: 13px;
}

.library-pilot:hover {
  box-shadow: 0 2px 8px rgba(0,0,0,0.1);
}

.library-pilot.dragging {
  opacity: 0.5;
}

.library-pilot-name {
  font-weight: 500;
  color: #333;
}

.library-pilot-airframe {
  font-size: 11px;
  color: #888;
}

.library-pilot-form {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-top: 4px;
}

.library-input {
  padding: 6px 8px;
  border: 1px solid #ddd;
  border-radius: var(--radius-sm);
  font-size: 13px;
  outline: none;
}

.library-input:focus {
  border-color: var(--accent);
}
```

**Step 4: Commit**

```bash
git add src/components/library/PilotsTab.tsx src/components/library/LibraryPanel.tsx src/App.css
git commit -m "feat: add PilotsTab with draggable pilot items and inline add form"
```

---

## Task 10: Library Panel — Curricula Tab

Build the Curricula tab showing saved curricula (draggable) with shorthand display.

**Files:**
- Create: `src/components/library/CurriculaTab.tsx`
- Modify: `src/components/library/LibraryPanel.tsx`

**Step 1: Build CurriculaTab**

```typescript
// src/components/library/CurriculaTab.tsx
import React from 'react';
import { useDraggable } from '@dnd-kit/core';
import { Curriculum, BlockTemplate } from '../../types';

interface CurriculaTabProps {
  curriculums: Curriculum[];
  blocks: BlockTemplate[];
  onDeleteCurriculum: (id: string) => void;
}

function DraggableCurriculum({ curriculum, blocks }: { curriculum: Curriculum; blocks: BlockTemplate[] }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `library-curriculum-${curriculum.id}`,
    data: { type: 'curriculum', curriculumId: curriculum.id },
  });

  const blockCount = curriculum.sections.reduce((sum, s) => sum + s.blockIds.length, 0);
  const blockMap = new Map(blocks.map(b => [b.id, b]));
  const shorthand = curriculum.sections
    .map(s => s.blockIds.map(id => blockMap.get(id)?.abbreviation ?? '?').join(' '))
    .join(' | ');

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
}

export default function CurriculaTab({ curriculums, blocks, onDeleteCurriculum }: CurriculaTabProps) {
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
```

**Step 2: Wire CurriculaTab into LibraryPanel**

Replace `CurriculaTabPlaceholder` with real component. Pass through `curriculums`, `blocks`, `onDeleteCurriculum`.

**Step 3: Add CSS**

```css
.library-curriculum-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.library-curriculum {
  padding: 8px;
  border: 1px solid #e0e3e8;
  border-radius: var(--radius-sm);
  background: #fff;
  cursor: grab;
}

.library-curriculum:hover {
  box-shadow: 0 2px 8px rgba(0,0,0,0.1);
}

.library-curriculum.dragging {
  opacity: 0.5;
}

.library-curriculum-name {
  font-size: 13px;
  font-weight: 500;
  color: #333;
}

.library-curriculum-meta {
  font-size: 11px;
  color: #888;
  margin-top: 2px;
}

.library-curriculum-shorthand {
  font-size: 10px;
  color: #aaa;
  font-family: var(--font-mono);
  margin-top: 4px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
```

**Step 4: Commit**

```bash
git add src/components/library/CurriculaTab.tsx src/components/library/LibraryPanel.tsx src/App.css
git commit -m "feat: add CurriculaTab with draggable curricula and shorthand preview"
```

---

## Task 11: Tracker Canvas — Core Layout and Drop Zones

Build the main canvas component that renders tracker rows with drop zones for blocks and pilots.

**Files:**
- Create: `src/components/canvas/TrackerCanvas.tsx`
- Create: `src/components/canvas/CanvasRow.tsx`
- Modify: `src/App.css`

**Step 1: Build CanvasRow**

Each row shows: resizable info column (pilot name, airframe) + blocks in sections + shorthand input toggle.

```typescript
// src/components/canvas/CanvasRow.tsx
import React, { useState } from 'react';
import { useDroppable } from '@dnd-kit/core';
import { SortableContext, horizontalListSortingStrategy, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { TrackerRow, BlockTemplate, Curriculum } from '../../types';
import SvgBlock from '../svg/SvgBlock';
import { BLOCK } from '../svg/constants';

interface CanvasRowProps {
  row: TrackerRow;
  rowIndex: number;
  blocks: BlockTemplate[];
  curriculum?: Curriculum;
  infoColumnWidth: number;
  onUpdateRow: (index: number, row: TrackerRow) => void;
  onClickBlock: (templateId: string) => void;
  onRemoveBlock: (rowIndex: number, blockIndex: number) => void;
  onShorthandSubmit: (rowIndex: number, shorthand: string) => void;
}

function SortableBlock({ block, templateId, index, onClick }: {
  block: BlockTemplate; templateId: string; index: number; onClick: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: `row-block-${templateId}-${index}`,
  });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
  };

  return (
    <div ref={setNodeRef} style={style} className="canvas-block" onClick={onClick} {...attributes} {...listeners}>
      <svg width={BLOCK.width} height={BLOCK.height} viewBox={`0 0 ${BLOCK.width} ${BLOCK.height}`}>
        <SvgBlock template={block} x={0} y={0} />
      </svg>
    </div>
  );
}

export default function CanvasRow(props: CanvasRowProps) {
  const { row, rowIndex, blocks, infoColumnWidth, onUpdateRow, onClickBlock, onRemoveBlock, onShorthandSubmit } = props;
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

  return (
    <div ref={setNodeRef} className={`canvas-row ${isOver ? 'drop-target' : ''}`}>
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
            <SortableBlock
              key={`${inst.templateId}-${i}`}
              block={template}
              templateId={inst.templateId}
              index={i}
              onClick={() => onClickBlock(inst.templateId)}
            />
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
```

**Step 2: Build TrackerCanvas**

```typescript
// src/components/canvas/TrackerCanvas.tsx
import React, { useState } from 'react';
import { useDroppable } from '@dnd-kit/core';
import { TrackerRow, BlockTemplate, Curriculum } from '../../types';
import CanvasRow from './CanvasRow';

interface TrackerCanvasProps {
  rows: TrackerRow[];
  blocks: BlockTemplate[];
  curriculums: Curriculum[];
  infoColumnWidth: number;
  onUpdateRow: (index: number, row: TrackerRow) => void;
  onAddRow: () => void;
  onClickBlock: (templateId: string) => void;
  onRemoveBlock: (rowIndex: number, blockIndex: number) => void;
  onShorthandSubmit: (rowIndex: number, shorthand: string) => void;
  onInfoColumnResize: (width: number) => void;
  onGlobalShorthand: (shorthand: string) => void;
}

export default function TrackerCanvas(props: TrackerCanvasProps) {
  const {
    rows, blocks, curriculums, infoColumnWidth,
    onUpdateRow, onAddRow, onClickBlock, onRemoveBlock,
    onShorthandSubmit, onInfoColumnResize, onGlobalShorthand,
  } = props;
  const [globalInput, setGlobalInput] = useState('');
  const [resizing, setResizing] = useState(false);

  const { setNodeRef: addRowRef, isOver: isOverAddRow } = useDroppable({
    id: 'canvas-add-row',
    data: { type: 'add-row' },
  });

  function handleMouseDown(e: React.MouseEvent) {
    e.preventDefault();
    setResizing(true);
    const startX = e.clientX;
    const startWidth = infoColumnWidth;

    function onMove(ev: MouseEvent) {
      const delta = ev.clientX - startX;
      onInfoColumnResize(Math.max(80, startWidth + delta));
    }

    function onUp() {
      setResizing(false);
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
    }

    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
  }

  function handleGlobalKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Enter' && globalInput.trim()) {
      onGlobalShorthand(globalInput.trim());
      setGlobalInput('');
    }
  }

  const curriculumMap = new Map(curriculums.map(c => [c.id, c]));

  return (
    <div className="tracker-canvas">
      <div className="canvas-global-bar">
        <input
          className="canvas-global-input"
          value={globalInput}
          onChange={e => setGlobalInput(e.target.value)}
          onKeyDown={handleGlobalKeyDown}
          placeholder="Alice, PC-12: I-1 I-2 I-3 | CK | AO  (global shorthand)"
        />
      </div>
      <div className="canvas-grid">
        <div className="canvas-resize-handle" style={{ left: infoColumnWidth }} onMouseDown={handleMouseDown} />
        {rows.length === 0 ? (
          <div className="canvas-empty">
            <p>Drag blocks or pilots here to start building</p>
            <p>Or use the shorthand bar above</p>
          </div>
        ) : (
          rows.map((row, i) => (
            <CanvasRow
              key={i}
              row={row}
              rowIndex={i}
              blocks={blocks}
              curriculum={curriculumMap.get(row.curriculumId)}
              infoColumnWidth={infoColumnWidth}
              onUpdateRow={onUpdateRow}
              onClickBlock={onClickBlock}
              onRemoveBlock={onRemoveBlock}
              onShorthandSubmit={onShorthandSubmit}
            />
          ))
        )}
        <div ref={addRowRef} className={`canvas-add-row ${isOverAddRow ? 'drop-target' : ''}`}>
          <button className="canvas-add-row-btn" onClick={onAddRow}>+ Add Pilot Row</button>
        </div>
      </div>
    </div>
  );
}
```

**Step 3: Add CSS for the canvas**

```css
.tracker-canvas {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: auto;
  background: #fff;
  position: relative;
}

.canvas-global-bar {
  padding: 8px 16px;
  border-bottom: 1px solid #e0e3e8;
  background: #fafbfc;
}

.canvas-global-input {
  width: 100%;
  padding: 8px 12px;
  border: 1px solid #ddd;
  border-radius: var(--radius-sm);
  font-family: var(--font-mono);
  font-size: 13px;
  outline: none;
}

.canvas-global-input:focus {
  border-color: var(--accent);
  box-shadow: 0 0 0 2px rgba(13,148,136,0.15);
}

.canvas-grid {
  flex: 1;
  padding: 16px;
  position: relative;
}

.canvas-resize-handle {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 4px;
  cursor: col-resize;
  background: transparent;
  z-index: 10;
}

.canvas-resize-handle:hover,
.canvas-resize-handle:active {
  background: var(--accent);
  opacity: 0.4;
}

.canvas-row {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  border: 1px solid #e8eaed;
  border-radius: var(--radius-sm);
  margin-bottom: 4px;
  background: #fff;
  transition: border-color 0.15s;
}

.canvas-row.drop-target {
  border-color: var(--accent);
  background: rgba(13,148,136,0.03);
}

.canvas-row-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 6px 8px;
  border-right: 1px solid #e8eaed;
  flex-shrink: 0;
}

.canvas-pilot-name {
  border: none;
  font-size: 13px;
  font-weight: 500;
  padding: 2px 0;
  outline: none;
  background: transparent;
}

.canvas-pilot-airframe {
  border: none;
  font-size: 11px;
  color: #888;
  padding: 2px 0;
  outline: none;
  background: transparent;
}

.canvas-row-blocks {
  display: flex;
  align-items: center;
  gap: 2px;
  padding: 4px;
  flex: 1;
  overflow-x: auto;
  min-height: 60px;
}

.canvas-block {
  cursor: pointer;
  border-radius: 2px;
  transition: box-shadow 0.15s;
  flex-shrink: 0;
}

.canvas-block:hover {
  box-shadow: 0 0 0 2px var(--accent);
}

.canvas-block.missing {
  width: 60px;
  height: 60px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 2px dashed #ccc;
  color: #ccc;
  font-size: 18px;
}

.canvas-shorthand-toggle {
  background: none;
  border: 1px dashed #ccc;
  border-radius: var(--radius-sm);
  color: #aaa;
  font-family: var(--font-mono);
  font-size: 12px;
  padding: 4px 8px;
  cursor: pointer;
  flex-shrink: 0;
}

.canvas-shorthand-toggle:hover {
  border-color: var(--accent);
  color: var(--accent);
}

.canvas-shorthand-bar {
  width: 100%;
  padding: 4px 8px 8px;
}

.canvas-shorthand-input {
  width: 100%;
  padding: 6px 10px;
  border: 1px solid var(--accent);
  border-radius: var(--radius-sm);
  font-family: var(--font-mono);
  font-size: 13px;
  outline: none;
  box-shadow: 0 0 0 2px rgba(13,148,136,0.15);
}

.canvas-add-row {
  padding: 8px;
}

.canvas-add-row.drop-target {
  background: rgba(13,148,136,0.05);
  border-radius: var(--radius-sm);
}

.canvas-add-row-btn {
  width: 100%;
  padding: 10px;
  background: none;
  border: 1px dashed #ccc;
  border-radius: var(--radius-sm);
  color: #888;
  font-size: 14px;
  cursor: pointer;
}

.canvas-add-row-btn:hover {
  border-color: var(--accent);
  color: var(--accent);
  background: rgba(13,148,136,0.03);
}

.canvas-empty {
  text-align: center;
  padding: 80px 20px;
  color: #aaa;
}

.canvas-empty p {
  margin: 4px 0;
  font-size: 14px;
}
```

**Step 4: Commit**

```bash
git add src/components/canvas/TrackerCanvas.tsx src/components/canvas/CanvasRow.tsx src/App.css
git commit -m "feat: add TrackerCanvas and CanvasRow with drop zones and shorthand input"
```

---

## Task 12: WYSIWYG Block Editor Modal

Build the click-to-edit overlay for block templates.

**Files:**
- Create: `src/components/editor/BlockEditor.tsx`
- Modify: `src/App.css`

**Step 1: Build the BlockEditor overlay**

The editor renders a large SVG block (~3x) with clickable overlay regions for each editable element. Changes update the template in real-time.

```typescript
// src/components/editor/BlockEditor.tsx
import React, { useState } from 'react';
import { BlockTemplate, CornerField, FieldStyle } from '../../types';
import SvgBlock from '../svg/SvgBlock';
import { BLOCK } from '../svg/constants';

interface BlockEditorProps {
  template: BlockTemplate;
  onSave: (updated: BlockTemplate) => void;
  onClose: () => void;
}

export default function BlockEditor({ template: initial, onSave, onClose }: BlockEditorProps) {
  const [block, setBlock] = useState<BlockTemplate>({ ...initial });
  const scale = 3;
  const svgW = BLOCK.width * scale;
  const svgH = BLOCK.height * scale;

  function update(partial: Partial<BlockTemplate>) {
    const updated = { ...block, ...partial };
    setBlock(updated);
    onSave(updated);
  }

  function updateCornerField(index: number, partial: Partial<CornerField>) {
    const fields = block.cornerFields.map((f, i) => i === index ? { ...f, ...partial } : f);
    update({ cornerFields: fields });
  }

  function cycleFieldStyle(current: FieldStyle): FieldStyle {
    const cycle: FieldStyle[] = ['box', 'underline', 'none'];
    return cycle[(cycle.indexOf(current) + 1) % cycle.length];
  }

  function cycleBorderStyle() {
    const cycle = ['solid', 'dashed', 'bold', 'double'] as const;
    const idx = cycle.indexOf(block.borderStyle);
    update({ borderStyle: cycle[(idx + 1) % cycle.length] });
  }

  return (
    <div className="block-editor-overlay" onClick={onClose}>
      <div className="block-editor-modal" onClick={e => e.stopPropagation()}>
        <div className="block-editor-banner">
          Editing template — changes apply to all instances of "{block.abbreviation}"
        </div>

        <div className="block-editor-preview">
          <svg width={svgW} height={svgH} viewBox={`0 0 ${BLOCK.width} ${BLOCK.height}`}>
            <SvgBlock template={block} x={0} y={0} />
          </svg>
        </div>

        <div className="block-editor-controls">
          <div className="editor-section">
            <label>Name</label>
            <input value={block.name} onChange={e => update({ name: e.target.value })} />
          </div>

          <div className="editor-section">
            <label>Abbreviation (shorthand)</label>
            <input value={block.abbreviation} onChange={e => update({ abbreviation: e.target.value })} />
          </div>

          <div className="editor-row">
            <div className="editor-section">
              <label>Border</label>
              <button className="editor-cycle-btn" onClick={cycleBorderStyle}>
                {block.borderStyle} ↻
              </button>
            </div>
            <div className="editor-section">
              <label>Width</label>
              <input type="number" value={block.borderWidth} min={1} max={6}
                onChange={e => update({ borderWidth: Number(e.target.value) })} />
            </div>
          </div>

          <div className="editor-toggles">
            <label><input type="checkbox" checked={block.showCornerFields}
              onChange={e => update({ showCornerFields: e.target.checked })} /> Corner Fields</label>
            <label><input type="checkbox" checked={block.showCheckboxes}
              onChange={e => update({ showCheckboxes: e.target.checked })} /> Checkboxes</label>
            <label><input type="checkbox" checked={block.showBottomField}
              onChange={e => update({ showBottomField: e.target.checked })} /> Bottom Field</label>
            <label><input type="checkbox" checked={block.showAbbreviation}
              onChange={e => update({ showAbbreviation: e.target.checked })} /> Abbreviation</label>
          </div>

          {block.showCornerFields && (
            <div className="editor-section">
              <label>Corner Labels</label>
              <div className="editor-corner-grid">
                {block.cornerFields.map((cf, i) => (
                  <div key={cf.position} className="editor-corner-item">
                    <input value={cf.label} onChange={e => updateCornerField(i, { label: e.target.value })}
                      placeholder={cf.position} />
                    <button className="editor-cycle-btn small" onClick={() => updateCornerField(i, { fieldStyle: cycleFieldStyle(cf.fieldStyle) })}>
                      {cf.fieldStyle}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {block.showCheckboxes && (
            <div className="editor-section">
              <label>Checkboxes</label>
              {block.checkboxes.map((cb, i) => (
                <div key={i} className="editor-checkbox-row">
                  <input value={cb}
                    onChange={e => {
                      const cbs = [...block.checkboxes];
                      cbs[i] = e.target.value;
                      update({ checkboxes: cbs });
                    }}
                  />
                  <button className="editor-remove-btn" onClick={() => update({ checkboxes: block.checkboxes.filter((_, j) => j !== i) })}>×</button>
                </div>
              ))}
              <button className="library-add-btn" onClick={() => update({ checkboxes: [...block.checkboxes, 'New'] })}>+ Checkbox</button>
            </div>
          )}

          {block.showBottomField && (
            <div className="editor-section">
              <label>Bottom Field</label>
              <input value={block.bottomField.label}
                onChange={e => update({ bottomField: { ...block.bottomField, label: e.target.value } })} />
              <button className="editor-cycle-btn" onClick={() => update({ bottomField: { ...block.bottomField, fieldStyle: cycleFieldStyle(block.bottomField.fieldStyle) } })}>
                {block.bottomField.fieldStyle} ↻
              </button>
            </div>
          )}
        </div>

        <button className="block-editor-close" onClick={onClose}>✕</button>
      </div>
    </div>
  );
}
```

**Step 2: Add CSS for the block editor**

```css
.block-editor-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0,0,0,0.4);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 200;
}

.block-editor-modal {
  background: #fff;
  border-radius: var(--radius-lg);
  box-shadow: 0 20px 60px rgba(0,0,0,0.3);
  max-width: 500px;
  width: 90vw;
  max-height: 85vh;
  overflow-y: auto;
  position: relative;
}

.block-editor-banner {
  padding: 10px 16px;
  background: #fef3c7;
  color: #92400e;
  font-size: 12px;
  font-weight: 500;
  border-radius: var(--radius-lg) var(--radius-lg) 0 0;
}

.block-editor-preview {
  display: flex;
  justify-content: center;
  padding: 24px;
  background: #fafbfc;
  border-bottom: 1px solid #e0e3e8;
}

.block-editor-controls {
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.editor-section {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.editor-section label {
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
  color: #888;
  letter-spacing: 0.04em;
}

.editor-section input {
  padding: 6px 8px;
  border: 1px solid #ddd;
  border-radius: var(--radius-sm);
  font-size: 14px;
  outline: none;
}

.editor-section input:focus {
  border-color: var(--accent);
}

.editor-row {
  display: flex;
  gap: 12px;
}

.editor-row .editor-section {
  flex: 1;
}

.editor-toggles {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.editor-toggles label {
  font-size: 13px;
  color: #555;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 4px;
}

.editor-cycle-btn {
  padding: 4px 10px;
  border: 1px solid #ddd;
  border-radius: var(--radius-sm);
  background: #fafbfc;
  cursor: pointer;
  font-size: 13px;
  color: #555;
}

.editor-cycle-btn:hover {
  border-color: var(--accent);
  color: var(--accent);
}

.editor-cycle-btn.small {
  padding: 2px 6px;
  font-size: 11px;
}

.editor-corner-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
}

.editor-corner-item {
  display: flex;
  gap: 4px;
}

.editor-corner-item input {
  flex: 1;
  min-width: 0;
  padding: 4px 6px;
  border: 1px solid #ddd;
  border-radius: var(--radius-sm);
  font-size: 13px;
}

.editor-checkbox-row {
  display: flex;
  gap: 4px;
  align-items: center;
}

.editor-checkbox-row input {
  flex: 1;
  padding: 4px 6px;
  border: 1px solid #ddd;
  border-radius: var(--radius-sm);
  font-size: 13px;
}

.editor-remove-btn {
  background: none;
  border: none;
  color: #ccc;
  font-size: 18px;
  cursor: pointer;
  padding: 0 4px;
}

.editor-remove-btn:hover {
  color: var(--danger);
}

.block-editor-close {
  position: absolute;
  top: 8px;
  right: 8px;
  background: none;
  border: none;
  font-size: 18px;
  color: #999;
  cursor: pointer;
  padding: 4px 8px;
  border-radius: var(--radius-sm);
}

.block-editor-close:hover {
  background: rgba(0,0,0,0.05);
  color: #333;
}
```

**Step 3: Commit**

```bash
git add src/components/editor/BlockEditor.tsx src/App.css
git commit -m "feat: add WYSIWYG BlockEditor modal with visibility toggles"
```

---

## Task 13: Main App Orchestrator — Wire Everything Together

Replace the current multi-page app with the tracker-centric workspace. This is the integration task.

**Files:**
- Rewrite: `src/App.tsx`
- Rewrite: `src/components/layout/AppShell.tsx`
- Delete: `src/components/layout/Sidebar.tsx` (replaced by TopBar + HamburgerMenu)
- Delete: `src/pages/BlockEditorPage.tsx`
- Delete: `src/pages/CurriculumBuilderPage.tsx`
- Delete: `src/pages/PilotRosterPage.tsx`
- Delete: `src/pages/GenerateTrackerPage.tsx`
- Delete: `src/pages/TrackerViewPage.tsx`
- Modify: `src/App.css` (update print styles, remove old page styles)

**Step 1: Rewrite AppShell as the workspace container**

AppShell becomes the single workspace layout: TopBar + LibraryPanel + TrackerCanvas.

```typescript
// src/components/layout/AppShell.tsx
import React, { useState, useEffect, useCallback } from 'react';
import { DndContext, DragEndEvent, DragOverlay, closestCenter, pointerWithin } from '@dnd-kit/core';
import { v4 as uuid } from 'uuid';
import { BlockTemplate, Curriculum, Pilot, Tracker, TrackerRow, BlockInstance } from '../../types';
import * as store from '../../store/store';
import { parseShorthand, parseRowShorthand } from '../../utils/shorthand';
import TopBar from './TopBar';
import HamburgerMenu from './HamburgerMenu';
import LibraryPanel from '../library/LibraryPanel';
import TrackerCanvas from '../canvas/TrackerCanvas';
import BlockEditor from '../editor/BlockEditor';

function buildBlockInstance(template: BlockTemplate): BlockInstance {
  return {
    templateId: template.id,
    cornerValues: Object.fromEntries(template.cornerFields.map(f => [f.position, ''])),
    checkboxValues: Object.fromEntries(template.checkboxes.map(cb => [cb, false])),
    bottomFieldValue: '',
  };
}

export default function AppShell() {
  const [blocks, setBlocks] = useState<BlockTemplate[]>([]);
  const [pilots, setPilots] = useState<Pilot[]>([]);
  const [curriculums, setCurriculums] = useState<Curriculum[]>([]);
  const [trackers, setTrackers] = useState<Tracker[]>([]);
  const [currentTrackerId, setCurrentTrackerId] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [libraryCollapsed, setLibraryCollapsed] = useState(false);
  const [editingBlockId, setEditingBlockId] = useState<string | null>(null);

  // Load all data on mount
  useEffect(() => {
    const b = store.getBlocks();
    setBlocks(b.length ? b : store.getBlocks()); // defaults handled by store
    setPilots(store.getPilots());
    setCurriculums(store.getCurriculums());
    const t = store.getTrackers();
    setTrackers(t);
    if (t.length > 0) setCurrentTrackerId(t[t.length - 1].id);
  }, []);

  const reload = useCallback(() => {
    setBlocks(store.getBlocks());
    setPilots(store.getPilots());
    setCurriculums(store.getCurriculums());
    setTrackers(store.getTrackers());
  }, []);

  const currentTracker = trackers.find(t => t.id === currentTrackerId) ?? null;

  // --- Tracker CRUD ---
  function saveCurrentTracker(updated: Tracker) {
    store.saveTracker(updated);
    setTrackers(prev => prev.map(t => t.id === updated.id ? updated : t));
  }

  function createNewTracker() {
    const tracker: Tracker = {
      id: uuid(),
      name: `Tracker ${new Date().toLocaleDateString()}`,
      createdDate: new Date().toISOString(),
      infoColumnConfig: { width: 120, labels: [] },
      rows: [],
    };
    store.saveTracker(tracker);
    setTrackers(prev => [...prev, tracker]);
    setCurrentTrackerId(tracker.id);
    setMenuOpen(false);
  }

  function deleteTracker(id: string) {
    if (!confirm('Delete this tracker?')) return;
    store.deleteTracker(id);
    setTrackers(prev => prev.filter(t => t.id !== id));
    if (currentTrackerId === id) {
      const remaining = trackers.filter(t => t.id !== id);
      setCurrentTrackerId(remaining.length > 0 ? remaining[remaining.length - 1].id : null);
    }
  }

  // --- Row operations ---
  function updateRow(index: number, row: TrackerRow) {
    if (!currentTracker) return;
    const rows = [...currentTracker.rows];
    rows[index] = row;
    saveCurrentTracker({ ...currentTracker, rows });
  }

  function addEmptyRow() {
    if (!currentTracker) {
      createNewTracker();
      return;
    }
    const newRow: TrackerRow = {
      pilotName: '',
      airframe: '',
      curriculumId: '',
      blocks: [],
    };
    saveCurrentTracker({ ...currentTracker, rows: [...currentTracker.rows, newRow] });
  }

  function removeBlock(rowIndex: number, blockIndex: number) {
    if (!currentTracker) return;
    const rows = [...currentTracker.rows];
    rows[rowIndex] = {
      ...rows[rowIndex],
      blocks: rows[rowIndex].blocks.filter((_, i) => i !== blockIndex),
    };
    saveCurrentTracker({ ...currentTracker, rows });
  }

  // --- Shorthand ---
  function handleRowShorthand(rowIndex: number, shorthand: string) {
    if (!currentTracker) return;
    const result = parseShorthand(shorthand, blocks);
    if (result.unrecognized.length > 0) {
      alert(`Unrecognized abbreviations: ${result.unrecognized.join(', ')}`);
    }
    const newBlocks: BlockInstance[] = result.sections.flatMap(s =>
      s.blockIds.map(id => {
        const tmpl = blocks.find(b => b.id === id)!;
        return buildBlockInstance(tmpl);
      })
    );
    const rows = [...currentTracker.rows];
    rows[rowIndex] = { ...rows[rowIndex], blocks: [...rows[rowIndex].blocks, ...newBlocks] };
    saveCurrentTracker({ ...currentTracker, rows });
  }

  function handleGlobalShorthand(shorthand: string) {
    const result = parseRowShorthand(shorthand, blocks);
    if (result.unrecognized.length > 0) {
      alert(`Unrecognized abbreviations: ${result.unrecognized.join(', ')}`);
    }
    const newBlocks: BlockInstance[] = result.sections.flatMap(s =>
      s.blockIds.map(id => {
        const tmpl = blocks.find(b => b.id === id)!;
        return buildBlockInstance(tmpl);
      })
    );
    const newRow: TrackerRow = {
      pilotName: result.pilotName,
      airframe: result.airframe,
      curriculumId: '',
      blocks: newBlocks,
    };
    if (!currentTracker) {
      createNewTracker();
      // The tracker was just created — we need to add the row to the newly created tracker
      // This will be handled by the next render cycle
      return;
    }
    saveCurrentTracker({ ...currentTracker, rows: [...currentTracker.rows, newRow] });
  }

  // --- Block template editing ---
  function handleSaveBlock(updated: BlockTemplate) {
    store.saveBlock(updated);
    setBlocks(store.getBlocks());
    // Propagation is automatic — templates are live-referenced
  }

  function handleNewBlock() {
    const newBlock: BlockTemplate = {
      id: uuid(),
      name: 'New Block',
      abbreviation: 'NEW',
      borderStyle: 'solid',
      borderWidth: 2,
      cornerFields: [],
      checkboxes: [],
      bottomField: { label: '', fieldStyle: 'none' },
      showCornerFields: true,
      showCheckboxes: true,
      showBottomField: true,
      showAbbreviation: true,
    };
    store.saveBlock(newBlock);
    setBlocks(store.getBlocks());
    setEditingBlockId(newBlock.id);
  }

  // --- Pilot operations ---
  function handleAddPilot(name: string, airframe: string) {
    const pilot: Pilot = { id: uuid(), name, airframe };
    store.savePilot(pilot);
    setPilots(store.getPilots());
  }

  function handleDeletePilot(id: string) {
    store.deletePilot(id);
    setPilots(store.getPilots());
  }

  // --- Drag & drop ---
  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || !currentTracker) return;

    const activeData = active.data.current;
    const overData = over.data.current;

    // Block dropped on a row
    if (activeData?.type === 'block' && overData?.type === 'row') {
      const template = blocks.find(b => b.id === activeData.blockId);
      if (!template) return;
      const rowIndex = overData.rowIndex as number;
      const rows = [...currentTracker.rows];
      rows[rowIndex] = {
        ...rows[rowIndex],
        blocks: [...rows[rowIndex].blocks, buildBlockInstance(template)],
      };
      saveCurrentTracker({ ...currentTracker, rows });
    }

    // Pilot dropped on canvas (add-row zone)
    if (activeData?.type === 'pilot' && (overData?.type === 'add-row' || overData?.type === 'row')) {
      const newRow: TrackerRow = {
        pilotId: activeData.pilotId,
        pilotName: activeData.pilotName,
        airframe: activeData.airframe,
        curriculumId: '',
        blocks: [],
      };
      saveCurrentTracker({ ...currentTracker, rows: [...currentTracker.rows, newRow] });
    }

    // Curriculum dropped on a row
    if (activeData?.type === 'curriculum' && overData?.type === 'row') {
      const curriculum = curriculums.find(c => c.id === activeData.curriculumId);
      if (!curriculum) return;
      const rowIndex = overData.rowIndex as number;
      const existingRow = currentTracker.rows[rowIndex];
      if (existingRow.blocks.length > 0 && !confirm('Replace existing blocks on this row?')) return;
      const newBlocks: BlockInstance[] = curriculum.sections.flatMap(s =>
        s.blockIds.map(id => {
          const tmpl = blocks.find(b => b.id === id);
          if (!tmpl) return null;
          return buildBlockInstance(tmpl);
        }).filter(Boolean) as BlockInstance[]
      );
      const rows = [...currentTracker.rows];
      rows[rowIndex] = { ...rows[rowIndex], curriculumId: curriculum.id, blocks: newBlocks };
      saveCurrentTracker({ ...currentTracker, rows });
    }
  }

  // --- Import/Export ---
  function handleExport() {
    const data = store.exportAll();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'training-tracker-backup.json';
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleImport() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.onchange = (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const data = JSON.parse(reader.result as string);
          store.importAll(data);
          reload();
          alert('Data imported successfully.');
        } catch {
          alert('Failed to import data.');
        }
      };
      reader.readAsText(file);
    };
    input.click();
  }

  // --- Render ---
  const editingBlock = editingBlockId ? blocks.find(b => b.id === editingBlockId) : null;

  return (
    <DndContext collisionDetection={pointerWithin} onDragEnd={handleDragEnd}>
      <div className="workspace">
        <TopBar
          trackerName={currentTracker?.name ?? 'No Tracker'}
          onRenameTracker={name => currentTracker && saveCurrentTracker({ ...currentTracker, name })}
          onPrint={() => window.print()}
          onMenuToggle={() => setMenuOpen(!menuOpen)}
        />
        <div className="workspace-body">
          <LibraryPanel
            blocks={blocks}
            pilots={pilots}
            curriculums={curriculums}
            collapsed={libraryCollapsed}
            onToggleCollapse={() => setLibraryCollapsed(!libraryCollapsed)}
            onClickBlock={b => setEditingBlockId(b.id)}
            onNewBlock={handleNewBlock}
            onAddPilot={handleAddPilot}
            onDeletePilot={handleDeletePilot}
            onDeleteCurriculum={id => { store.deleteCurriculum(id); setCurriculums(store.getCurriculums()); }}
          />
          <TrackerCanvas
            rows={currentTracker?.rows ?? []}
            blocks={blocks}
            curriculums={curriculums}
            infoColumnWidth={currentTracker?.infoColumnConfig.width ?? 120}
            onUpdateRow={updateRow}
            onAddRow={addEmptyRow}
            onClickBlock={templateId => setEditingBlockId(templateId)}
            onRemoveBlock={removeBlock}
            onShorthandSubmit={handleRowShorthand}
            onInfoColumnResize={width => currentTracker && saveCurrentTracker({
              ...currentTracker,
              infoColumnConfig: { ...currentTracker.infoColumnConfig, width },
            })}
            onGlobalShorthand={handleGlobalShorthand}
          />
        </div>
      </div>
      <HamburgerMenu
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        trackers={trackers}
        currentTrackerId={currentTrackerId}
        onSelectTracker={id => { setCurrentTrackerId(id); setMenuOpen(false); }}
        onNewTracker={createNewTracker}
        onDeleteTracker={deleteTracker}
        onExport={handleExport}
        onImport={handleImport}
      />
      {editingBlock && (
        <BlockEditor
          template={editingBlock}
          onSave={handleSaveBlock}
          onClose={() => setEditingBlockId(null)}
        />
      )}
    </DndContext>
  );
}
```

**Step 2: Simplify App.tsx**

```typescript
// src/App.tsx
import './App.css';
import AppShell from './components/layout/AppShell';

export default function App() {
  return <AppShell />;
}
```

**Step 3: Update workspace CSS and remove old page styles**

Add to `src/App.css`:

```css
.workspace {
  display: flex;
  flex-direction: column;
  height: 100vh;
}

.workspace-body {
  display: flex;
  flex: 1;
  overflow: hidden;
}
```

Remove old CSS classes: `.app-shell`, `.app-main`, `.sidebar`, `.sidebar-*`, `.page-header`, `.page-split`, `.page-form`, `.page-preview`, `.block-grid`, `.block-card`, `.sortable-row`, `.sortable-block`, `.sortable-block-*`, `.roster-table`, `.block-palette`, `.palette-*`.

Update print media query:

```css
@media print {
  .top-bar,
  .library-panel,
  .hamburger-menu,
  .menu-backdrop,
  .block-editor-overlay,
  .canvas-global-bar,
  .canvas-add-row,
  .canvas-shorthand-toggle,
  .canvas-shorthand-bar {
    display: none !important;
  }

  .workspace {
    height: auto;
  }

  .canvas-row-info input {
    border: none;
  }

  .tracker-canvas {
    overflow: visible;
  }
}
```

**Step 4: Delete old page files**

```bash
rm src/pages/BlockEditorPage.tsx
rm src/pages/CurriculumBuilderPage.tsx
rm src/pages/PilotRosterPage.tsx
rm src/pages/GenerateTrackerPage.tsx
rm src/pages/TrackerViewPage.tsx
rm src/pages/DataPage.tsx
rm src/components/layout/Sidebar.tsx
rm src/components/forms/BlockForm.tsx
rm src/components/forms/CurriculumForm.tsx
```

**Step 5: Commit**

```bash
git add -A
git commit -m "feat: replace multi-page app with tracker-centric workspace

Replaces 6 separate pages (Block Editor, Curriculum Builder, Pilot Roster,
Generate Tracker, View Tracker, Data) with a single canvas workspace.

- TopBar with editable tracker name and print button
- LibraryPanel with Blocks/Pilots/Curricula tabs
- TrackerCanvas with drag-and-drop rows and shorthand input
- HamburgerMenu for tracker management and data import/export
- WYSIWYG BlockEditor modal
- Live template propagation (no snapshot copies)"
```

---

## Task 14: Context Menu — Save Row as Curriculum

Add right-click context menu on canvas rows to save as a reusable curriculum.

**Files:**
- Create: `src/components/canvas/RowContextMenu.tsx`
- Modify: `src/components/canvas/CanvasRow.tsx`
- Modify: `src/components/layout/AppShell.tsx`
- Modify: `src/App.css`

**Step 1: Build RowContextMenu**

```typescript
// src/components/canvas/RowContextMenu.tsx
import React, { useState } from 'react';

interface RowContextMenuProps {
  x: number;
  y: number;
  onSaveAsCurriculum: (name: string) => void;
  onDeleteRow: () => void;
  onClose: () => void;
}

export default function RowContextMenu({ x, y, onSaveAsCurriculum, onDeleteRow, onClose }: RowContextMenuProps) {
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState('');

  if (naming) {
    return (
      <div className="context-menu" style={{ left: x, top: y }} onClick={e => e.stopPropagation()}>
        <input
          className="context-menu-input"
          value={name}
          onChange={e => setName(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter' && name.trim()) { onSaveAsCurriculum(name.trim()); onClose(); }
            if (e.key === 'Escape') onClose();
          }}
          placeholder="Curriculum name"
          autoFocus
        />
      </div>
    );
  }

  return (
    <>
      <div className="context-backdrop" onClick={onClose} />
      <div className="context-menu" style={{ left: x, top: y }}>
        <button className="context-menu-item" onClick={() => setNaming(true)}>Save as Curriculum</button>
        <button className="context-menu-item danger" onClick={() => { onDeleteRow(); onClose(); }}>Delete Row</button>
      </div>
    </>
  );
}
```

**Step 2: Add context menu trigger to CanvasRow**

Add `onContextMenu` handler to `.canvas-row` div that calls a new `onContextMenu` prop with `(rowIndex, x, y)`.

**Step 3: Handle context menu in AppShell**

Add state for `contextMenu: { rowIndex, x, y } | null`. On save-as-curriculum, create a `Curriculum` from the row's blocks and sections, save to store, reload curricula.

**Step 4: Add CSS**

```css
.context-backdrop {
  position: fixed;
  inset: 0;
  z-index: 150;
}

.context-menu {
  position: fixed;
  z-index: 151;
  background: #fff;
  border: 1px solid #e0e3e8;
  border-radius: var(--radius-md);
  box-shadow: 0 4px 16px rgba(0,0,0,0.15);
  min-width: 180px;
  padding: 4px;
}

.context-menu-item {
  display: block;
  width: 100%;
  padding: 8px 12px;
  background: none;
  border: none;
  text-align: left;
  font-size: 13px;
  cursor: pointer;
  border-radius: var(--radius-sm);
}

.context-menu-item:hover {
  background: #f1f3f5;
}

.context-menu-item.danger {
  color: var(--danger);
}

.context-menu-input {
  width: 100%;
  padding: 8px;
  border: none;
  font-size: 13px;
  outline: none;
}
```

**Step 5: Commit**

```bash
git add src/components/canvas/RowContextMenu.tsx src/components/canvas/CanvasRow.tsx src/components/layout/AppShell.tsx src/App.css
git commit -m "feat: add right-click context menu for saving rows as curricula"
```

---

## Task 15: Print Layout — SVG-Based Print Output

For print, render the tracker as proper SVG (using existing SvgTracker pipeline) instead of the interactive HTML canvas.

**Files:**
- Modify: `src/components/layout/AppShell.tsx`
- Modify: `src/App.css`

**Step 1: Add print-only SVG render**

In AppShell, add a hidden `<div className="print-only">` that renders the full `<SvgTracker>` using the current tracker data. This ensures print output uses the same clean SVG rendering as before.

```typescript
{currentTracker && (
  <div className="print-only">
    <SvgTracker
      tracker={currentTracker}
      blocks={blocks}
      curriculums={curriculums}
    />
  </div>
)}
```

**Step 2: Update print CSS**

```css
.print-only {
  display: none;
}

@media print {
  .workspace {
    display: none;
  }

  .print-only {
    display: block !important;
  }
}
```

**Step 3: Commit**

```bash
git add src/components/layout/AppShell.tsx src/App.css
git commit -m "feat: add SVG-based print output using existing SvgTracker pipeline"
```

---

## Task 16: Integration Testing — End-to-End Smoke Test

Verify the entire workflow works: create blocks, build rows, use shorthand, edit templates, print.

**Files:**
- Create: `src/__tests__/workspace.test.tsx`

**Step 1: Write integration tests**

```typescript
import { render, screen, fireEvent } from '@testing-library/react';
import App from '../App';

describe('Workspace Integration', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('renders the workspace with empty state', () => {
    render(<App />);
    expect(screen.getByText(/drag blocks or pilots/i)).toBeInTheDocument();
  });

  it('creates a new block from the library', () => {
    render(<App />);
    fireEvent.click(screen.getByText('+ New Block'));
    expect(screen.getByText(/editing template/i)).toBeInTheDocument();
  });

  it('adds a pilot row', () => {
    render(<App />);
    fireEvent.click(screen.getByText('+ Add Pilot Row'));
    expect(screen.getByPlaceholderText('Pilot name')).toBeInTheDocument();
  });
});
```

**Step 2: Run tests**

Run: `npx vitest run src/__tests__/workspace.test.tsx`
Expected: PASS

**Step 3: Commit**

```bash
git add src/__tests__/workspace.test.tsx
git commit -m "test: add workspace integration smoke tests"
```

---

## Task 17: Cleanup — Remove Unused Code and Update Exports

Final cleanup pass to remove any dead code, update barrel exports, and verify the build.

**Files:**
- Modify: `src/types/index.ts` (verify all types still exported)
- Delete: `src/pages/` directory (if not already deleted)
- Delete: `src/components/forms/` directory (if not already deleted)
- Modify: `package.json` (verify no unused dependencies)

**Step 1: Run the build**

```bash
npm run build
```

Expected: No errors. Fix any TypeScript or import issues.

**Step 2: Run all tests**

```bash
npx vitest run
```

Expected: All tests pass.

**Step 3: Final commit**

```bash
git add -A
git commit -m "chore: cleanup unused pages, forms, and dead code after UX redesign"
```

---

## Summary of Tasks

| # | Task | Type | Dependencies |
|---|---|---|---|
| 1 | Block visibility flags | Data model | — |
| 2 | Unique abbreviations | Data model | — |
| 3 | Shorthand parser | Utility | — |
| 4 | Row shorthand parser | Utility | 3 |
| 5 | SvgBlock visibility | Rendering | 1 |
| 6 | TopBar component | UI | — |
| 7 | HamburgerMenu component | UI | — |
| 8 | LibraryPanel + BlocksTab | UI | — |
| 9 | PilotsTab | UI | 8 |
| 10 | CurriculaTab | UI | 8 |
| 11 | TrackerCanvas + CanvasRow | UI | — |
| 12 | WYSIWYG BlockEditor | UI | — |
| 13 | AppShell integration | Integration | 1-12 |
| 14 | Context menu | UI | 13 |
| 15 | Print layout | UI | 13 |
| 16 | Integration tests | Testing | 13 |
| 17 | Cleanup | Maintenance | 13-16 |

**Parallelizable:** Tasks 1-3, 6-8, 11-12 can all be developed in parallel. Task 13 is the integration point that wires everything together.
