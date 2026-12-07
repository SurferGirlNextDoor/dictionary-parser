/**
 * Computes word families by grouping words that share a common root.
 * Uses suffix-stripping to find likely base words, then groups
 * derived forms under the shortest common spelling.
 */

import { WordDataRaw } from './wordDataTypes';
import { findInflectedWordId } from './parseWords';

export interface WordFamilyResult {
  /** Maps each wordId to its family's base wordId (undefined if the word IS the base) */
  wordIdToBaseWordId: Map<string, string>;
  /** Maps base wordId to all member wordIds (including itself) */
  baseWordIdToFamily: Map<string, string[]>;
}

/**
 * Computes word families across the entire dictionary.
 * Groups words that share a common base form.
 */
export function computeWordFamilies(
  wordIdList: string[],
  wordIdToRawWord: Record<string, WordDataRaw>,
  loweredWordToWordId: Map<string, string>
): WordFamilyResult {
  const wordIdToBaseWordId = new Map<string, string>();
  const baseWordIdToFamily = new Map<string, string[]>();

  for (const wordId of wordIdList) {
    const word = wordIdToRawWord[wordId];
    // Use the first spelling for family detection.
    const primaryLowered = word.spellings[0].toLowerCase();
    const baseWordId = findInflectedWordId(primaryLowered, loweredWordToWordId);

    if (baseWordId && baseWordId !== wordId) {
      wordIdToBaseWordId.set(wordId, baseWordId);

      if (!baseWordIdToFamily.has(baseWordId)) {
        baseWordIdToFamily.set(baseWordId, [baseWordId]);
      }
      baseWordIdToFamily.get(baseWordId)!.push(wordId);
    }
  }

  // Ensure base words that have families include themselves.
  for (const baseId of baseWordIdToFamily.keys()) {
    if (!baseWordIdToFamily.get(baseId)!.includes(baseId)) {
      baseWordIdToFamily.get(baseId)!.unshift(baseId);
    }
  }

  return { wordIdToBaseWordId, baseWordIdToFamily };
}
