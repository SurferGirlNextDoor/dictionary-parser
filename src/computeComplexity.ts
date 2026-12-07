/**
 * Computes a definition complexity score for each word.
 * Based on: number of definition sections, total word count,
 * and average sentence length.
 */

import { WordExportData } from './wordDataTypes';

export interface ComplexityScore {
  /** Total number of definition sections across all variants */
  sectionCount: number;
  /** Total word tokens across all sections */
  totalWords: number;
  /** Average words per section */
  avgWordsPerSection: number;
  /** Number of numbered/lettered sub-definitions */
  definitionCount: number;
  /** Normalized 0-100 score (higher = more complex) */
  score: number;
}

/**
 * Computes complexity for a single word.
 */
export function computeWordComplexity(word: WordExportData): ComplexityScore {
  let sectionCount = 0;
  let totalWords = 0;
  let definitionCount = 0;

  for (const variant of word.variants) {
    for (const section of variant.sections) {
      sectionCount++;
      // Count alphabetic word tokens only
      const wordTokens = section.words.filter(t => /^[a-zA-Z]/.test(t.text));
      totalWords += wordTokens.length;

      if (section.type === 'numbered' || section.type === 'lettered' || section.type === 'defn') {
        definitionCount++;
      }
    }
  }

  const avgWordsPerSection = sectionCount > 0 ? totalWords / sectionCount : 0;

  // Normalize score: combines section count, total words, and definition count.
  // Roughly: a word with 1 short definition = low complexity,
  // a word with 20+ numbered definitions = high complexity.
  const rawScore = (definitionCount * 3) + (sectionCount * 2) + (totalWords / 50);
  const score = Math.min(100, Math.round(rawScore));

  return {
    sectionCount,
    totalWords,
    avgWordsPerSection: Math.round(avgWordsPerSection * 10) / 10,
    definitionCount,
    score,
  };
}
