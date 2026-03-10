import type { BlockTemplate, CornerField } from '../../types'
import { BLOCK, FONT } from './constants'

interface SvgBlockProps {
  template: BlockTemplate
  x: number
  y: number
  scale?: number
}

function renderBorder(
  x: number,
  y: number,
  w: number,
  h: number,
  style: BlockTemplate['borderStyle'],
  strokeWidth: number,
  s: number,
) {
  switch (style) {
    case 'dashed':
      return (
        <rect
          x={x}
          y={y}
          width={w}
          height={h}
          fill="none"
          stroke="black"
          strokeWidth={strokeWidth}
          strokeDasharray={`${4 * s} ${2 * s}`}
        />
      )
    case 'double': {
      const gap = BLOCK.doubleBorderGap * s
      return (
        <>
          <rect
            x={x}
            y={y}
            width={w}
            height={h}
            fill="none"
            stroke="black"
            strokeWidth={strokeWidth}
          />
          <rect
            x={x + gap}
            y={y + gap}
            width={w - gap * 2}
            height={h - gap * 2}
            fill="none"
            stroke="black"
            strokeWidth={strokeWidth}
          />
        </>
      )
    }
    case 'bold':
    case 'solid':
    default:
      return (
        <rect
          x={x}
          y={y}
          width={w}
          height={h}
          fill="none"
          stroke="black"
          strokeWidth={strokeWidth}
        />
      )
  }
}

function getCornerPosition(
  position: CornerField['position'],
  x: number,
  y: number,
  w: number,
  mainH: number,
  s: number,
) {
  switch (position) {
    case 'top-left':
      return { cx: x + 4 * s, cy: y + 6 * s }
    case 'top-right':
      return { cx: x + w - 18 * s, cy: y + 6 * s }
    case 'bottom-left':
      return { cx: x + 4 * s, cy: y + mainH - 14 * s }
    case 'bottom-right':
      return { cx: x + w - 18 * s, cy: y + mainH - 14 * s }
  }
}

function renderCornerField(
  field: CornerField,
  x: number,
  y: number,
  w: number,
  mainH: number,
  s: number,
) {
  const { cx, cy } = getCornerPosition(field.position, x, y, w, mainH, s)
  const fw = field.fieldWidth * s
  const fh = field.fieldHeight * s
  const labelFontSize = FONT.cornerLabel * s * (field.labelSize ?? 1)
  const thinStroke = 0.5 * s

  const labelY =
    field.labelPosition === 'below' ? cy + fh + labelFontSize + 1 * s : cy - 1 * s

  const elements: React.ReactNode[] = []

  elements.push(
    <text
      key={`label-${field.position}`}
      x={cx}
      y={labelY}
      fontSize={labelFontSize}
      fontFamily="sans-serif"
      fill="black"
    >
      {field.label}
    </text>,
  )

  if (field.fieldStyle === 'box') {
    elements.push(
      <rect
        key={`field-${field.position}`}
        x={cx}
        y={cy}
        width={fw}
        height={fh}
        fill="none"
        stroke="black"
        strokeWidth={thinStroke}
      />,
    )
  } else if (field.fieldStyle === 'underline') {
    elements.push(
      <line
        key={`field-${field.position}`}
        x1={cx}
        y1={cy + fh}
        x2={cx + fw}
        y2={cy + fh}
        stroke="black"
        strokeWidth={thinStroke}
      />,
    )
  }

  return elements
}

export function SvgBlock({ template, x, y, scale = 1 }: SvgBlockProps) {
  const s = scale
  const w = BLOCK.width * s
  const mainH = BLOCK.height * s
  const checkboxAreaH =
    template.showCheckboxes && template.checkboxes.length > 0
      ? BLOCK.checkboxAreaHeight * s
      : 0
  const bottomFieldH =
    template.showBottomField && template.bottomField
      ? BLOCK.bottomFieldHeight * s
      : 0

  const abbrFontSize = FONT.abbreviation * s
  const checkboxFontSize = FONT.checkbox * s
  const bottomFieldFontSize = FONT.bottomField * s
  const borderStroke = (template.borderWidth ?? 2) * s
  const thinStroke = 0.5 * s

  return (
    <g>
      {/* Main block border */}
      {renderBorder(x, y, w, mainH, template.borderStyle, borderStroke, s)}

      {/* Center abbreviation */}
      {template.showAbbreviation && (
        <text
          x={x + w / 2}
          y={y + mainH / 2}
          fontSize={abbrFontSize}
          fontWeight="bold"
          fontFamily="sans-serif"
          textAnchor="middle"
          dominantBaseline="central"
          fill="black"
        >
          {template.abbreviation}
        </text>
      )}

      {/* Corner fields */}
      {template.showCornerFields &&
        template.cornerFields.map((cf) =>
          renderCornerField(cf, x, y, w, mainH, s),
        )}

      {/* Checkbox area */}
      {template.showCheckboxes && template.checkboxes.length > 0 && (
        <g>
          {/* Checkbox area border */}
          {renderBorder(x, y + mainH, w, checkboxAreaH, template.borderStyle, borderStroke, s)}

          {/* Checkboxes */}
          {template.checkboxes.map((label, i) => {
            const cbSize = 3 * s
            const lineHeight = checkboxAreaH / template.checkboxes.length
            const cbY = y + mainH + i * lineHeight + lineHeight / 2

            return (
              <g key={`cb-${i}`}>
                <rect
                  x={x + 2 * s}
                  y={cbY - cbSize / 2}
                  width={cbSize}
                  height={cbSize}
                  fill="none"
                  stroke="black"
                  strokeWidth={thinStroke}
                />
                <text
                  x={x + 2 * s + cbSize + 2 * s}
                  y={cbY}
                  fontSize={checkboxFontSize}
                  fontFamily="sans-serif"
                  dominantBaseline="central"
                  fill="black"
                >
                  {label}
                </text>
              </g>
            )
          })}
        </g>
      )}

      {/* Bottom field */}
      {template.showBottomField && template.bottomField && (
        <g>
          {/* Bottom field border */}
          {renderBorder(x, y + mainH + checkboxAreaH, w, bottomFieldH, template.borderStyle, borderStroke, s)}

          {/* Bottom field content */}
          <text
            x={x + 2 * s}
            y={y + mainH + checkboxAreaH + bottomFieldH / 2}
            fontSize={bottomFieldFontSize}
            fontFamily="sans-serif"
            dominantBaseline="central"
            fill="black"
          >
            {template.bottomField.label}
          </text>
          {template.bottomField.fieldStyle === 'underline' ? (
            <line
              x1={x + 2 * s + template.bottomField.label.length * bottomFieldFontSize * 0.6 + 2 * s}
              y1={y + mainH + checkboxAreaH + bottomFieldH * 0.75}
              x2={x + w - 2 * s}
              y2={y + mainH + checkboxAreaH + bottomFieldH * 0.75}
              stroke="black"
              strokeWidth={thinStroke}
            />
          ) : template.bottomField.fieldStyle === 'box' ? (
            <rect
              x={x + 2 * s + template.bottomField.label.length * bottomFieldFontSize * 0.6 + 2 * s}
              y={y + mainH + checkboxAreaH + 2 * s}
              width={w - 4 * s - template.bottomField.label.length * bottomFieldFontSize * 0.6 - 2 * s}
              height={bottomFieldH - 4 * s}
              fill="none"
              stroke="black"
              strokeWidth={thinStroke}
            />
          ) : null}
        </g>
      )}
    </g>
  )
}
