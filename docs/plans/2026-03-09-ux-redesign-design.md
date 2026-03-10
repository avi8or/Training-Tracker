# UX Redesign: Tracker-Centric Visual Builder

**Date:** 2026-03-09
**Status:** Approved

## Problem

The current app has 6 separate pages with a linear workflow (Block Editor → Curriculum Builder → Pilot Roster → Generate Tracker → View Tracker → Data). This requires excessive context-switching, dropdown-heavy forms, and a 3-step wizard just to generate a tracker. Users typically work with one tracker at a time and want a visual, drag-and-drop experience.

## Design Decisions

| Decision | Choice | Rationale |
|---|---|---|
| Template propagation | Structure propagates, instance data stays | Changing a block's border/labels updates everywhere; pilot grades/values are never touched |
| Pain points addressed | Both fewer steps AND better interactions | Consolidate pages AND replace dropdowns with drag-and-drop/WYSIWYG |
| Block editing frequency | Occasional | Editor should be accessible but not front-and-center |
| Tracker generation | Visual builder with drag-and-drop | Drag curricula and pilots onto a canvas |
| Active trackers | Usually one at a time | Make the tracker canvas the home view |
| Block editing style | WYSIWYG — click directly on SVG | No separate form panel |
| Primary output | Print | SVG export is nice-to-have |

## Architecture: Two-View App

### 1. Tracker Canvas (Home)

The tracker canvas is the main workspace — always visible.

```
┌─────────────────────────────────────────────────────┐
│ [☰ Menu]   Spring 2026 Tracker   [🖨 Print] [⚙]    │
├────────┬────────────────────────────────────────────┤
│        │                                            │
│ BLOCK  │         TRACKER CANVAS                     │
│ LIBRARY│                                            │
│        │  ┌─────┬───┬───┬───┬───┬───┬───┐          │
│ ┌───┐  │  │Alice│IQ │IQ │IQ │CK │AO │   │          │
│ │IQ │  │  ├─────┼───┼───┼───┼───┼───┼───┤          │
│ └───┘  │  │Bob  │IQ │IQ │IQ │CK │AO │   │          │
│ ┌───┐  │  ├─────┼───┼───┼───┼───┼───┼───┤          │
│ │RC │  │  │     │   │   │   │   │   │   │          │
│ └───┘  │  │  + Add Pilot Row                │          │
│ ┌───┐  │  └─────┴───┴───┴───┴───┴───┴───┘          │
│ │CK │  │                                            │
│ └───┘  │                                            │
│ ┌───┐  │                                            │
│ │AO │  │                                            │
│ └───┘  │                                            │
│        │                                            │
│[+ New] │                                            │
├────────┴────────────────────────────────────────────┤
│ Block Library │ Pilot Roster │ Saved Curricula       │
└─────────────────────────────────────────────────────┘
```

### 2. WYSIWYG Block Editor (Modal/Overlay)

Click any block on the canvas or in the library to open an overlay editor.

## Left Panel: Library

~200px wide, collapsible. Three tabs at bottom:

- **Blocks tab:** Grid of block SVG thumbnails with abbreviation labels. "+ New Block" button. Click to WYSIWYG edit, drag to add to canvas.
- **Pilots tab:** Simple list of pilot names + airframes. "+ Add Pilot" inline form. Drag onto canvas to create a new row.
- **Curricula tab:** List of saved curriculum names with block count. Drag onto a row to apply.

## Drag & Drop Interactions

### Adding blocks to a row
- Drag from library → drop onto a pilot row
- Drop position determines placement (visual indicator shows where block lands)
- Dropping between sections or at a section boundary creates/extends sections

### Reordering blocks
- Drag blocks on the canvas to reorder within or across sections

### Removing blocks
- Right-click → "Remove" or drag off the canvas
- Only removes the instance, not the template

### Adding pilot rows
- "+ Add Row" at bottom of canvas → inline text fields for name + airframe
- Or drag a pilot from the Pilots tab onto the canvas

