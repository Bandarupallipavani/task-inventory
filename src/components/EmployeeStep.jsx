import React, { useState } from 'react'
import { DEPARTMENTS } from '../config.js'
import { TextField, SelectField } from './Fields.jsx'

// Phone is optional, but if something is typed it must look like a real
// Indian mobile number: 10 digits starting 6-9, with an optional +91 / 0
// prefix and any spaces or dashes the person felt like adding.
// To make it compulsory, add this line to the checks in next():
//   if (!employee.phone?.trim()) e.phone = 'Please enter your phone number.'
export function normalisePhone(raw) {
  const digits = (raw || '').replace(/\D/g, '')
  // Strip a country/trunk code only when the length proves it is one: plain
  // 9123456789 is a valid number that merely starts with 91, and must survive.
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2)
  if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1)
  return digits
}

export function isValidPhone(raw) {
  return /^[6-9]\d{9}$/.test(normalisePhone(raw))
}

export default function EmployeeStep({ employee, onChange, onNext, onBack }) {
  const [errors, setErrors] = useState({})
  const set = (key) => (val) => onChange({ ...employee, [key]: val })

  function next() {
    const e = {}
    if (!employee.employee_name?.trim()) e.employee_name = 'Please enter your name.'
    if (!employee.department) e.department = 'Please select your department.'
    if (!employee.designation?.trim()) e.designation = 'Please enter your designation.'
    if (employee.phone?.trim() && !isValidPhone(employee.phone)) {
      e.phone = 'Please enter a 10-digit mobile number, or leave this blank.'
    }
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

      <div className="grid-2">
        <TextField
          id="emp-phone" label="Phone Number" hint="Optional - only if we may contact you about your answers"
          type="tel" inputMode="tel" maxLength={14} autoComplete="tel"
          placeholder="e.g. 98765 43210"
          value={employee.phone} onChange={set('phone')}
          error={errors.phone}
        />
        <span />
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
