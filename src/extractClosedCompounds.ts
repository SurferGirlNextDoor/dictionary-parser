/**
 * Landscape-only detector for closed (unhyphenated, unspaced) compound
 * words — e.g. BOOKCASE, BOXKEEPER, CANDLEHOLDER — that are invisible to
 * both the space-based (multi-word-headwords) and hyphen-based
 * (hyphenated-compounds) detectors since there's no structural separator
 * at all.
 *
 * This is the riskiest technique in the landscape: word-segmentation by
 * spelling alone produces plenty of coincidental splits that are NOT
 * genuine compounds (OUTRAGE -> "out" + "rage", CARPET -> "car" + "pet").
 * Guards that keep precision acceptable, in order of how much they caught
 * empirically:
 *   1. The corroborating definition text has the headword's OWN spelling
 *      stripped out first. Webster's example sentences routinely reuse
 *      the headword itself ("...bandit, or mountaineer." for BANDIT) —
 *      and since a word's own spelling trivially contains both halves of
 *      any split of itself, that self-reference was satisfying the
 *      corroboration check for nearly every candidate. This was the
 *      dominant source of false positives (BANDIT->"ban"+"dit",
 *      CARBIDE->"car"+"bide", SALLET->"sal"+"let").
 *   2. Corroboration uses whole-word matching, not substring — "ton"
 *      matching inside an unrelated longer word doesn't count.
 *   3. The split must be UNIQUE — if more than one valid two-word split
 *      exists, the word is ambiguous and skipped rather than guessed at.
 *   4. MIN_HALF_LENGTH is 4, not 3 — most of the coincidental wrong
 *      splits found in testing involved a 3-letter half (car, fur, lac,
 *      pur, sal, sex, ban, dit).
 *   5. The caller skips words that already resolve via the suffix/prefix
 *      engine (baseWordId/familyWordIds) — SEXTON, FURROW, LACING, and
 *      UNCULTURE all already had a family link; re-discovering them here
 *      as a "compound" is a mislabel (they're a derivation, not a
 *      two-word compound), even when the split itself isn't wrong.
 */

const MIN_HALF_LENGTH = 4;

export interface CompoundSplit {
  first: string;
  second: string;
}

/**
 * Attempts to find a unique, corroborated two-word split of `spelling`.
 * `loweredWordSet` should contain every dictionary headword, lowercased.
 * `definitionText` is the word's own (any-case) definition text, used only
 * to corroborate the split, not to find it.
 */
export function findClosedCompoundSplit(
  spelling: string,
  loweredWordSet: Set<string>,
  definitionText: string
): CompoundSplit | undefined {
  const lowered = spelling.toLowerCase();
  if (lowered.length < MIN_HALF_LENGTH * 2) return undefined;
  if (!/^[a-z]+$/.test(lowered)) return undefined;

  const splits: CompoundSplit[] = [];
  for (let i = MIN_HALF_LENGTH; i <= lowered.length - MIN_HALF_LENGTH; i++) {
    const first = lowered.slice(0, i);
    const second = lowered.slice(i);
    if (loweredWordSet.has(first) && loweredWordSet.has(second)) {
      splits.push({ first, second });
    }
  }

  if (splits.length !== 1) return undefined;

  const { first, second } = splits[0];

  // Strip every occurrence of the headword's own spelling before checking
  // corroboration — otherwise an example sentence that reuses the headword
  // trivially "corroborates" any split of it, since the word's own
  // spelling always contains both halves by construction.
  const selfReferencePattern = new RegExp(`\\b${lowered}\\b`, 'gi');
  const strippedText = definitionText.replace(selfReferencePattern, ' ');

  const wordBoundaryTest = (candidate: string) => new RegExp(`\\b${candidate}\\b`, 'i').test(strippedText);
  if (wordBoundaryTest(first) || wordBoundaryTest(second)) {
    return { first, second };
  }
  return undefined;
}
