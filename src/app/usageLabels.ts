/**
 * Usage labels from Webster's bracketed markers: [Obs.], [R.], [Archaic],
 * [Poetic], [Colloq.], [Slang], [Prov. Eng.], [Scot.], [U. S.], [Recent]…
 * Combined markers like "[Obs. or Prov. Eng.]" yield several labels.
 */

import { UsageLabel } from './appDataTypes';

const MARKER_TO_LABEL: Record<string, UsageLabel> = {
  'obs': 'obsolete',
  'obsoles': 'obsolete',
  'obsolete': 'obsolete',
  'r': 'rare',
  'rare': 'rare',
  'archaic': 'archaic',
  'poetic': 'poetic',
  'colloq': 'colloquial',
  'collog': 'colloquial', // source-text typo, 22 occurrences
  'slang': 'slang',
  'cant': 'slang',
  'low': 'slang',
  'prov eng': 'regional',
  'prov': 'regional',
  'scot': 'regional',
  'eng': 'regional',
  'u s': 'regional',
  'us': 'regional',
  'local': 'regional',
  'dial': 'regional',
  'india': 'regional',
  'recent': 'recent',
};

export const BYGONE_LABELS: ReadonlySet<UsageLabel> = new Set(['obsolete', 'rare', 'archaic', 'poetic']);

const BRACKET_PATTERN = /\[([^\]]{1,40})\]/g;

function normalizeMarkerPart(part: string): string {
  return part.toLowerCase().replace(/\./g, ' ').replace(/\s+/g, ' ').trim();
}

/**
 * Parses one bracket's inner text. Returns labels only when EVERY part is a
 * recognized usage marker, so "[Etymol. uncertain.]" or "[F.]" are ignored.
 */
function parseBracket(inner: string): UsageLabel[] | undefined {
  const parts = inner.split(/\s+or\s+|,\s*|\s*&\s*/).map(normalizeMarkerPart).filter(Boolean);
  if (parts.length === 0) return undefined;
  const labels: UsageLabel[] = [];
  for (const part of parts) {
    // "Colloq. U. S." → try the whole part, then each word-group.
    const label = MARKER_TO_LABEL[part];
    if (label) {
      labels.push(label);
      continue;
    }
    const sub = part.match(/^(colloq|collog|obs|prov eng)\s+(.+)$/);
    if (sub && MARKER_TO_LABEL[sub[1]] && MARKER_TO_LABEL[sub[2]]) {
      labels.push(MARKER_TO_LABEL[sub[1]], MARKER_TO_LABEL[sub[2]]);
      continue;
    }
    return undefined;
  }
  return labels;
}

/**
 * Finds usage labels in text and returns them with the text minus those
 * markers (the UI shows labels as badges instead).
 */
export function extractUsageLabels(text: string): { labels: UsageLabel[]; text: string } {
  const labels = new Set<UsageLabel>();
  const stripped = text.replace(BRACKET_PATTERN, (whole, inner: string) => {
    const parsed = parseBracket(inner);
    if (!parsed) return whole;
    parsed.forEach(l => labels.add(l));
    return '';
  });
  return {
    labels: Array.from(labels),
    text: labels.size > 0 ? stripped.replace(/[ \t]+([.;,])/g, '$1').replace(/[ \t]{2,}/g, ' ').trim() : text,
  };
}
