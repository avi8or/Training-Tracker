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

const BORDER_STYLES: BorderStyle[] = ['solid', 'dashed', 'bold', 'double']
const FIELD_STYLES: FieldStyle[] = ['box', 'underline']
const LABEL_POSITIONS: LabelPosition[] = ['above', 'below', 'inside']
const CORNER_POSITIONS: CornerPosition[] = [
  'top-left',
  'top-right',
  'bottom-left',
  'bottom-right',
]

const CORNER_LABELS: Record<CornerPosition, string> = {
  'top-left': 'Top Left',
  'top-right': 'Top Right',
  'bottom-left': 'Bottom Left',
  'bottom-right': 'Bottom Right',
}

function makeDefaultCornerFields(): CornerField[] {
  return CORNER_POSITIONS.map((position) => ({
    position,
    label: '',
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

export function BlockForm({ initial, onSave, onCancel, onChange }: BlockFormProps) {
  const getBlock = (): BlockTemplate => {
    if (initial) return { ...initial, cornerFields: initial.cornerFields.map((cf) => ({ ...cf })), checkboxes: [...initial.checkboxes], bottomField: { ...initial.bottomField } }
    return {
      id: '',
      name: '',
      abbreviation: '',
      borderStyle: 'solid',
      cornerFields: makeDefaultCornerFields(),
      checkboxes: [],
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

  return (
    <form className="page-form" onSubmit={handleSubmit}>
      {/* Basic info */}
      <div className="form-section">
        <h3>Basic Info</h3>
        <label>
          Name
          <input
            type="text"
            value={block.name}
            onChange={(e) => updateField('name', e.target.value)}
            required
          />
        </label>
        <label>
          Abbreviation
          <input
            type="text"
            value={block.abbreviation}
            onChange={(e) => updateField('abbreviation', e.target.value)}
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
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Corner fields */}
      <div className="form-section">
        <h3>Corner Fields</h3>
        {block.cornerFields.map((cf, i) => (
          <fieldset key={cf.position} className="corner-fieldset">
            <legend>{CORNER_LABELS[cf.position]}</legend>
            <label>
              Label
              <input
                type="text"
                value={cf.label}
                onChange={(e) => updateCornerField(i, { label: e.target.value })}
              />
            </label>
            <label>
              Field Style
              <select
                value={cf.fieldStyle}
                onChange={(e) =>
                  updateCornerField(i, { fieldStyle: e.target.value as FieldStyle })
                }
              >
                {FIELD_STYLES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Label Position
              <select
                value={cf.labelPosition}
                onChange={(e) =>
                  updateCornerField(i, {
                    labelPosition: e.target.value as LabelPosition,
                  })
                }
              >
                {LABEL_POSITIONS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Padding
              <input
                type="number"
                value={cf.padding}
                onChange={(e) =>
                  updateCornerField(i, { padding: Number(e.target.value) })
                }
                min={0}
              />
            </label>
            <label>
              Margin
              <input
                type="number"
                value={cf.margin}
                onChange={(e) =>
                  updateCornerField(i, { margin: Number(e.target.value) })
                }
                min={0}
              />
            </label>
            <label>
              Field Width
              <input
                type="number"
                value={cf.fieldWidth}
                onChange={(e) =>
                  updateCornerField(i, { fieldWidth: Number(e.target.value) })
                }
                min={1}
              />
            </label>
            <label>
              Field Height
              <input
                type="number"
                value={cf.fieldHeight}
                onChange={(e) =>
                  updateCornerField(i, { fieldHeight: Number(e.target.value) })
                }
                min={1}
              />
            </label>
            <label>
              Label Size
              <input
                type="number"
                value={cf.labelSize}
                onChange={(e) =>
                  updateCornerField(i, { labelSize: Number(e.target.value) })
                }
                min={0.1}
                step={0.1}
              />
            </label>
          </fieldset>
        ))}
      </div>

      {/* Checkboxes */}
      <div className="form-section">
        <h3>Checkboxes</h3>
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
            Add Checkbox
          </button>
        </div>
      </div>

      {/* Bottom field */}
      <div className="form-section">
        <h3>Bottom Field</h3>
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
            {FIELD_STYLES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
      </div>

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
