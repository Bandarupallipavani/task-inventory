import React from 'react'

export default function Confirmation({ submissionId, activityCount, onRestart }) {
  return (
    <div className="card center">
      <div style={{
        width: 52, height: 52, margin: '4px auto 14px', borderRadius: '50%',
        background: 'var(--blue-50)', border: '2px solid var(--ok)', color: 'var(--ok)',
        fontSize: 28, lineHeight: '48px', fontWeight: 700
      }}>&#10003;</div>
      <h2>Thank you. Your response has been submitted.</h2>
      <p className="muted">
        {activityCount} {activityCount === 1 ? 'activity was' : 'activities were'} recorded
        successfully. The project team will review your inputs.
      </p>
      <p className="small muted">
        Reference number:<br />
        <code>{submissionId}</code>
      </p>
      <div className="actions" style={{ justifyContent: 'center' }}>
        <button className="btn btn-ghost" onClick={onRestart}>
          Submit another response
        </button>
      </div>
    </div>
  )
}
