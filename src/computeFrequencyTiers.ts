/**
 * Assigns frequency tiers to words based on their referenceCount.
 * Words are bucketed into tiers representing how often other definitions
 * reference them — a proxy for lexical importance.
 */

export type FrequencyTier = 1 | 2 | 3 | 4 | 5;

export interface FrequencyTierConfig {
  /** Tier 1: top N most-referenced words */
  tier1Size: number;
  /** Tier 2: next N most-referenced words */
  tier2Size: number;
  /** Tier 3: next N most-referenced words */
  tier3Size: number;
  /** Tier 4: next N most-referenced words */
  tier4Size: number;
  // Tier 5: everything else
}

const DEFAULT_CONFIG: FrequencyTierConfig = {
  tier1Size: 500,
  tier2Size: 2000,
  tier3Size: 5000,
  tier4Size: 15000,
};

/**
 * Computes frequency tier assignments for all words.
 * @param wordIdToReferenceCount Map of wordId -> referenceCount
 * @param config Optional tier size configuration
 * @returns Map of wordId -> tier (1 = most referenced, 5 = least)
 */
export function computeFrequencyTiers(
  wordIdToReferenceCount: Map<string, number>,
  config: FrequencyTierConfig = DEFAULT_CONFIG
): Map<string, FrequencyTier> {
  // Sort words by reference count descending.
  const sorted = Array.from(wordIdToReferenceCount.entries())
    .sort((a, b) => b[1] - a[1]);

  const result = new Map<string, FrequencyTier>();
  let rank = 0;

  for (const [wordId] of sorted) {
    rank++;
    let tier: FrequencyTier;
    if (rank <= config.tier1Size) {
      tier = 1;
    } else if (rank <= config.tier1Size + config.tier2Size) {
      tier = 2;
    } else if (rank <= config.tier1Size + config.tier2Size + config.tier3Size) {
      tier = 3;
    } else if (rank <= config.tier1Size + config.tier2Size + config.tier3Size + config.tier4Size) {
      tier = 4;
    } else {
      tier = 5;
    }
    result.set(wordId, tier);
  }

  return result;
}
