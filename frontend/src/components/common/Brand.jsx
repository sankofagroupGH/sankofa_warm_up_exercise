import { CircleCheck } from 'lucide-react'
import { Link } from 'react-router-dom'

function Brand({ compact = false }) {
  return (
    <Link className={`brand${compact ? ' brand--compact' : ''}`} to="/" aria-label="Daymark home">
      <span className="brand__mark" aria-hidden="true">
        <CircleCheck size={22} strokeWidth={2.3} />
      </span>
      <span className="brand__name">daymark</span>
    </Link>
  )
}

export default Brand
