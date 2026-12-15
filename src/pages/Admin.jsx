import React, { useEffect, useMemo, useState } from 'react'
import { supabase, isConfigured } from '../lib/supabaseClient.js'
import { DEPARTMENTS } from '../config.js'
import { toCsv, downloadCsv, stamp } from '../lib/csv.js'
import { downloadXlsx } from '../lib/xlsx.js'
import { ACTIVITY_COLUMNS, EMPLOYEE_COLUMNS, flattenActivities } from '../lib/exportColumns.js'

/* ---------------- login ---------------- */

function Login({ onDone }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function signIn(e) {
    e.preventDefault()
    setBusy(true); setError('')
    const { error: authError } = await supabase.auth.signInWithPassword({ email, password })
    setBusy(false)
    if (authError) setError(authError.message)
    else onDone()
  }

  return (
    <main className="wrap">
      <div className="card login-box">
        <h2>Project Team Access</h2>
        <p className="hint">Sign in with the account created for this exercise.</p>
        <form onSubmit={signIn}>
          <div className="field">
            <label className="field-label" htmlFor="adm-email">Email</label>
            <input id="adm-email" type="email" value={email} autoComplete="username"
              onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="adm-pw">Password</label>
            <input id="adm-pw" type="password" value={password} autoComplete="current-password"
              onChange={(e) => setPassword(e.target.value)} />
          </div>
          {error && <div className="err">{error}</div>}
          <div className="actions">
            <button className="btn" type="submit" disabled={busy || !email || !password}>
              {busy ? 'Signing in…' : 'Sign In'}
            </button>
          </div>
        </form>
      </div>
    </main>
  )
}

/* ---------------- detail rows ---------------- */

function Detail({ label, value }) {
  if (!value || (Array.isArray(value) && value.length === 0)) return null
  const text = Array.isArray(value) ? value.join(', ') : String(value)
  return <div><b>{label}:</b> <span className="pre">{text}</span></div>
}

function SubmissionCard({ submission, matcher }) {
  const [open, setOpen] = useState(false)
  const acts = submission.activities
  return (
    <div className="act-row">
      <div className="act-row-head">
        <div>
          <div className="act-name">{submission.employee_name}</div>
          <div className="act-meta">
            {[submission.designation, submission.department].filter(Boolean).join(' · ')}
            {submission.employee_code ? ` · ID ${submission.employee_code}` : ''}
            {submission.phone ? ` · ${submission.phone}` : ''}
          </div>
          <div className="act-meta">
            {acts.length} {acts.length === 1 ? 'activity' : 'activities'} &middot;{' '}
            {new Date(submission.created_at).toLocaleString()}
          </div>
        </div>
        <div className="row-tools">
          <button className="btn-link" onClick={() => setOpen((o) => !o)}>
            {open ? 'Hide' : 'View'}
          </button>
        </div>
      </div>

      {!open && (
        <div style={{ marginTop: 8 }}>
          {acts.map((a) => (
            <span className="tag" key={a.id}
              style={matcher && matcher(a.name)
                ? { background: '#fff6d8', borderColor: '#e2c877' } : undefined}>
              {a.name}
            </span>
          ))}
        </div>
      )}

      {open && acts.map((a) => (
        <div key={a.id} style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid var(--line)' }}>
          <div className="act-no">Activity {a.position}</div>
          <div className="act-name">{a.name}</div>
          <div className="kv">
            <Detail label="Why / when" value={a.purpose} />
            <Detail label="Initiated by" value={a.initiated_by} />
            <Detail label="Process" value={a.process_steps} />
            <Detail label="Tools" value={a.tools} />
            <Detail label="Other tool" value={a.tools_other} />
            <Detail label="Documents received" value={a.inputs_received} />
            <Detail label="Stored / updated in" value={a.storage_location} />
            <Detail label="People involved" value={a.people_involved} />
            <Detail label="Approvals" value={a.approvals} />
            <Detail label="Frequency" value={a.frequency} />
            <Detail label="Frequency (other)" value={a.frequency_other} />
            <Detail label="Time per instance" value={a.duration} />
            <Detail label="Times per month" value={a.volume_per_month} />
            <Detail label="Most time consuming" value={a.time_consuming_parts} />
            <Detail label="Difficulties" value={a.difficulties} />
            <Detail label="Additional information" value={a.additional_notes} />
          </div>
        </div>
      ))}
    </div>
  )
}

/* ---------------- dashboard ---------------- */

