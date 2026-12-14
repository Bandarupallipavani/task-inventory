import React, { useEffect, useState } from 'react'
import { INSTITUTION } from './config.js'
import { supabase, isConfigured } from './lib/supabaseClient.js'
import Landing from './components/Landing.jsx'
import EmployeeStep from './components/EmployeeStep.jsx'
import ActivityForm, { emptyActivity } from './components/ActivityForm.jsx'
import ActivityList from './components/ActivityList.jsx'
import ReviewStep from './components/ReviewStep.jsx'
import Confirmation from './components/Confirmation.jsx'
import Admin from './pages/Admin.jsx'

const DRAFT_KEY = 'vnr_wf_draft_v1'
const LAST_KEY = 'vnr_wf_last_submission_v1'

const emptyEmployee = () => ({
  employee_name: '', employee_code: '', phone: '', department: '', designation: '', section: ''
})

function newToken() {
  if (window.crypto?.randomUUID) return window.crypto.randomUUID()
  return 'tok-' + Date.now() + '-' + Math.random().toString(36).slice(2, 10)
}

function loadDraft() {
  try {
    const raw = localStorage.getItem(DRAFT_KEY)
    if (!raw) return null
    const d = JSON.parse(raw)
    if (!d || typeof d !== 'object') return null
    return {
      employee: { ...emptyEmployee(), ...(d.employee || {}) },
      activities: Array.isArray(d.activities) ? d.activities : [],
      token: d.token || newToken()
    }
  } catch {
    return null
  }
}

function Header({ route }) {
  return (
    <header className="site-header">
      <div className="site-header-inner">
        <div className="brand">
          {INSTITUTION}
          <span>Institutional Workflow Discovery</span>
        </div>
        {route === 'admin'
          ? <a className="small" href="#/">Submission form</a>
          : <a className="small muted" href="#/admin">Project team</a>}
      </div>
    </header>
  )
}

