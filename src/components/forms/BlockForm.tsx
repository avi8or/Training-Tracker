import { useState } from 'react'
import type {
  BlockTemplate,
  BorderStyle,
  CornerField,
  CornerPosition,
  FieldStyle,
  LabelPosition,
} from '../../types'

interface BlockFormProps {
  initial?: BlockTemplate
  onSave: (block: BlockTemplate) => void
  onCancel: () => void
  onChange?: (block: BlockTemplate) => void
}

const BORDER_STYLES: { value: BorderStyle; label: string }[] = [
  { value: 'solid', label: 'Solid' },
  { value: 'dashed', label: 'Dashed' },
  { value: 'bold', label: 'Bold' },
  { value: 'double', label: 'Double' },
]

const CORNER_POSITIONS: CornerPosition[] = [
  'top-left',
  'top-right',
  'bottom-left',
  'bottom-right',
]

const CORNER_DEFAULTS: Record<CornerPosition, string> = {
  'top-left': 'ST',
  'top-right': 'FT',
  'bottom-left': 'RT',
  'bottom-right': 'ET',
}

const CORNER_LABELS: Record<CornerPosition, string> = {
  'top-left': 'Top Left',
  'top-right': 'Top Right',
  'bottom-left': 'Bottom Left',
  'bottom-right': 'Bottom Right',
}

function makeDefaultCornerFields(): CornerField[] {
  return CORNER_POSITIONS.map((position) => ({
    position,
    label: CORNER_DEFAULTS[position],
    fieldStyle: 'box' as const,
    labelSize: 0.7,
    labelPosition: position.startsWith('top')
      ? ('above' as const)
      : ('below' as const),
    padding: 2,
    margin: 2,
    fieldWidth: 12,
    fieldHeight: 6,
  }))
}

function CollapsibleSection({ title, children, defaultOpen = false }: {
  title: string
  children: React.ReactNode
  defaultOpen?: boolean
}) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div className="form-section">
      <h3
        className="collapsible-header"
        onClick={() => setOpen(!open)}
        style={{ cursor: 'pointer', userSelect: 'none', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
      >
        {title}
        <span style={{ fontSize: 11, color: '#94a3b8' }}>{open ? 'Hide' : 'Show'}</span>
      </h3>
      {open && children}
    </div>
  )
}

