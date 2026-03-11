import { useState } from 'react';
import type { InputDialogState } from '../../hooks/useInputDialog';

interface InputDialogProps {
  state: InputDialogState | null;
  onSubmit: (value: string) => void;
  onCancel: () => void;
}

export function InputDialog({ state, onSubmit, onCancel }: InputDialogProps) {
  const [value, setValue] = useState('');

  if (!state) return null;

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Enter' && value.trim()) {
      onSubmit(value.trim());
      setValue('');
    }
    if (e.key === 'Escape') {
      onCancel();
      setValue('');
    }
  }

  return (
    <div className="confirm-overlay" onClick={onCancel}>
      <div className="confirm-dialog" onClick={e => e.stopPropagation()}>
        <p className="confirm-message">{state.message}</p>
        <input
          className="input-dialog-field"
          value={value}
          onChange={e => setValue(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={state.defaultValue}
          autoFocus
        />
        <div className="confirm-actions">
          <button className="confirm-btn cancel" onClick={() => { onCancel(); setValue(''); }}>Cancel</button>
          <button
            className="confirm-btn ok"
            disabled={!value.trim()}
            onClick={() => { onSubmit(value.trim()); setValue(''); }}
          >OK</button>
        </div>
      </div>
    </div>
  );
}
