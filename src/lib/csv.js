// Minimal, dependency-free CSV builder + browser download.
// Output opens directly in Excel (UTF-8 BOM included).

function cell(value) {
  if (value === null || value === undefined) return ''
  let text = Array.isArray(value) ? value.join(' | ') : String(value)
  text = text.replace(/\r\n/g, '\n')
  // Stop Excel treating an answer that starts with = + - @ as a formula.
  // The leading apostrophe is Excel's text marker and is not shown in the cell.
  if (/^[=+\-@\t\r]/.test(text)) text = "'" + text
  if (/[",\n]/.test(text)) {
    text = '"' + text.replace(/"/g, '""') + '"'
  }
  return text
}

export function toCsv(columns, rows) {
  const head = columns.map((c) => cell(c.label)).join(',')
  const body = rows.map((row) => columns.map((c) => cell(c.get(row))).join(','))
  return [head, ...body].join('\r\n')
}

export function downloadCsv(filename, csv) {
  const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

export function stamp() {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}`
}
