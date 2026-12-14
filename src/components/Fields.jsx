import React from 'react'

export function Label({ htmlFor, children, required, hint }) {
  return (
    <>
      <label className="field-label" htmlFor={htmlFor}>
        {children} {required && <span className="req" title="Required">*</span>}
      </label>
      {hint && <p className="hint">{hint}</p>}
    </>
  )
}

export function TextField({ id, label, value, onChange, required, hint, error, placeholder, type, inputMode, maxLength, autoComplete }) {
  return (
    <div className="field">
      <Label htmlFor={id} required={required} hint={hint}>{label}</Label>
      <input
        id={id}
        type={type || 'text'}
        inputMode={inputMode}
        maxLength={maxLength}
        autoComplete={autoComplete}
        className={error ? 'invalid' : undefined}
        value={value || ''}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
      {error && <div className="err">{error}</div>}
    </div>
  )
}

export function TextArea({ id, label, value, onChange, required, hint, error, placeholder, tall }) {
  return (
    <div className="field">
      <Label htmlFor={id} required={required} hint={hint}>{label}</Label>
      <textarea
        id={id}
        className={`${tall ? 'tall' : ''} ${error ? 'invalid' : ''}`.trim() || undefined}
        value={value || ''}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
      {error && <div className="err">{error}</div>}
    </div>
  )
}

export function SelectField({ id, label, value, onChange, options, required, hint, error, placeholder }) {
  return (
    <div className="field">
      <Label htmlFor={id} required={required} hint={hint}>{label}</Label>
      <select
        id={id}
        className={error ? 'invalid' : undefined}
        value={value || ''}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">{placeholder || '-- Please select --'}</option>
        {options.map((o) => <option key={o} value={o}>{o}</option>)}
      </select>
      {error && <div className="err">{error}</div>}
    </div>
  )
}

export function CheckGroup({ label, options, selected, onToggle, hint, error }) {
  const list = selected || []
  return (
    <div className="field">
      <Label hint={hint}>{label}</Label>
      <div className="check-list">
        {options.map((o) => {
          const on = list.includes(o)
          return (
            <label key={o} className={on ? 'check on' : 'check'}>
              <input type="checkbox" checked={on} onChange={() => onToggle(o)} />
              <span>{o}</span>
            </label>
          )
        })}
      </div>
      {error && <div className="err">{error}</div>}
    </div>
  )
}
