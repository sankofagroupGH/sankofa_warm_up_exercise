import { Link } from 'react-router-dom'
import Button from '../components/common/Button.jsx'
import TextField from '../components/common/TextField.jsx'

function LoginPage() {
  return (
    <section className="auth-card" aria-labelledby="login-title">
      <p className="eyebrow">Welcome back</p>
      <h1 className="auth-card__title" id="login-title">Sign in to Daymark</h1>
      <p className="auth-card__description">Pick up where you left off and make today count.</p>

      <div className="notice notice--quiet" role="status">
        This screen is a layout placeholder. Sign-in will be connected in the authentication feature.
      </div>

      <form className="auth-form" aria-label="Sign-in form preview">
        <fieldset disabled>
          <TextField autoComplete="email" id="login-email" label="Email address" placeholder="you@example.com" type="email" />
          <TextField autoComplete="current-password" id="login-password" label="Password" placeholder="Enter your password" type="password" />
          <Button className="auth-form__submit" type="button">Log in</Button>
        </fieldset>
      </form>

      <p className="auth-card__switch">New to Daymark? <Link to="/register">Create an account</Link></p>
    </section>
  )
}

export default LoginPage
