import { useState } from 'react'
import { Sidebar } from './Sidebar'

interface Props {
  children: (activePage: string) => React.ReactNode
}

export function AppShell({ children }: Props) {
  const [activePage, setActivePage] = useState('blocks')

  return (
    <div className="app-shell">
      <Sidebar activePage={activePage} onNavigate={setActivePage} />
      <main className="app-main">
        {children(activePage)}
      </main>
    </div>
  )
}
