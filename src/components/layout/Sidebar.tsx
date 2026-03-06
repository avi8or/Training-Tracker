interface Props {
  activePage: string
  onNavigate: (page: string) => void
}

const pages = [
  { id: 'blocks', label: 'Block Editor' },
  { id: 'curriculums', label: 'Curriculum Builder' },
  { id: 'pilots', label: 'Pilot Roster' },
  { id: 'generate', label: 'Generate Tracker' },
  { id: 'trackers', label: 'View Trackers' },
  { id: 'data', label: 'Import / Export' },
]

export function Sidebar({ activePage, onNavigate }: Props) {
  return (
    <nav className="sidebar">
      <h1 className="sidebar-title">Training Tracker</h1>
      <ul className="sidebar-nav">
        {pages.map((p) => (
          <li key={p.id}>
            <button
              className={`sidebar-link ${activePage === p.id ? 'active' : ''}`}
              onClick={() => onNavigate(p.id)}
            >
              {p.label}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  )
}
