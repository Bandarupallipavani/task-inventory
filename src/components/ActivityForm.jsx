import React, { useState } from 'react'
import {
  TOOL_OPTIONS, FREQUENCY_OPTIONS, DURATION_OPTIONS, PROCESS_EXAMPLE
} from '../config.js'
import { TextField, TextArea, SelectField, CheckGroup } from './Fields.jsx'

export const emptyActivity = () => ({
  name: '', purpose: '', initiated_by: '', process_steps: '',
  tools: [], tools_other: '', inputs_received: '', storage_location: '',
  people_involved: '', approvals: '', frequency: '', frequency_other: '',
  duration: '', volume_per_month: '', time_consuming_parts: '',
  difficulties: '', additional_notes: ''
})

function Group({ letter, title, children }) {
  return (
    <section style={{ marginTop: 26 }}>
      <h3 style={{ borderBottom: '1px solid var(--line)', paddingBottom: 8, marginBottom: 16 }}>
        {letter}. {title}
      </h3>
      {children}
    </section>
  )
}

export default function ActivityForm({ activity, index, total, isNew, onSave, onCancel }) {
  const [draft, setDraft] = useState(activity || emptyActivity())
  const [errors, setErrors] = useState({})

  const set = (key) => (val) => setDraft((d) => ({ ...d, [key]: val }))

  const toggleTool = (tool) =>
    setDraft((d) => ({
      ...d,
      tools: d.tools.includes(tool) ? d.tools.filter((t) => t !== tool) : [...d.tools, tool]
    }))

  function save() {
    const e = {}
    if (!draft.name?.trim()) e.name = 'Please enter the activity name.'
    if (!draft.process_steps?.trim()) {
      e.process_steps = 'Please describe how you perform this activity. This is the most important answer.'
    }
    setErrors(e)
    if (Object.keys(e).length > 0) {
      window.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }
    onSave({ ...draft, name: draft.name.trim() })
  }

  return (
    <div className="card">
      <div className="step-count">Step 2 of 3</div>
      <h2>{isNew ? `Activity ${index + 1}` : `Edit Activity ${index + 1}`}</h2>
      <p className="hint">
        {isNew && total > 0
          ? `You have already added ${total} ${total === 1 ? 'activity' : 'activities'}.`
          : 'Describe one activity you perform. You can add more afterwards.'}
      </p>

      {Object.keys(errors).length > 0 && (
        <div className="notice bad">Please complete the highlighted answers below.</div>
      )}

      <Group letter="A" title="Activity Details">
        <TextField
          id="act-name" label="1. What is the name of the activity or task?" required
          placeholder="e.g. Issuing bonafide certificates to students"
          value={draft.name} onChange={set('name')} error={errors.name}
        />
        <TextArea
          id="act-purpose" label="2. Why or when do you perform this activity?"
          placeholder="e.g. Whenever a student applies for a passport, bank loan or scholarship."
          value={draft.purpose} onChange={set('purpose')}
        />
        <TextField
          id="act-init" label="3. Who usually initiates or requests this work?"
          placeholder="e.g. Students, HoD, Principal's office, external agency"
          value={draft.initiated_by} onChange={set('initiated_by')}
        />
      </Group>

      <Group letter="B" title="Actual Working Process">
        <TextArea
          id="act-steps" tall required
          label="Please explain how you perform this activity, starting from when you receive the request until the work is completed."
          hint="Please write the real steps you follow, not just the name of the activity. Numbered points are easiest to read."
          placeholder={PROCESS_EXAMPLE}
          value={draft.process_steps} onChange={set('process_steps')}
          error={errors.process_steps}
        />
      </Group>

      <Group letter="C" title="Tools and Documents">
        <CheckGroup
          label="4. What do you use to perform this activity?"
          hint="Select all that apply."
          options={TOOL_OPTIONS}
          selected={draft.tools}
          onToggle={toggleTool}
        />
        {draft.tools.includes('Other') && (
          <TextField
            id="act-tools-other" label="Please specify the other tool"
            value={draft.tools_other} onChange={set('tools_other')}
          />
        )}
        <TextArea
          id="act-inputs" label="5. What documents or information do you receive?"
          placeholder="e.g. Application form, fee receipt copy, ID proof"
          value={draft.inputs_received} onChange={set('inputs_received')}
        />
        <TextArea
          id="act-store" label="6. Where do you store or update the information after completing the activity?"
          placeholder="e.g. Department Excel sheet on the office computer, and a physical register"
          value={draft.storage_location} onChange={set('storage_location')}
        />
      </Group>

      <Group letter="D" title="People and Approvals">
        <TextArea
          id="act-people" label="7. Which other employees or departments are involved?"
          placeholder="e.g. Accounts section for fee verification, HoD for signature"
          value={draft.people_involved} onChange={set('people_involved')}
        />
        <TextArea
          id="act-appr" label="8. Does this activity require approval? If yes, mention who approves it and at which stage."
          placeholder="e.g. HoD approves after verification, Principal signs the final certificate"
          value={draft.approvals} onChange={set('approvals')}
        />
      </Group>

      <Group letter="E" title="Frequency and Time">
        <div className="grid-2">
          <SelectField
            id="act-freq" label="9. How frequently do you perform this activity?"
            options={FREQUENCY_OPTIONS}
            value={draft.frequency} onChange={set('frequency')}
          />
          <SelectField
            id="act-dur" label="10. Approximately how much time does one instance take?"
            options={DURATION_OPTIONS}
            value={draft.duration} onChange={set('duration')}
          />
        </div>
        {draft.frequency === 'Other' && (
          <TextField
            id="act-freq-other" label="Please specify the frequency"
            value={draft.frequency_other} onChange={set('frequency_other')}
          />
        )}
        <TextField
          id="act-vol" label="11. Approximately how many times do you perform it in a typical month?"
          hint="Optional" placeholder="e.g. 20"
          value={draft.volume_per_month} onChange={set('volume_per_month')}
        />
      </Group>

      <Group letter="F" title="Challenges">
        <TextArea
          id="act-slow" label="12. Which parts of this activity take the most time or require repeated effort?"
          placeholder="e.g. Searching old records in registers to verify details"
          value={draft.time_consuming_parts} onChange={set('time_consuming_parts')}
        />
        <TextArea
          id="act-diff" label="13. Do you face any delays, difficulties, repeated data entry, manual verification, or follow-ups?"
          placeholder="e.g. The same student data has to be entered in three different sheets"
          value={draft.difficulties} onChange={set('difficulties')}
        />
        <TextArea
          id="act-notes" label="14. Any additional information?" hint="Optional"
          value={draft.additional_notes} onChange={set('additional_notes')}
        />
      </Group>

      <div className="actions">
        <button className="btn btn-plain" onClick={onCancel}>Cancel</button>
        <span className="spacer" />
        <button className="btn" onClick={save}>
          {isNew ? 'Save Activity' : 'Save Changes'}
        </button>
      </div>
    </div>
  )
}
