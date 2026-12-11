import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import AuthContext from './authContext.js'
import authService from '../services/authService.js'
import { resetAuthSessionEpoch, subscribeToAuthExpired } from '../services/apiClient.js'

export function AuthProvider({ children }) {
  const [status, setStatus] = useState('loading')
  const [user, setUser] = useState(null)
  const [csrfToken, setCsrfToken] = useState(null)
  const [restoreError, setRestoreError] = useState(null)
  const operationRef = useRef(0)

  const clearSession = useCallback(() => {
    resetAuthSessionEpoch()
    setUser(null)
    setCsrfToken(null)
    setStatus('anonymous')
    setRestoreError(null)
  }, [])

  const acceptSession = useCallback((session) => {
    resetAuthSessionEpoch()
    setUser(session.user)
    setCsrfToken(session.csrf_token)
    setStatus('authenticated')
    setRestoreError(null)
  }, [])

  const expireSession = useCallback(() => {
    setUser(null)
    setCsrfToken(null)
    setStatus('anonymous')
    setRestoreError(null)
  }, [])

  useEffect(() => subscribeToAuthExpired(expireSession), [expireSession])

  const restoreSession = useCallback(async () => {
    const operation = ++operationRef.current
    setStatus('loading')
    setRestoreError(null)

    try {
      const session = await authService.getCurrentUser()
      if (operation !== operationRef.current) return null
      acceptSession(session)
      return session
    } catch (error) {
      if (operation !== operationRef.current) return null

      if (error.status === 401) {
        clearSession()
        return null
      }

      setUser(null)
      setCsrfToken(null)
      setStatus('error')
      setRestoreError(error)
      return null
    }
  }, [acceptSession, clearSession])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      restoreSession()
    }, 0)

    return () => window.clearTimeout(timer)
  }, [restoreSession])

  const login = useCallback(async (credentials) => {
    const operation = ++operationRef.current
    const session = await authService.login(credentials)
    if (operation === operationRef.current) acceptSession(session)
    return session
  }, [acceptSession])

  const register = useCallback(async (credentials) => {
    const operation = ++operationRef.current
    const result = await authService.register(credentials)
    if (operation === operationRef.current) {
      setUser(null)
      setCsrfToken(null)
      setStatus('anonymous')
    }
    return result
  }, [])

  const logout = useCallback(async () => {
    if (!csrfToken) {
      throw new Error('Your session security token is unavailable. Restore your session and try again.')
    }

    const operation = ++operationRef.current
    await authService.logout(csrfToken)
    if (operation === operationRef.current) clearSession()
  }, [clearSession, csrfToken])

  const value = useMemo(() => ({
    status,
    user,
    csrfToken,
    restoreError,
    isAuthenticated: status === 'authenticated',
    login,
    register,
    logout,
    restoreSession,
  }), [status, user, csrfToken, restoreError, login, register, logout, restoreSession])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
