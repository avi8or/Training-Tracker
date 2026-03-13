import type { BlockTemplate, CornerField } from '../../types'
import { BLOCK, FONT } from './constants'
import { getContentInset, getTemplateDimensions } from './layout'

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
  borderWidth: number,
  s: number,
) {
  const sw = borderWidth * s

  switch (style) {
    case 'dashed': {
      const inset = sw / 2
      return (
        <rect
          x={x + inset}
          y={y + inset}
          width={w - sw}
          height={h - sw}
          fill="none"
          stroke="black"
          strokeWidth={sw}
          strokeDasharray={`${4 * s} ${2 * s}`}
        />
      )
    }
    case 'double': {
      const lineW = Math.min(sw, 0.75 * s)
      const gap = BLOCK.doubleBorderGap * s
      const outerInset = lineW / 2
      const innerInset = lineW + gap - lineW / 2
      return (
        <>
          <rect
            x={x + outerInset}
            y={y + outerInset}
            width={w - lineW}
            height={h - lineW}
            fill="none"
            stroke="black"
            strokeWidth={lineW}
          />
          <rect
            x={x + innerInset + lineW / 2}
            y={y + innerInset + lineW / 2}
            width={w - (innerInset + lineW / 2) * 2}
            height={h - (innerInset + lineW / 2) * 2}
            fill="none"
            stroke="black"
            strokeWidth={lineW}
          />
        </>
      )
    }
    case 'bold':
    case 'solid':
    default: {
      const inset = sw / 2
      return (
        <rect
          x={x + inset}
          y={y + inset}
          width={w - sw}
          height={h - sw}
          fill="none"
          stroke="black"
          strokeWidth={sw}
        />
      )
    }
  }
}

function getCornerPosition(
  field: CornerField,
  x: number,
  y: number,
  w: number,
  mainH: number,
  s: number,
  contentInset: number,
) {
  const m = (field.margin ?? 2) * s + contentInset
  const p = (field.padding ?? 2) * s
  const fw = field.fieldWidth * s
  const fh = field.fieldHeight * s
  const labelFs = FONT.cornerLabel * s * (field.labelSize ?? 1)
  const labelAboveSpace = field.labelPosition === 'above' ? labelFs + p : 0
  const labelBelowSpace = field.labelPosition === 'below' ? labelFs + p : 0

  switch (field.position) {
    case 'top-left':
      return { cx: x + m, cy: y + m + labelAboveSpace }
    case 'top-right':
      return { cx: x + w - fw - m, cy: y + m + labelAboveSpace }
    case 'bottom-left':
      return { cx: x + m, cy: y + mainH - fh - m - labelBelowSpace }
    case 'bottom-right':
      return { cx: x + w - fw - m, cy: y + mainH - fh - m - labelBelowSpace }
  }
}

