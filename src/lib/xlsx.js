// Minimal, dependency-free .xlsx (SpreadsheetML) writer + browser download.
//
// Why hand-rolled instead of SheetJS/exceljs: this app ships to a static host
// and the whole bundle is downloaded by every employee on the survey page.
// A workbook of plain cells needs so little of those libraries that carrying
// them is not worth the kilobytes.
//
// The zip entries are STORED (uncompressed). Deflate would need an actual
// compressor; Excel, LibreOffice, Numbers, Google Sheets and openpyxl all
// read stored entries happily. The files are small and compress again in
// transit, so the only cost is bytes on disk.
//
// Text is written as inline strings (t="inlineStr") rather than a shared
// string table. That keeps the writer simple and, more importantly, means an
// answer beginning with = is a string in the file itself - Excel never has a
// chance to read it as a formula, so no apostrophe prefix is needed.

// ---------------------------------------------------------------------
// CRC32 - needed because we write the zip headers ourselves
// ---------------------------------------------------------------------

const CRC_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let i = 0; i < 256; i++) {
    let c = i
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    table[i] = c >>> 0
  }
  return table
})()

function crc32(bytes) {
  let c = 0xffffffff
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

// ---------------------------------------------------------------------
// Zip container (stored entries only)
// ---------------------------------------------------------------------

const encoder = new TextEncoder()

function dosDateTime(d) {
  const time = (d.getHours() << 11) | (d.getMinutes() << 5) | (Math.floor(d.getSeconds() / 2))
  const date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()
  return { time, date }
}

function zipStored(files) {
  const { time, date } = dosDateTime(new Date())
  const chunks = []
  const central = []
  let offset = 0

  for (const file of files) {
    const name = encoder.encode(file.name)
    const data = file.data
    const crc = crc32(data)

    const local = new DataView(new ArrayBuffer(30))
    local.setUint32(0, 0x04034b50, true)   // local file header signature
    local.setUint16(4, 20, true)           // version needed
    local.setUint16(6, 0x0800, true)       // flags: UTF-8 names
    local.setUint16(8, 0, true)            // method 0 = stored
    local.setUint16(10, time, true)
    local.setUint16(12, date, true)
    local.setUint32(14, crc, true)
    local.setUint32(18, data.length, true) // compressed size
    local.setUint32(22, data.length, true) // uncompressed size
    local.setUint16(26, name.length, true)
    local.setUint16(28, 0, true)           // extra field length

    chunks.push(new Uint8Array(local.buffer), name, data)

    const dir = new DataView(new ArrayBuffer(46))
    dir.setUint32(0, 0x02014b50, true)     // central directory signature
    dir.setUint16(4, 20, true)             // version made by
    dir.setUint16(6, 20, true)             // version needed
    dir.setUint16(8, 0x0800, true)
    dir.setUint16(10, 0, true)
    dir.setUint16(12, time, true)
    dir.setUint16(14, date, true)
    dir.setUint32(16, crc, true)
    dir.setUint32(20, data.length, true)
    dir.setUint32(24, data.length, true)
    dir.setUint16(28, name.length, true)
    dir.setUint16(30, 0, true)             // extra
    dir.setUint16(32, 0, true)             // comment
    dir.setUint16(34, 0, true)             // disk number
    dir.setUint16(36, 0, true)             // internal attrs
    dir.setUint32(38, 0, true)             // external attrs
    dir.setUint32(42, offset, true)        // offset of local header

    central.push(new Uint8Array(dir.buffer), name)
    offset += 30 + name.length + data.length
  }

  const centralSize = central.reduce((n, part) => n + part.length, 0)

  const end = new DataView(new ArrayBuffer(22))
  end.setUint32(0, 0x06054b50, true)       // end of central directory
  end.setUint16(4, 0, true)
  end.setUint16(6, 0, true)
  end.setUint16(8, files.length, true)
  end.setUint16(10, files.length, true)
  end.setUint32(12, centralSize, true)
  end.setUint32(16, offset, true)
  end.setUint16(20, 0, true)               // comment length

  const parts = [...chunks, ...central, new Uint8Array(end.buffer)]
  const total = parts.reduce((n, part) => n + part.length, 0)
  const out = new Uint8Array(total)
  let at = 0
  for (const part of parts) { out.set(part, at); at += part.length }
  return out
}

// ---------------------------------------------------------------------
// XML helpers
// ---------------------------------------------------------------------

const MAX_CELL = 32767 // Excel's hard limit on characters in one cell

// XML 1.0 forbids most control characters outright - they cannot be escaped,
// only removed, or the file will not open. Lone surrogates go too.
// eslint-disable-next-line no-control-regex
const FORBIDDEN = /[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?:[^\uD800-\uDBFF]|^)[\uDC00-\uDFFF]/g

function cleanText(value) {
  let text = String(value)
  text = text.replace(FORBIDDEN, (match) => (match.length > 1 ? match[0] : ''))
  if (text.length > MAX_CELL) text = text.slice(0, MAX_CELL)
  return text
}

function escapeXml(text) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function columnLetter(index) {
  let n = index + 1
  let name = ''
  while (n > 0) {
    const rem = (n - 1) % 26
    name = String.fromCharCode(65 + rem) + name
    n = Math.floor((n - 1) / 26)
  }
  return name
}

// Excel keeps dates as days since 1899-12-30. Built from the local calendar
// fields so the sheet shows the same wall-clock time the admin page shows,
// rather than shifting everything to UTC.
function excelSerial(d) {
  const local = Date.UTC(
    d.getFullYear(), d.getMonth(), d.getDate(),
    d.getHours(), d.getMinutes(), d.getSeconds(), d.getMilliseconds()
  )
  const epoch = Date.UTC(1899, 11, 30)
  return (local - epoch) / 86400000
}

function toDate(value) {
  if (value instanceof Date) return isNaN(value.getTime()) ? null : value
  if (value === null || value === undefined || value === '') return null
  const d = new Date(value)
  return isNaN(d.getTime()) ? null : d
}

// ---------------------------------------------------------------------
// Style indexes, matching the cellXfs order written in styles.xml below
// ---------------------------------------------------------------------

const STYLE_TEXT = 0
const STYLE_HEADER = 1
const STYLE_DATE = 2
const STYLE_NUMBER = 3

const HEADER_FILL = '1F4E8C'

function stylesXml() {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<numFmts count="1"><numFmt numFmtId="164" formatCode="dd-mmm-yyyy hh:mm"/></numFmts>
<fonts count="2">
<font><sz val="11"/><color theme="1"/><name val="Calibri"/><family val="2"/><scheme val="minor"/></font>
<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/><family val="2"/><scheme val="minor"/></font>
</fonts>
<fills count="3">
<fill><patternFill patternType="none"/></fill>
<fill><patternFill patternType="gray125"/></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FF${HEADER_FILL}"/><bgColor indexed="64"/></patternFill></fill>
</fills>
<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="4">
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>
<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>
<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment vertical="top"/></xf>
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top"/></xf>
</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`
}

// ---------------------------------------------------------------------
// Worksheet
// ---------------------------------------------------------------------

function cellXml(ref, value, type) {
  if (type === 'date') {
    const d = toDate(value)
    if (d === null) return ''
    return `<c r="${ref}" s="${STYLE_DATE}"><v>${excelSerial(d)}</v></c>`
  }

  if (type === 'number') {
    if (value === null || value === undefined || value === '') return ''
    const n = typeof value === 'number' ? value : Number(String(value).trim())
    if (!Number.isFinite(n)) {
      // Not actually a number - keep whatever was there rather than lose it.
      return `<c r="${ref}" s="${STYLE_TEXT}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(cleanText(value))}</t></is></c>`
    }
    return `<c r="${ref}" s="${STYLE_NUMBER}"><v>${n}</v></c>`
  }

  if (value === null || value === undefined) return ''
  const text = cleanText(Array.isArray(value) ? value.join(', ') : value)
  if (text === '') return ''
  return `<c r="${ref}" s="${STYLE_TEXT}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(text)}</t></is></c>`
}

