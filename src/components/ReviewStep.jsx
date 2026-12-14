import React from 'react'

function Row({ label, value }) {
  if (!value || (Array.isArray(value) && value.length === 0)) return null
  const text = Array.isArray(value) ? value.join(', ') : value
  return <div><b>{label}:</b> <span className="pre">{text}</span></div>
}

export default function ReviewStep({
  employee, activities, onEditEmployee, onEditActivity, onRemoveActivity,
  onAddActivity, onBack, onSubmit, submitting, error
}) {
  return (
    <div className="card">
      <div className="step-count">Step 3 of 3</div>
      <h2>Review &amp; Submit</h2>
      <p className="hint">Please check your answers. You can still edit anything below.</p>

      <div className="act-row" style={{ background: 'var(--blue-50)', borderColor: 'var(--blue-100)' }}>
        <div className="act-row-head">
          <div>
            <div className="act-no">Your Details</div>
            <div className="act-name">{employee.employee_name}</div>
            <div className="act-meta">
              {[employee.designation, employee.department].filter(Boolean).join(' · ')}
            </div>
          </div>
          <div className="row-tools">
            <button className="btn-link" onClick={onEditEmployee}>Edit</button>
          </div>
        </div>
        <div className="kv">
          <Row label="Employee ID" value={employee.employee_code} />
          <Row label="Phone Number" value={employee.phone} />
          <Row label="Section / Responsibility" value={employee.section} />
        </div>
      </div>

      <h3 style={{ marginTop: 22 }}>
        {activities.length} {activities.length === 1 ? 'Activity' : 'Activities'}
      </h3>

      {activities.map((a, i) => (
        <div className="act-row" key={i}>
          <div className="act-row-head">
            <div>
              <div className="act-no">Activity {i + 1}</div>
              <div className="act-name">{a.name}</div>
            </div>
            <div className="row-tools">
              <button className="btn-link" onClick={() => onEditActivity(i)}>Edit</button>
              <button className="btn-link btn-danger-link" onClick={() => onRemoveActivity(i)}>
                Remove
              </button>
            </div>
          </div>
          <div className="kv">
            <Row label="Why / when" value={a.purpose} />
            <Row label="Requested by" value={a.initiated_by} />
            <Row label="Process" value={a.process_steps} />
            <Row label="Tools used" value={a.tools} />
            <Row label="Other tool" value={a.tools_other} />
            <Row label="Documents received" value={a.inputs_received} />
            <Row label="Stored / updated in" value={a.storage_location} />
            <Row label="People involved" value={a.people_involved} />
            <Row label="Approvals" value={a.approvals} />
            <Row label="Frequency" value={a.frequency} />
            <Row label="Frequency (other)" value={a.frequency_other} />
            <Row label="Time per instance" value={a.duration} />
            <Row label="Times per month" value={a.volume_per_month} />
            <Row label="Most time consuming" value={a.time_consuming_parts} />
            <Row label="Difficulties" value={a.difficulties} />
            <Row label="Additional information" value={a.additional_notes} />
          </div>
        </div>
      ))}

      {error && <div className="notice bad" style={{ marginTop: 16 }}>{error}</div>}

      <div className="actions">
        <button className="btn btn-plain" onClick={onBack} disabled={submitting}>Back</button>
        <button className="btn btn-ghost" onClick={onAddActivity} disabled={submitting}>
          + Add Another Activity
        </button>
        <span className="spacer" />
        <button className="btn btn-lg" onClick={onSubmit} disabled={submitting}>
          {submitting ? 'Submitting…' : 'Submit Response'}
        </button>
      </div>
    </div>
  )
}
