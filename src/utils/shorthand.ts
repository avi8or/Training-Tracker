import { BlockTemplate, CurriculumSection } from '../types';

export interface ShorthandResult {
  sections: CurriculumSection[];
  unrecognized: string[];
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
