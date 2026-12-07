/**
 * Post-processing step that attempts to resolve remaining unresolved thesaurus words.
 *
 * Strategies (applied in order):
 * 1. Filter out parsing artifacts (commentary sentences, -- prefixed remnants)
 * 2. Strip leading articles/prepositions ("a battle" → "battle")
 * 3. Resolve "to X" phrases to X
 * 4. Resolve prepositional phrases to last content word
 * 5. Split comma/colon-separated entries and resolve each word
 * 6. Handle hyphenated compounds (resolve to most meaningful subword)
 * 7. Try un-/dis- prefix stripping with inflection cascade
 * 8. Try spelling corrections for likely typos
 */

import { findInflectedWordId } from './parseWords';
import { WordToken } from './wordDataTypes';

// Words that are articles or prepositions we can strip from the start.
const STRIP_PREFIXES = ['a ', 'an ', 'the '];

// Prepositions / particles for phrase resolution.
const PREPOSITIONS = new Set([
  'about', 'above', 'across', 'after', 'against', 'along', 'among', 'around',
  'at', 'away', 'back', 'before', 'behind', 'below', 'beneath', 'beside',
  'between', 'beyond', 'by', 'down', 'during', 'for', 'forth', 'from',
  'in', 'into', 'of', 'off', 'on', 'onto', 'out', 'over', 'past',
  'through', 'to', 'toward', 'under', 'up', 'upon', 'with', 'within', 'without',
]);

// Function words to ignore when finding the "content" part of a phrase.
const FUNCTION_WORDS = new Set([
  ...PREPOSITIONS,
  'a', 'an', 'the', 'be', 'is', 'are', 'was', 'were', 'been', 'do', 'does',
  'did', 'go', 'goes', 'went', 'come', 'get', 'got', 'have', 'has', 'had',
  'not', 'no', 'nor', 'so', 'if', 'but', 'or', 'and', 'yet', 'as',
]);

export interface ResolutionResult {
  /** Words successfully resolved with additional strategies */
  resolved: Map<string, { original: string; resolvedTo: string; wordId: string; method: string }>;
  /** Words that remain unresolved after all attempts */
  stillUnresolved: string[];
  /** Words filtered as parsing artifacts */
  filteredArtifacts: string[];
  /** Comma/colon entries that were split into individual resolved tokens */
  splitResolved: Map<string, WordToken[]>;
}

/**
 * Determines if an unresolved entry is a parsing artifact rather than a real word.
 */
function isParsingArtifact(word: string): boolean {
  if (word.startsWith('--')) return true;
  if (word.length > 60) return true;
  if (word.split(' ').length > 10) return true;
  // Sentences containing "is", "are", "the", etc. in a commentary-like pattern
  if (word.split(' ').length > 5 && /\b(is|are|was|the|denotes|implies|means)\b/.test(word)) return true;
  return false;
}

/**
 * Generates possible corrections for a misspelled word (edit distance 1).
 */
function generateCorrections(word: string): string[] {
  const corrections: string[] = [];

  // Remove each character (handles doubled letters)
  for (let i = 0; i < word.length; i++) {
    corrections.push(word.slice(0, i) + word.slice(i + 1));
  }

  // Transpose adjacent characters
  for (let i = 0; i < word.length - 1; i++) {
    corrections.push(word.slice(0, i) + word[i + 1] + word[i] + word.slice(i + 2));
  }

  // Insert common letters at each position
  const commonInserts = 'aeiourstnlcdhmpgbfwvykjxqz';
  for (let i = 0; i <= word.length; i++) {
    for (const c of commonInserts) {
      corrections.push(word.slice(0, i) + c + word.slice(i));
    }
  }

  // Substitute each character
  const alphabet = 'abcdefghijklmnopqrstuvwxyz';
  for (let i = 0; i < word.length; i++) {
    for (const c of alphabet) {
      if (c !== word[i]) {
        corrections.push(word.slice(0, i) + c + word.slice(i + 1));
      }
    }
  }

  return corrections;
}

/**
 * Try to resolve a single word/phrase using all available strategies.
 * Returns the resolved wordId or undefined.
 */
