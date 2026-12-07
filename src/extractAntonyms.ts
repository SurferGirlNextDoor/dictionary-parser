/**
 * Extracts antonyms from definition and synonym sections.
 * Detects patterns like:
 * - "Opposed to X"
 * - "opposite of X"
 * - "the reverse of X"
 * - "contrary to X"
 * - "Ant. X; Y; Z"
 * - "-- Opposed to" in Syn blocks
 */

import { WordToken } from './wordDataTypes';

// Pattern for "Opposed to X", "opposite of X", "reverse of X", "contrary to X"
const opposedPattern = /\b(?:opposed\s+to|opposite\s+(?:of|to)|reverse\s+of|contrary\s+to|antithesis\s+of|contradistinguished\s+from)\s+([A-Za-z][A-Za-z' -]*(?:(?:,\s*(?:and\s+)?|,?\s+and\s+)[A-Za-z][A-Za-z' -]*)*)/gi;

// Pattern for explicit "Ant." section (rare but exists)
const antPattern = /\bAnt\.\s+([A-Za-z][A-Za-z;,' -]*)/g;

const wordSplitter = /[;,]\s*(?:and\s+)?|,?\s+and\s+/;

/**
 * Extracts antonyms from the full definition text of a word.
 * Returns WordToken array with text and optional id.
 */
export function extractAntonyms(
  definitionText: string,
  loweredWordToWordId: Map<string, string>
): WordToken[] {
  const seen = new Set<string>();
  const tokens: WordToken[] = [];

  function addWords(wordListStr: string) {
    const words = wordListStr.split(wordSplitter);
    for (const rawWord of words) {
      let word = rawWord.trim().replace(/[.,;:!?)]+$/, '');
      // Strip "To " prefix on verbs
      if (word.startsWith('To ')) word = word.substring(3).trim();
      if (!word || word.length < 2) continue;

      const lowered = word.toLowerCase();
      if (seen.has(lowered)) continue;
      seen.add(lowered);

      const id = loweredWordToWordId.get(lowered);
      const token: WordToken = { text: word };
      if (id) token.id = id;
      tokens.push(token);
    }
  }

  // Search for "opposed to" style patterns.
  opposedPattern.lastIndex = 0;
  let match;
  while ((match = opposedPattern.exec(definitionText)) !== null) {
    addWords(match[1]);
  }

  // Search for explicit "Ant." sections.
  antPattern.lastIndex = 0;
  while ((match = antPattern.exec(definitionText)) !== null) {
    addWords(match[1]);
  }

  return tokens;
}
