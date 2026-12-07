/**
 * Computes definition difficulty by measuring what percentage of tokens
 * in a word's definitions resolve to other dictionary entries.
 *
 * A high resolution rate means the definition uses "self-contained" vocabulary
 * that exists in the dictionary. A low rate means it uses specialized terms
 * not found as separate entries.
 */

import { WordExportData } from './wordDataTypes';

export interface DefinitionDifficulty {
  /** Total alphabetic word tokens in all sections */
  totalWordTokens: number;
  /** Tokens that resolved to a dictionary entry (have an id) */
  resolvedTokens: number;
  /** Percentage of tokens that resolved (0-100) */
  resolutionRate: number;
}

/**
 * Computes definition difficulty for a single word.
 */
export function computeDefinitionDifficulty(word: WordExportData): DefinitionDifficulty {
  let totalWordTokens = 0;
  let resolvedTokens = 0;

  for (const variant of word.variants) {
    for (const section of variant.sections) {
      for (const token of section.words) {
        // Only count alphabetic tokens (not punctuation/digits)
        if (/^[a-zA-Z]/.test(token.text)) {
          totalWordTokens++;
          if (token.id) {
            resolvedTokens++;
          }
        }
      }
    }
  }

  const resolutionRate = totalWordTokens > 0
    ? Math.round((resolvedTokens / totalWordTokens) * 1000) / 10
    : 0;

  return {
    totalWordTokens,
    resolvedTokens,
    resolutionRate,
  };
}
