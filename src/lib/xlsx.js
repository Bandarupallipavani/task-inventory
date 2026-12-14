// Minimal, dependency-free .xlsx (Excel workbook) builder + browser download.
// An .xlsx file is a zip of XML parts; this writes the zip uncompressed
// ("stored"), which Excel, LibreOffice and Google Sheets all open.

const enc = new TextEncoder()

// ---------------------------------------------------------------- XML ----

// Characters XML 1.0 does not allow at all (Excel refuses the file if present).
const INVALID_XML = /[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g
const MAX_CELL = 32767 // Excel's limit on characters in one cell

function esc(text) {
  return String(text)
    .replace(INVALID_XML, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

// 0 -> A, 25 -> Z, 26 -> AA ...
function colName(i) {
  let s = ''
  for (i += 1; i > 0; i = Math.floor((i - 1) / 26)) {
    s = String.fromCharCode(65 + ((i - 1) % 26)) + s
  }
  return s
}

// Excel stores dates as days since 1899-12-30, in local (wall-clock) time.
function excelDate(date) {
  return (date.getTime() - date.getTimezoneOffset() * 60000) / 86400000 + 25569
}

// Style indexes, matching cellXfs in STYLES below.
const S_TEXT = 1   // wrapped, top aligned
const S_HEAD = 2   // bold, shaded, wrapped
const S_DATE = 3   // dd-mmm-yyyy hh:mm, top aligned
const S_NUM = 4    // plain number, top aligned

function cellXml(ref, value, type) {
  if (value === null || value === undefined || value === '') return ''
  if (type === 'date') {
    const d = value instanceof Date ? value : new Date(value)
    if (!isNaN(d)) return `<c r="${ref}" s="${S_DATE}"><v>${excelDate(d)}</v></c>`
  }
  if (type === 'number' && value !== '' && isFinite(Number(value))) {
    return `<c r="${ref}" s="${S_NUM}"><v>${Number(value)}</v></c>`
  }
  let text = Array.isArray(value) ? value.join(', ') : String(value)
  text = text.replace(/\r\n?/g, '\n')
  if (text.length > MAX_CELL) text = text.slice(0, MAX_CELL - 1) + '…'
  // Inline strings are always text, so answers starting with = are never
  // run as formulas.
  return `<c r="${ref}" s="${S_TEXT}" t="inlineStr"><is><t xml:space="preserve">${esc(text)}</t></is></c>`
}

function sheetXml(columns, rows) {
  const lastCol = colName(columns.length - 1)
  const lastRow = rows.length + 1

  const cols = columns
    .map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${c.width || 20}" customWidth="1"/>`)
    .join('')

  const head = `<row r="1">${columns
    .map((c, i) => `<c r="${colName(i)}1" s="${S_HEAD}" t="inlineStr"><is><t>${esc(c.label)}</t></is></c>`)
    .join('')}</row>`

  const body = rows
    .map((row, r) => `<row r="${r + 2}">${columns
      .map((c, i) => cellXml(`${colName(i)}${r + 2}`, c.get(row), c.type))
      .join('')}</row>`)
    .join('')

  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    `<dimension ref="A1:${lastCol}${lastRow}"/>` +
    // Freeze the header row so it stays visible while scrolling.
    '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' +
    '<sheetFormatPr defaultRowHeight="15"/>' +
    `<cols>${cols}</cols>` +
    `<sheetData>${head}${body}</sheetData>` +
    // Filter drop-downs on every header cell.
    `<autoFilter ref="A1:${lastCol}${lastRow}"/>` +
    '</worksheet>'
}

const STYLES =
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
  '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
  '<numFmts count="1"><numFmt numFmtId="164" formatCode="dd-mmm-yyyy hh:mm"/></numFmts>' +
  '<fonts count="2">' +
  '<font><sz val="11"/><name val="Calibri"/></font>' +
  '<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>' +
  '</fonts>' +
  '<fills count="3">' +
  '<fill><patternFill patternType="none"/></fill>' +
  '<fill><patternFill patternType="gray125"/></fill>' +
  '<fill><patternFill patternType="solid"><fgColor rgb="FF1F4E8C"/><bgColor indexed="64"/></patternFill></fill>' +
  '</fills>' +
  '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
  '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
  '<cellXfs count="5">' +
  '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
  '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>' +
  '<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>' +
  '<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment vertical="top"/></xf>' +
  '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment horizontal="left" vertical="top"/></xf>' +
  '</cellXfs>' +
  '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' +
  '</styleSheet>'

// Sheet names: max 31 chars, none of : \ / ? * [ ]
function sheetName(name) {
  return String(name).replace(/[:\\/?*[\]]/g, ' ').slice(0, 31) || 'Sheet'
}

// sheets: [{ name, columns, rows }]
// columns: [{ label, get(row), type?: 'date' | 'number', width? }]
export function buildXlsx(sheets) {
  const files = []
  const add = (name, xml) => files.push({ name, data: enc.encode(xml) })

  add('[Content_Types].xml',
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
    '<Default Extension="xml" ContentType="application/xml"/>' +
    '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
    '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
    sheets.map((_, i) =>
      `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`
    ).join('') +
    '</Types>')

  add('_rels/.rels',
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
    '</Relationships>')

  add('xl/workbook.xml',
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" ' +
    'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
    '<sheets>' +
    sheets.map((s, i) => `<sheet name="${esc(sheetName(s.name))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('') +
    '</sheets>' +
    // Built-in name Excel uses to remember each sheet's filter range.
    '<definedNames>' +
    sheets.map((s, i) =>
      `<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">'${esc(sheetName(s.name)).replace(/'/g, "''")}'!$A$1:$${colName(s.columns.length - 1)}$${s.rows.length + 1}</definedName>`
    ).join('') +
    '</definedNames>' +
    '</workbook>')

  add('xl/_rels/workbook.xml.rels',
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    sheets.map((_, i) =>
      `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`
    ).join('') +
    `<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>` +
    '</Relationships>')

  add('xl/styles.xml', STYLES)

  sheets.forEach((s, i) => add(`xl/worksheets/sheet${i + 1}.xml`, sheetXml(s.columns, s.rows)))

  return zip(files)
}

// ---------------------------------------------------------------- zip ----

const CRC_TABLE = (() => {
  const t = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1
    t[n] = c >>> 0
  }
  return t
})()

function crc32(bytes) {
  let c = 0xFFFFFFFF
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8)
  return (c ^ 0xFFFFFFFF) >>> 0
}

function zip(files) {
  const now = new Date()
  const dosTime = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1)
  const dosDate = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate()

  const chunks = []
  const central = []
  let offset = 0

  for (const f of files) {
    const name = enc.encode(f.name)
    const crc = crc32(f.data)
    const size = f.data.length

    const local = new DataView(new ArrayBuffer(30))
    local.setUint32(0, 0x04034B50, true) // local file header signature
    local.setUint16(4, 20, true)         // version needed
    local.setUint16(6, 0x0800, true)     // flags: UTF-8 names
    local.setUint16(8, 0, true)          // method: stored
    local.setUint16(10, dosTime, true)
    local.setUint16(12, dosDate, true)
    local.setUint32(14, crc, true)
    local.setUint32(18, size, true)
    local.setUint32(22, size, true)
    local.setUint16(26, name.length, true)
    local.setUint16(28, 0, true)
    chunks.push(new Uint8Array(local.buffer), name, f.data)

    const cd = new DataView(new ArrayBuffer(46))
    cd.setUint32(0, 0x02014B50, true)    // central directory signature
    cd.setUint16(4, 20, true)            // version made by
    cd.setUint16(6, 20, true)            // version needed
    cd.setUint16(8, 0x0800, true)
    cd.setUint16(10, 0, true)
    cd.setUint16(12, dosTime, true)
    cd.setUint16(14, dosDate, true)
    cd.setUint32(16, crc, true)
    cd.setUint32(20, size, true)
    cd.setUint32(24, size, true)
    cd.setUint16(28, name.length, true)
    cd.setUint32(42, offset, true)       // offset of local header
    central.push(new Uint8Array(cd.buffer), name)

    offset += 30 + name.length + size
  }

  const cdSize = central.reduce((n, c) => n + c.length, 0)
  const end = new DataView(new ArrayBuffer(22))
  end.setUint32(0, 0x06054B50, true)     // end of central directory
  end.setUint16(8, files.length, true)
  end.setUint16(10, files.length, true)
  end.setUint32(12, cdSize, true)
  end.setUint32(16, offset, true)

  return new Blob([...chunks, ...central, new Uint8Array(end.buffer)], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  })
}

// ----------------------------------------------------------- download ----

export function downloadXlsx(filename, sheets) {
  const url = URL.createObjectURL(buildXlsx(sheets))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
