import { ArrowUpRight, Check, ListChecks, ListTodo } from 'lucide-react'
import Button from '../components/common/Button.jsx'
import EmptyState from '../components/common/EmptyState.jsx'
import PageHeader from '../components/common/PageHeader.jsx'

const summaryCards = [
  { label: 'Total tasks', icon: ListChecks },
  { label: 'Completed', icon: Check },
  { label: 'Still open', icon: ListTodo },
]

function DashboardPage() {
  return (
    <div className="page-stack">
      <PageHeader
        description="A clear view of what you want to get done."
        eyebrow="Your workspace"
        title="A good day starts here."
        action={<Button disabled title="List creation will be connected during feature development"><span>New list</span><ArrowUpRight size={16} aria-hidden="true" /></Button>}
      />

      <section className="summary-grid" aria-label="Task summary preview">
        {summaryCards.map(({ label, icon: Icon }) => (
          <article className="summary-card" key={label}>
            <span className="summary-card__icon" aria-hidden="true"><Icon size={18} /></span>
            <p className="summary-card__label">{label}</p>
            <p className="summary-card__value" aria-label={`${label}: not connected`}>—</p>
          </article>
        ))}
      </section>

      <section className="content-section" aria-labelledby="lists-heading">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Keep things in their place</p>
            <h2 id="lists-heading">Your lists</h2>
          </div>
          <span className="section-heading__meta">Ready for your data</span>
        </div>
        <EmptyState icon={ListTodo} title="Your lists will show up here">
          The dashboard layout is ready. Connect the verified lists API when list features begin.
        </EmptyState>
      </section>
    </div>
  )
}

export default DashboardPage
