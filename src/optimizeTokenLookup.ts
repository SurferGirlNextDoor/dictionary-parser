/**
 * Optimizes the wordTokenLookup by:
 * 1. Removing entries whose word ID can be derived from a shorter base form
 *    using the same suffix/prefix rules the client will apply at runtime.
 * 2. Compressing UUIDs by stripping the shared prefix and dashes.
 *
 * The client reconstructs derivable mappings at runtime using stemLookup(),
 * and expands compact IDs back to full UUIDs using expandCompactId().
 */

import { DERIVATIONAL_SUFFIX_RULES, DERIVATIONAL_PREFIXES } from './suffixRules';

/** The common UUID prefix shared by all word IDs in this dataset. */
export const UUID_PREFIX = '018cc25';

/**
 * Compact a full UUID (e.g. "018cc253-4c2b-73e5-914b-cfd79e7649e3")
 * into a short form (e.g. "34c2b73e5914bcfd79e7649e3") by stripping
 * the shared prefix and dashes.
 */
export function compactId(uuid: string): string {
  return uuid.slice(UUID_PREFIX.length).replace(/-/g, '');
}

/**
 * Expand a compact ID back to a full UUID.
 * Client-side equivalent for runtime reconstruction.
 */
export function expandCompactId(compact: string): string {
  const full = UUID_PREFIX + compact;
  // Reconstruct UUID format: 8-4-4-4-12
  return `${full.slice(0, 8)}-${full.slice(8, 12)}-${full.slice(12, 16)}-${full.slice(16, 20)}-${full.slice(20)}`;
}

/**
 * Given a token key and a lookup map, attempt to derive the word ID
 * by applying suffix/prefix rules against existing entries in the lookup.
 * Returns the derived ID if found, undefined otherwise.
 *
 * This mirrors the logic in findInflectedWordId (parseWords.ts) but operates
 * against the token lookup map rather than the raw word-to-ID map.
 */
function canDerive(key: string, lookup: Record<string, string>): boolean {
  const targetId = lookup[key];
  if (!targetId) return false;

  // Try suffix rules
  for (const rule of DERIVATIONAL_SUFFIX_RULES) {
    if (key.endsWith(rule.suffix) && key.length - rule.suffix.length >= rule.minStem) {
      const stem = key.slice(0, -rule.suffix.length);
      for (const candidate of rule.candidates(stem)) {
        if (candidate && candidate !== key && lookup[candidate] === targetId) {
          return true;
        }
      }
      // Handle doubled consonant
      if (stem.length > 2 && stem[stem.length - 1] === stem[stem.length - 2]) {
        const dedoubled = stem.slice(0, -1);
        if (dedoubled !== key && lookup[dedoubled] === targetId) {
          return true;
        }
      }
    }
  }

  // Try prefix removal
  for (const prefix of DERIVATIONAL_PREFIXES) {
    if (key.startsWith(prefix) && key.length > prefix.length + 3) {
      const remainder = key.slice(prefix.length);
      if (lookup[remainder] === targetId) {
        return true;
      }
      // Apply suffix rules to the prefix-stripped remainder
      for (const rule of DERIVATIONAL_SUFFIX_RULES) {
        if (remainder.endsWith(rule.suffix) && remainder.length - rule.suffix.length >= rule.minStem) {
          const stem = remainder.slice(0, -rule.suffix.length);
          for (const candidate of rule.candidates(stem)) {
            if (candidate && lookup[candidate] === targetId) {
              return true;
            }
          }
        }
      }
    }
  }

  return false;
}

export interface OptimizationResult {
  /** The optimized lookup with compact IDs and derivable entries removed. */
  optimizedLookup: Record<string, string>;
  /** Number of entries removed by suffix/prefix derivation. */
  derivedCount: number;
  /** Total entries before optimization. */
  originalCount: number;
}

/**
 * Optimize the word token lookup by removing derivable entries and compacting IDs.
 *
 * IMPORTANT: The derivation check verifies that the derived base form maps to
 * the SAME word ID. This ensures correctness — we only remove an entry if the
 * client's runtime stemmer will resolve it to the correct word.
 */
export function optimizeTokenLookup(fullLookup: Record<string, string>): OptimizationResult {
  const originalCount = Object.keys(fullLookup).length;
  let derivedCount = 0;

  // First pass: identify which entries are derivable.
  // We must NOT remove base forms that other entries derive from.
  const derivableKeys = new Set<string>();

  for (const key of Object.keys(fullLookup)) {
    if (canDerive(key, fullLookup)) {
      derivableKeys.add(key);
    }
  }

  // Second pass: build optimized lookup with compact IDs, excluding derivable entries.
  const optimizedLookup: Record<string, string> = {};
  for (const [key, uuid] of Object.entries(fullLookup)) {
    if (derivableKeys.has(key)) {
      derivedCount++;
    } else {
      optimizedLookup[key] = compactId(uuid);
    }
  }

  return { optimizedLookup, derivedCount, originalCount };
}
