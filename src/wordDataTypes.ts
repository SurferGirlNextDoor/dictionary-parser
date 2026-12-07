export const PARTS_OF_SPEECH = {
  NOUN: 'n.',
  VERB: 'v.',
  VERB_INTRANSITIVE: 'v.i.',
  VERB_TRANSITIVE: 'v.t.',
  ADVERB: 'adv.',
  ADJECTIVE: 'adj.',
  PREPOSITION: 'prep.',
  PRESENT_PARTICIPLE: 'p.pr.',
  PAST_PARTICIPLE: 'p.p.',
  INTERJECTION: 'interj.',
  CONJUNCTION: 'conj.',
  IMPERATIVE: 'imp.'
};

export interface RawWordDataResult {
  wordIdToRawWord: Record<string, WordDataRaw>;
  wordIdList: string[];
}

export interface WordDataRaw {
  id: string;
  spellingsString: string;
  spellings: string[];
  variants: WordVariantRaw[];
}

export interface WordVariantRaw {
  rawData: string;
  pronunciation: string;
  definitionSection: string;
}

export type SectionType =
  | 'etym'
  | 'defn'
  | 'numbered'
  | 'lettered'
  | 'suffix'
  | 'syn'
  | 'note'
  | 'other'
  | 'example'
  | 'unlabeled';

export interface VariantSection {
  type: SectionType;
  marker?: string;
  text: string;
}

export interface WordVariant {
  rawData: string;
  pronunciation: string;
  partsOfSpeech?: string[];
  definitions: string[];
  synonyms?: string[];
  thesaurusWords?: string[];
  notes?: string[];
  examples?: string[];
  others?: string[];
  isArchaic?: boolean;
  isObsolete?: boolean;
  sections: VariantSection[];
}

export interface WordData {
  id: string;
  spellingsString: string;
  spellings: string[];
  variants: WordVariant[];
}

export interface WordToken {
  text: string;
  id?: string;
}

export interface SectionExport {
  type: SectionType;
  marker?: string;
  text: string;
  words: WordToken[];
}

/**
 * Serialized version of SectionExport for output files.
 * The client tokenizes the `text` field using the standard token regex
 * and resolves IDs via the global wordTokenLookup.json file.
 * No tokens array needed — text is the single source of truth.
 */
export interface SectionOutput {
  type: SectionType;
  marker?: string;
  text: string;
}

/**
 * Serialized version of VariantExport for output files.
 */
export interface VariantOutput {
  pronunciation: string;
  partsOfSpeech?: string[];
  isArchaic?: boolean;
  isObsolete?: boolean;
  etymLanguages?: string[];
  sections: SectionOutput[];
}

/**
 * Serialized version of WordExportData for output files.
 * Uses tokens (string[]) instead of WordToken[] for sections,
 * thesaurusWords, seeAlso, and antonyms.
 */
export interface WordOutputData {
  spellings: string;
  isArchaic?: boolean;
  isObsolete?: boolean;
  componentId: number;
  variants: VariantOutput[];
  thesaurusWords?: string[];
  referenceCount: number;
  references: string[][];
  allPartsOfSpeech?: string[];
  allEtymLanguages?: string[];
  subjects?: string[];
  seeAlso?: string[];
  antonyms?: string[];
  baseWordId?: string;
  familyWordIds?: string[];
  frequencyTier?: number;
  complexityScore?: number;
  definitionDifficulty?: number;
  syllableCount?: number;
  similarWords?: [string, number][];
}

export interface VariantExport {
  pronunciation: string;
  partsOfSpeech?: string[];
  isArchaic?: boolean;
  isObsolete?: boolean;
  etymLanguages?: string[];
  sections: SectionExport[];
}

// Some words (A, ALSO, AN, AND, ANY, ARE, AS, AT, BE, BEING, BY, FOR, FROM,
// HAVING, IN, IS, IT, NOT, OF, ON, ONE, OR, SEE, THAT, THE, TO, WHICH, WHO, WITH)
// reference so many words that their word reference list
// is both very large and not useful, so we don't store all their words.
export interface WordExportData {
  spellings: string;
  isArchaic?: boolean;
  isObsolete?: boolean;
  componentId: number;
  variants: VariantExport[];
  thesaurusWords?: WordToken[];
  referenceCount: number;
  references: string[][];

  // --- New enrichment fields ---

  /** All parts of speech across all variants, merged and deduplicated */
  allPartsOfSpeech?: string[];
  /** All etymology languages across all variants, merged and deduplicated */
  allEtymLanguages?: string[];
  /** Subject/field tags detected in definitions (e.g., "Botany", "Chemistry") */
  subjects?: string[];
  /** Explicit cross-references ("See X", "Cf. X") */
  seeAlso?: WordToken[];
  /** Antonyms detected in definitions */
  antonyms?: WordToken[];
  /** Word family base word ID (the root form this word derives from) */
  baseWordId?: string;
  /** Word family member IDs (if this word IS a base, its derived forms) */
  familyWordIds?: string[];
  /**
   * Base word ID found by applying suffix/prefix rules to this word's own
   * spelling (populated in parseWords as the "generated centralized list").
   * Used by computeComponents to connect words whose definitions alone do
   * not resolve to any other dictionary entry.
   */
  derivedFromId?: string;
  /** Frequency tier 1-5 (1 = most referenced/important) */
  frequencyTier?: number;
  /** Definition complexity score (0-100) */
  complexityScore?: number;
  /** Definition difficulty: percentage of tokens that resolve to dictionary entries */
  definitionDifficulty?: number;
  /** Estimated syllable count */
  syllableCount?: number;
  /** Top-5 similar words by definition vocabulary overlap [wordId, similarity] */
  similarWords?: [string, number][];
}
