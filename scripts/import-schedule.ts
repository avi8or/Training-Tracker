// scripts/import-schedule.ts
import XLSX from 'xlsx'
import * as fs from 'fs'
import * as path from 'path'
import { parseScheduleRows, buildImportData } from './schedule-helpers.ts'

const EXCEL_PATH = path.resolve(import.meta.dirname, '../docs/Draft Spring Training Schedule 2026.xlsx')
const OUTPUT_PATH = path.resolve(import.meta.dirname, 'import-output.json')

function main() {
  console.log('Reading Excel file...')
  const workbook = XLSX.readFile(EXCEL_PATH)
  const sheet = workbook.Sheets[workbook.SheetNames[0]]
  const rows: (string | undefined)[][] = XLSX.utils.sheet_to_json(sheet, {
    header: 1,
    defval: '',
    raw: false,
  })

  console.log(`Parsed ${rows.length} rows from sheet "${workbook.SheetNames[0]}"`)

  const pilots = parseScheduleRows(rows)
  console.log(`Found ${pilots.length} pilots:`)
  for (const p of pilots) {
    const flightCount = p.events.length
    console.log(`  ${p.name} (${p.airframe}, ${p.curriculumType || 'unknown'}) — ${flightCount} flight events`)
  }

  const data = buildImportData(pilots, 'Spring 2026')
  console.log(`\nGenerated:`)
  console.log(`  ${data.blocks.length} block templates`)
  console.log(`  ${data.curriculums.length} curriculums`)
  console.log(`  ${data.pilots.length} pilots`)
  console.log(`  ${data.trackers[0].rows.length} tracker rows`)

  for (const c of data.curriculums) {
    const blockCount = c.sections.reduce((sum, s) => sum + s.blockIds.length, 0)
    console.log(`  Curriculum "${c.name}": ${c.sections.length} sections, ${blockCount} blocks`)
  }

  fs.writeFileSync(OUTPUT_PATH, JSON.stringify(data, null, 2))
  console.log(`\nOutput written to: ${OUTPUT_PATH}`)
  console.log('Import this file via the Data page in the app.')
}

main()
