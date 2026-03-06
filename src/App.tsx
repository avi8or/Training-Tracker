import { AppShell } from './components/layout/AppShell'
import { BlockEditorPage } from './pages/BlockEditorPage'
import { CurriculumBuilderPage } from './pages/CurriculumBuilderPage'
import { DataPage } from './pages/DataPage'
import { GenerateTrackerPage } from './pages/GenerateTrackerPage'
import { PilotRosterPage } from './pages/PilotRosterPage'
import { TrackerViewPage } from './pages/TrackerViewPage'
import './App.css'

function renderPage(page: string) {
  switch (page) {
    case 'blocks':
      return <BlockEditorPage />
    case 'curriculums':
      return <CurriculumBuilderPage />
    case 'pilots':
      return <PilotRosterPage />
    case 'generate':
      return <GenerateTrackerPage />
    case 'trackers':
      return <TrackerViewPage />
    case 'data':
      return <DataPage />
    default:
      return (
        <div>
          <h2>{page}</h2>
          <p>Coming soon...</p>
        </div>
      )
  }
}

function App() {
  return (
    <AppShell>
      {(page) => renderPage(page)}
    </AppShell>
  )
}

export default App