function tryResolveWord(
  word: string,
  loweredWordToWordId: Map<string, string>
): { wordId: string; resolvedTo: string; method: string } | undefined {
  const lowered = word.toLowerCase().trim();
  if (!lowered || lowered.length < 2) return undefined;

  // Direct lookup.
  const directId = loweredWordToWordId.get(lowered);
  if (directId) return { wordId: directId, resolvedTo: lowered, method: 'direct' };

  // Inflection rules (includes un-/dis- prefix stripping).
  const inflectedId = findInflectedWordId(lowered, loweredWordToWordId);
  if (inflectedId) return { wordId: inflectedId, resolvedTo: lowered, method: 'inflection' };

  return undefined;
}

/**
 * Attempts to resolve unresolved thesaurus words using comprehensive strategies.
 */
export function resolveThesaurusWords(
  unresolvedWords: Set<string>,
  loweredWordToWordId: Map<string, string>
): ResolutionResult {
  const resolved = new Map<string, { original: string; resolvedTo: string; wordId: string; method: string }>();
  const splitResolved = new Map<string, WordToken[]>();
  const stillUnresolved: string[] = [];
  const filteredArtifacts: string[] = [];

  for (const word of unresolvedWords) {
    // 1. Filter parsing artifacts
    if (isParsingArtifact(word)) {
      filteredArtifacts.push(word);
      continue;
    }

    let wasResolved = false;

    // 2. Strip leading articles/prepositions ("a battle" → "battle", "a check" → "check")
    if (!wasResolved) {
      for (const prefix of STRIP_PREFIXES) {
        if (word.startsWith(prefix)) {
          const stripped = word.slice(prefix.length).trim();
          const result = tryResolveWord(stripped, loweredWordToWordId);
          if (result) {
            resolved.set(word, { original: word, ...result, method: 'strip-article' });
            wasResolved = true;
            break;
          }
        }
      }
    }

    // 3. Resolve "to X" phrases → X ("to collect" → "collect")
    if (!wasResolved && word.startsWith('to ')) {
      const verb = word.slice(3).trim();
      // For multi-word "to X Y", try the verb (first non-function word)
      const parts = verb.split(' ');
      for (const part of parts) {
        if (!FUNCTION_WORDS.has(part)) {
          const result = tryResolveWord(part, loweredWordToWordId);
          if (result) {
            resolved.set(word, { original: word, ...result, method: 'to-phrase' });
            wasResolved = true;
            break;
          }
        }
      }
      // If still not resolved, try the first word regardless
      if (!wasResolved && parts[0]) {
        const result = tryResolveWord(parts[0], loweredWordToWordId);
        if (result) {
          resolved.set(word, { original: word, ...result, method: 'to-phrase' });
          wasResolved = true;
        }
      }
    }

    // 4. Resolve prepositional/multi-word phrases to last content word
    if (!wasResolved && word.includes(' ') && !word.includes(',') && !word.includes(':')) {
      const parts = word.split(' ').filter(p => p.length > 0);
      // Try last content word first (most meaningful), then work backward
      for (let j = parts.length - 1; j >= 0; j--) {
        if (!FUNCTION_WORDS.has(parts[j]) && parts[j].length > 2) {
          const result = tryResolveWord(parts[j], loweredWordToWordId);
          if (result) {
            resolved.set(word, { original: word, ...result, method: 'phrase-content-word' });
            wasResolved = true;
            break;
          }
        }
      }
      // If no content word found, try first non-function word
      if (!wasResolved) {
        for (const part of parts) {
          if (part.length > 2) {
            const result = tryResolveWord(part, loweredWordToWordId);
            if (result) {
              resolved.set(word, { original: word, ...result, method: 'phrase-any-word' });
              wasResolved = true;
              break;
            }
          }
        }
      }
    }

    // 5. Split comma/colon-separated entries and resolve each word individually
    if (!wasResolved && (word.includes(',') || word.includes(':'))) {
      const separator = word.includes(';') ? ';' : word.includes(',') ? ',' : ':';
      const parts = word.split(/[,;:]/).map(p => p.trim()).filter(p => p.length > 1);
      const tokens: WordToken[] = [];
      let anyResolved = false;

      for (const part of parts) {
        // Clean the part: remove leading "-- " or articles
        let cleaned = part.replace(/^--\s*/, '').trim();
        for (const prefix of STRIP_PREFIXES) {
          if (cleaned.startsWith(prefix)) {
            cleaned = cleaned.slice(prefix.length).trim();
          }
        }
        if (!cleaned || cleaned.length < 2) continue;

        const result = tryResolveWord(cleaned, loweredWordToWordId);
        if (result) {
          tokens.push({ text: cleaned, id: result.wordId });
          anyResolved = true;
        } else {
          tokens.push({ text: cleaned });
        }
      }

      if (anyResolved && tokens.length > 0) {
        splitResolved.set(word, tokens);
        wasResolved = true;
      }
    }

    // 6. Handle hyphenated compounds → resolve to most meaningful subword
    if (!wasResolved && word.includes('-')) {
      // First, try the whole word with the hyphen normalized (spaces removed)
      const normalized = word.replace(/- /g, '-').replace(/ -/g, '-');
      if (normalized !== word) {
        const result = tryResolveWord(normalized, loweredWordToWordId);
        if (result) {
          resolved.set(word, { original: word, ...result, method: 'hyphen-normalize' });
          wasResolved = true;
        }
      }

      // Try the compound without hyphens as one word
      if (!wasResolved) {
        const joined = normalized.replace(/-/g, '');
        const result = tryResolveWord(joined, loweredWordToWordId);
        if (result) {
          resolved.set(word, { original: word, ...result, method: 'hyphen-join' });
          wasResolved = true;
        }
      }

      // Split on hyphen and try each part, preferring the longer/more meaningful one
      if (!wasResolved) {
        const parts = normalized.split('-').filter(p => p.length > 1);
        // Sort by length descending — longer parts tend to be more meaningful
        const sortedParts = [...parts].sort((a, b) => b.length - a.length);
        for (const part of sortedParts) {
          if (FUNCTION_WORDS.has(part)) continue;
          const result = tryResolveWord(part, loweredWordToWordId);
          if (result) {
            resolved.set(word, { original: word, ...result, method: 'hyphen-subword' });
            wasResolved = true;
            break;
          }
        }
      }
    }

    // 7. Try spelling corrections for likely typos (single words only, not phrases)
    if (!wasResolved && !word.includes(' ') && !word.includes(',') && word.length >= 4) {
      const corrections = generateCorrections(word);
      for (const correction of corrections) {
        const corrId = loweredWordToWordId.get(correction);
        if (corrId) {
          resolved.set(word, { original: word, resolvedTo: correction, wordId: corrId, method: 'typo-correction' });
          wasResolved = true;
          break;
        }
      }
    }

    // 8. For "be X" / "go X" / "do X" patterns, resolve to X or the verb itself
    if (!wasResolved && /^(be|go|do|get|come|make|take|give|put|set|let|run|turn|keep|hold|stand|sit|lie|cut|draw|throw|bring|call|look|fall|break|strike|pull|push|lay|pick|carry|bear|catch|drive|lead|leave|pass|rise|send|show|shut|stop|wear|win) /.test(word)) {
      const parts = word.split(' ');
      // Try content words first (non-function words after the verb)
      for (let j = 1; j < parts.length; j++) {
        if (!FUNCTION_WORDS.has(parts[j]) && parts[j].length > 2) {
          const result = tryResolveWord(parts[j], loweredWordToWordId);
          if (result) {
            resolved.set(word, { original: word, ...result, method: 'verb-phrase-object' });
            wasResolved = true;
            break;
          }
        }
      }
      // If no content word resolved, try the verb itself
      if (!wasResolved) {
        const result = tryResolveWord(parts[0], loweredWordToWordId);
        if (result) {
          resolved.set(word, { original: word, ...result, method: 'verb-phrase-verb' });
          wasResolved = true;
        }
      }
    }

    // 9. Compound word splitting (no hyphen): try splitting into two known words.
    // e.g., "kinglike" → "king" + "like", "stouthearted" → "stout" + "hearted"
    if (!wasResolved && !word.includes(' ') && !word.includes('-') && !word.includes(',') && word.length >= 6) {
      for (let splitPos = word.length - 3; splitPos >= 3; splitPos--) {
        const first = word.slice(0, splitPos);
        const second = word.slice(splitPos);
        if (loweredWordToWordId.has(first) && (loweredWordToWordId.has(second) || second.length > 3)) {
          const firstId = loweredWordToWordId.get(first);
          if (firstId) {
            resolved.set(word, { original: word, resolvedTo: first, wordId: firstId, method: 'compound-split' });
            wasResolved = true;
            break;
          }
        }
      }
    }

    if (!wasResolved) {
      stillUnresolved.push(word);
    }
  }

  return { resolved, stillUnresolved, filteredArtifacts, splitResolved };
}
