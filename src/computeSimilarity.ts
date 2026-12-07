/**
 * Computes cross-definition similarity using Jaccard similarity
 * on the set of resolved word IDs in each word's definition.
 *
 * For each word, finds the top-N most similar words (by shared vocabulary
 * in their definitions).
 *
 * Note: This is O(n²) in the worst case, so we use an inverted index
 * approach to only compare words that share at least one definition token.
 */

import { WordExportData } from './wordDataTypes';

// Common function words whose IDs appear in nearly every definition.
// We exclude these from similarity computation to avoid noise.
const STOP_WORD_SPELLINGS = new Set([
  'A', 'ALSO', 'AN', 'AND', 'ANY', 'ARE', 'AS', 'AT', 'BE', 'BEING',
  'BY', 'FOR', 'FROM', 'HAVING', 'IN', 'IS', 'IT', 'NOT', 'OF', 'ON',
  'ONE', 'OR', 'SEE', 'THAT', 'THE', 'TO', 'WHICH', 'WHO', 'WITH',
  'WAS', 'WERE', 'HAS', 'HAD', 'BEEN', 'WOULD', 'COULD', 'SHOULD',
  'MAY', 'MIGHT', 'SHALL', 'WILL', 'DO', 'DOES', 'DID', 'THIS',
  'THESE', 'THOSE', 'SUCH', 'SO', 'IF', 'BUT', 'MORE', 'MOST',
  'OTHER', 'SOME', 'NO', 'THAN', 'VERY', 'ALL', 'EACH', 'EVERY',
]);

/**
 * Builds the set of unique resolved word IDs for a word's definitions,
 * excluding stop words and self-references.
 */
function getDefinitionTokenIds(word: WordExportData, wordId: string, stopWordIds: Set<string>): Set<string> {
  const ids = new Set<string>();
  for (const variant of word.variants) {
    for (const section of variant.sections) {
      for (const token of section.words) {
        if (token.id && token.id !== wordId && !stopWordIds.has(token.id)) {
          ids.add(token.id);
        }
      }
    }
  }
  return ids;
}

/**
 * Computes Jaccard similarity between two sets.
 */
function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 && b.size === 0) return 0;
  let intersection = 0;
  const smaller = a.size <= b.size ? a : b;
  const larger = a.size <= b.size ? b : a;
  for (const item of smaller) {
    if (larger.has(item)) intersection++;
  }
  const unionSize = a.size + b.size - intersection;
  return unionSize > 0 ? intersection / unionSize : 0;
}

/**
 * Computes top-N similar words for each word based on definition vocabulary overlap.
 * Uses an inverted index to avoid O(n²) full comparison.
 *
 * @param wordIdList All word IDs in order
 * @param wordIdToWordExport Export data for each word
 * @param topN Number of similar words to keep per word (default 5)
 * @returns Map of wordId -> array of [similarWordId, similarity] sorted by similarity desc
 */
export function computeSimilarity(
  wordIdList: string[],
  wordIdToWordExport: Record<string, WordExportData>,
  topN = 5
): Map<string, [string, number][]> {
  // Build stop word ID set from spellings.
  const stopWordIds = new Set<string>();
  for (const wordId of wordIdList) {
    const word = wordIdToWordExport[wordId];
    if (word) {
      const primarySpelling = word.spellings.split(';')[0].trim();
      if (STOP_WORD_SPELLINGS.has(primarySpelling)) {
        stopWordIds.add(wordId);
      }
    }
  }

  // Build token sets for each word.
  const wordTokenSets = new Map<string, Set<string>>();
  for (const wordId of wordIdList) {
    const word = wordIdToWordExport[wordId];
    if (!word) continue;
    const tokenIds = getDefinitionTokenIds(word, wordId, stopWordIds);
    if (tokenIds.size >= 3) { // Only consider words with at least 3 meaningful tokens
      wordTokenSets.set(wordId, tokenIds);
    }
  }

  // Build inverted index: tokenId -> set of wordIds that use it.
  const invertedIndex = new Map<string, Set<string>>();
  for (const [wordId, tokenIds] of wordTokenSets) {
    for (const tokenId of tokenIds) {
      if (!invertedIndex.has(tokenId)) {
        invertedIndex.set(tokenId, new Set());
      }
      invertedIndex.get(tokenId)!.add(wordId);
    }
  }

  // For each word, find candidate similar words via shared tokens,
  // then compute actual Jaccard similarity for the top candidates.
  const result = new Map<string, [string, number][]>();

  for (const [wordId, tokenIds] of wordTokenSets) {
    // Count co-occurrences with other words.
    const candidateCounts = new Map<string, number>();
    for (const tokenId of tokenIds) {
      const usedBy = invertedIndex.get(tokenId);
      if (!usedBy || usedBy.size > 500) continue; // Skip very common tokens
      for (const otherId of usedBy) {
        if (otherId === wordId) continue;
        candidateCounts.set(otherId, (candidateCounts.get(otherId) ?? 0) + 1);
      }
    }

    // Take top candidates by co-occurrence count and compute full similarity.
    const topCandidates = Array.from(candidateCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, topN * 3); // Over-sample to ensure quality after Jaccard

    const similarities: [string, number][] = [];
    for (const [otherId] of topCandidates) {
      const otherTokens = wordTokenSets.get(otherId);
      if (!otherTokens) continue;
      const sim = jaccardSimilarity(tokenIds, otherTokens);
      if (sim > 0.05) { // Minimum threshold
        similarities.push([otherId, Math.round(sim * 1000) / 1000]);
      }
    }

    similarities.sort((a, b) => b[1] - a[1]);
    if (similarities.length > 0) {
      result.set(wordId, similarities.slice(0, topN));
    }
  }

  return result;
}
