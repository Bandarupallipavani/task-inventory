// Column definitions for the CSV exports, kept separate from the UI so they
// can be checked without a browser.

// One row per activity - this is the sheet to use for analysis.
export const ACTIVITY_COLUMNS = [
  { label: 'Submission ID',        get: (r) => r.submission_id },
  { label: 'Submitted At',         get: (r) => r.submitted_at },
  { label: 'Employee Name',        get: (r) => r.employee_name },
  { label: 'Employee ID',          get: (r) => r.employee_code },
  { label: 'Phone Number',         get: (r) => r.phone },
  { label: 'Department',           get: (r) => r.department },
  { label: 'Designation',          get: (r) => r.designation },
  { label: 'Section/Responsibility', get: (r) => r.section },
  { label: 'Activity No',          get: (r) => r.position },
  { label: '1. Activity Name',     get: (r) => r.name },
  { label: '2. Why/When Performed', get: (r) => r.purpose },
  { label: '3. Initiated By',      get: (r) => r.initiated_by },
  { label: 'B. Actual Working Process', get: (r) => r.process_steps },
  { label: '4. Tools Used',        get: (r) => r.tools },
  { label: '4a. Other Tool',       get: (r) => r.tools_other },
  { label: '5. Documents Received', get: (r) => r.inputs_received },
  { label: '6. Where Stored/Updated', get: (r) => r.storage_location },
  { label: '7. People/Departments Involved', get: (r) => r.people_involved },
  { label: '8. Approvals',         get: (r) => r.approvals },
  { label: '9. Frequency',         get: (r) => r.frequency },
  { label: '9a. Frequency (Other)', get: (r) => r.frequency_other },
  { label: '10. Time Per Instance', get: (r) => r.duration },
  { label: '11. Times Per Month',  get: (r) => r.volume_per_month },
  { label: '12. Most Time Consuming Parts', get: (r) => r.time_consuming_parts },
  { label: '13. Delays/Difficulties', get: (r) => r.difficulties },
  { label: '14. Additional Information', get: (r) => r.additional_notes }
]

// One row per employee submission.
export const EMPLOYEE_COLUMNS = [
  { label: 'Submission ID',  get: (s) => s.id },
  { label: 'Submitted At',   get: (s) => s.created_at },
  { label: 'Employee Name',  get: (s) => s.employee_name },
  { label: 'Employee ID',    get: (s) => s.employee_code },
  { label: 'Phone Number',   get: (s) => s.phone },
  { label: 'Department',     get: (s) => s.department },
  { label: 'Designation',    get: (s) => s.designation },
  { label: 'Section/Responsibility', get: (s) => s.section },
  { label: 'Activities Submitted', get: (s) => s.activities.length },
  { label: 'Activity Names', get: (s) => s.activities.map((a) => a.name).join(' | ') }
]

// Flattens nested submissions into one row per activity.
export function flattenActivities(submissions) {
  const rows = []
  submissions.forEach((s) => (s.activities || []).forEach((a) => rows.push({
    ...a,
    submission_id: s.id,
    submitted_at: s.created_at,
    employee_name: s.employee_name,
    employee_code: s.employee_code,
    phone: s.phone,
    department: s.department,
    designation: s.designation,
    section: s.section
  })))
  return rows
}
