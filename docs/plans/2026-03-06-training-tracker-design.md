# Training Tracker - Design Document

**Date:** 2026-03-06
**Status:** Approved

## Overview

A web-based tool that generates printable SVG training trackers for pilot training programs. Designed for wide-format printing (42" wide paper) and wall display, where parameters are handwritten. Built as a single-file deployable React app with future extensibility toward digital scheduling.

## Architecture

- **Frontend:** React (Vite) single-page application
- **Build output:** Single self-contained `index.html` via `vite-plugin-singlefile`
- **Rendering:** SVG for all tracker visuals (inherently scalable to any print media)
- **Persistence:** localStorage + JSON export/import
- **Drag-and-drop:** dnd-kit library
- **No backend, no auth, no server required**

### Build Commands

- `npm run dev` — local dev server with hot reload
- `npm run build` — standard Vite build (dist folder)
- `npm run build:single` — single `index.html` with everything inlined

### Future Extensibility

The data model is designed so JSON exports map directly to SharePoint list schemas. When/if IT approves Azure Static Web Apps + Entra ID app registration, the app can be extended with:

- MSAL.js authentication
- SharePoint REST API for shared data persistence
- Multi-user roles (admin/pilot)
- Real-time digital scheduling and status tracking
- Teams tab integration

## Data Model

### Block Template

```json
{
  "id": "string (uuid)",
  "name": "string",
  "abbreviation": "string (e.g. IR, RC, CK)",
  "borderStyle": "solid | dashed | bold | double",
  "cornerFields": [
    {
      "position": "top-left | top-right | bottom-left | bottom-right",
      "label": "string (e.g. ST, FT, RT, ET)",
      "fieldStyle": "underline | box",
      "labelSize": "number (relative)",
      "labelPosition": "above | below | inside",
      "padding": "number (relative)",
      "margin": "number (relative)",
      "fieldWidth": "number (relative)",
      "fieldHeight": "number (relative)"
    }
  ],
  "checkboxes": ["Ground Complete", "Flight Complete"],
  "bottomField": {
    "label": "string (e.g. Instructor)",
    "fieldStyle": "underline | box"
  }
}
```

### Pilot Roster

```json
{
  "id": "string (uuid)",
  "name": "string",
  "airframe": "string",
  "unit": "string (optional)",
  "notes": "string (optional)"
}
```

### Curriculum

```json
{
  "id": "string (uuid)",
  "name": "string",
  "sections": [
    {
      "label": "string (e.g. Phase 1)",
      "blocks": ["blockTemplateId", "blockTemplateId"]
    }
  ]
}
```

Sections are visually separated by vertical pipe dividers in the SVG output.

### Tracker

```json
{
  "id": "string (uuid)",
  "name": "string",
  "createdDate": "ISO date string",
  "infoColumnConfig": {
    "width": "number (relative)",
    "labels": [
      {
        "text": "string (e.g. Pilot Name)",
        "fieldStyle": "underline | box",
        "labelSize": "number (relative)"
      }
    ]
  },
  "rows": [
    {
      "pilotId": "string (uuid, optional)",
      "pilotName": "string",
      "airframe": "string",
      "curriculumId": "string (uuid)",
      "blocks": [
        {
          "templateId": "string (uuid)",
          "cornerValues": {
            "top-left": "string",
            "top-right": "string",
            "bottom-left": "string",
            "bottom-right": "string"
          },
          "checkboxValues": {
            "Ground Complete": false,
            "Flight Complete": false
          },
          "bottomFieldValue": "string"
        }
      ]
    }
  ]
}
```

## UI Screens

### 1. Block Editor

- Create/edit block templates
- Configure abbreviation, border style, corner field labels
- Configure field styling per corner: underline vs box, padding, margin, label size/position, field dimensions
- Configure checkboxes (add/remove/rename)
- Configure bottom field (label, style)
- Live SVG preview updates as you edit
- Save to block library

### 2. Curriculum Builder

- Drag-and-drop blocks from saved library into a sequence
- Add/remove section dividers (vertical pipes)
- Name each section
- Name and save the curriculum
- Live SVG preview of the full row

### 3. Tracker Generator (two-step workflow)

**Step 1 - Choose curriculums and quantities:**
- List of saved curriculums
- Specify number of pilots for each
- Add/remove curriculum rows

**Step 2 - Assign pilots:**
- For each curriculum, show numbered slots based on quantity
- Dropdown to select from saved pilot roster (name + airframe)
- Airframe auto-fills from pilot record, can be overridden
- Slots can be left blank for handwriting later
- Generate tracker button produces the full SVG tracker

### 4. Pilot Roster Manager

- Add/edit/delete pilots
- Fields: name, airframe, unit (optional), notes (optional)
- JSON import/export for bulk management

### 5. Tracker View / Editor

- Full SVG rendering of the complete tracker
- Click to edit individual cell values (for digital use)
- Check/uncheck completion boxes
- Edit pilot info column values

### 6. Export / Print

- **SVG export** — download as `.svg` file, print at any scale on any media
- **Print modes:**
  - Single wide-format sheet (primary use case: 42" wide)
  - Fit-width, paginate vertically (multiple pages)
  - Tiled on standard paper (e.g. 2x2 letter sheets)
- **JSON export/import:**
  - Block template library
  - Curriculum library
  - Pilot roster
  - Full tracker (with or without filled-in values)

## SVG Design Specifications

### Block Layout

```
+----------------------+
| ST +----+  +----+ FT |
|    |    |  |    |    |
|    +----+  +----+    |
|                      |
|         IR           |
|                      |
| RT +----+  +----+ ET |
|    |    |  |    |    |
|    +----+  +----+    |
+----------------------+
| [ ] Ground Complete  |
| [ ] Flight Complete  |
+----------------------+
| Instructor: ________ |
+----------------------+
```

- Corner labels (ST, FT, RT, ET) are configurable per template
- Write-in areas can be underline or box style
- All dimensions use relative SVG units for scale-independence
- Border style varies by block template (solid, dashed, bold, double)

### Row Layout

```
+--------------+----+----+----||----+----+----||----+
| Name:        |    |    |    ||    |    |    ||    |
| ____________ | B1 | B2 | B3 || B4 | B5 | B6 || B7 |
|              |    |    |    ||    |    |    ||    |
| Airframe:    |    |    |    ||    |    |    ||    |
| ____________ |    |    |    ||    |    |    ||    |
|              |    |    |    ||    |    |    ||    |
| Curriculum:  |    |    |    ||    |    |    ||    |
| ____________ |    |    |    ||    |    |    ||    |
+--------------+----+----+----||----+----+----||----+
                                ^^ section dividers (pipes)
```

### Info Column

- Small configurable labels with write-in space below each
- Configurable field style (underline or box) per label
- Configurable column width
- Mostly empty space for handwriting

### Scaling

- All measurements in relative SVG units (no px, no absolute units)
- Ratios maintained at any output scale
- Configurable base sizing for blocks, fields, labels, padding, margins
- SVG viewBox scales to match content; output size determined by print media

## Data Persistence

### localStorage

- All data (blocks, curriculums, pilots, trackers) saved automatically
- Keyed by entity type: `tt-blocks`, `tt-curriculums`, `tt-pilots`, `tt-trackers`

### JSON Export/Import

- Export individual entities or full library
- Import merges with existing data (with conflict resolution: skip/overwrite)
- Admins can share block/curriculum/roster files via Teams, email, shared drive
- File format documented for future SharePoint migration

## Deployment

- `npm run build:single` produces a single `index.html`
- Can be opened directly in a browser from filesystem
- Can be emailed, placed on a shared drive, or hosted anywhere
- No server, no dependencies, no installation required
