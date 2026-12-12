import { useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import Button from '../components/common/Button.jsx'
import TextField from '../components/common/TextField.jsx'
import useAuth from '../hooks/useAuth.js'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function RegisterPage() {
  const { register } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [passwordConfirmation, setPasswordConfirmation] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showPasswordConfirmation, setShowPasswordConfirmation] = useState(false)
  const [fieldErrors, setFieldErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    if (isSubmitting) return

    const nextErrors = {}
    if (!email.trim()) nextErrors.email = 'Enter your email address.'
    else if (!EMAIL_PATTERN.test(email.trim())) nextErrors.email = 'Enter a valid email address.'
    if (password.length < 8) nextErrors.password = 'Use at least 8 characters.'
    else if (password.length > 128) nextErrors.password = 'Use no more than 128 characters.'
    if (!passwordConfirmation) nextErrors.passwordConfirmation = 'Confirm your password.'
    else if (password !== passwordConfirmation) {
      nextErrors.passwordConfirmation = 'Passwords do not match.'
    }

    setFieldErrors(nextErrors)
    setFormError('')
    if (Object.keys(nextErrors).length) return

    setIsSubmitting(true)
    try {
      const result = await register({ email: email.trim(), password })
      navigate('/login', { replace: true, state: { registrationNotice: result.message } })
    } catch (error) {
      setPassword('')
      setPasswordConfirmation('')
      setFieldErrors(error.fieldErrors ?? {})
      setFormError(
        Object.keys(error.fieldErrors ?? {}).length
          ? 'Please review the highlighted fields.'
          : error.message || 'Unable to create your account. Please try again.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <section className="auth-card" aria-labelledby="register-title">
      <p className="eyebrow">A fresh start</p>
      <h1 className="auth-card__title" id="register-title">Create your account</h1>
      <p className="auth-card__description">A little space to plan what matters today.</p>

      <form className="auth-form" aria-label="Registration form" noValidate onSubmit={handleSubmit}>
        {formError && <p className="notice notice--error" role="alert">{formError}</p>}
        <fieldset disabled={isSubmitting}>
          <TextField
            autoComplete="email"
            error={fieldErrors.email}
            id="register-email"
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
            autoComplete="new-password"
            error={fieldErrors.password}
            id="register-password"
            label="Password"
            maxLength={128}
            minLength={8}
            onChange={(event) => {
              setPassword(event.target.value)
              setFieldErrors((current) => ({ ...current, password: undefined }))
              setFormError('')
            }}
            placeholder="At least 8 characters"
            trailingAction={(
              <button
                aria-controls="register-password"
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
          <TextField
            autoComplete="new-password"
            error={fieldErrors.passwordConfirmation}
            id="register-password-confirmation"
            label="Confirm password"
            maxLength={128}
            onChange={(event) => {
              setPasswordConfirmation(event.target.value)
              setFieldErrors((current) => ({ ...current, passwordConfirmation: undefined }))
              setFormError('')
            }}
            placeholder="Enter your password again"
            trailingAction={(
              <button
                aria-controls="register-password-confirmation"
                aria-label={showPasswordConfirmation ? 'Hide confirmation password' : 'Show confirmation password'}
                aria-pressed={showPasswordConfirmation}
                className="field__action"
                onClick={() => setShowPasswordConfirmation((visible) => !visible)}
                type="button"
              >
                {showPasswordConfirmation
                  ? <EyeOff size={18} aria-hidden="true" />
                  : <Eye size={18} aria-hidden="true" />}
              </button>
            )}
            type={showPasswordConfirmation ? 'text' : 'password'}
            value={passwordConfirmation}
          />
          <Button className="auth-form__submit" disabled={isSubmitting} type="submit">
            {isSubmitting ? 'Creating account…' : 'Create account'}
          </Button>
        </fieldset>
      </form>

      <p className="auth-card__switch">Already have an account? <Link to="/login">Log in</Link></p>
    </section>
  )
}

export default RegisterPage