### Applying curricula
- Drag a saved curriculum onto a pilot row → replaces row's blocks (confirms if row has data)
- Or type shorthand

## Shorthand Input

Each row has a `>_` icon that expands a text input. Type block abbreviations separated by spaces, `|` for section breaks.

Example: `I-1 I-2 I-3 I-4 I-5 I-6 | FLT+ FLT+ FLT+ | FIRE FIRE FIRE | CKA`

- Abbreviation is the unique shorthand key (case-insensitive, enforced unique)
- Unrecognized abbreviations highlight in red with "Create new block?" prompt
- Global shorthand input at top of canvas for creating a full row: `"Alice, PC-12: I-1 I-2 | CK | AO"`

## WYSIWYG Block Editor

Anchored modal/popover when clicking a block. Block SVG rendered at ~3x size.

**Clickable regions:**
- Corner labels → inline text edit
- Corner field style → cycle through box/underline/none on click
- Abbreviation text → inline text edit
- Border → small toolbar with style/thickness options
- Checkbox area → add/remove/rename checkboxes
- Bottom field → edit label and style
- Each region has a visibility toggle → show/hide independently
- A completely empty block (just a bordered rectangle) is valid

**Banner: "Editing template — changes apply everywhere"**

## Info Column

- Left column (pilot name/airframe) has a **draggable resize handle** on its right edge
- All rows resize together
- Width persists per tracker (stored in `infoColumnConfig.width`)

## Section Management

- Sections separated by subtle vertical dividers
- Double-click a divider to name/rename the section
- Drag a divider to merge/split sections
- In shorthand, `|` creates section boundaries

## Navigation

### Top Bar
- Left: hamburger menu (☰)
- Center: tracker name (click to rename inline)
- Right: Print button (prominent) + gear icon

### Hamburger Menu
- New Tracker
- Open Tracker (list of saved trackers with dates)
- Import / Export (modal)
- About / Version

## Data Model Changes

### BlockTemplate — Mostly unchanged
- `abbreviation` becomes the **unique shorthand key** (enforced unique, case-insensitive)
- Each visual element (corner fields, checkboxes, bottom field, abbreviation) has a `visible` flag

### Curricula — Reusable patterns
- Still `name` + `sections` with `label` + `blockIds`
- Now draggable from library; also creatable from shorthand
- Right-click a row → "Save as Curriculum"

### Tracker Rows — Instance data only
- `BlockInstance` stores only user-entered values: `cornerValues`, `checkboxValues`, `bottomFieldValue`
- Visual structure always derived from live template via `templateId` lookup
- If template is deleted, orphaned instances show "missing template" placeholder

### Trackers — One active focus
- `currentTrackerId` in app state determines canvas content
- Switching via hamburger menu or dropdown in top bar

### Key: No snapshot duplication
- Instances only store user-entered values
- Visual structure always comes from the live template
- This is what makes propagation work

## Template Propagation

When editing a block template via WYSIWYG:
- Every instance on the current tracker updates live
- Saved curricula reference block IDs, not copies — always current
- Older trackers pull current template structure when opened
- Instance data is never touched

## Saving Curricula from Canvas
- Right-click a pilot row → "Save as Curriculum"
- Captures block sequence and section structure
- Prompts for name → appears in Curricula tab

## Visual Design

- Clean white canvas background for print fidelity
- Light gray panel backgrounds
- Minimal color — blocks are the visual focus
- Blue accent for interactive elements (drop zones, selected states)
- Drafting tool aesthetic — precise, clean, professional

## Print

- Print button triggers browser print
- Print stylesheet hides library panel, top bar, and editing UI
- Only the tracker canvas prints — WYSIWYG

## Migration from Current App

- Existing block templates carry over directly (add `visible` flags defaulting to true)
- Existing curricula carry over directly
- Existing pilot roster carries over directly
- Existing trackers carry over but switch to live template lookup (instance data preserved)
- The 6 old pages are removed; replaced by the tracker canvas + library panel