export function BlockForm({ initial, onSave, onCancel, onChange }: BlockFormProps) {
  const getBlock = (): BlockTemplate => {
    if (initial) return {
      ...initial,
      borderWidth: initial.borderWidth ?? 1,
      cornerFields: initial.cornerFields.map((cf) => ({ ...cf })),
      checkboxes: [...initial.checkboxes],
      bottomField: { ...initial.bottomField },
    }
    return {
      id: '',
      name: '',
      abbreviation: '',
      borderStyle: 'solid',
      borderWidth: 1,
      cornerFields: makeDefaultCornerFields(),
      checkboxes: ['Ground Complete', 'Flight Complete'],
      bottomField: { label: 'Instructor', fieldStyle: 'underline' },
    }
  }

  const [block, setBlockState] = useState<BlockTemplate>(getBlock)
  const [newCheckbox, setNewCheckbox] = useState('')

  function setBlock(updated: BlockTemplate) {
    setBlockState(updated)
    onChange?.(updated)
  }

  function updateField<K extends keyof BlockTemplate>(key: K, value: BlockTemplate[K]) {
    setBlock({ ...block, [key]: value })
  }

  function updateCornerField(index: number, field: Partial<CornerField>) {
    const updated = block.cornerFields.map((cf, i) =>
      i === index ? { ...cf, ...field } : cf,
    )
    setBlock({ ...block, cornerFields: updated })
  }

  function updateAllCornerFields(field: Partial<CornerField>) {
    const updated = block.cornerFields.map((cf) => ({ ...cf, ...field }))
    setBlock({ ...block, cornerFields: updated })
  }

  function updateCheckbox(index: number, value: string) {
    const updated = [...block.checkboxes]
    updated[index] = value
    setBlock({ ...block, checkboxes: updated })
  }

  function removeCheckbox(index: number) {
    setBlock({ ...block, checkboxes: block.checkboxes.filter((_, i) => i !== index) })
  }

  function addCheckbox() {
    if (!newCheckbox.trim()) return
    setBlock({ ...block, checkboxes: [...block.checkboxes, newCheckbox.trim()] })
    setNewCheckbox('')
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!block.name.trim() || !block.abbreviation.trim()) return
    onSave(block)
  }

  const currentFieldStyle = block.cornerFields[0]?.fieldStyle || 'box'

  return (
    <form className="page-form" onSubmit={handleSubmit}>
      {/* Essentials - always visible */}
      <div className="form-section">
        <h3>Block Setup</h3>
        <label>
          Name
          <input
            type="text"
            value={block.name}
            onChange={(e) => updateField('name', e.target.value)}
            placeholder="e.g. Initial Qualification"
            required
          />
        </label>
        <label>
          Abbreviation
          <input
            type="text"
            value={block.abbreviation}
            onChange={(e) => updateField('abbreviation', e.target.value)}
            placeholder="e.g. IQ"
            required
            maxLength={4}
          />
        </label>
        <label>
          Border Style
          <select
            value={block.borderStyle}
            onChange={(e) => updateField('borderStyle', e.target.value as BorderStyle)}
          >
            {BORDER_STYLES.map((s) => (
              <option key={s.value} value={s.value}>{s.label}</option>
            ))}
          </select>
        </label>
        <label>
          Border Thickness
          <input
            type="number"
            value={block.borderWidth}
            onChange={(e) => updateField('borderWidth', Number(e.target.value))}
            min={0.5}
            max={10}
            step={0.5}
          />
        </label>
        <label>
          Write-in Style
          <select
            value={currentFieldStyle}
            onChange={(e) => updateAllCornerFields({ fieldStyle: e.target.value as FieldStyle })}
          >
            <option value="box">Box</option>
            <option value="underline">Underline</option>
          </select>
        </label>
      </div>

      {/* Corner labels - compact, always visible */}
      <div className="form-section">
        <h3>Corner Labels</h3>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          {block.cornerFields.map((cf, i) => (
            <label key={cf.position} style={{ fontSize: 12 }}>
              {CORNER_LABELS[cf.position]}
              <input
                type="text"
                value={cf.label}
                onChange={(e) => updateCornerField(i, { label: e.target.value })}
                placeholder={CORNER_DEFAULTS[cf.position]}
                style={{ width: '100%' }}
              />
            </label>
          ))}
        </div>
      </div>

      {/* Checkboxes - collapsible */}
      <CollapsibleSection title="Checkboxes" defaultOpen={false}>
        {block.checkboxes.map((cb, i) => (
          <div key={i} className="checkbox-row">
            <input
              type="text"
              value={cb}
              onChange={(e) => updateCheckbox(i, e.target.value)}
            />
            <button type="button" onClick={() => removeCheckbox(i)}>
              Remove
            </button>
          </div>
        ))}
        <div className="checkbox-row">
          <input
            type="text"
            value={newCheckbox}
            onChange={(e) => setNewCheckbox(e.target.value)}
            placeholder="New checkbox label"
          />
          <button type="button" onClick={addCheckbox}>
            Add
          </button>
        </div>
      </CollapsibleSection>

      {/* Bottom field - collapsible */}
      <CollapsibleSection title="Bottom Field" defaultOpen={false}>
        <label>
          Label
          <input
            type="text"
            value={block.bottomField.label}
            onChange={(e) =>
              updateField('bottomField', {
                ...block.bottomField,
                label: e.target.value,
              })
            }
          />
        </label>
        <label>
          Style
          <select
            value={block.bottomField.fieldStyle}
            onChange={(e) =>
              updateField('bottomField', {
                ...block.bottomField,
                fieldStyle: e.target.value as FieldStyle,
              })
            }
          >
            <option value="underline">Underline</option>
            <option value="box">Box</option>
          </select>
        </label>
      </CollapsibleSection>

      {/* Advanced per-corner settings - collapsible */}
      <CollapsibleSection title="Advanced Corner Settings" defaultOpen={false}>
        <p style={{ fontSize: 12, color: '#64748b', marginBottom: 8 }}>
          Fine-tune individual corner field sizing and positioning.
        </p>
        {block.cornerFields.map((cf, i) => (
          <fieldset key={cf.position} className="corner-fieldset">
            <legend>{CORNER_LABELS[cf.position]}</legend>
            <label>
              Field Style
              <select
                value={cf.fieldStyle}
                onChange={(e) =>
                  updateCornerField(i, { fieldStyle: e.target.value as FieldStyle })
                }
              >
                <option value="box">Box</option>
                <option value="underline">Underline</option>
              </select>
            </label>
            <label>
              Label Position
              <select
                value={cf.labelPosition}
                onChange={(e) =>
                  updateCornerField(i, { labelPosition: e.target.value as LabelPosition })
                }
              >
                <option value="above">Above</option>
                <option value="below">Below</option>
                <option value="inside">Inside</option>
              </select>
            </label>
            <label>
              Padding
              <input type="number" value={cf.padding} onChange={(e) => updateCornerField(i, { padding: Number(e.target.value) })} min={0} />
            </label>
            <label>
              Margin
              <input type="number" value={cf.margin} onChange={(e) => updateCornerField(i, { margin: Number(e.target.value) })} min={0} />
            </label>
            <label>
              Field Width
              <input type="number" value={cf.fieldWidth} onChange={(e) => updateCornerField(i, { fieldWidth: Number(e.target.value) })} min={1} />
            </label>
            <label>
              Field Height
              <input type="number" value={cf.fieldHeight} onChange={(e) => updateCornerField(i, { fieldHeight: Number(e.target.value) })} min={1} />
            </label>
            <label>
              Label Size
              <input type="number" value={cf.labelSize} onChange={(e) => updateCornerField(i, { labelSize: Number(e.target.value) })} min={0.1} step={0.1} />
            </label>
          </fieldset>
        ))}
      </CollapsibleSection>

      {/* Actions */}
      <div className="form-actions">
        <button type="submit">Save</button>
        <button type="button" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  )
}
