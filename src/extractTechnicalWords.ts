/**
 * Landscape-only detector for technical/scientific words that extractSubjects
 * missed — either because Webster's used a field-abbreviation spelling not in
 * SUBJECT_ABBREVIATIONS, or because the entry cites a Latin binomial
 * genus-species name instead of a field abbreviation. Runs against the
 * already-serialized wordDisplayData; not part of the core parser schema.
 */

import { SUBJECT_ABBREVIATIONS } from './extractSubjects';

// Field-marker spelling variants Webster's uses for the same fields that
// SUBJECT_ABBREVIATIONS doesn't recognize (different abbreviation length).
const EXTRA_TECHNICAL_ABBREVIATIONS = ['Paleont', 'Cryst', 'Bacteriol', 'Electr', 'Zoöl'];

const allTechnicalAbbreviations = [
  ...Object.keys(SUBJECT_ABBREVIATIONS),
  ...EXTRA_TECHNICAL_ABBREVIATIONS,
].sort((a, b) => b.length - a.length);

const TECHNICAL_MARKER_PATTERN = new RegExp(
  `(?:^|[\\s(])(?:${allTechnicalAbbreviations.join('|')})\\.`,
  'gm'
);

// Latin binomial name pattern: "(Genus species)" — a strong indicator of a
// biological/zoological term even when no field abbreviation is present.
const BINOMIAL_PATTERN = /\([A-Z][a-zÀ-ÿ]+ [a-z][a-z]+\)/;

const ARCHAIC_MARKERS = ['[obs.]', '[obs]', '[r.]', '[archaic]', '[poetic]'];

interface VariantLike {
  pronunciation: string;
  sections: { type: string; text: string }[];
}

interface WordLike {
  subjects?: string[];
  variants: VariantLike[];
}

/**
 * True if the word has no subject tag yet, but its pronunciation or
 * definition text still carries a recognizable technical-field signal.
 */
export function isUnderTaggedTechnical(word: WordLike): boolean {
  if (word.subjects && word.subjects.length > 0) return false;

  for (const variant of word.variants) {
    TECHNICAL_MARKER_PATTERN.lastIndex = 0;
    if (TECHNICAL_MARKER_PATTERN.test(variant.pronunciation ?? '')) return true;

    for (const section of variant.sections) {
      const text = section.text ?? '';
      const lower = text.toLowerCase();
      if (ARCHAIC_MARKERS.some(m => lower.includes(m))) continue;

      TECHNICAL_MARKER_PATTERN.lastIndex = 0;
      if (TECHNICAL_MARKER_PATTERN.test(text)) return true;

      if (BINOMIAL_PATTERN.test(text)) return true;
    }
  }

  return false;
}
