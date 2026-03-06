import { useState, useEffect } from 'react'
import { v4 as uuid } from 'uuid'
import type { BlockTemplate } from '../types'
import { getBlocks, saveBlock, deleteBlock } from '../store/store'
import { DEFAULT_BLOCKS } from '../store/defaults'
import { BlockForm } from '../components/forms/BlockForm'
import { SvgBlock } from '../components/svg/SvgBlock'
import { BLOCK } from '../components/svg/constants'

type Mode = { kind: 'list' } | { kind: 'edit'; block: BlockTemplate }

export function BlockEditorPage() {
  const [blocks, setBlocks] = useState<BlockTemplate[]>([])
  const [mode, setMode] = useState<Mode>({ kind: 'list' })
  const [preview, setPreview] = useState<BlockTemplate | null>(null)

  useEffect(() => {
    let stored = getBlocks()
    if (stored.length === 0) {
      DEFAULT_BLOCKS.forEach(saveBlock)
      stored = getBlocks()
    }
    setBlocks(stored)
  }, [])

  function reload() {
    setBlocks(getBlocks())
  }

  function handleNew() {
    const newBlock: BlockTemplate = {
      id: uuid(),
      name: '',
      abbreviation: '',
      borderStyle: 'solid',
      cornerFields: [
        { position: 'top-left', label: 'ST', fieldStyle: 'box', labelSize: 0.7, labelPosition: 'above', padding: 2, margin: 2, fieldWidth: 12, fieldHeight: 6 },
        { position: 'top-right', label: 'FT', fieldStyle: 'box', labelSize: 0.7, labelPosition: 'above', padding: 2, margin: 2, fieldWidth: 12, fieldHeight: 6 },
        { position: 'bottom-left', label: 'RT', fieldStyle: 'box', labelSize: 0.7, labelPosition: 'below', padding: 2, margin: 2, fieldWidth: 12, fieldHeight: 6 },
        { position: 'bottom-right', label: 'ET', fieldStyle: 'box', labelSize: 0.7, labelPosition: 'below', padding: 2, margin: 2, fieldWidth: 12, fieldHeight: 6 },
      ],
      checkboxes: [],
      bottomField: { label: 'Instructor', fieldStyle: 'underline' },
    }
    setPreview(newBlock)
    setMode({ kind: 'edit', block: newBlock })
  }

  function handleEdit(block: BlockTemplate) {
    setPreview(block)
    setMode({ kind: 'edit', block })
  }

  function handleDelete(id: string) {
    if (!confirm('Delete this block template?')) return
    deleteBlock(id)
    reload()
  }

  function handleSave(block: BlockTemplate) {
    saveBlock(block)
    reload()
    setMode({ kind: 'list' })
    setPreview(null)
  }

  function handleCancel() {
    setMode({ kind: 'list' })
    setPreview(null)
  }

  function handleFormChange(updated: BlockTemplate) {
    setPreview(updated)
  }

  const totalH = BLOCK.height + BLOCK.checkboxAreaHeight + BLOCK.bottomFieldHeight
  const previewScale = 2

  if (mode.kind === 'edit') {
    return (
      <div>
        <div className="page-header">
          <h2>{mode.block.id && blocks.some((b) => b.id === mode.block.id) ? 'Edit Block' : 'New Block'}</h2>
        </div>
        <div className="page-split">
          <BlockForm
            initial={mode.block}
            onSave={handleSave}
            onCancel={handleCancel}
            onChange={handleFormChange}
          />
          <div className="page-preview">
            {preview && (
              <svg
                width={BLOCK.width * previewScale + 20}
                height={totalH * previewScale + 20}
                xmlns="http://www.w3.org/2000/svg"
              >
                <SvgBlock template={preview} x={10} y={10} scale={previewScale} />
              </svg>
            )}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div>
      <div className="page-header">
        <h2>Block Templates</h2>
        <button onClick={handleNew}>New Block</button>
      </div>
      {blocks.length === 0 ? (
        <p>No block templates yet.</p>
      ) : (
        <div className="block-grid">
          {blocks.map((b) => (
            <div key={b.id} className="block-card">
              <svg
                width={BLOCK.width + 10}
                height={totalH + 10}
                xmlns="http://www.w3.org/2000/svg"
              >
                <SvgBlock template={b} x={5} y={5} scale={1} />
              </svg>
              <div className="block-card-info">
                <strong>{b.name}</strong>
                <span>{b.abbreviation}</span>
              </div>
              <div className="block-card-actions">
                <button onClick={() => handleEdit(b)}>Edit</button>
                <button onClick={() => handleDelete(b.id)}>Delete</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
