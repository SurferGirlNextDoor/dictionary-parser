/**
 * The app export contract: the exact DynamoDB items the app-template importer
 * writes to its WordsTable. Every item carries its own pk/sk, so the importer
 * only streams lines into BatchWriteItem.
 *
 * Mirror of app-template specs/DictionaryParserUpdateV2.md §Schema. Change
 * both together.
 */

/** A link to another word. `s` is the text to display; `id` is absent when unresolved. */
export interface Link {
  s: string;
  id?: string;
}

export interface ScoredLink extends Link {
  id: string;
  score: number;
}

/**
 * Pre-tokenized text: plain text runs and [displayText, wordId] pairs.
 * The UI renders strings as text and pairs as exact word buttons, so it never
 * tokenizes or resolves anything itself.
 */
export type Segment = string | [string, string];

/** Usage labels from Webster's bracketed markers ([Obs.], [R.], [Colloq.]…). */
export type UsageLabel = 'obsolete' | 'rare' | 'archaic' | 'poetic' | 'colloquial' | 'slang' | 'regional' | 'recent';

export type AppSectionType =
  | 'etym'
  | 'defn'
  | 'numbered'
  | 'lettered'
  | 'example' // usage examples ("as, a happy venture") — follows the sense it belongs to
  | 'quote' // attributed quotation — follows the sense it belongs to
  | 'note'
  | 'syn'
  | 'suffix'
  | 'other'
  | 'unlabeled';

export interface AppSection {
  type: AppSectionType;
  marker?: string;
  /** Usage labels on this sense (senses only). */
  usage?: UsageLabel[];
  /** Attribution for a quote, e.g. "Pope." or "Ps. cxliv. 15." */
  cite?: string;
  t: Segment[];
}

export interface AppVariant {
  pronunciation: string;
  pos?: string[];
  origins?: string[];
  usage?: UsageLabel[];
  sections: AppSection[];
}

export type Feeling = 'direct' | 'inferred';

/** pk WORD#{id} / sk WORD */
export interface WordItem {
  pk: string;
  sk: string;
  id: string;
  spellings: string;
  variants: AppVariant[];
  pos?: string[];
  origins?: string[];
  subjects?: string[];
  usage?: UsageLabel[];
  /** Every definition sense is obsolete/rare/archaic/poetic. */
  bygone?: true;
  feeling?: Feeling;
  thesaurus?: Link[];
  seeAlso?: Link[];
  antonyms?: Link[];
  base?: Link;
  family?: Link[];
  similar?: ScoredLink[];
  tier: number;
  complexity: number;
  difficulty: number;
  syllables: number;
  refCount: number;
  refBatches: number;
  /** Landscape region ids this word belongs to. */
  regions: string[];
}

/** pk WORD#{id} / sk REFS#{nnn} — words whose definitions mention this word, most important first. */
export interface RefsItem {
  pk: string;
  sk: string;
  batch: number;
  words: Link[];
}

/** pk SPELL#{AB} / sk #{REST}#{id} */
export interface SpellItem {
  pk: string;
  sk: string;
  id: string;
  spellings: string;
}

/** Short part-of-speech groups used for filtering inside a region. */
export type PosGroup = 'noun' | 'verb' | 'adjective' | 'adverb' | 'verbForm' | 'function';

/** pk LAND#{regionId} / sk W#{rank} — rank 1 is the most important word in the region. */
export interface RegionWordItem {
  pk: string;
  sk: string;
  id: string;
  s: string;
  tier: number;
  pos?: PosGroup[];
  bygone?: true;
}

export interface RegionNeighbor {
  id: string;
  /** Jaccard overlap of the two regions' word sets, 0..1. */
  w: number;
}

/** pk LAND#{regionId} / sk META */
export interface RegionMetaItem {
  pk: string;
  sk: string;
  id: string;
  label: string;
  continent: string;
  realm?: string;
  wordCount: number;
  hero: Link[];
  neighbors: RegionNeighbor[];
}

export interface IndexRegion {
  id: string;
  label: string;
  realm?: string;
  wordCount: number;
}

export interface IndexContinent {
  id: string;
  label: string;
  realms?: { id: string; label: string }[];
  regions: IndexRegion[];
}

/** pk LANDSCAPE / sk INDEX — everything needed to draw the world map in one read. */
export interface LandscapeIndexItem {
  pk: string;
  sk: string;
  totalWords: number;
  continents: IndexContinent[];
}

/** pk SYSTEM / sk DATASET */
export interface DatasetItem {
  pk: string;
  sk: string;
  version: string;
  schemaVersion: number;
  wordCount: number;
  itemCounts: Record<string, number>;
}
