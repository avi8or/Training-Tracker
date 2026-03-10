import React, { useState } from 'react';
import type { BlockTemplate, CornerField, FieldStyle } from '../../types';
import { SvgBlock } from '../svg/SvgBlock';
import { BLOCK } from '../svg/constants';

interface BlockEditorProps {
  template: BlockTemplate;
  onSave: (updated: BlockTemplate) => void;
  onClose: () => void;
}

export default function BlockEditor({ template: initial, onSave, onClose }: BlockEditorProps) {
  const [block, setBlock] = useState<BlockTemplate>({ ...initial });
  const scale = 3;
  const svgW = BLOCK.width * scale;
  const svgH = BLOCK.height * scale;

  function update(partial: Partial<BlockTemplate>) {
    const updated = { ...block, ...partial };
    setBlock(updated);
    onSave(updated);
  }

  function updateCornerField(index: number, partial: Partial<CornerField>) {
    const fields = block.cornerFields.map((f, i) => i === index ? { ...f, ...partial } : f);
    update({ cornerFields: fields });
  }

  function cycleFieldStyle(current: FieldStyle): FieldStyle {
    const cycle: FieldStyle[] = ['box', 'underline', 'none'];
    return cycle[(cycle.indexOf(current) + 1) % cycle.length];
  }

  function cycleBorderStyle() {
    const cycle = ['solid', 'dashed', 'bold', 'double'] as const;
    const idx = cycle.indexOf(block.borderStyle);
    update({ borderStyle: cycle[(idx + 1) % cycle.length] });
  }

  return (
    <div className="block-editor-overlay" onClick={onClose}>
      <div className="block-editor-modal" onClick={e => e.stopPropagation()}>
        <div className="block-editor-banner">
          Editing template — changes apply to all instances of "{block.abbreviation}"
        </div>

        <div className="block-editor-preview">
          <svg width={svgW} height={svgH} viewBox={`0 0 ${BLOCK.width} ${BLOCK.height}`}>
            <SvgBlock template={block} x={0} y={0} />
          </svg>
        </div>

        <div className="block-editor-controls">
          <div className="editor-section">
            <label>Name</label>
            <input value={block.name} onChange={e => update({ name: e.target.value })} />
          </div>

          <div className="editor-section">
            <label>Abbreviation (shorthand)</label>
            <input value={block.abbreviation} onChange={e => update({ abbreviation: e.target.value })} />
          </div>

          <div className="editor-row">
            <div className="editor-section">
              <label>Border</label>
              <button className="editor-cycle-btn" onClick={cycleBorderStyle}>
                {block.borderStyle} ↻
              </button>
            </div>
            <div className="editor-section">
              <label>Width</label>
              <input type="number" value={block.borderWidth} min={1} max={6}
                onChange={e => update({ borderWidth: Number(e.target.value) })} />
            </div>
          </div>

          <div className="editor-toggles">
            <label><input type="checkbox" checked={block.showCornerFields}
              onChange={e => update({ showCornerFields: e.target.checked })} /> Corner Fields</label>
            <label><input type="checkbox" checked={block.showCheckboxes}
              onChange={e => update({ showCheckboxes: e.target.checked })} /> Checkboxes</label>
            <label><input type="checkbox" checked={block.showBottomField}
              onChange={e => update({ showBottomField: e.target.checked })} /> Bottom Field</label>
            <label><input type="checkbox" checked={block.showAbbreviation}
              onChange={e => update({ showAbbreviation: e.target.checked })} /> Abbreviation</label>
          </div>

          {block.showCornerFields && (
            <div className="editor-section">
              <label>Corner Labels</label>
              <div className="editor-corner-grid">
                {block.cornerFields.map((cf, i) => (
                  <div key={cf.position} className="editor-corner-item">
                    <input value={cf.label} onChange={e => updateCornerField(i, { label: e.target.value })}
                      placeholder={cf.position} />
                    <button className="editor-cycle-btn small" onClick={() => updateCornerField(i, { fieldStyle: cycleFieldStyle(cf.fieldStyle) })}>
                      {cf.fieldStyle}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {block.showCheckboxes && (
            <div className="editor-section">
              <label>Checkboxes</label>
              {block.checkboxes.map((cb, i) => (
                <div key={i} className="editor-checkbox-row">
                  <input value={cb}
                    onChange={e => {
                      const cbs = [...block.checkboxes];
                      cbs[i] = e.target.value;
                      update({ checkboxes: cbs });
                    }}
                  />
                  <button className="editor-remove-btn" onClick={() => update({ checkboxes: block.checkboxes.filter((_, j) => j !== i) })}>×</button>
                </div>
              ))}
              <button className="library-add-btn" onClick={() => update({ checkboxes: [...block.checkboxes, 'New'] })}>+ Checkbox</button>
            </div>
          )}

          {block.showBottomField && (
            <div className="editor-section">
              <label>Bottom Field</label>
              <input value={block.bottomField.label}
                onChange={e => update({ bottomField: { ...block.bottomField, label: e.target.value } })} />
              <button className="editor-cycle-btn" onClick={() => update({ bottomField: { ...block.bottomField, fieldStyle: cycleFieldStyle(block.bottomField.fieldStyle) } })}>
                {block.bottomField.fieldStyle} ↻
              </button>
            </div>
          )}
        </div>

        <button className="block-editor-close" onClick={onClose}>✕</button>
      </div>
    </div>
  );
}
