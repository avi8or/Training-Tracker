# Training Tracker

A React + TypeScript single-page app for managing aviation training records. Built with Vite, uses localStorage for persistence.

## Tech Stack
- React 19, TypeScript 5.9, Vite 7
- @dnd-kit for drag-and-drop
- uuid for ID generation
- vitest + @testing-library/react for testing
- No CSS framework — plain CSS in App.css

## Structure
- `src/types/` — Data models (BlockTemplate, Curriculum, Pilot, Tracker, TrackerRow, BlockInstance, InfoColumnConfig, InfoColumnLabel)
- `src/store/store.ts` — localStorage CRUD (getBlocks, getCurriculums, getPilots, getTrackers, save*, delete*)
- `src/pages/` — Page components (BlockEditorPage, CurriculumBuilderPage, PilotRosterPage, DataPage, GenerateTrackerPage)
- `src/components/layout/` — AppShell + Sidebar (page routing via string-based page ID)
- `src/components/svg/` — SVG tracker rendering
- `src/components/forms/` — Reusable form components

## Conventions
- Named exports for pages/components
- `v4 as uuid` from uuid package
- Pages use useState/useEffect hooks, load from store on mount
- CSS classes defined globally in App.css
- No router library — AppShell passes page string to children render prop
