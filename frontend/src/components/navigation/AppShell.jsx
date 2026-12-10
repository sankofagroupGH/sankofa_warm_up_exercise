import { Menu, X } from 'lucide-react'
import { useState } from 'react'
import { Link, Outlet } from 'react-router-dom'
import Brand from '../common/Brand.jsx'
import Button from '../common/Button.jsx'
import PrimaryNavigation from './PrimaryNavigation.jsx'

function AppShell() {
  const [menuOpen, setMenuOpen] = useState(false)

  function closeMenu() {
    setMenuOpen(false)
  }

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">Skip to content</a>
      <aside className="app-sidebar" aria-label="Application sidebar">
        <Brand />
        <PrimaryNavigation />
        <div className="app-sidebar__footer">
          <p className="app-sidebar__caption">A little progress, every day.</p>
          <Link className="account-link" onClick={closeMenu} to="/login">Sign in</Link>
        </div>
      </aside>

      <div className="app-main-column">
        <header className="mobile-header">
          <Brand compact />
          <Button
            aria-controls="mobile-navigation"
            aria-expanded={menuOpen}
            aria-label={menuOpen ? 'Close navigation' : 'Open navigation'}
            className="mobile-header__menu-button"
            onClick={() => setMenuOpen((open) => !open)}
            variant="quiet"
          >
            {menuOpen ? <X size={21} /> : <Menu size={21} />}
          </Button>
        </header>

        <div className={`mobile-nav-panel${menuOpen ? ' is-open' : ''}`} id="mobile-navigation" hidden={!menuOpen}>
          <PrimaryNavigation onNavigate={closeMenu} />
          <Link className="account-link" onClick={closeMenu} to="/login">Sign in</Link>
        </div>

        <main className="app-content" id="main-content" tabIndex="-1">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

export default AppShell
