export type CornerPosition = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'
export type FieldStyle = 'underline' | 'box' | 'none'
export type LabelPosition = 'above' | 'below' | 'inside'
export type BorderStyle = 'solid' | 'dashed' | 'bold' | 'double'

export interface CornerField {
  position: CornerPosition
  label: string
  fieldStyle: FieldStyle
  labelSize: number
  labelPosition: LabelPosition
  padding: number
  margin: number
  fieldWidth: number
  fieldHeight: number
}

export interface BottomField {
  label: string
  fieldStyle: FieldStyle
  position?: 'inside' | 'outside'
  spacing?: number
}

export interface BlockTemplate {
  id: string
  name: string
  abbreviation: string
  borderStyle: BorderStyle
  borderWidth: number
  cornerFields: CornerField[]
  checkboxes: string[]
  bottomField: BottomField
  showCornerFields: boolean
  showCheckboxes: boolean
  showBottomField: boolean
  showAbbreviation: boolean
  abbreviationSize?: number
  abbreviationWeight?: 'normal' | 'bold' | 'light'
}
