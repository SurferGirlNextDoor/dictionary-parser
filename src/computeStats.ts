/**
 * Computes aggregate statistics about the parsed dictionary data.
 */

import { WordExportData } from './wordDataTypes';

export interface DictionaryStats {
  totalWords: number;
  totalVariants: number;
  totalSections: number;
  totalWordTokens: number;
  resolvedWordTokens: number;
  tokenResolutionRate: number;

  partOfSpeechDistribution: Record<string, number>;
  etymLanguageDistribution: Record<string, number>;
  subjectDistribution: Record<string, number>;

  archaicCount: number;
  obsoleteCount: number;

  avgVariantsPerWord: number;
  avgSectionsPerVariant: number;
  avgReferencesPerWord: number;

  wordsWithThesaurus: number;
  wordsWithEtymology: number;
  wordsWithSeeAlso: number;
  wordsWithAntonyms: number;
  wordsWithSubjects: number;

  frequencyTierDistribution: Record<number, number>;
  wordFamilyCount: number;
  avgFamilySize: number;
  largestFamilies: { baseSpellings: string; size: number }[];

  syllableDistribution: Record<number, number>;
  avgSyllables: number;

  componentCount: number;
  mainComponentSize: number;
  isolatedWordCount: number;

  similarityPairsComputed: number;
}

export function computeStats(
  wordIdList: string[],
  wordIdToWordExport: Record<string, WordExportData>,
  extras: {
    partOfSpeechCounts?: Record<string, number>;
    etymLanguageCounts?: Record<string, number>;
    subjectCounts?: Record<string, number>;
    frequencyTiers?: Map<string, number>;
    wordFamilies?: { baseWordIdToFamily: Map<string, string[]> };
    syllableCounts?: Map<string, number>;
    componentSummary?: { totalComponents: number; mainComponentSize: number; isolatedWords: any[] };
    similarityCount?: number;
  }
): DictionaryStats {
  let totalVariants = 0;
  let totalSections = 0;
  let totalWordTokens = 0;
  let resolvedWordTokens = 0;
  let archaicCount = 0;
  let obsoleteCount = 0;
  let totalReferences = 0;
  let wordsWithThesaurus = 0;
  let wordsWithEtymology = 0;
  let wordsWithSeeAlso = 0;
  let wordsWithAntonyms = 0;
  let wordsWithSubjects = 0;

  for (const wordId of wordIdList) {
    const word = wordIdToWordExport[wordId];
    if (!word) continue;

    totalVariants += word.variants.length;
    if (word.isArchaic) archaicCount++;
    if (word.isObsolete) obsoleteCount++;
    if (word.thesaurusWords && word.thesaurusWords.length > 0) wordsWithThesaurus++;
    if ((word as any).seeAlso && (word as any).seeAlso.length > 0) wordsWithSeeAlso++;
    if ((word as any).antonyms && (word as any).antonyms.length > 0) wordsWithAntonyms++;
    if ((word as any).subjects && (word as any).subjects.length > 0) wordsWithSubjects++;
    totalReferences += word.referenceCount;

    for (const variant of word.variants) {
      totalSections += variant.sections.length;
      if (variant.etymLanguages && variant.etymLanguages.length > 0) wordsWithEtymology++;
      for (const section of variant.sections) {
        for (const token of section.words) {
          if (/^[a-zA-Z]/.test(token.text)) {
            totalWordTokens++;
            if (token.id) resolvedWordTokens++;
          }
        }
      }
    }
  }

  // Frequency tier distribution
  const frequencyTierDistribution: Record<number, number> = {};
  if (extras.frequencyTiers) {
    for (const tier of extras.frequencyTiers.values()) {
      frequencyTierDistribution[tier] = (frequencyTierDistribution[tier] ?? 0) + 1;
    }
  }

  // Word family stats
  let wordFamilyCount = 0;
  let avgFamilySize = 0;
  let largestFamilies: { baseSpellings: string; size: number }[] = [];
  if (extras.wordFamilies) {
    wordFamilyCount = extras.wordFamilies.baseWordIdToFamily.size;
    let totalSize = 0;
    const familySizes: { baseId: string; size: number }[] = [];
    for (const [baseId, members] of extras.wordFamilies.baseWordIdToFamily) {
      totalSize += members.length;
      familySizes.push({ baseId, size: members.length });
    }
    avgFamilySize = wordFamilyCount > 0 ? Math.round((totalSize / wordFamilyCount) * 10) / 10 : 0;
    familySizes.sort((a, b) => b.size - a.size);
    largestFamilies = familySizes.slice(0, 20).map(f => ({
      baseSpellings: wordIdToWordExport[f.baseId]?.spellings ?? 'unknown',
      size: f.size,
    }));
  }

  // Syllable distribution
  const syllableDistribution: Record<number, number> = {};
  let totalSyllables = 0;
  if (extras.syllableCounts) {
    for (const count of extras.syllableCounts.values()) {
      syllableDistribution[count] = (syllableDistribution[count] ?? 0) + 1;
      totalSyllables += count;
    }
  }

  return {
    totalWords: wordIdList.length,
    totalVariants,
    totalSections,
    totalWordTokens,
    resolvedWordTokens,
    tokenResolutionRate: totalWordTokens > 0
      ? Math.round((resolvedWordTokens / totalWordTokens) * 1000) / 10
      : 0,

    partOfSpeechDistribution: extras.partOfSpeechCounts ?? {},
    etymLanguageDistribution: extras.etymLanguageCounts ?? {},
    subjectDistribution: extras.subjectCounts ?? {},

    archaicCount,
    obsoleteCount,

    avgVariantsPerWord: Math.round((totalVariants / wordIdList.length) * 100) / 100,
    avgSectionsPerVariant: totalVariants > 0
      ? Math.round((totalSections / totalVariants) * 100) / 100 : 0,
    avgReferencesPerWord: Math.round((totalReferences / wordIdList.length) * 100) / 100,

    wordsWithThesaurus,
    wordsWithEtymology,
    wordsWithSeeAlso,
    wordsWithAntonyms,
    wordsWithSubjects,

    frequencyTierDistribution,
    wordFamilyCount,
    avgFamilySize,
    largestFamilies,

    syllableDistribution,
    avgSyllables: extras.syllableCounts && extras.syllableCounts.size > 0
      ? Math.round((totalSyllables / extras.syllableCounts.size) * 100) / 100 : 0,

    componentCount: extras.componentSummary?.totalComponents ?? 0,
    mainComponentSize: extras.componentSummary?.mainComponentSize ?? 0,
    isolatedWordCount: extras.componentSummary?.isolatedWords?.length ?? 0,

    similarityPairsComputed: extras.similarityCount ?? 0,
  };
}
