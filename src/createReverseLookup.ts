import { PhraseWordLookups } from "./buildPhraseWordLookups";
import { singleSpellingPattern } from "./separateWords";

export const otherWordPattern = `(?<otherWord>${singleSpellingPattern})`;

// Pre-compiled regex — reused across all calls instead of recreating per token.
const otherWordRegex = new RegExp(otherWordPattern, 'i');

/**
 * Find all the other words that this word references and populate a lookup.
 * @param wordId the word id of the word whose definition we are checking
 * @param wordSpellings the word spellings of the word whose definition we are checking
 * @param definitionSection the definition section text (includes synonyms, etc.)
 * @param phraseWordLookups lookups for resolving words to IDs
 * @param wordIdToReferenceWordIds map we populate with reverse lookup data
 */
export function populateReverseLookupForWordVariant(
  wordId: string,
  wordSpellings: string[],
  definitionSection: string,
  phraseWordLookups: PhraseWordLookups,
  wordIdToReferenceWordIds: Map<string, Map<string, boolean>>
) {
  const loweredDefinitionSection = definitionSection.toLowerCase();
  const otherPossibleWords = loweredDefinitionSection.split(/\s/);
  const wordSpellingsLowered = wordSpellings.map(s => s.toLowerCase());

  for (const otherPossibleWord of otherPossibleWords) {
    // Check if the item is an actual word (vs. only punctuation, etc.)
    const otherWordResult = otherWordRegex.exec(otherPossibleWord);
    if (!otherWordResult || !otherWordResult.groups?.otherWord) continue;

    const otherWordLowered = otherWordResult.groups.otherWord.toLowerCase();

    // Don't add references to the same word.
    if (wordSpellingsLowered.includes(otherWordLowered)) continue;

    // Add the reference for the word, if it exists in the dictionary.
    const referenceWordId = phraseWordLookups.loweredWordToWordId.get(otherWordLowered);
    if (referenceWordId) {
      if (!wordIdToReferenceWordIds.has(referenceWordId)) {
        wordIdToReferenceWordIds.set(referenceWordId, new Map());
      }
      wordIdToReferenceWordIds.get(referenceWordId)!.set(wordId, true);
    }

    // Find any references to possible multi-part words (words with spaces).
    const possiblePhraseWords = phraseWordLookups.wordPartToPhraseWords.get(otherWordLowered);
    if (possiblePhraseWords) {
      for (const phraseWord of possiblePhraseWords) {
        if (loweredDefinitionSection.includes(phraseWord)) {
          const phraseWordId = phraseWordLookups.loweredWordToWordId.get(phraseWord);
          if (phraseWordId) {
            if (!wordIdToReferenceWordIds.has(phraseWordId)) {
              wordIdToReferenceWordIds.set(phraseWordId, new Map());
            }
            wordIdToReferenceWordIds.get(phraseWordId)!.set(wordId, true);
          }
        }
      }
    }
  }
}
