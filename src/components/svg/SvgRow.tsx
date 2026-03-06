import type { TrackerRow, BlockTemplate, Curriculum, InfoColumnConfig } from '../../types'
import { BLOCK, ROW } from './constants'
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
}

export function getBlockHeight(scale = 1): number {
  return (BLOCK.height + BLOCK.checkboxAreaHeight + BLOCK.bottomFieldHeight) * scale
}

export function getRowWidth(
  curriculum: Curriculum,
  infoColumnConfig: InfoColumnConfig,
  scale = 1,
): number {
  const s = scale
  const infoW = infoColumnConfig.width * s
  const blockW = BLOCK.width * s
  const gap = ROW.gap * s
  const pipeW = ROW.pipeWidth * s

  let totalBlocks = 0
  curriculum.sections.forEach((section) => {
    totalBlocks += section.blockIds.length
  })

  const numSectionDividers = Math.max(0, curriculum.sections.length - 1)

  return (
    infoW +
    gap +
    totalBlocks * blockW +
    (totalBlocks > 0 ? (totalBlocks - 1) * gap : 0) +
    numSectionDividers * (pipeW + gap * 2)
  )
}

export function SvgRow({
  row,
  blocks,
  curriculum,
  infoColumnConfig,
  x,
  y,
  scale = 1,
}: SvgRowProps) {
  const s = scale
  const blockW = BLOCK.width * s
  const gap = ROW.gap * s
  const pipeW = ROW.pipeWidth * s
  const rowH = getBlockHeight(s)
  const infoW = infoColumnConfig.width * s

  const blockMap = new Map<string, BlockTemplate>()
  blocks.forEach((b) => blockMap.set(b.id, b))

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
        elements.push(
          <SvgBlock
            key={`block-${sIdx}-${bIdx}`}
            template={tmpl}
            x={cursorX}
            y={y}
            scale={s}
          />,
        )
      }
      cursorX += blockW
      if (bIdx < section.blockIds.length - 1) {
        cursorX += gap
      }
    })
  })

  return <g>{elements}</g>
}
