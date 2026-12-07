/**
 * Landscape-only detector for "feeling words" — vocabulary describing
 * emotions and affective states. Two tiers:
 *
 *   1. Direct (high-confidence): the word itself is in a curated core
 *      emotion seed list, or its own primary (first) definition sense
 *      literally names the concept ("A feeling of...", "an emotion...").
 *   2. Inferred (lower-confidence): computed separately in
 *      generateWordLandscape.ts by propagating the direct set through
 *      each word's similarWords neighbors — kept out of this file since
 *      it requires cross-word data this module doesn't have access to.
 *
 * Runs against already-serialized wordDisplayData; not part of the core
 * parser schema.
 */

// Curated core emotion/feeling words (nouns + adjectives). Deliberately
// small and unambiguous — this is the seed for similarWords propagation,
// so false positives here would spread.
export const CORE_FEELING_SEED = new Set([
  'JOY', 'SORROW', 'GRIEF', 'ANGER', 'RAGE', 'FEAR', 'DREAD', 'TERROR', 'LOVE', 'HATE',
  'JEALOUSY', 'ENVY', 'SHAME', 'GUILT', 'ANXIETY', 'HOPE', 'DESPAIR', 'DELIGHT', 'MISERY',
  'DISGUST', 'CONTEMPT', 'AWE', 'LONELINESS', 'GRATITUDE', 'RESENTMENT', 'EMBARRASSMENT',
  'ECSTASY', 'BLISS', 'MELANCHOLY', 'LONGING', 'COMPASSION', 'SYMPATHY', 'REMORSE', 'REGRET',
  'RELIEF', 'FRUSTRATION', 'IRRITATION', 'ANNOYANCE', 'EXCITEMENT', 'PASSION', 'AFFECTION',
  'TENDERNESS', 'APATHY', 'SUSPICION', 'COURAGE', 'COWARDICE',
  'HAPPY', 'SAD', 'ANGRY', 'AFRAID', 'GLAD', 'JOYFUL', 'JOYOUS', 'SORROWFUL', 'MOURNFUL',
  'FEARFUL', 'ANXIOUS', 'WORRIED', 'HOPEFUL', 'HOPELESS', 'DELIGHTED', 'PLEASED', 'DISGUSTED',
  'PROUD', 'ASHAMED', 'GUILTY', 'JEALOUS', 'ENVIOUS', 'GRATEFUL', 'THANKFUL', 'RESENTFUL',
  'EMBARRASSED', 'ECSTATIC', 'BLISSFUL', 'WISTFUL', 'COMPASSIONATE', 'REMORSEFUL', 'REGRETFUL',
  'RELIEVED', 'FRUSTRATED', 'IRRITATED', 'ANNOYED', 'EXCITED', 'ENTHUSIASTIC', 'PASSIONATE',
  'AFFECTIONATE', 'TENDER', 'APATHETIC', 'SUSPICIOUS', 'TIMID', 'COWARDLY', 'BRAVE', 'NERVOUS',
  'CONTENT', 'BITTER', 'HOSTILE', 'LONELY', 'BORED', 'ALARMED', 'TIMOROUS', 'GLOOMY', 'CHEERFUL',
]);

// Only matched against the word's FIRST (primary) definition sense —
// restricting to the primary sense filters out incidental mentions deep in
// a secondary/archaic sense (e.g. ACCESS's buried "access of passion" sense).
const FEELING_KEYWORDS = ['feeling', 'emotion', 'passion', 'sentiment', 'state of mind'];

interface VariantLike {
  sections: { type: string; text: string }[];
}

interface WordLike {
  spellings: string;
  variants: VariantLike[];
}

function firstDefnText(word: WordLike): string {
  const firstVariant = word.variants[0];
  if (!firstVariant) return '';
  const firstSection = firstVariant.sections.find(s => ['defn', 'numbered', 'lettered'].includes(s.type));
  return firstSection ? (firstSection.text ?? '') : '';
}

export function isDirectFeelingWord(word: WordLike): boolean {
  const primarySpelling = word.spellings.split(';')[0].trim().toUpperCase();
  if (CORE_FEELING_SEED.has(primarySpelling)) return true;

  const primaryText = firstDefnText(word).toLowerCase();
  return FEELING_KEYWORDS.some(k => primaryText.includes(k));
}
