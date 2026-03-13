import { useMemo, memo } from 'react';
import type { TrackerRow, BlockTemplate, Curriculum, InfoColumnConfig } from '../../types'
import { ROW } from './constants'
import { getBlockHeight, getTemplateDimensions } from './layout'
import { SvgBlock } from './SvgBlock'
import { SvgInfoColumn } from './SvgInfoColumn'

interface SvgRowProps {
  row: TrackerRow
  blocks: BlockTemplate[]
  curriculum: Curriculum
  infoColumnConfig: InfoColumnConfig
  x: number
  y: number
  scale?: number
  blockGap?: number
}

export const SvgRow = memo(function SvgRow({
  row,
  blocks,
  curriculum,
  infoColumnConfig,
  x,
  y,
  scale = 1,
  blockGap,
}: SvgRowProps) {
  const s = scale
  const gap = (blockGap ?? ROW.gap) * s
  const pipeW = ROW.pipeWidth * s
  const rowH = getBlockHeight(s)
  const infoW = infoColumnConfig.width * s

  const blockMap = useMemo(() => {
    const m = new Map<string, BlockTemplate>()
    blocks.forEach((b) => m.set(b.id, b))
    return m
  }, [blocks])

  let cursorX = x + infoW + gap

  const elements: React.ReactNode[] = []

  // Info column
  elements.push(
    <SvgInfoColumn
      key="info-col"
      config={infoColumnConfig}
      x={x}
      y={y}
      height={rowH}
      pilotName={row.pilotName}
      airframe={row.airframe}
      scale={s}
    />,
  )

  // Render sections with pipe dividers between them
  curriculum.sections.forEach((section, sIdx) => {
    // Section divider pipe before this section (except first)
    if (sIdx > 0) {
      cursorX += gap
      const pipeX = cursorX
      elements.push(
        <g key={`pipe-${sIdx}`}>
          <line
            x1={pipeX}
            y1={y}
            x2={pipeX}
            y2={y + rowH}
            stroke="black"
            strokeWidth={1}
          />
          <line
            x1={pipeX + pipeW}
            y1={y}
            x2={pipeX + pipeW}
            y2={y + rowH}
            stroke="black"
            strokeWidth={1}
          />
        </g>,
      )
      cursorX += pipeW + gap
    }

    // Render blocks in this section
    section.blockIds.forEach((blockId, bIdx) => {
      const tmpl = blockMap.get(blockId)
      if (tmpl) {
        const dims = getTemplateDimensions(tmpl)
        const blockW = dims.width * s
        elements.push(
          <SvgBlock
            key={`block-${sIdx}-${bIdx}`}
            template={tmpl}
            x={cursorX}
            y={y}
            scale={s}
          />,
        )
        cursorX += blockW
      }
      if (bIdx < section.blockIds.length - 1) {
        cursorX += gap
      }
    })
  })

  return <g>{elements}</g>
})
