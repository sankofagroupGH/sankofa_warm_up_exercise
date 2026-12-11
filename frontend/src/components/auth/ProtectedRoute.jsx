import { Navigate, Outlet, useLocation } from 'react-router-dom'
import useAuth from '../../hooks/useAuth.js'

function internalDestination(from) {
  const pathname = from?.pathname
  if (typeof pathname !== 'string' || !pathname.startsWith('/') || pathname.startsWith('//')) {
    return '/'
  }
  if (pathname === '/login' || pathname === '/register') return '/'
  return { pathname, search: from.search ?? '', hash: from.hash ?? '' }
}

function SessionStatus({ error, onRetry }) {
  if (error) {
    return (
      <main className="empty-state" role="alert">
        <h1>We couldn’t check your session.</h1>
        <p>Check your connection, then try again.</p>
        <button className="button button--secondary" onClick={onRetry} type="button">
          Try again
        </button>
      </main>
    )
  }

  return (
    <main className="empty-state" role="status" aria-live="polite">
      <p>Checking your session…</p>
    </main>
  )
}

export function ProtectedRoute() {
  const { status, restoreError, restoreSession } = useAuth()
  const location = useLocation()

  if (status === 'loading' || status === 'error') {
    return <SessionStatus error={status === 'error' ? restoreError : null} onRetry={restoreSession} />
  }

  if (status === 'anonymous') {
    return <Navigate to="/login" replace state={{ from: location }} />
  }

  return <Outlet />
}

export function PublicOnlyRoute() {
  const { status, restoreError, restoreSession } = useAuth()
  const location = useLocation()

  if (status === 'loading' || status === 'error') {
    return <SessionStatus error={status === 'error' ? restoreError : null} onRetry={restoreSession} />
  }

  if (status === 'authenticated') {
    return <Navigate to={internalDestination(location.state?.from)} replace />
  }

  return <Outlet />
}

export default ProtectedRoute
