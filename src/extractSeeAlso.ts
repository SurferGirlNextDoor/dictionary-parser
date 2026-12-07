/**
 * Extracts explicit cross-references from definition text.
 * Detects patterns like "See X", "See X, and Y", "Cf. X".
 */

import { WordToken } from './wordDataTypes';

// Pattern for "See WORD" or "See WORD, WORD, and WORD" references.
// Also handles "Cf. WORD" (compare) references.
const seePattern = /\b(?:See|see|Cf\.|cf\.)\s+([A-Z][A-Za-z' -]*(?:(?:,\s*(?:and\s+)?|,?\s+and\s+)[A-Z][A-Za-z' -]*)*)/g;

// Pattern to split the captured word list.
const wordSplitter = /,\s*(?:and\s+)?|,?\s+and\s+/;

/**
 * Extracts "See X" and "Cf. X" references from definition text.
 * Returns WordToken array with text (original case) and optional id.
 */
export function extractSeeAlso(
  definitionText: string,
  loweredWordToWordId: Map<string, string>
): WordToken[] {
  const seen = new Set<string>();
  const tokens: WordToken[] = [];

  seePattern.lastIndex = 0;
  let match;
  while ((match = seePattern.exec(definitionText)) !== null) {
    const wordListStr = match[1];
    const words = wordListStr.split(wordSplitter);

    for (const rawWord of words) {
      const word = rawWord.trim().replace(/[.,;:!?)]+$/, '');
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

  return tokens;
}
