function TextField({ id, label, hint, type = 'text', ...props }) {
  return (
    <div className="field">
      <label className="field__label" htmlFor={id}>{label}</label>
      <input className="field__control" id={id} type={type} {...props} />
      {hint && <p className="field__hint" id={`${id}-hint`}>{hint}</p>}
    </div>
  )
}

export default TextField
