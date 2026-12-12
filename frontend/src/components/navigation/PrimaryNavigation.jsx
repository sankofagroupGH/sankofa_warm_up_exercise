import { LayoutDashboard } from 'lucide-react'
import { NavLink } from 'react-router-dom'

function PrimaryNavigation({ onNavigate }) {
  return (
    <nav className="primary-nav" aria-label="Primary navigation">
      <p className="primary-nav__label">Workspace</p>
      <NavLink
        className={({ isActive }) => `primary-nav__link${isActive ? ' is-active' : ''}`}
        end
        onClick={onNavigate}
        to="/"
      >
        <LayoutDashboard size={18} aria-hidden="true" />
        <span>Overview</span>
      </NavLink>
      <p className="primary-nav__note">Your personal lists will appear here.</p>
    </nav>
  )
}

export default PrimaryNavigation
