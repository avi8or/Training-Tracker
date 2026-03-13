import { useMemo, memo } from 'react'
import type { Tracker, BlockTemplate, Curriculum } from '../../types'
import { ROW } from './constants'
import { SvgRow } from './SvgRow'
import { getBlockHeight, getRowWidth } from './layout'

interface SvgTrackerProps {
  tracker: Tracker
  blocks: BlockTemplate[]
  curriculums: Curriculum[]
  scale?: number
}

export const SvgTracker = memo(function SvgTracker({
  tracker,
  blocks,
  curriculums,
  scale = 1,
}: SvgTrackerProps) {
  const s = scale
  const lc = tracker.layoutConfig
  const blockGap = lc?.blockGap
  const rowGapVal = lc?.rowGap ?? ROW.gap
  const rowH = getBlockHeight(s)
  const rowGap = rowGapVal * s

  const curriculumMap = useMemo(
    () => new Map(curriculums.map(c => [c.id, c])),
    [curriculums],
  )

  const maxWidth = useMemo(() => {
    let w = 0
    tracker.rows.forEach((row) => {
      const curriculum = curriculumMap.get(row.curriculumId)
      if (curriculum) {
        const rw = getRowWidth(curriculum, tracker.infoColumnConfig, s, blockGap)
        if (rw > w) w = rw
      }
    })
    return w
  }, [tracker.rows, tracker.infoColumnConfig, curriculumMap, s])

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
            blockGap={blockGap}
          />
        )
      })}
    </svg>
  )
})
