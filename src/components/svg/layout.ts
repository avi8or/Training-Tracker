import type { BlockTemplate, Curriculum, InfoColumnConfig } from '../../types'
import { BLOCK, ROW, FONT } from './constants'

/**
 * How far inward from the block edge content must start to clear the border.
 */
export function getContentInset(
  style: BlockTemplate['borderStyle'],
  borderWidth: number,
): number {
  const sw = borderWidth
  switch (style) {
    case 'double': {
      const lineW = Math.min(sw, 0.75)
      const gap = BLOCK.doubleBorderGap
      return lineW + gap + lineW / 2
    }
    case 'bold':
      return sw * 1.5
    default:
      return sw / 2 + 0.5
  }
}

export interface BlockDimensions {
  width: number
  mainHeight: number
  checkboxAreaHeight: number
  bottomFieldHeight: number
  totalHeight: number
}

/**
 * Compute native (scale=1) dimensions for a block template.
 * The block grows to fit its content — no cramming.
 */
export function getTemplateDimensions(template: BlockTemplate): BlockDimensions {
  const bw = template.borderWidth ?? 1
  const inset = getContentInset(template.borderStyle, bw)

  // --- Width ---
  let leftW = 0
  let rightW = 0
  if (template.showCornerFields) {
    for (const cf of template.cornerFields) {
      const m = (cf.margin ?? 2) + inset
      const fw = cf.fieldWidth
      const edge = m + fw
      if (cf.position === 'top-left' || cf.position === 'bottom-left') {
        leftW = Math.max(leftW, edge)
      }
      if (cf.position === 'top-right' || cf.position === 'bottom-right') {
        rightW = Math.max(rightW, edge)
      }
    }
  }
  const abbrW = template.showAbbreviation
    ? template.abbreviation.length * FONT.abbreviation * (template.abbreviationSize ?? 1) * 0.7
    : 0
  const centerMinW = Math.max(abbrW + 4, 20) // at least 20 for breathing room
  const width = Math.max(BLOCK.width, leftW + centerMinW + rightW)

  // --- Main height ---
  let topH = 0
  let bottomH = 0
  if (template.showCornerFields) {
    for (const cf of template.cornerFields) {
      const m = (cf.margin ?? 2) + inset
      const p = cf.padding ?? 2
      const fh = cf.fieldHeight
      const labelFs = FONT.cornerLabel * (cf.labelSize ?? 1)
      const labelSpace = (cf.labelPosition === 'above' || cf.labelPosition === 'below')
        ? labelFs + p
        : 0
      const edgeSpace = m + fh + labelSpace

      if (cf.position === 'top-left' || cf.position === 'top-right') {
        topH = Math.max(topH, edgeSpace)
      }
      if (cf.position === 'bottom-left' || cf.position === 'bottom-right') {
        bottomH = Math.max(bottomH, edgeSpace)
      }
    }
  }

  const insideBfH = (template.showBottomField && template.bottomField?.position === 'inside')
    ? BLOCK.bottomFieldHeight + (template.bottomField?.spacing ?? 0)
    : 0
  bottomH = Math.max(bottomH, insideBfH)

  const abbrH = template.showAbbreviation
    ? FONT.abbreviation * (template.abbreviationSize ?? 1) * 2.5
    : 10
  const neededMainH = topH + abbrH + bottomH
  const mainHeight = Math.max(BLOCK.height, neededMainH)

  // --- Checkbox area ---
  const numCb = template.showCheckboxes ? template.checkboxes.length : 0
  const checkboxAreaHeight = numCb > 0
    ? Math.max(BLOCK.checkboxAreaHeight, numCb * 10)
    : 0

  // --- Bottom field (outside) ---
  const bfSpacing = template.bottomField?.spacing ?? 0
  const bottomFieldHeight =
    template.showBottomField && template.bottomField && template.bottomField.position !== 'inside'
      ? BLOCK.bottomFieldHeight + bfSpacing
      : 0

  const totalHeight = mainHeight + checkboxAreaHeight + bottomFieldHeight

  return { width, mainHeight, checkboxAreaHeight, bottomFieldHeight, totalHeight }
}

/** Max total height across all possible blocks (conservative estimate for row height). */
export function getBlockHeight(scale = 1): number {
  return (BLOCK.height + BLOCK.checkboxAreaHeight + BLOCK.bottomFieldHeight) * scale
}

export function getRowWidth(
  curriculum: Curriculum,
  infoColumnConfig: InfoColumnConfig,
  scale = 1,
  blockGap?: number,
): number {
  const s = scale
  const infoW = infoColumnConfig.width * s
  const blockW = BLOCK.width * s
  const gap = (blockGap ?? ROW.gap) * s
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
