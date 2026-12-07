# Loop Analysis: Connected Word Islands

> **Note (2026-12-06):** these figures are from an earlier parse. With the current token resolution, `output/componentSummary.json` reports 2 components: the main island of 98,859 words and 1 isolated word (`IRRELAVANCE`).

## Methodology

Starting from the word "A" (the first entry in the dictionary), we walk through every word's **variant sections** (definitions, etymologies, synonyms, notes, examples, etc.) and **thesaurus words**, following the linked word IDs recursively. Two words belong to the same "island" (connected component) if one appears anywhere in the other's definition text or thesaurus list, either directly or through a chain of such links.

The analysis uses a Union-Find (disjoint-set) algorithm implemented in `src/computeComponents.ts`. For each word in the dictionary, every token in its variant sections and thesaurus entries that resolves to another word ID creates an edge between those two words. Connected components are then extracted from the resulting graph.

## Results

| Metric | Value |
|--------|-------|
| Total words in dictionary | 98,860 |
| Total independent islands | **59** |
| Main connected component (Island 1) | **98,802 words** |
| Isolated islands (size 1 each) | **58 words** |

## Key Finding

**Nearly all words are connected.** The main island (Component 1), rooted at the word "A", contains 98,802 of the 98,860 total words (99.94%). When you recursively walk the related words starting from "A", you reach virtually the entire dictionary.

The remaining 58 islands are each a single isolated word with no outgoing or incoming references to any other word in the dictionary. These are words whose definitions did not resolve to any other dictionary entry (and no other entry references them).

## Island Breakdown

### Island 1 (98,802 words)

Contains the word "A" and all words reachable from it through definition/thesaurus links. This is the overwhelming majority of the dictionary. Walking from "A" through its related words (THE, FIRST, LETTER, ENGLISH, ALPHABET, etc.) fans out rapidly across the entire corpus.

### Islands 2-59 (1 word each)

Each of the following 58 words forms its own isolated island. They have no resolved word-token links in their definitions and no other word references them:

| # | Word |
|---|------|
| 2 | ABANDONEDLY |
| 3 | ADVANTAGEOUSNESS |
| 4 | ANCHORETISH |
| 5 | ARCHWISE |
| 6 | BARRENLY |
| 7 | BAWDILY |
| 8 | CACOPHONIC; CACOPHONICAL; CACOPHONOUS; CACOPHONIOUS |
| 9 | CANKEREDLY |
| 10 | DASYPAEDAL |
| 11 | DEPLOREDLY |
| 12 | DESERVEDNESS |
| 13 | DOMABLENESS |
| 14 | ESCULAPIAN |
| 15 | EVANESCENTLY |
| 16 | FESTALLY |
| 17 | FIGHTINGLY |
| 18 | FUNAMBULATION |
| 19 | GEOPHAGOUS |
| 20 | GROUNDSILL |
| 21 | HABITABILITY |
| 22 | HAEMIC |
| 23 | HEMICRANY |
| 24 | HUCKLE-BACKED |
| 25 | INCITO-MOTORY |
| 26 | INDESIRABLE |
| 27 | INDETERMINED |
| 28 | INDISPUTED |
| 29 | INNOCUITY |
| 30 | INOFFICIOUSLY |
| 31 | INSOCIABLY |
| 32 | INSOMNOLENCE |
| 33 | IREFULNESS |
| 34 | IRRELAVANCE |
| 35 | KINGLIHOOD |
| 36 | LEUKAEMIA |
| 37 | MISTAKENNESS |
| 38 | MISTAKINGLY |
| 39 | MOLLIENTLY |
| 40 | MONONOMIAL |
| 41 | MUDDY-METTLED |
| 42 | NOURISHINGLY |
| 43 | PROSODIACALLY |
| 44 | PROTEINOUS |
| 45 | PROVENTRICLE |
| 46 | QUARTZOUS |
| 47 | QUIBBLINGLY |
| 48 | ROOMILY |
| 49 | RUPICOLINE |
| 50 | SPASTICALLY |
| 51 | SUPERMAXILLARY |
| 52 | SUPERSPINOUS |
| 53 | SYNDACTYLIC |
| 54 | THEREOLOGY |
| 55 | TIRELESS |
| 56 | UNCAUTIOUSLY |
| 57 | UNCONTROVERTIBLY |
| 58 | UNKINDLINESS |
| 59 | UNPERISHABLY |

## Why Are These Words Isolated?

The isolated words tend to share common traits:

- **Adverbs/adjectives formed with common suffixes** (-ly, -ness, -ous, -ically) whose base words exist in the dictionary but whose definitions are too brief or use phrasing that doesn't resolve to tokenized word IDs.
- **Rare/archaic terms** (DASYPAEDAL, ESCULAPIAN, RUPICOLINE) with very short definitions that don't cross-reference other entries.
- **Compound/hyphenated words** (HUCKLE-BACKED, MUDDY-METTLED, INCITO-MOTORY) that may not have been linked due to tokenization limitations.

## Conclusion

The dictionary word graph is **essentially one large connected component**. Starting from "A" and recursively following all variant and related word links, you reach 99.94% of all words. Only 58 words (0.06%) sit in their own isolated islands, each unreachable from any other word. There are no intermediate-sized clusters; the graph is either the main mass or a single orphan.
