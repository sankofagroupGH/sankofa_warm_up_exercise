import { ArrowLeft, ListTodo } from 'lucide-react'
import { Link } from 'react-router-dom'
import EmptyState from '../components/common/EmptyState.jsx'
import PageHeader from '../components/common/PageHeader.jsx'

function ListDetailsPage() {
  return (
    <div className="page-stack">
      <Link className="back-link" to="/">
        <ArrowLeft size={17} aria-hidden="true" />
        <span>Back to overview</span>
      </Link>
      <PageHeader
        description="This space will show tasks for the selected list."
        eyebrow="List"
        title="List details"
      />
      <EmptyState icon={ListTodo} title="List details are not connected yet">
        Task loading and task actions will be added in a later feature step.
      </EmptyState>
    </div>
  )
}

export default ListDetailsPage
