// Column definitions for the CSV and Excel exports, kept separate from the UI
// so they can be checked without a browser.
//
// `width` and `type` are read only by the .xlsx export - toCsv() looks at
// `label` and `get` and ignores the rest, so both exports stay in step from
// this one list.
//   type 'date'   -> a real Excel date cell, shown as dd-mmm-yyyy hh:mm
//   type 'number' -> a numeric cell that can be summed and sorted
//   no type       -> text, which is what keeps a phone number's shape

// One row per activity - this is the sheet to use for analysis.
export const ACTIVITY_COLUMNS = [
  { label: 'Submission ID',        get: (r) => r.submission_id, width: 38 },
  { label: 'Submitted At',         get: (r) => r.submitted_at, type: 'date', width: 18 },
  { label: 'Employee Name',        get: (r) => r.employee_name, width: 22 },
  { label: 'Employee ID',          get: (r) => r.employee_code, width: 14 },
  { label: 'Phone Number',         get: (r) => r.phone, width: 14 },
  { label: 'Department',           get: (r) => r.department, width: 30 },
  { label: 'Designation',          get: (r) => r.designation, width: 22 },
  { label: 'Section/Responsibility', get: (r) => r.section, width: 26 },
  { label: 'Activity No',          get: (r) => r.position, type: 'number', width: 10 },
  { label: '1. Activity Name',     get: (r) => r.name, width: 30 },
  { label: '2. Why/When Performed', get: (r) => r.purpose, width: 45 },
  { label: '3. Initiated By',      get: (r) => r.initiated_by, width: 20 },
  { label: 'B. Actual Working Process', get: (r) => r.process_steps, width: 45 },
  { label: '4. Tools Used',        get: (r) => r.tools, width: 20 },
  { label: '4a. Other Tool',       get: (r) => r.tools_other, width: 20 },
  { label: '5. Documents Received', get: (r) => r.inputs_received, width: 45 },
  { label: '6. Where Stored/Updated', get: (r) => r.storage_location, width: 45 },
  { label: '7. People/Departments Involved', get: (r) => r.people_involved, width: 45 },
  { label: '8. Approvals',         get: (r) => r.approvals, width: 45 },
  { label: '9. Frequency',         get: (r) => r.frequency, width: 20 },
  { label: '9a. Frequency (Other)', get: (r) => r.frequency_other, width: 20 },
  { label: '10. Time Per Instance', get: (r) => r.duration, width: 20 },
  { label: '11. Times Per Month',  get: (r) => r.volume_per_month, width: 20 },
  { label: '12. Most Time Consuming Parts', get: (r) => r.time_consuming_parts, width: 45 },
  { label: '13. Delays/Difficulties', get: (r) => r.difficulties, width: 45 },
  { label: '14. Additional Information', get: (r) => r.additional_notes, width: 45 }
]

// One row per employee submission.
export const EMPLOYEE_COLUMNS = [
  { label: 'Submission ID',  get: (s) => s.id, width: 38 },
  { label: 'Submitted At',   get: (s) => s.created_at, type: 'date', width: 18 },
  { label: 'Employee Name',  get: (s) => s.employee_name, width: 22 },
  { label: 'Employee ID',    get: (s) => s.employee_code, width: 14 },
  { label: 'Phone Number',   get: (s) => s.phone, width: 14 },
  { label: 'Department',     get: (s) => s.department, width: 30 },
  { label: 'Designation',    get: (s) => s.designation, width: 22 },
  { label: 'Section/Responsibility', get: (s) => s.section, width: 26 },
  { label: 'Activities Submitted', get: (s) => s.activities.length, type: 'number', width: 12 },
  { label: 'Activity Names', get: (s) => s.activities.map((a) => a.name).join(' | '), width: 50 }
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
