import type { ConfirmState } from '../../hooks/useConfirmDialog';

interface ConfirmDialogProps {
  state: ConfirmState | null;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({ state, onConfirm, onCancel }: ConfirmDialogProps) {
  if (!state) return null;

  return (
    <div className="confirm-overlay" onClick={onCancel}>
      <div className="confirm-dialog" onClick={e => e.stopPropagation()}>
        <p className="confirm-message">{state.message}</p>
        <div className="confirm-actions">
          <button className="confirm-btn cancel" onClick={onCancel}>Cancel</button>
          <button className="confirm-btn ok" onClick={onConfirm}>OK</button>
        </div>
      </div>
    </div>
  );
}
