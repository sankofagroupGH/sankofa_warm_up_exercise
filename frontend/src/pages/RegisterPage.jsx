import { Link } from 'react-router-dom'
import Button from '../components/common/Button.jsx'
import TextField from '../components/common/TextField.jsx'

function RegisterPage() {
  return (
    <section className="auth-card" aria-labelledby="register-title">
      <p className="eyebrow">A fresh start</p>
      <h1 className="auth-card__title" id="register-title">Create your account</h1>
      <p className="auth-card__description">A little space to plan what matters today.</p>

      <div className="notice notice--quiet" role="status">
        This screen is a layout placeholder. Account creation will be connected in the authentication feature.
      </div>

      <form className="auth-form" aria-label="Registration form preview">
        <fieldset disabled>
          <TextField autoComplete="email" id="register-email" label="Email address" placeholder="you@example.com" type="email" />
          <TextField autoComplete="new-password" id="register-password" label="Password" placeholder="At least 8 characters" type="password" />
          <Button className="auth-form__submit" type="button">Create account</Button>
        </fieldset>
      </form>

      <p className="auth-card__switch">Already have an account? <Link to="/login">Log in</Link></p>
    </section>
  )
}

export default RegisterPage
