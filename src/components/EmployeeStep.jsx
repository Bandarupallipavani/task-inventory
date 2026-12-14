import React, { useState } from 'react'
import { DEPARTMENTS } from '../config.js'
import { TextField, SelectField } from './Fields.jsx'

export default function EmployeeStep({ employee, onChange, onNext, onBack }) {
  const [errors, setErrors] = useState({})
  const set = (key) => (val) => onChange({ ...employee, [key]: val })

  function next() {
    const e = {}
    if (!employee.employee_name?.trim()) e.employee_name = 'Please enter your name.'
    if (!employee.department) e.department = 'Please select your department.'
    if (!employee.designation?.trim()) e.designation = 'Please enter your designation.'
    setErrors(e)
    if (Object.keys(e).length === 0) onNext()
  }

  return (
    <div className="card">
      <div className="step-count">Step 1 of 3</div>
      <h2>Your Details</h2>
      <p className="hint">We will ask for these details only once.</p>

      <div className="grid-2">
        <TextField
          id="emp-name" label="Employee Name" required
          value={employee.employee_name} onChange={set('employee_name')}
          error={errors.employee_name}
        />
        <TextField
          id="emp-code" label="Employee ID" hint="Optional"
          value={employee.employee_code} onChange={set('employee_code')}
        />
      </div>

      <SelectField
        id="emp-dept" label="Department" required options={DEPARTMENTS}
        value={employee.department} onChange={set('department')}
        error={errors.department}
      />

      <div className="grid-2">
        <TextField
          id="emp-desg" label="Designation" required
          placeholder="e.g. Assistant Professor, Office Superintendent"
          value={employee.designation} onChange={set('designation')}
          error={errors.designation}
        />
        <TextField
          id="emp-section" label="Section / Responsibility" hint="Optional"
          placeholder="e.g. Examination records, Admissions desk"
          value={employee.section} onChange={set('section')}
        />
      </div>

      <div className="actions">
        <button className="btn btn-plain" onClick={onBack}>Back</button>
        <span className="spacer" />
        <button className="btn" onClick={next}>Continue to Activities</button>
      </div>
    </div>
  )
}
