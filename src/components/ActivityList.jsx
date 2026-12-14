import React from 'react'

function Summary({ activity }) {
  const bits = [activity.frequency, activity.duration].filter(Boolean)
  return (
    <>
      <div className="act-name">{activity.name}</div>
      {bits.length > 0 && <div className="act-meta">{bits.join(' · ')}</div>}
      {activity.tools?.length > 0 && (
        <div style={{ marginTop: 6 }}>
          {activity.tools.map((t) => <span className="tag" key={t}>{t}</span>)}
        </div>
      )}
    </>
  )
}

export default function ActivityList({ activities, onAdd, onEdit, onRemove, onBack, onNext }) {
  return (
    <div className="card">
      <div className="step-count">Step 2 of 3</div>
      <h2>Your Activities</h2>
      <p className="hint">
        Add every activity you regularly perform. You do not need to re-enter your details.
      </p>

      {activities.length === 0 && (
        <div className="notice warn">No activities added yet. Please add at least one.</div>
      )}

      {activities.map((a, i) => (
        <div className="act-row" key={i}>
          <div className="act-row-head">
            <div>
              <div className="act-no">Activity {i + 1}</div>
              <Summary activity={a} />
            </div>
            <div className="row-tools">
              <button className="btn-link" onClick={() => onEdit(i)}>Edit</button>
              <button
                className="btn-link btn-danger-link"
                onClick={() => onRemove(i)}
              >
                Remove
              </button>
            </div>
          </div>
        </div>
      ))}

      <div className="actions">
        <button className="btn btn-plain" onClick={onBack}>Back</button>
        <button className="btn btn-ghost" onClick={onAdd}>+ Add Another Activity</button>
        <span className="spacer" />
        <button className="btn" onClick={onNext} disabled={activities.length === 0}>
          Review &amp; Submit
        </button>
      </div>
    </div>
  )
}
