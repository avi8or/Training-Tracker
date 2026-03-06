import type { Tracker, BlockTemplate, Curriculum } from '../../types'
import { ROW } from './constants'
import { SvgRow, getBlockHeight, getRowWidth } from './SvgRow'

interface SvgTrackerProps {
  tracker: Tracker
  blocks: BlockTemplate[]
  curriculums: Curriculum[]
  scale?: number
}

export function SvgTracker({
  tracker,
  blocks,
  curriculums,
  scale = 1,
}: SvgTrackerProps) {
  const s = scale
  const rowH = getBlockHeight(s)
  const rowGap = ROW.gap * s

  const curriculumMap = new Map<string, Curriculum>()
  curriculums.forEach((c) => curriculumMap.set(c.id, c))

  // Calculate max width across all rows
  let maxWidth = 0
  tracker.rows.forEach((row) => {
    const curriculum = curriculumMap.get(row.curriculumId)
    if (curriculum) {
      const w = getRowWidth(curriculum, tracker.infoColumnConfig, s)
      if (w > maxWidth) maxWidth = w
    }
  })

  const totalHeight =
    tracker.rows.length * rowH +
    Math.max(0, tracker.rows.length - 1) * rowGap

  const padding = 4 * s

  return (
    <svg
      id="tracker-svg-output"
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 ${maxWidth + padding * 2} ${totalHeight + padding * 2}`}
      width={maxWidth + padding * 2}
      height={totalHeight + padding * 2}
    >
      {tracker.rows.map((row, i) => {
        const curriculum = curriculumMap.get(row.curriculumId)
        if (!curriculum) return null

        return (
          <SvgRow
            key={`row-${i}`}
            row={row}
            blocks={blocks}
            curriculum={curriculum}
            infoColumnConfig={tracker.infoColumnConfig}
            x={padding}
            y={padding + i * (rowH + rowGap)}
            scale={s}
          />
        )
      })}
    </svg>
  )
}
