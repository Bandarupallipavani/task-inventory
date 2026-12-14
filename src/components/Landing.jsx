import React from 'react'
import { INSTITUTION } from '../config.js'

export default function Landing({ onStart, hasDraft, onResume }) {
  return (
    <div className="card">
      <h1>{INSTITUTION} &ndash; Institutional Workflow Discovery</h1>
      <p className="lede">
        Help us understand how work is currently performed in your department. Your inputs
        will help identify opportunities to simplify processes and improve institutional
        efficiency.
      </p>

      <h3 style={{ marginTop: 24 }}>What we are asking for</h3>
      <ul className="points">
        <li>Share the activities you regularly perform.</li>
        <li>Describe the actual steps involved.</li>
        <li>Mention the tools, documents, approvals, and challenges.</li>
        <li>You can add multiple activities before submitting.</li>
      </ul>

      <div className="notice" style={{ marginTop: 22 }}>
        We are not asking for your department&rsquo;s official responsibilities &mdash; we already
        have those. Please describe what <b>you actually do</b>, step by step, in your own words.
        It takes about 5&ndash;10 minutes per activity.
      </div>

      <div className="actions">
        <button className="btn btn-lg" onClick={onStart}>Start Submission</button>
        {hasDraft && (
          <button className="btn btn-ghost btn-lg" onClick={onResume}>
            Continue saved draft
          </button>
        )}
      </div>
    </div>
  )
}
