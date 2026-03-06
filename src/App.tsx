import { AppShell } from './components/layout/AppShell'
import './App.css'

function App() {
  return (
    <AppShell>
      {(page) => (
        <div>
          <h2>{page}</h2>
          <p>Coming soon...</p>
        </div>
      )}
    </AppShell>
  )
}

export default App
