const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '')
const authExpiredListeners = new Set()
let authSessionEpoch = 0
let notifiedExpiredEpoch = null

export function subscribeToAuthExpired(listener) {
  authExpiredListeners.add(listener)
  return () => authExpiredListeners.delete(listener)
}

/** Mark a newly accepted or explicitly ended session and ignore stale responses. */
export function resetAuthSessionEpoch() {
  authSessionEpoch += 1
  notifiedExpiredEpoch = null
}

function notifyAuthExpired(requestEpoch) {
  if (requestEpoch !== authSessionEpoch || notifiedExpiredEpoch === requestEpoch) return

  notifiedExpiredEpoch = requestEpoch
  authExpiredListeners.forEach((listener) => listener())
}

const ERROR_MESSAGES = {
  401: 'You are not signed in. Please sign in and try again.',
  403: 'This request was rejected because its security token is missing or invalid.',
  404: 'The requested resource could not be found.',
  409: 'This request could not be completed.',
  429: 'Too many attempts. Please wait and try again.',
  422: 'Please check the submitted information and try again.',
}

function messageFromDetail(detail) {
  if (typeof detail === 'string' && detail.trim()) return detail
  if (Array.isArray(detail)) {
    const messages = detail
      .map((issue) => (typeof issue === 'string' ? issue : issue?.msg ?? issue?.message))
      .filter((message) => typeof message === 'string' && message.trim())
    if (messages.length) return messages.join(' ')
  }
  return null
}

function fieldErrorsFromDetail(detail) {
  if (!Array.isArray(detail)) return {}

  return detail.reduce((errors, issue) => {
    const field = Array.isArray(issue?.loc) ? issue.loc.at(-1) : null
    const message = issue?.msg ?? issue?.message
    if (typeof field === 'string' && typeof message === 'string') {
      errors[field] = message
    }
    return errors
  }, {})
}

export class ApiError extends Error {
  constructor(message, { status = null, data = null, code = 'API_ERROR' } = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.data = data
    this.detail = data?.detail ?? null
    this.fieldErrors = fieldErrorsFromDetail(this.detail)
    this.code = code
  }
}

function createHttpError(response, data) {
  const detailMessage = messageFromDetail(data?.detail)
  const fallback = ERROR_MESSAGES[response.status]
    ?? (response.status >= 500
      ? 'The server could not complete the request. Please try again.'
      : `The request failed (${response.status}).`)

  return new ApiError(detailMessage ?? fallback, {
    status: response.status,
    data,
    code: `HTTP_${response.status}`,
  })
}

/** Make a JSON API request. Unsafe requests require an in-memory CSRF token
 * unless they are explicitly marked public (registration or login).
 */
export async function apiRequest(path, {
  method = 'GET',
  body,
  csrfToken,
  skipCsrf = false,
  skipAuthExpiration = false,
  headers: requestHeaders,
  ...requestOptions
} = {}) {
  const normalizedMethod = method.toUpperCase()
  const isUnsafe = ['POST', 'PATCH', 'DELETE'].includes(normalizedMethod)
  const requestEpoch = authSessionEpoch
  const headers = new Headers(requestHeaders)

  headers.set('Accept', 'application/json')
  if (body !== undefined) headers.set('Content-Type', 'application/json')

  if (isUnsafe && !skipCsrf) {
    if (!csrfToken) {
      throw new ApiError('A CSRF token is required for this request.', {
        code: 'CSRF_TOKEN_MISSING',
      })
    }
    headers.set('X-CSRF-Token', csrfToken)
  }

  const url = `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`
  let response

  try {
    response = await fetch(url, {
      ...requestOptions,
      method: normalizedMethod,
      credentials: 'include',
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch (error) {
    throw new ApiError('Unable to reach the server. Check your connection and try again.', {
      code: 'NETWORK_ERROR',
      data: error,
    })
  }

  if (response.status === 204) {
    if (!response.ok) throw createHttpError(response, null)
    return null
  }

  let data = null
  try {
    data = await response.json()
  } catch {
    // Keep non-JSON responses from masking the actual HTTP status.
  }

  if (!response.ok) {
    if (response.status === 401 && !skipAuthExpiration) notifyAuthExpired(requestEpoch)
    throw createHttpError(response, data)
  }
  return data
}

export default apiRequest
