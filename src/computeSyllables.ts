/**
 * Estimates syllable count from the pronunciation field and/or spelling.
 *
 * Uses a heuristic vowel-counting approach since the Webster's pronunciation
 * notation doesn't map cleanly to IPA. The pronunciation field often contains
 * diacritical marks and stress indicators that help identify syllable boundaries.
 */

/**
 * Counts syllables in a word using vowel-group heuristics.
 * This is an approximation but works well for most English words.
 */
export function countSyllables(word: string): number {
  const cleaned = word.toLowerCase().replace(/[^a-z]/g, '');
  if (cleaned.length === 0) return 0;
  if (cleaned.length <= 3) return 1;

  let count = 0;
  const vowels = 'aeiouy';
  let prevWasVowel = false;

  for (let i = 0; i < cleaned.length; i++) {
    const isVowel = vowels.includes(cleaned[i]);
    if (isVowel && !prevWasVowel) {
      count++;
    }
    prevWasVowel = isVowel;
  }

  // Adjustments for common patterns:
  // Silent 'e' at end
  if (cleaned.endsWith('e') && !cleaned.endsWith('le') && count > 1) {
    count--;
  }

  // -ed ending that doesn't add a syllable (walked, jumped)
  if (cleaned.endsWith('ed') && cleaned.length > 4) {
    const beforeEd = cleaned[cleaned.length - 3];
    if (beforeEd !== 't' && beforeEd !== 'd') {
      // Only subtract if the -ed doesn't form its own syllable
      if (count > 1) count--;
    }
  }

  // -es ending that doesn't add a syllable (unless after s, x, z, sh, ch)
  if (cleaned.endsWith('es') && cleaned.length > 4) {
    const before = cleaned.slice(-4, -2);
    if (!/[sxz]$|sh$|ch$/.test(before)) {
      if (count > 1) count--;
    }
  }

  // Words ending in -le usually have an extra syllable (table, bottle)
  if (cleaned.endsWith('le') && cleaned.length > 3) {
    const beforeLe = cleaned[cleaned.length - 3];
    if (!vowels.includes(beforeLe)) {
      count++;
    }
  }

  // -tion, -sion are one syllable
  // (already handled by vowel counting, but ensure minimum)

  return Math.max(1, count);
}

/**
 * Extracts syllable count from the pronunciation field if possible,
 * otherwise falls back to spelling-based estimation.
 *
 * The Webster's pronunciation uses centered dots or hyphens to separate
 * syllables in some entries (e.g., "Ab'bre*vi*a`tion").
 */
export function estimateSyllables(spelling: string, pronunciation: string): number {
  // Try to count syllable separators in the pronunciation field.
  // Webster's uses *, `, ' as syllable boundary indicators in pronunciation.
  const pronWord = pronunciation.split(/[\s,;]/)[0]; // First word of pronunciation
  if (pronWord && pronWord.length > 1) {
    const separators = (pronWord.match(/[*`]/g) || []).length;
    if (separators > 0) {
      // Number of syllables = separators + 1
      return separators + 1;
    }
  }

  // Fall back to spelling-based estimation.
  // Use the first/primary spelling only.
  const primarySpelling = spelling.split(';')[0].trim();
  return countSyllables(primarySpelling);
}
