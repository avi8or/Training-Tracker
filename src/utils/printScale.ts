/**
 * SVG / CSS px to print-inches conversion.
 *
 * At 100 % browser zoom the CSS spec defines 1 in = 96 px.
 * So an SVG element whose width attribute is 96 will print
 * exactly 1 inch wide on paper.
 */
const CSS_PX_PER_INCH = 96

/** Convert SVG px to inches (at 100 % zoom). */
export function pxToInches(px: number): number {
  return px / CSS_PX_PER_INCH
}

/** Convert inches to SVG px. */
export function inchesToPx(inches: number): number {
  return inches * CSS_PX_PER_INCH
}

/** Compute the uniform scale factor needed to make `basePx` print at `targetInches`. */
export function scaleForInches(basePx: number, targetInches: number): number {
  return inchesToPx(targetInches) / basePx
}