function sheetXml(sheet) {
  const { columns, rows } = sheet
  const lastCol = columnLetter(Math.max(columns.length - 1, 0))
  const lastRow = rows.length + 1

  const cols = columns
    .map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${c.width || 20}" customWidth="1"/>`)
    .join('')

  const header = columns
    .map((c, i) => `<c r="${columnLetter(i)}1" s="${STYLE_HEADER}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(cleanText(c.label))}</t></is></c>`)
    .join('')

  const body = rows.map((row, r) => {
    const cells = columns
      .map((c, i) => cellXml(`${columnLetter(i)}${r + 2}`, c.get(row), c.type))
      .join('')
    return `<row r="${r + 2}">${cells}</row>`
  }).join('')

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<dimension ref="A1:${lastCol}${lastRow}"/>
<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A2" sqref="A2"/></sheetView></sheetViews>
<sheetFormatPr defaultRowHeight="15"/>
<cols>${cols}</cols>
<sheetData><row r="1">${header}</row>${body}</sheetData>
<autoFilter ref="A1:${lastCol}${lastRow}"/>
</worksheet>`
}

// Excel rejects these characters in a tab name, and a name over 31 characters.
function safeSheetName(name, index, taken) {
  let clean = String(name || `Sheet${index + 1}`).replace(/[[\]:*?/\\]/g, ' ').trim().slice(0, 31)
  if (!clean) clean = `Sheet${index + 1}`
  let candidate = clean
  let n = 2
  while (taken.has(candidate.toLowerCase())) {
    const suffix = ` (${n++})`
    candidate = clean.slice(0, 31 - suffix.length) + suffix
  }
  taken.add(candidate.toLowerCase())
  return candidate
}

// ---------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------

// sheets = [{ name, columns, rows }]
// columns = [{ label, get(row), type?: 'date' | 'number', width?: number }]
export function buildXlsx(sheets) {
  const list = (sheets || []).filter(Boolean)
  if (list.length === 0) throw new Error('A workbook needs at least one sheet.')

  const taken = new Set()
  const named = list.map((s, i) => ({ ...s, rows: s.rows || [], name: safeSheetName(s.name, i, taken) }))

  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
${named.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('\n')}
</Types>`

  const rootRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`

  const workbook = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheets>${named.map((s, i) => `<sheet name="${escapeXml(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets>
</workbook>`

  const workbookRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
${named.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('\n')}
<Relationship Id="rId${named.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`

  const files = [
    { name: '[Content_Types].xml', data: encoder.encode(contentTypes) },
    { name: '_rels/.rels', data: encoder.encode(rootRels) },
    { name: 'xl/workbook.xml', data: encoder.encode(workbook) },
    { name: 'xl/_rels/workbook.xml.rels', data: encoder.encode(workbookRels) },
    { name: 'xl/styles.xml', data: encoder.encode(stylesXml()) },
    ...named.map((s, i) => ({ name: `xl/worksheets/sheet${i + 1}.xml`, data: encoder.encode(sheetXml(s)) }))
  ]

  return new Blob([zipStored(files)], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  })
}

export function downloadXlsx(filename, sheets) {
  const blob = buildXlsx(sheets)
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}