function Dashboard({ onSignOut }) {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [dept, setDept] = useState('')
  const [query, setQuery] = useState('')

  async function load() {
    setLoading(true); setError('')
    const { data, error: qError } = await supabase
      .from('submissions')
      .select('*, activities(*)')
      .order('created_at', { ascending: false })
    if (qError) setError(qError.message)
    else {
      setRows((data || []).map((s) => ({
        ...s,
        activities: [...(s.activities || [])].sort((a, b) => a.position - b.position)
      })))
    }
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  const departments = useMemo(() => {
    const found = new Set(rows.map((r) => r.department).filter(Boolean))
    return [...new Set([...found, ...DEPARTMENTS])].filter((d) => found.has(d)).sort()
  }, [rows])

  const needle = query.trim().toLowerCase()
  const matcher = needle ? (name) => (name || '').toLowerCase().includes(needle) : null

  const filtered = useMemo(() => rows.filter((r) => {
    if (dept && r.department !== dept) return false
    if (needle) {
      return r.activities.some((a) => (a.name || '').toLowerCase().includes(needle))
    }
    return true
  }), [rows, dept, needle])

  const activityCount = filtered.reduce((n, r) => n + r.activities.length, 0)
  const totalActivities = rows.reduce((n, r) => n + r.activities.length, 0)

  function exportExcel() {
    downloadXlsx(`vnrvjiet_workflow_${stamp()}.xlsx`, [
      { name: 'Activities', columns: ACTIVITY_COLUMNS, rows: flattenActivities(filtered) },
      { name: 'Employees',  columns: EMPLOYEE_COLUMNS, rows: filtered }
    ])
  }

  function exportActivities() {
    const flat = flattenActivities(filtered)
    downloadCsv(`vnrvjiet_workflow_activities_${stamp()}.csv`, toCsv(ACTIVITY_COLUMNS, flat))
  }

  function exportEmployees() {
    downloadCsv(`vnrvjiet_workflow_employees_${stamp()}.csv`, toCsv(EMPLOYEE_COLUMNS, filtered))
  }

  return (
    <main className="wrap wrap-wide">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <h1>Collected Responses</h1>
        <button className="btn btn-plain btn-sm" onClick={onSignOut}>Sign out</button>
      </div>

      <div className="stat-row" style={{ marginTop: 14 }}>
        <div className="stat">
          <div className="n">{rows.length}</div>
          <div className="l">Employees submitted</div>
        </div>
        <div className="stat">
          <div className="n">{totalActivities}</div>
          <div className="l">Activities collected</div>
        </div>
        <div className="stat">
          <div className="n">{departments.length}</div>
          <div className="l">Departments covered</div>
        </div>
        <div className="stat">
          <div className="n">{filtered.length} / {activityCount}</div>
          <div className="l">Shown (employees / activities)</div>
        </div>
      </div>

      <div className="card card-tight">
        <div className="toolbar">
          <div className="field">
            <label className="field-label" htmlFor="f-dept">Department</label>
            <select id="f-dept" value={dept} onChange={(e) => setDept(e.target.value)}>
              <option value="">All departments</option>
              {departments.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
          </div>
          <div className="field">
            <label className="field-label" htmlFor="f-q">Search activity name</label>
            <input id="f-q" type="text" value={query} placeholder="e.g. certificate"
              onChange={(e) => setQuery(e.target.value)} />
          </div>
          <button className="btn" onClick={exportExcel} disabled={filtered.length === 0}>
            Export to Excel (.xlsx)
          </button>
          <button className="btn btn-ghost" onClick={exportActivities} disabled={activityCount === 0}>
            Export Activities (CSV)
          </button>
          <button className="btn btn-ghost" onClick={exportEmployees} disabled={filtered.length === 0}>
            Export Employees (CSV)
          </button>
          <button className="btn btn-plain" onClick={load} disabled={loading}>Refresh</button>
        </div>
        <p className="small muted" style={{ margin: 0 }}>
          Export uses the current filters. The Excel file has two sheets:
          Activities (one row per activity &mdash; the sheet to use for analysis)
          and Employees.
        </p>
      </div>

      {loading && <div className="card">Loading responses&hellip;</div>}
      {error && <div className="notice bad">{error}</div>}

      {!loading && !error && filtered.length === 0 && (
        <div className="card muted">No submissions match the current filters.</div>
      )}

      {!loading && filtered.map((s) => (
        <SubmissionCard key={s.id} submission={s} matcher={matcher} />
      ))}
    </main>
  )
}

/* ---------------- page ---------------- */

export default function Admin() {
  const [session, setSession] = useState(null)
  const [checking, setChecking] = useState(true)

  useEffect(() => {
    if (!isConfigured) { setChecking(false); return }
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setChecking(false)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => sub.subscription.unsubscribe()
  }, [])

  if (!isConfigured) {
    return (
      <main className="wrap">
        <div className="card">Admin access needs the Supabase keys to be configured.</div>
      </main>
    )
  }
  if (checking) return <main className="wrap"><div className="card">Checking access&hellip;</div></main>
  if (!session) return <Login onDone={() => {}} />

  return <Dashboard onSignOut={() => supabase.auth.signOut()} />
}
