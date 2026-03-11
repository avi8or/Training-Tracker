import { useCallback } from 'react';
import type React from 'react';

const CLICK_THRESHOLD = 5;

/**
 * Distinguishes clicks from drags on pointer-interactive elements.
 * Returns a pointerDown handler that calls `onClick` if the pointer
 * barely moves, or forwards the event to `onDragStart` otherwise.
 */
export function useClickOrDrag(
  onClick: () => void,
  onDragStart?: (e: React.PointerEvent) => void,
) {
  return useCallback((e: React.PointerEvent) => {
    const startX = e.clientX;
    const startY = e.clientY;
    const handlePointerUp = (upEvent: PointerEvent) => {
      const dx = Math.abs(upEvent.clientX - startX);
      const dy = Math.abs(upEvent.clientY - startY);
      if (dx < CLICK_THRESHOLD && dy < CLICK_THRESHOLD) {
        onClick();
      }
      document.removeEventListener('pointerup', handlePointerUp);
    };
    document.addEventListener('pointerup', handlePointerUp);
    onDragStart?.(e);
  }, [onClick, onDragStart]);
}
