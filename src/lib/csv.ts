// CSV in and out for teachers (backlog #1, #29): spreadsheets are where gradebooks and
// worksheets already live.

/**
 * One CSV field: quoted when it holds a comma, quote, or line break. Text that a spreadsheet
 * would run as a formula (a student can name themselves "=HYPERLINK(...)") starts with a ' so
 * it shows as text.
 */
function field(value: string | number | null | undefined): string {
  const raw = value === null || value === undefined ? '' : String(value)
  const text = typeof value === 'string' && /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}

/** Rows to CSV text (CRLF line ends, as spreadsheets expect). */
export function toCsv(rows: readonly (readonly (string | number | null | undefined)[])[]): string {
  return rows.map((row) => row.map(field).join(',')).join('\r\n')
}

/**
 * Parses CSV or tab-separated text (a spreadsheet paste) into rows of trimmed cells.
 * Tabs win when any line has one. Quoted fields may hold commas, quotes ("") and line breaks.
 * Blank lines are dropped.
 */
export function parseRows(text: string): string[][] {
  const delimiter = text.includes('\t') ? '\t' : ','
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"'
        i++
      } else if (ch === '"') {
        quoted = false
      } else {
        cell += ch
      }
    } else if (ch === '"' && cell.trim() === '') {
      quoted = true
      cell = ''
    } else if (ch === delimiter) {
      row.push(cell.trim())
      cell = ''
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++
      row.push(cell.trim())
      rows.push(row)
      row = []
      cell = ''
    } else {
      cell += ch
    }
  }
  row.push(cell.trim())
  rows.push(row)
  return rows.filter((r) => r.some((c) => c !== ''))
}

/** Saves CSV text as a file in the browser. */
export function downloadCsv(filename: string, rows: Parameters<typeof toCsv>[0]): void {
  // A byte-order mark so Excel reads accented names correctly.
  const blob = new Blob(['﻿', toCsv(rows)], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  // Revoked a moment later: Safari can fail the download if the URL goes away at once.
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
