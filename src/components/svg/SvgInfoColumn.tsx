import type { InfoColumnConfig } from '../../types'
import { FONT } from './constants'

interface SvgInfoColumnProps {
  config: InfoColumnConfig
  x: number
  y: number
  height: number
  pilotName?: string
  airframe?: string
  curriculum?: string
  scale?: number
}

export function SvgInfoColumn({
  config,
  x,
  y,
  height,
  pilotName,
  airframe,
  curriculum,
  scale = 1,
}: SvgInfoColumnProps) {
  const s = scale
  const w = config.width * s
  const sectionH = height / config.labels.length
  const fontSize = FONT.bottomField * s

  // Map known label texts to provided values
  const valueMap: Record<string, string | undefined> = {
    name: pilotName,
    pilot: pilotName,
    'pilot name': pilotName,
    airframe: airframe,
    aircraft: airframe,
    curriculum: curriculum,
  }

  return (
    <g>
      {/* Outer border */}
      <rect
        x={x}
        y={y}
        width={w}
        height={height}
        fill="none"
        stroke="black"
        strokeWidth={1}
      />

      {config.labels.map((label, i) => {
        const sectionY = y + i * sectionH
        const labelFontSize = fontSize * (label.labelSize ?? 1)
        const value = valueMap[label.text.toLowerCase()]

        return (
          <g key={`info-${i}`}>
            {/* Section divider line (skip first) */}
            {i > 0 && (
              <line
                x1={x}
                y1={sectionY}
                x2={x + w}
                y2={sectionY}
                stroke="black"
                strokeWidth={0.5}
              />
            )}

            {/* Label */}
            <text
              x={x + 2 * s}
              y={sectionY + labelFontSize + 1 * s}
              fontSize={labelFontSize}
              fontFamily="sans-serif"
              fill="black"
            >
              {label.text}
            </text>

            {/* Value text if provided */}
            {value && (
              <text
                x={x + 2 * s}
                y={sectionY + sectionH / 2 + labelFontSize / 2}
                fontSize={labelFontSize}
                fontFamily="sans-serif"
                fill="black"
              >
                {value}
              </text>
            )}

            {/* Field style: underline or box */}
            {label.fieldStyle === 'underline' ? (
              <line
                x1={x + 2 * s}
                y1={sectionY + sectionH - 2 * s}
                x2={x + w - 2 * s}
                y2={sectionY + sectionH - 2 * s}
                stroke="black"
                strokeWidth={0.5}
              />
            ) : (
              <rect
                x={x + 2 * s}
                y={sectionY + labelFontSize + 3 * s}
                width={w - 4 * s}
                height={sectionH - labelFontSize - 5 * s}
                fill="none"
                stroke="black"
                strokeWidth={0.5}
              />
            )}
          </g>
        )
      })}
    </g>
  )
}
