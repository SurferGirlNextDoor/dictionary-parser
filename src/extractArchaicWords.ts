/**
 * Landscape-only detectors for archaic/rare-usage words and simple
 * cross-reference stub entries — words whose definition doesn't contain
 * original content but instead points at another headword or is flagged
 * as obsolete/rare in every sense. Runs against already-serialized
 * wordDisplayData; not part of the core parser schema.
 */

// Ported from the `too-archaic` classifier in generatePartsOfSpeechRemainder.ts.
const ARCHAIC_MARKERS = ['[obs.]', '[obs]', '[r.]', '[archaic]', '[poetic]'];

// "Same as X" is Webster's own phrasing for a plain synonym/alternate-form
// cross-reference (e.g. "ACANTH :: Same as Acanthus."), distinct from the
// "See X"/"Cf. X" patterns extractSeeAlso.ts already catches.
const SAME_AS_PATTERN = /\bSame as\b/i;

// Webster's explicit template for irregular inflected forms it doesn't
// bother re-defining, e.g. "BEAUX :: pl. of Beau.", "BEGOTTEN :: p. p. of
// Beget.", "BESPOKE :: imp. & p. p. of Bespeak." These are morphologically
// irregular (the suffix engine can't derive them) but Webster's states the
// relationship in plain text.
const INFLECTION_OF_PATTERN = /\b(?:Alt\.?|alternative|var\.?|variant|imp\.?|pl\.?|p\.\s*p\.?)\s+(?:of|spelling of|form of)\b/i;

// A sole definition that is nothing but a single capitalized word (optional
// trailing period) is Webster's shorthand for "this is just a synonym of
// that word" with no "See"/"Same as" phrasing at all, e.g.
// "ABHOMINABLE :: Abominable." or "ACAUDATE :: Tailless."
const BARE_SYNONYM_PATTERN = /^[A-Z][a-z]+\.?$/;

interface VariantLike {
  sections: { type: string; text: string }[];
}

interface WordLike {
  variants: VariantLike[];
}

function definitionSections(word: WordLike) {
  return word.variants.flatMap(v =>
    v.sections.filter(s => ['defn', 'numbered', 'lettered'].includes(s.type))
  );
}

/**
 * True if every definition sense (across all variants) carries an
 * obsolete/rare/archaic/poetic marker, or the word has no definition
 * content at all besides such senses.
 */
export function isAllArchaicOrRare(word: WordLike): boolean {
  const sections = definitionSections(word);
  if (sections.length === 0) return false;
  return sections.every(s => {
    const text = (s.text ?? '').toLowerCase();
    return !text || ARCHAIC_MARKERS.some(m => text.includes(m));
  });
}

/** True if any definition sense uses Webster's "Same as X" cross-reference phrasing. */
export function hasSameAsReference(word: WordLike): boolean {
  return definitionSections(word).some(s => SAME_AS_PATTERN.test(s.text ?? ''));
}

/** True if any definition sense states an irregular inflected-form relationship ("pl. of X", "p. p. of X"). */
export function hasInflectionOfReference(word: WordLike): boolean {
  return definitionSections(word).some(s => INFLECTION_OF_PATTERN.test(s.text ?? ''));
}

/** True if the word's entire definition (exactly one sense, dictionary-wide) is a single bare synonym word. */
export function hasBareSynonymDefinition(word: WordLike): boolean {
  const sections = definitionSections(word);
  if (sections.length !== 1) return false;
  return BARE_SYNONYM_PATTERN.test((sections[0].text ?? '').trim());
}