function renderCornerField(
  field: CornerField,
  x: number,
  y: number,
  w: number,
  mainH: number,
  s: number,
  contentInset: number,
) {
  const { cx, cy } = getCornerPosition(field, x, y, w, mainH, s, contentInset)
  const fw = field.fieldWidth * s
  const fh = field.fieldHeight * s
  const labelFontSize = FONT.cornerLabel * s * (field.labelSize ?? 1)
  const p = (field.padding ?? 2) * s
  const thinStroke = 0.5 * s

  let labelY: number
  let labelBaseline: string = 'auto'
  switch (field.labelPosition) {
    case 'above':
      labelY = cy - p
      break
    case 'below':
      labelY = cy + fh + p + labelFontSize
      break
    case 'inside':
    default:
      labelY = cy + fh / 2
      labelBaseline = 'central'
      break
  }

  const elements: React.ReactNode[] = []

  elements.push(
    <text
      key={`label-${field.position}`}
      x={cx}
      y={labelY}
      fontSize={labelFontSize}
      fontFamily="sans-serif"
      fill="black"
      dominantBaseline={labelBaseline}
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
  const dims = getTemplateDimensions(template)
  const w = dims.width * s
  const mainH = dims.mainHeight * s
  const checkboxAreaH = dims.checkboxAreaHeight * s
  const bottomFieldH = template.showBottomField && template.bottomField
    ? BLOCK.bottomFieldHeight * s : 0

  const bottomFieldPos = template.bottomField?.position ?? 'outside'
  const bottomFieldSpacing = (template.bottomField?.spacing ?? 0) * s
  const bottomFieldOutside =
    template.showBottomField && template.bottomField && bottomFieldPos === 'outside'
  const bottomFieldInside =
    template.showBottomField && template.bottomField && bottomFieldPos === 'inside'

  const abbrSize = template.abbreviationSize ?? 1
  const abbrWeight = template.abbreviationWeight ?? 'bold'
  const abbrFontSize = FONT.abbreviation * s * abbrSize
  const checkboxFontSize = FONT.checkbox * s
  const bottomFieldFontSize = FONT.bottomField * s
  const bw = template.borderWidth ?? 1
  const thinStroke = 0.5 * s
  const contentInset = getContentInset(template.borderStyle, bw) * s

  const envelopeH = dims.totalHeight * s
  const pad = 3 * s

  return (
    <g>
      {/* Single outer border around entire block */}
      {renderBorder(x, y, w, envelopeH, template.borderStyle, bw, s)}

      {/* Center abbreviation */}
      {template.showAbbreviation && (
        <text
          x={x + w / 2}
          y={y + mainH / 2}
          fontSize={abbrFontSize}
          fontWeight={abbrWeight}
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
          renderCornerField(cf, x, y, w, mainH, s, contentInset),
        )}

      {/* Checkbox area — thin separator line + content */}
      {checkboxAreaH > 0 && (
        <g>
          <line
            x1={x + contentInset}
            y1={y + mainH}
            x2={x + w - contentInset}
            y2={y + mainH}
            stroke="black"
            strokeWidth={thinStroke}
          />
          {template.checkboxes.map((label, i) => {
            const cbSize = 3 * s
            const lineHeight = checkboxAreaH / template.checkboxes.length
            const cbY = y + mainH + i * lineHeight + lineHeight / 2

            return (
              <g key={`cb-${i}`}>
                <rect
                  x={x + pad}
                  y={cbY - cbSize / 2}
                  width={cbSize}
                  height={cbSize}
                  fill="none"
                  stroke="black"
                  strokeWidth={thinStroke}
                />
                <text
                  x={x + pad + cbSize + 2 * s}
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

      {/* Bottom field — inside */}
      {bottomFieldInside && (
        <g>
          <line
            x1={x + contentInset}
            y1={y + mainH - bottomFieldH - bottomFieldSpacing}
            x2={x + w - contentInset}
            y2={y + mainH - bottomFieldH - bottomFieldSpacing}
            stroke="black"
            strokeWidth={thinStroke}
          />
          <text
            x={x + pad}
            y={y + mainH - bottomFieldH / 2 - bottomFieldSpacing}
            fontSize={bottomFieldFontSize}
            fontFamily="sans-serif"
            dominantBaseline="central"
            fill="black"
          >
            {template.bottomField.label}
          </text>
          {template.bottomField.fieldStyle === 'underline' ? (
            <line
              x1={x + pad + template.bottomField.label.length * bottomFieldFontSize * 0.6 + 2 * s}
              y1={y + mainH - bottomFieldSpacing - bottomFieldH * 0.25}
              x2={x + w - pad}
              y2={y + mainH - bottomFieldSpacing - bottomFieldH * 0.25}
              stroke="black"
              strokeWidth={thinStroke}
            />
          ) : template.bottomField.fieldStyle === 'box' ? (
            <rect
              x={x + pad + template.bottomField.label.length * bottomFieldFontSize * 0.6 + 2 * s}
              y={y + mainH - bottomFieldH - bottomFieldSpacing + 2 * s}
              width={w - pad * 2 - template.bottomField.label.length * bottomFieldFontSize * 0.6 - 2 * s}
              height={bottomFieldH - 4 * s}
              fill="none"
              stroke="black"
              strokeWidth={thinStroke}
            />
          ) : null}
        </g>
      )}

      {/* Bottom field — outside */}
      {bottomFieldOutside && (
        <g>
          <line
            x1={x + contentInset}
            y1={y + mainH + checkboxAreaH + bottomFieldSpacing}
            x2={x + w - contentInset}
            y2={y + mainH + checkboxAreaH + bottomFieldSpacing}
            stroke="black"
            strokeWidth={thinStroke}
          />
          <text
            x={x + pad}
            y={y + mainH + checkboxAreaH + bottomFieldSpacing + bottomFieldH / 2}
            fontSize={bottomFieldFontSize}
            fontFamily="sans-serif"
            dominantBaseline="central"
            fill="black"
          >
            {template.bottomField.label}
          </text>
          {template.bottomField.fieldStyle === 'underline' ? (
            <line
              x1={x + pad + template.bottomField.label.length * bottomFieldFontSize * 0.6 + 2 * s}
              y1={y + mainH + checkboxAreaH + bottomFieldSpacing + bottomFieldH * 0.75}
              x2={x + w - pad}
              y2={y + mainH + checkboxAreaH + bottomFieldSpacing + bottomFieldH * 0.75}
              stroke="black"
              strokeWidth={thinStroke}
            />
          ) : template.bottomField.fieldStyle === 'box' ? (
            <rect
              x={x + pad + template.bottomField.label.length * bottomFieldFontSize * 0.6 + 2 * s}
              y={y + mainH + checkboxAreaH + bottomFieldSpacing + 2 * s}
              width={w - pad * 2 - template.bottomField.label.length * bottomFieldFontSize * 0.6 - 2 * s}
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
