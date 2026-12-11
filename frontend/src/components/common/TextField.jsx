function TextField({ id, label, hint, error, trailingAction, type = 'text', ...props }) {
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`]
    .filter(Boolean)
    .join(' ')

  return (
    <div className="field">
      <label className="field__label" htmlFor={id}>{label}</label>
      {trailingAction ? (
        <div className="field__control-wrap">
          <input
            aria-describedby={describedBy || undefined}
            aria-invalid={error ? 'true' : undefined}
            className="field__control"
            id={id}
            type={type}
            {...props}
          />
          {trailingAction}
        </div>
      ) : (
        <input
          aria-describedby={describedBy || undefined}
          aria-invalid={error ? 'true' : undefined}
          className="field__control"
          id={id}
          type={type}
          {...props}
        />
      )}
      {hint && <p className="field__hint" id={`${id}-hint`}>{hint}</p>}
      {error && <p className="field__error" id={`${id}-error`}>{error}</p>}
    </div>
  )
}

export default TextField