export default function App() {
  const [route, setRoute] = useState(
    () => (window.location.hash.replace(/^#\/?/, '') === 'admin' ? 'admin' : 'form')
  )

  useEffect(() => {
    const onHash = () =>
      setRoute(window.location.hash.replace(/^#\/?/, '') === 'admin' ? 'admin' : 'form')
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  return (
    <>
      <Header route={route} />
      {!isConfigured && (
        <div className="wrap" style={{ paddingBottom: 0 }}>
          <div className="notice bad">
            <b>Not configured.</b> Set <code>VITE_SUPABASE_URL</code> and{' '}
            <code>VITE_SUPABASE_ANON_KEY</code> (see <code>.env.example</code>) and rebuild.
            Submissions cannot be saved until then.
          </div>
        </div>
      )}
      {route === 'admin' ? <Admin /> : <SubmissionFlow />}
      <div className="site-footer">
        {INSTITUTION} &mdash; temporary internal data collection for process improvement.
      </div>
    </>
  )
}

function SubmissionFlow() {
  const [stage, setStage] = useState('landing') // landing | employee | activities | editing | review | done
  const [employee, setEmployee] = useState(emptyEmployee)
  const [activities, setActivities] = useState([])
  const [token, setToken] = useState(newToken)
  const [editIndex, setEditIndex] = useState(null)
  const [returnTo, setReturnTo] = useState('activities')
  const [savedDraft, setSavedDraft] = useState(() => loadDraft())
  const [lastSubmission, setLastSubmission] = useState(() => {
    try { return JSON.parse(localStorage.getItem(LAST_KEY) || 'null') } catch { return null }
  })
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)

  const hasDraft = Boolean(
    savedDraft && (savedDraft.employee.employee_name || savedDraft.activities.length)
  )

  // keep an in-progress copy so a refresh or accidental close does not lose work
  useEffect(() => {
    if (stage === 'landing' || stage === 'done') return
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify({ employee, activities, token }))
    } catch { /* storage full or blocked - not fatal */ }
  }, [stage, employee, activities, token])

  useEffect(() => { window.scrollTo({ top: 0 }) }, [stage, editIndex])

  function startFresh() {
    setEmployee(emptyEmployee())
    setActivities([])
    setToken(newToken())
    setError('')
    setStage('employee')
  }

  function resumeDraft() {
    setEmployee(savedDraft.employee)
    setActivities(savedDraft.activities)
    setToken(savedDraft.token)
    setError('')
    setStage(savedDraft.activities.length ? 'activities' : 'employee')
  }

  function openActivity(index, from) {
    setEditIndex(index)
    setReturnTo(from)
    setStage('editing')
  }

  function saveActivity(activity) {
    const isNew = editIndex === null || editIndex >= activities.length
    if (isNew) {
      setActivities((list) => [...list, activity])
    } else {
      setActivities((list) => list.map((a, i) => (i === editIndex ? activity : a)))
    }
    setEditIndex(null)
    // after adding a brand new activity always show the list, so the employee
    // can decide whether to add another one or move on to the review
    setStage(isNew ? 'activities' : returnTo)
  }

  function removeActivity(i) {
    const name = activities[i]?.name || `Activity ${i + 1}`
    if (!window.confirm(`Remove "${name}"?`)) return
    const next = activities.filter((_, idx) => idx !== i)
    setActivities(next)
    if (next.length === 0) setStage('activities')
  }

  async function submit() {
    if (!isConfigured) {
      setError('The application is not connected to the database yet. Please inform the project team.')
      return
    }
    setSubmitting(true)
    setError('')
    try {
      const { data, error: rpcError } = await supabase.rpc('submit_workflow', {
        employee: { ...employee, client_token: token },
        activities
      })
      if (rpcError) throw rpcError

      const record = { id: data, at: new Date().toISOString(), count: activities.length }
      try {
        localStorage.removeItem(DRAFT_KEY)
        localStorage.setItem(LAST_KEY, JSON.stringify(record))
      } catch { /* ignore */ }
      setSavedDraft(null)
      setLastSubmission(record)
      setResult(record)
      setStage('done')
    } catch (err) {
      setError(
        (err?.message || 'Submission failed.') +
        ' Your answers are still here - please check your internet connection and try again.'
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="wrap">
      {stage !== 'landing' && stage !== 'done' && (
        <div className="steps">
          {[['Step 1', 'Your details'], ['Step 2', 'Activities'], ['Step 3', 'Review & submit']]
            .map(([n, label], i) => {
              const current =
                stage === 'employee' ? 0
                  : stage === 'review' ? 2
                    : 1
              return (
                <div
                  key={n}
                  className={`step-pill ${i === current ? 'active' : ''} ${i < current ? 'done' : ''}`}
                >
                  <b>{n}</b>{label}
                </div>
              )
            })}
        </div>
      )}

      {stage === 'landing' && (
        <>
          {lastSubmission && (
            <div className="notice">
              A response was already submitted from this device on{' '}
              {new Date(lastSubmission.at).toLocaleDateString()}. You may submit again if you
              have more activities to describe.
            </div>
          )}
          <Landing onStart={startFresh} hasDraft={hasDraft} onResume={resumeDraft} />
        </>
      )}

      {stage === 'employee' && (
        <EmployeeStep
          employee={employee}
          onChange={setEmployee}
          onBack={() => setStage('landing')}
          onNext={() => {
            if (activities.length) setStage('activities')
            else openActivity(0, 'activities')
          }}
        />
      )}

      {stage === 'activities' && (
        <ActivityList
          activities={activities}
          onAdd={() => openActivity(activities.length, 'activities')}
          onEdit={(i) => openActivity(i, 'activities')}
          onRemove={removeActivity}
          onBack={() => setStage('employee')}
          onNext={() => setStage('review')}
        />
      )}

      {stage === 'editing' && (
        <ActivityForm
          key={editIndex ?? 'new'}
          activity={editIndex !== null ? activities[editIndex] : emptyActivity()}
          index={editIndex ?? activities.length}
          total={activities.length}
          isNew={editIndex === null || editIndex >= activities.length}
          onSave={saveActivity}
          onCancel={() => {
            setEditIndex(null)
            setStage(activities.length ? returnTo : 'employee')
          }}
        />
      )}

      {stage === 'review' && (
        <ReviewStep
          employee={employee}
          activities={activities}
          submitting={submitting}
          error={error}
          onEditEmployee={() => setStage('employee')}
          onEditActivity={(i) => openActivity(i, 'review')}
          onRemoveActivity={removeActivity}
          onAddActivity={() => openActivity(activities.length, 'review')}
          onBack={() => setStage('activities')}
          onSubmit={submit}
        />
      )}

      {stage === 'done' && (
        <Confirmation
          submissionId={result?.id}
          activityCount={result?.count || 0}
          onRestart={() => { setResult(null); setStage('landing') }}
        />
      )}
    </main>
  )
}
