import { useState } from 'react';
import type { BlockTemplate, CornerField, CornerPosition, FieldStyle, LabelPosition, BorderStyle } from '../../types';
import { SvgBlock } from '../svg/SvgBlock';
import { getTemplateDimensions } from '../svg/layout';

interface BlockEditorProps {
  template: BlockTemplate;
  onSave: (updated: BlockTemplate) => void;
  onClose: () => void;
}

export default function BlockEditor({ template: initial, onSave, onClose }: BlockEditorProps) {
  const [block, setBlock] = useState<BlockTemplate>({ ...initial });
  const scale = 2;

  const dims = getTemplateDimensions(block);

  function update(partial: Partial<BlockTemplate>) {
    const updated = { ...block, ...partial };
    setBlock(updated);
    onSave(updated);
  }

  function updateCornerField(index: number, partial: Partial<CornerField>) {
    const fields = block.cornerFields.map((f, i) => i === index ? { ...f, ...partial } : f);
    update({ cornerFields: fields });
  }

  function removeCornerField(index: number) {
    update({ cornerFields: block.cornerFields.filter((_, i) => i !== index) });
  }

  function addCornerField(position: CornerPosition) {
    const field: CornerField = {
      position,
      label: position.split('-').map(w => w[0].toUpperCase()).join(''),
      fieldStyle: 'box',
      labelSize: 0.5,
      labelPosition: position.startsWith('top') ? 'above' : 'below',
      padding: 1,
      margin: 1,
      fieldWidth: 8,
      fieldHeight: 4,
    };
    update({ cornerFields: [...block.cornerFields, field] });
  }

  const usedPositions = new Set(block.cornerFields.map(f => f.position));
  const availablePositions = (['top-left', 'top-right', 'bottom-left', 'bottom-right'] as CornerPosition[])
    .filter(p => !usedPositions.has(p));

  return (
    <div className="block-editor-overlay" onClick={onClose}>
      <div className="block-editor-modal" onClick={e => e.stopPropagation()}>
        <div className="block-editor-banner">
          Editing template — changes apply to all instances of "{block.abbreviation}"
        </div>

        <div className="block-editor-body">
        <div className="block-editor-preview">
          <svg width={dims.width * scale} height={dims.totalHeight * scale} viewBox={`0 0 ${dims.width} ${dims.totalHeight}`}>
            <SvgBlock template={block} x={0} y={0} />
          </svg>
        </div>

        <div className="block-editor-controls">
          {/* ── Identity ── */}
          <div className="editor-section">
            <label>Name</label>
            <input value={block.name} onChange={e => update({ name: e.target.value })} />
          </div>

          <div className="editor-row">
            <div className="editor-section" style={{ flex: 2 }}>
              <label>Abbreviation</label>
              <input value={block.abbreviation} onChange={e => update({ abbreviation: e.target.value })} />
            </div>
            <div className="editor-section">
              <label>Size</label>
              <input type="number" value={block.abbreviationSize ?? 1} min={0.3} max={3} step={0.1}
                onChange={e => update({ abbreviationSize: Number(e.target.value) })} />
            </div>
            <div className="editor-section">
              <label>Weight</label>
              <select value={block.abbreviationWeight ?? 'bold'}
                onChange={e => update({ abbreviationWeight: e.target.value as 'normal' | 'bold' | 'light' })}>
                <option value="light">Light</option>
                <option value="normal">Normal</option>
                <option value="bold">Bold</option>
              </select>
            </div>
          </div>

          {/* ── Border ── */}
          <div className="editor-row">
            <div className="editor-section">
              <label>Border Style</label>
              <select value={block.borderStyle}
                onChange={e => update({ borderStyle: e.target.value as BorderStyle })}>
                <option value="solid">Solid</option>
                <option value="dashed">Dashed</option>
                <option value="bold">Bold</option>
                <option value="double">Double</option>
              </select>
            </div>
            <div className="editor-section">
              <label>Border Width</label>
              <input type="number" value={block.borderWidth} min={1} max={6}
                onChange={e => update({ borderWidth: Number(e.target.value) })} />
            </div>
          </div>

          {/* ── Visibility Toggles ── */}
          <div className="editor-toggles">
            <label><input type="checkbox" checked={block.showAbbreviation}
              onChange={e => update({ showAbbreviation: e.target.checked })} /> Abbreviation</label>
            <label><input type="checkbox" checked={block.showCornerFields}
              onChange={e => update({ showCornerFields: e.target.checked })} /> Corner Fields</label>
            <label><input type="checkbox" checked={block.showCheckboxes}
              onChange={e => update({ showCheckboxes: e.target.checked })} /> Checkboxes</label>
            <label><input type="checkbox" checked={block.showBottomField}
              onChange={e => update({ showBottomField: e.target.checked })} /> Bottom Field</label>
          </div>

          {/* ── Corner Fields ── */}
          {block.showCornerFields && (
            <div className="editor-section">
              <label>Corner Fields</label>
              {block.cornerFields.map((cf, i) => (
                <div key={cf.position} className="editor-corner-card">
                  <div className="editor-corner-header">
                    <span className="editor-corner-position">{cf.position}</span>
                    <button className="editor-remove-btn" onClick={() => removeCornerField(i)}>×</button>
                  </div>
                  <div className="editor-row">
                    <div className="editor-section">
                      <label>Label</label>
                      <input value={cf.label} onChange={e => updateCornerField(i, { label: e.target.value })} />
                    </div>
                    <div className="editor-section">
                      <label>Style</label>
                      <select value={cf.fieldStyle} onChange={e => updateCornerField(i, { fieldStyle: e.target.value as FieldStyle })}>
                        <option value="box">Box</option>
                        <option value="underline">Underline</option>
                        <option value="none">None</option>
                      </select>
                    </div>
                    <div className="editor-section">
                      <label>Label Pos</label>
                      <select value={cf.labelPosition} onChange={e => updateCornerField(i, { labelPosition: e.target.value as LabelPosition })}>
                        <option value="above">Above</option>
                        <option value="below">Below</option>
                        <option value="inside">Inside</option>
                      </select>
                    </div>
                  </div>
                  <div className="editor-row">
                    <div className="editor-section">
                      <label>Label Size</label>
                      <input type="number" value={cf.labelSize} min={0.3} max={3} step={0.1}
                        onChange={e => updateCornerField(i, { labelSize: Number(e.target.value) })} />
                    </div>
                    <div className="editor-section">
                      <label>Field W</label>
                      <input type="number" value={cf.fieldWidth} min={4} max={40} step={1}
                        onChange={e => updateCornerField(i, { fieldWidth: Number(e.target.value) })} />
                    </div>
                    <div className="editor-section">
                      <label>Field H</label>
                      <input type="number" value={cf.fieldHeight} min={3} max={30} step={1}
                        onChange={e => updateCornerField(i, { fieldHeight: Number(e.target.value) })} />
                    </div>
                  </div>
                  <div className="editor-row">
                    <div className="editor-section">
                      <label>Padding</label>
                      <input type="number" value={cf.padding} min={0} max={10} step={0.5}
                        onChange={e => updateCornerField(i, { padding: Number(e.target.value) })} />
                    </div>
                    <div className="editor-section">
                      <label>Margin</label>
                      <input type="number" value={cf.margin} min={0} max={10} step={0.5}
                        onChange={e => updateCornerField(i, { margin: Number(e.target.value) })} />
                    </div>
                  </div>
                </div>
              ))}
              {availablePositions.length > 0 && (
                <select
                  className="editor-add-select"
                  onChange={e => { if (e.target.value) { addCornerField(e.target.value as CornerPosition); e.target.value = ''; } }}
                  defaultValue=""
                >
                  <option value="" disabled>+ Add Corner Field…</option>
                  {availablePositions.map(p => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              )}
            </div>
          )}

          {/* ── Checkboxes ── */}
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

          {/* ── Bottom Field ── */}
          {block.showBottomField && (
            <div className="editor-section">
              <label>Bottom Field</label>
              <div className="editor-row">
                <div className="editor-section" style={{ flex: 2 }}>
                  <label>Label</label>
                  <input value={block.bottomField.label}
                    onChange={e => update({ bottomField: { ...block.bottomField, label: e.target.value } })} />
                </div>
                <div className="editor-section">
                  <label>Style</label>
                  <select value={block.bottomField.fieldStyle}
                    onChange={e => update({ bottomField: { ...block.bottomField, fieldStyle: e.target.value as FieldStyle } })}>
                    <option value="box">Box</option>
                    <option value="underline">Underline</option>
                    <option value="none">None</option>
                  </select>
                </div>
              </div>
              <div className="editor-row">
                <div className="editor-section">
                  <label>Position</label>
                  <select value={block.bottomField.position ?? 'outside'}
                    onChange={e => update({ bottomField: { ...block.bottomField, position: e.target.value as 'inside' | 'outside' } })}>
                    <option value="inside">Inside block</option>
                    <option value="outside">Beneath block</option>
                  </select>
                </div>
                <div className="editor-section">
                  <label>Spacing</label>
                  <input type="number" value={block.bottomField.spacing ?? 0} min={0} max={10} step={0.5}
                    onChange={e => update({ bottomField: { ...block.bottomField, spacing: Number(e.target.value) } })} />
                </div>
              </div>
            </div>
          )}
        </div>
        </div>

        <button className="block-editor-close" onClick={onClose}>✕</button>
      </div>
    </div>
  );
}
