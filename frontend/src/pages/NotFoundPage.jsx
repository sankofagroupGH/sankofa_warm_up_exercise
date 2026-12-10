import { ArrowLeft } from 'lucide-react'
import { Link } from 'react-router-dom'
import Brand from '../components/common/Brand.jsx'

function NotFoundPage() {
  return (
    <main className="not-found">
      <Brand />
      <p className="eyebrow">404 · Not found</p>
      <h1>We couldn’t find that page.</h1>
      <p className="not-found__description">The address may have changed, or the page may not be part of Daymark yet.</p>
      <Link className="button button--secondary" to="/">
        <ArrowLeft size={16} aria-hidden="true" />
        Back to overview
      </Link>
    </main>
  )
}

export default NotFoundPage
