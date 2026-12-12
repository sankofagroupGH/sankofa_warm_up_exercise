import { useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import Button from '../components/common/Button.jsx'
import TextField from '../components/common/TextField.jsx'
import useAuth from '../hooks/useAuth.js'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function destinationAfterLogin(from) {
  const pathname = from?.pathname
  if (typeof pathname !== 'string' || !pathname.startsWith('/') || pathname.startsWith('//')) {
    return '/'
  }
  if (pathname === '/login' || pathname === '/register') return '/'
  return `${pathname}${from.search ?? ''}${from.hash ?? ''}`
}

function LoginPage() {
  const { login } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [fieldErrors, setFieldErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    if (isSubmitting) return

    const nextErrors = {}
    if (!email.trim()) nextErrors.email = 'Enter your email address.'
    else if (!EMAIL_PATTERN.test(email.trim())) nextErrors.email = 'Enter a valid email address.'
    if (!password) nextErrors.password = 'Enter your password.'

    setFieldErrors(nextErrors)
    setFormError('')
    if (Object.keys(nextErrors).length) return

    setIsSubmitting(true)
    try {
      await login({ email: email.trim(), password })
      navigate(destinationAfterLogin(location.state?.from), { replace: true })
    } catch (error) {
      setPassword('')
      setFieldErrors(error.fieldErrors ?? {})
      setFormError(
        Object.keys(error.fieldErrors ?? {}).length
          ? 'Please review the highlighted fields.'
          : error.message || 'Unable to sign in. Please try again.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <section className="auth-card" aria-labelledby="login-title">
      <p className="eyebrow">Welcome back</p>
      <h1 className="auth-card__title" id="login-title">Sign in to Daymark</h1>
      <p className="auth-card__description">Pick up where you left off and make today count.</p>
      {location.state?.registrationNotice && (
        <p className="notice" role="status">{location.state.registrationNotice}</p>
      )}

      <form className="auth-form" aria-label="Sign-in form" noValidate onSubmit={handleSubmit}>
        {formError && <p className="notice notice--error" role="alert">{formError}</p>}
        <fieldset disabled={isSubmitting}>
          <TextField
            autoComplete="email"
            error={fieldErrors.email}
            id="login-email"
            label="Email address"
            onChange={(event) => {
              setEmail(event.target.value)
              setFieldErrors((current) => ({ ...current, email: undefined }))
              setFormError('')
            }}
            placeholder="you@example.com"
            type="email"
            value={email}
          />
          <TextField
            autoComplete="current-password"
            error={fieldErrors.password}
            id="login-password"
            label="Password"
            maxLength={128}
            onChange={(event) => {
              setPassword(event.target.value)
              setFieldErrors((current) => ({ ...current, password: undefined }))
              setFormError('')
            }}
            placeholder="Enter your password"
            trailingAction={(
              <button
                aria-controls="login-password"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
                className="field__action"
                onClick={() => setShowPassword((visible) => !visible)}
                type="button"
              >
                {showPassword
                  ? <EyeOff size={18} aria-hidden="true" />
                  : <Eye size={18} aria-hidden="true" />}
              </button>
            )}
            type={showPassword ? 'text' : 'password'}
            value={password}
          />
          <Button className="auth-form__submit" disabled={isSubmitting} type="submit">
            {isSubmitting ? 'Signing in…' : 'Log in'}
          </Button>
        </fieldset>
      </form>

      <p className="auth-card__switch">New to Daymark? <Link to="/register">Create an account</Link></p>
    </section>
  )
}

export default LoginPage
