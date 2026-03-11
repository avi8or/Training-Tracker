import { v4 as uuid } from 'uuid';
import type { Tracker, TrackerRow, BlockTemplate, BlockInstance } from '../types';

export function createBlankTracker(rows: TrackerRow[] = []): Tracker {
  return {
    id: uuid(),
    name: `Tracker ${new Date().toLocaleDateString()}`,
    createdDate: new Date().toISOString(),
    infoColumnConfig: { width: 120, labels: [] },
    rows,
  };
}

export function buildBlockInstance(template: BlockTemplate): BlockInstance {
  return {
    id: uuid(),
    templateId: template.id,
    cornerValues: Object.fromEntries(template.cornerFields.map(f => [f.position, ''])),
    checkboxValues: Object.fromEntries(template.checkboxes.map(cb => [cb, false])),
    bottomFieldValue: '',
  };
}
