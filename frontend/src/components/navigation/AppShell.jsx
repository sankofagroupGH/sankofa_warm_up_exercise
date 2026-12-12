import { Menu, X } from 'lucide-react'
import { useState } from 'react'
import { Outlet, useNavigate } from 'react-router-dom'
import Brand from '../common/Brand.jsx'
import Button from '../common/Button.jsx'
import PrimaryNavigation from './PrimaryNavigation.jsx'
import useAuth from '../../hooks/useAuth.js'

function AccountPanel({ email, isLoggingOut, onLogout, logoutError }) {
  return (
    <div className="account-panel">
      <p className="account-panel__label">Signed in as</p>
      <p className="account-panel__email" title={email}>{email}</p>
      {logoutError && <p className="notice notice--error account-panel__error" role="alert">{logoutError}</p>}
      <Button
        className="account-panel__logout"
        disabled={isLoggingOut}
        onClick={onLogout}
        type="button"
        variant="secondary"
      >
        {isLoggingOut ? 'Signing out…' : 'Log out'}
      </Button>
    </div>
  )
}

function AppShell() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const [logoutError, setLogoutError] = useState('')
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  function closeMenu() {
    setMenuOpen(false)
  }

  async function handleLogout() {
    if (isLoggingOut) return
    setIsLoggingOut(true)
    setLogoutError('')

    try {
      await logout()
      closeMenu()
      navigate('/login', { replace: true })
    } catch (error) {
      // AuthContext centrally clears the session and ProtectedRoute redirects on 401.
      if (error.status !== 401) setLogoutError(error.message || 'Could not log out. Please try again.')
    } finally {
      setIsLoggingOut(false)
    }
  }

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">Skip to content</a>
      <aside className="app-sidebar" aria-label="Application sidebar">
        <Brand />
        <PrimaryNavigation />
        <div className="app-sidebar__footer">
          <AccountPanel
            email={user?.email ?? ''}
            isLoggingOut={isLoggingOut}
            logoutError={logoutError}
            onLogout={handleLogout}
          />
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
          <AccountPanel
            email={user?.email ?? ''}
            isLoggingOut={isLoggingOut}
            logoutError={logoutError}
            onLogout={handleLogout}
          />
        </div>

        <main className="app-content" id="main-content" tabIndex="-1">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

export default AppShell
