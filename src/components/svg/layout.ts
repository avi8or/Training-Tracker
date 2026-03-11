import type { Curriculum, InfoColumnConfig } from '../../types'
import { BLOCK, ROW } from './constants'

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
