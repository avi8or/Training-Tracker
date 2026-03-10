import type { BlockTemplate, CurriculumSection } from '../types';

export interface ShorthandResult {
  sections: CurriculumSection[];
  unrecognized: string[];
}

export interface RowShorthandResult extends ShorthandResult {
  pilotName: string;
  airframe: string;
}

export function parseRowShorthand(input: string, blocks: BlockTemplate[]): RowShorthandResult {
  const colonIdx = input.indexOf(':');
  if (colonIdx === -1) {
    const parsed = parseShorthand(input, blocks);
    return { ...parsed, pilotName: '', airframe: '' };
  }

  const header = input.slice(0, colonIdx).trim();
  const body = input.slice(colonIdx + 1).trim();
  const parsed = parseShorthand(body, blocks);

  const commaIdx = header.indexOf(',');
  if (commaIdx === -1) {
    return { ...parsed, pilotName: header, airframe: '' };
  }

  return {
    ...parsed,
    pilotName: header.slice(0, commaIdx).trim(),
    airframe: header.slice(commaIdx + 1).trim(),
  };
}

export function parseShorthand(input: string, blocks: BlockTemplate[]): ShorthandResult {
  const trimmed = input.trim();
  if (!trimmed) return { sections: [], unrecognized: [] };

  const abbrMap = new Map<string, string>();
  for (const b of blocks) {
    abbrMap.set(b.abbreviation.toLowerCase(), b.id);
  }

  const rawSections = trimmed.split('|').map(s => s.trim()).filter(Boolean);
  const unrecognized: string[] = [];
  const sections: CurriculumSection[] = [];

  rawSections.forEach((raw, i) => {
    const tokens = raw.split(/\s+/).filter(Boolean);
    const blockIds: string[] = [];
    for (const token of tokens) {
      const id = abbrMap.get(token.toLowerCase());
      if (id) {
        blockIds.push(id);
      } else {
        unrecognized.push(token);
      }
    }
    if (blockIds.length > 0) {
      sections.push({ label: `Section ${i + 1}`, blockIds });
    }
  });

  return { sections, unrecognized };
}
