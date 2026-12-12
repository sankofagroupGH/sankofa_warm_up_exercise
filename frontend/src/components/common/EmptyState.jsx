import { ListTodo } from 'lucide-react'

function EmptyState({ icon: Icon = ListTodo, title, children }) {
  return (
    <section className="empty-state" aria-labelledby="empty-state-title">
      <span className="empty-state__icon" aria-hidden="true">
        <Icon size={24} strokeWidth={1.8} />
      </span>
      <h2 className="empty-state__title" id="empty-state-title">{title}</h2>
      {children && <p className="empty-state__description">{children}</p>}
    </section>
  )
}

export default EmptyState
