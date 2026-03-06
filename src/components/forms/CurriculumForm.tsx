import { useState } from 'react'
import { v4 as uuid } from 'uuid'
import {
  DndContext,
  closestCenter,
  type DragEndEvent,
} from '@dnd-kit/core'
import {
  SortableContext,
  horizontalListSortingStrategy,
  useSortable,
  arrayMove,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import type { BlockTemplate, Curriculum } from '../../types'
import { SvgBlock } from '../svg/SvgBlock'
import { BLOCK } from '../svg/constants'

interface CurriculumFormProps {
  initial?: Curriculum
  blocks: BlockTemplate[]
  onSave: (curriculum: Curriculum) => void
  onCancel: () => void
}

interface SectionState {
  label: string
  blockIds: string[]
  _keys: string[]
}

function makeSectionState(label: string, blockIds: string[]): SectionState {
  return {
    label,
    blockIds,
    _keys: blockIds.map(() => uuid()),
  }
}

interface SortableBlockItemProps {
  sortableId: string
  block: BlockTemplate
  onRemove: () => void
}

function SortableBlockItem({ sortableId, block, onRemove }: SortableBlockItemProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: sortableId })

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  }

  const totalH = BLOCK.height + BLOCK.checkboxAreaHeight + BLOCK.bottomFieldHeight
  const previewScale = 80 / BLOCK.width

  return (
    <div
      ref={setNodeRef}
      className="sortable-block"
      style={style}
      {...attributes}
      {...listeners}
    >
      <button
        type="button"
        className="sortable-block-remove"
        onClick={(e) => {
          e.stopPropagation()
          onRemove()
        }}
      >
        x
      </button>
      <svg
        width={80}
        height={totalH * previewScale + 4}
        xmlns="http://www.w3.org/2000/svg"
      >
        <SvgBlock template={block} x={0} y={2} scale={previewScale} />
      </svg>
      <span className="sortable-block-label">{block.abbreviation}</span>
    </div>
  )
}

export function CurriculumForm({ initial, blocks, onSave, onCancel }: CurriculumFormProps) {
  const [name, setName] = useState(initial?.name ?? '')
  const [sections, setSections] = useState<SectionState[]>(() => {
    if (initial && initial.sections.length > 0) {
      return initial.sections.map((s) => makeSectionState(s.label, s.blockIds))
    }
    return [makeSectionState('Section 1', [])]
  })

  const blockMap = new Map(blocks.map((b) => [b.id, b]))

  function updateSection(index: number, updates: Partial<SectionState>) {
    setSections((prev) =>
      prev.map((s, i) => (i === index ? { ...s, ...updates } : s)),
    )
  }

  function removeSection(index: number) {
    if (sections.length <= 1) return
    setSections((prev) => prev.filter((_, i) => i !== index))
  }

  function addSection() {
    setSections((prev) => [
      ...prev,
      makeSectionState(`Section ${prev.length + 1}`, []),
    ])
  }

  function addBlockToSection(sectionIndex: number, blockId: string) {
    setSections((prev) =>
      prev.map((s, i) => {
        if (i !== sectionIndex) return s
        return {
          ...s,
          blockIds: [...s.blockIds, blockId],
          _keys: [...s._keys, uuid()],
        }
      }),
    )
  }

  function removeBlockFromSection(sectionIndex: number, blockIndex: number) {
    setSections((prev) =>
      prev.map((s, i) => {
        if (i !== sectionIndex) return s
        return {
          ...s,
          blockIds: s.blockIds.filter((_, bi) => bi !== blockIndex),
          _keys: s._keys.filter((_, bi) => bi !== blockIndex),
        }
      }),
    )
  }

  function handleDragEnd(sectionIndex: number, event: DragEndEvent) {
    const { active, over } = event
    if (!over || active.id === over.id) return

    setSections((prev) =>
      prev.map((s, i) => {
        if (i !== sectionIndex) return s
        const oldIndex = s._keys.indexOf(active.id as string)
        const newIndex = s._keys.indexOf(over.id as string)
        if (oldIndex === -1 || newIndex === -1) return s
        return {
          ...s,
          blockIds: arrayMove(s.blockIds, oldIndex, newIndex),
          _keys: arrayMove(s._keys, oldIndex, newIndex),
        }
      }),
    )
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!name.trim()) return

    const curriculum: Curriculum = {
      id: initial?.id ?? uuid(),
      name: name.trim(),
      sections: sections.map((s) => ({
        label: s.label,
        blockIds: s.blockIds,
      })),
    }
    onSave(curriculum)
  }

  return (
    <form className="page-form" onSubmit={handleSubmit} style={{ maxWidth: '100%' }}>
      {/* Curriculum name */}
      <div className="form-section">
        <h3>Curriculum Name</h3>
        <label>
          Name
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </label>
      </div>

      {/* Block palette */}
      <div className="form-section">
        <h3>Block Palette</h3>
        {blocks.length === 0 ? (
          <p>No blocks available. Create blocks first.</p>
        ) : (
          <div className="block-palette">
            {blocks.map((block) => (
              <div key={block.id} className="palette-block">
                {block.abbreviation}
                <select
                  className="palette-section-select"
                  value=""
                  onChange={(e) => {
                    const sIdx = Number(e.target.value)
                    if (!isNaN(sIdx)) {
                      addBlockToSection(sIdx, block.id)
                      e.target.value = ''
                    }
                  }}
                >
                  <option value="">Add to...</option>
                  {sections.map((s, si) => (
                    <option key={si} value={si}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Sections */}
      {sections.map((section, sIdx) => (
        <div key={sIdx} className="form-section">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <input
              type="text"
              value={section.label}
              onChange={(e) => updateSection(sIdx, { label: e.target.value })}
              style={{ fontWeight: 600, fontSize: 14, border: '1px solid #cbd5e1', borderRadius: 4, padding: '4px 8px' }}
            />
            {sections.length > 1 && (
              <button type="button" onClick={() => removeSection(sIdx)}>
                Remove Section
              </button>
            )}
          </div>
          <DndContext
            collisionDetection={closestCenter}
            onDragEnd={(event) => handleDragEnd(sIdx, event)}
          >
            <SortableContext
              items={section._keys}
              strategy={horizontalListSortingStrategy}
            >
              <div className="sortable-row">
                {section.blockIds.length === 0 ? (
                  <span style={{ color: '#94a3b8', fontSize: 13, alignSelf: 'center' }}>
                    No blocks in this section. Use the palette above to add blocks.
                  </span>
                ) : (
                  section.blockIds.map((blockId, bIdx) => {
                    const block = blockMap.get(blockId)
                    if (!block) return null
                    return (
                      <SortableBlockItem
                        key={section._keys[bIdx]}
                        sortableId={section._keys[bIdx]}
                        block={block}
                        onRemove={() => removeBlockFromSection(sIdx, bIdx)}
                      />
                    )
                  })
                )}
              </div>
            </SortableContext>
          </DndContext>
        </div>
      ))}

      <button type="button" onClick={addSection} style={{ marginBottom: 16 }}>
        Add Section
      </button>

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
