import apiRequest from './apiClient.js'

export function register(credentials) {
  return apiRequest('/api/auth/register', {
    method: 'POST',
    body: credentials,
    skipCsrf: true,
    skipAuthExpiration: true,
  })
}

export function login(credentials) {
  return apiRequest('/api/auth/login', {
    method: 'POST',
    body: credentials,
    skipCsrf: true,
    skipAuthExpiration: true,
  })
}

export function getCurrentUser() {
  return apiRequest('/api/auth/me', { skipAuthExpiration: true })
}

export function logout(csrfToken) {
  return apiRequest('/api/auth/logout', {
    method: 'POST',
    csrfToken,
  })
}

const authService = { register, login, getCurrentUser, logout }

export default authService
