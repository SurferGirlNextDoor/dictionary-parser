# Word Exploration App — Feature Implementation Spec

This document maps every new data field produced by the dictionary parser (v2.0) to concrete UI features for the word exploration app. Use it as a checklist to ensure no capability goes unused.

---

## Data Overview

The parser now produces the following output files:

| File | Description |
|------|-------------|
| `wordDisplayData#<partition>.json` | Primary word data (enriched with all new fields) |
| `spellingsToWordIds#<partition>.json` | Spelling → UUID lookup |
| `componentSummary.json` | Connected component analysis |
| `stats.json` | Aggregate statistics for the entire dictionary |
| `partsOfSpeechLookup.json` | Part-of-speech → word ID arrays |
| `edges.json` | Full directed graph edge list `[sourceId, targetId][]` |
| `unresolvedThesaurusWords.json` | Remaining unresolved thesaurus entries |
| `thesaurusResolutionDetails.json` | Details of thesaurus resolution attempts |

---

## Word Object — New Fields

Each word in `wordDisplayData` now includes these fields (all optional, present when data exists):

```ts
{
  // Existing fields
  spellings: string;
  isArchaic?: boolean;
  isObsolete?: boolean;
  componentId: number;
  variants: VariantExport[];
  thesaurusWords?: WordToken[];
  referenceCount: number;
  references: string[][];

  // NEW fields
  allPartsOfSpeech?: string[];       // Merged from all variants
  allEtymLanguages?: string[];       // Merged from all variants
  subjects?: string[];               // e.g., ["Botany", "Chemistry"]
  seeAlso?: WordToken[];             // Explicit cross-references
  antonyms?: WordToken[];            // Detected antonyms
  baseWordId?: string;               // Parent word in word family
  familyWordIds?: string[];          // Derived forms (if this is the base)
  frequencyTier?: number;            // 1-5 (1 = most important)
  complexityScore?: number;          // 0-100 (higher = more complex)
  definitionDifficulty?: number;     // 0-100% token resolution rate
  syllableCount?: number;            // Estimated syllable count
  similarWords?: [string, number][]; // Top-5 similar [wordId, score]
}
```

---

## Feature 1: Subject/Topic Browsing

**Data field:** `subjects: string[]`

**Coverage:** 17,478 words have at least one subject tag.

**Available subjects (68 total):** Anatomy, Agriculture, Algebra, Architecture, Arithmetic, Astrology, Astronomy, Biology, Botany, Carpentry, Chemistry, Commerce, Conchology, Cookery, Crystallography, Dyeing, Ecclesiastical, Electricity, Engineering, Entomology, Ethics, Ethnology, Falconry, Feudal Law, Fortification, Geography, Geology, Geometry, Grammar, Gunnery, Heraldry, Horticulture, Hydraulics, Ichthyology, Law, Logic, Machinery, Mathematics, Mechanics, Medicine, Metallurgy, Meteorology, Military, Mineralogy, Mining, Music, Mythology, Nautical, Navigation, Numismatics, Optics, Ornithology, Painting, Paleontology, Pathology, Pharmacy, Philology, Philosophy, Phonetics, Photography, Phrenology, Physics, Physiology, Printing, Pyrotechnics, Rare, Rhetoric, Scripture, Sculpture, Surgery, Surveying, Telegraphy, Theology, Trigonometry, Typography, Zoology.

**UI implementations:**

- **Topic filter/facet:** Add a sidebar or dropdown filter that lets users browse words by subject. Show subject counts in parentheses.
- **Topic badges:** On the word detail page, display subject tags as colored badges/pills.
- **Topic exploration page:** A grid or list of all subjects with word counts, each linking to a filtered word list.
- **Cross-topic discovery:** "Words that belong to both Botany AND Chemistry" intersection queries.
- **Topic cloud:** Weighted tag cloud visualization showing relative subject sizes.

---

## Feature 2: Etymology Language Explorer

**Data field:** `allEtymLanguages: string[]` (word level), `etymLanguages: string[]` (variant level)

**Coverage:** 34,663 words have etymology language data.

**Available languages:** Latin (22,510), French (10,154), Greek (8,924), Anglo-Saxon (3,250), Icelandic (1,764), German (1,482), Swedish (1,309), Danish (1,276), Italian (1,191), Spanish (837), Gothic (766), Sanskrit (448), Welsh (356), Gaelic (288), Provençal (261), Irish (256), Russian (171), Persian (128), Hebrew (111), Romance (90), Turkish (61), Japanese (5), Norwegian (2), Portuguese (2), Slavonic (6), Saxon (1), Teutonic (1).

**UI implementations:**

- **Language filter:** Filter word lists by origin language. "Show me all words from Greek."
- **Language breakdown chart:** Pie/donut chart showing the distribution of word origins.
- **Multi-origin words:** Highlight words with multiple etymology languages (e.g., Latin + Greek roots).
- **Language journey:** Interactive visualization showing how words traveled between languages before arriving in English.
- **"Words from [Language]" pages:** Curated lists for each source language.
- **Compare languages:** Side-by-side view showing Latin-derived vs. Anglo-Saxon-derived words for the same concepts.

---

## Feature 3: Parts of Speech Analysis

**Data field:** `allPartsOfSpeech: string[]`

**Coverage:** Most words have at least one part of speech identified.

**Values:** `n.`, `v.`, `v.t.`, `v.i.`, `adj.`, `adv.`, `prep.`, `conj.`, `interj.`, `p.pr.`, `p.p.`, `imp.`

**UI implementations:**

- **Part-of-speech filter:** Filter words by grammatical role. Combine with other filters (e.g., "French-origin adjectives").
- **Multi-role words:** Highlight words that serve as both noun and verb, or other multi-role combinations.
- **Part-of-speech distribution on word detail:** Show which grammatical roles a word can play.
- **Grammar explorer:** Interactive page showing how many words fall into each category.

---

## Feature 4: See-Also / Cross-Reference Navigation

**Data field:** `seeAlso: WordToken[]`

**Coverage:** 26,421 words have explicit cross-references.

**UI implementations:**

- **"See also" section on word detail:** Render as clickable links to referenced words. These are explicit author-curated references from Webster's, distinct from algorithmic recommendations.
- **Cross-reference graph view:** Small force-directed graph showing a word's see-also connections (1-2 hops).
- **"Related entries" panel:** Sidebar widget showing see-also words as navigable cards.
- **Distinguish from references:** Visually differentiate "See also" (editorial) from "Referenced by" (algorithmic) on the word page.

---

## Feature 5: Antonyms

**Data field:** `antonyms: WordToken[]`

**Coverage:** 1,149 words have detected antonyms.

**UI implementations:**

- **Antonym section on word detail:** Display antonyms alongside synonyms/thesaurus for contrast.
- **"Opposite words" widget:** Quick-reference panel showing antonym pairs.
- **Antonym pair browser:** Explorable list of word pairs with their antonymous relationship.
- **Vocabulary building:** "Word of the day" feature that shows a word with its synonyms AND antonyms for complete context.

---

## Feature 6: Word Families / Morphological Groups

**Data fields:** `baseWordId?: string`, `familyWordIds?: string[]`

**Coverage:** 13,080 word families detected, average family size 2.9 words. Largest: STATE (19 members), MAN (12), ADAPT/BAT/CONTINUE/PASS/RIGHT/TRANSPORT/VAPOR (11 each).

**UI implementations:**

- **Word family tree:** On the word detail page, show the base word and all derived forms in a tree/list. E.g., for "ADAPT": adaptation, adaptable, adaptability, adaptive, adapter, etc.
- **"Root word" link:** If viewing a derived word, show a link back to its base form.
- **Family size indicator:** Badge showing how many words derive from this root.
- **Morphology explorer:** Browse the largest word families interactively.
- **Learn root words:** Educational feature — learn a root word to understand its 10+ derivatives.

---

## Feature 7: Frequency Tiers (Word Importance)

**Data field:** `frequencyTier: 1 | 2 | 3 | 4 | 5`

**Tier distribution:**
- Tier 1 (most important): 500 words
- Tier 2: 2,000 words
- Tier 3: 5,000 words
- Tier 4: 15,000 words
- Tier 5 (least referenced): 76,360 words

**UI implementations:**

- **Importance indicator:** Visual marker (stars, color coding) showing how central a word is in the dictionary.
- **"Core vocabulary" view:** Show only Tier 1-2 words (2,500 foundational words).
- **Progressive difficulty:** Learning mode that starts with Tier 1 words and gradually introduces less common ones.
- **Filter by tier:** Let users focus on common vs. rare vocabulary.
- **"Most important words" leaderboard:** Ranked list of Tier 1 words by referenceCount.

---

## Feature 8: Definition Complexity Score

**Data field:** `complexityScore: number` (0-100)

**UI implementations:**

- **Complexity badge:** Color-coded indicator on word cards (green = simple, red = complex).
- **Sort by complexity:** Let users sort word lists by definition complexity.
- **"Simple words" vs "Complex words" views:** Pre-filtered lists.
- **Reading level estimation:** Map complexity scores to approximate reading levels.
- **Challenge mode:** "Can you define this complex word?" game using high-complexity words.

---

## Feature 9: Definition Difficulty (Vocabulary Self-Containment)

**Data field:** `definitionDifficulty: number` (0-100%, percentage of tokens that resolve to dictionary entries)

**Overall:** 93.9% average resolution rate across the entire dictionary.

**UI implementations:**

- **"Self-contained definitions" filter:** Find words whose definitions use only vocabulary found in the dictionary (high resolution rate).
- **Difficulty indicator:** Show how "accessible" a definition is — a high rate means the definition uses common words.
- **"Define using simple words" mode:** Highlight definitions that have high resolution rates.
- **Vocabulary bootstrapping:** Start users with words whose definitions use only Tier 1-2 vocabulary.
- **"Circular definition" detector:** Words defined using words that are themselves defined using the original word (using the edge graph).

---

## Feature 10: Syllable Count

**Data field:** `syllableCount: number`

**Distribution:** 1 syllable: 8,062 words | 2: 53,099 | 3: 24,798 | 4: 9,769 | 5: 2,595 | 6: 469 | 7+: 68

**UI implementations:**

- **Syllable filter:** Filter words by syllable count. Useful for poetry, songwriting, word games.
- **Rhyming helper:** Combined with similar-sounding word searches, syllable count enables poetry tools.
- **Word length visualization:** Distribution chart of syllable counts.
- **Scrabble/word-game tools:** Find words of specific syllable length.
- **Pronunciation difficulty indicator:** More syllables generally = harder to pronounce for learners.

---

## Feature 11: Similar Words (Definition Vocabulary Overlap)

**Data field:** `similarWords: [string, number][]` (up to 5 entries, each `[wordId, jaccardSimilarity]`)

**Coverage:** 82,043 words have at least one computed similarity pair.

**UI implementations:**

- **"Similar words" section on word detail:** Show the top-5 most similar words with similarity scores. These are words with similar DEFINITIONS (not similar spellings or meanings) — they occupy the same semantic neighborhood.
- **"You might also be interested in" recommendations:** Use similarity scores to suggest related exploration paths.
- **Similarity graph:** Interactive visualization showing clusters of words with high mutual similarity.
- **"Words like this one" exploration mode:** Click through similar words to discover vocabulary clusters.
- **Distinguish from synonyms:** Similar words share definition vocabulary but aren't necessarily synonyms — they're words defined using the same concepts.

---

## Feature 12: Graph Exploration (Edges)

**Data file:** `edges.json` — 2,297,726 unique directed edges `[sourceId, targetId]`

**UI implementations:**

- **Interactive word graph:** Force-directed graph visualization centered on a chosen word, showing 1-2 hops of connections.
- **Shortest path finder:** "How many hops from APPLE to PHILOSOPHY?" using breadth-first search.
- **Betweenness centrality:** Identify "bridge" words that connect different vocabulary clusters.
- **Community detection:** Identify natural topic clusters in the graph.
- **"Six degrees of separation" game:** Challenge users to find connection paths between random word pairs.
- **Definition walk:** Start at any word, click through the words in its definition, see how the meaning evolves.

---

## Feature 13: Archaic & Obsolete Word Discovery

**Data fields:** `isArchaic?: boolean`, `isObsolete?: boolean`

**Coverage:** 10 archaic, 212 obsolete words.

**UI implementations:**

- **Historical vocabulary section:** Curated list of archaic/obsolete words with their meanings.
- **"Living language" filter:** Exclude archaic/obsolete words for learners focused on modern English.
- **"Forgotten words" feature:** Daily showcase of interesting obsolete words that deserve revival.
- **Timeline feel:** Show archaic words alongside their modern equivalents.

---

## Feature 14: Connected Components

**Data field:** `componentId: number`

**Coverage:** 38 components. Main component: 98,823 words (99.96%). 37 isolated words.

**UI implementations:**

- **"Isolated words" curiosity page:** Showcase the 37 words that exist completely disconnected from the rest of the dictionary.
- **Connectivity indicator:** Badge showing whether a word is in the main graph or isolated.
- **"Most connected" vs. "Most isolated" spectrum:** Rank words by how many connections they have vs. how few.

---

## Feature 15: Aggregate Statistics Dashboard

**Data file:** `stats.json`

**UI implementations:**

- **Stats overview page:** Dashboard with key metrics about the dictionary.
- **"Did you know?" facts:** Generated from stats (e.g., "Latin contributed 22,510 words to this dictionary").
- **Distribution charts:** Part-of-speech pie chart, etymology language bar chart, syllable histogram, subject distribution, etc.
- **Progress tracking:** If building a vocabulary app, show "You've explored X of 98,860 words."

---

## Composite Features (Combining Multiple Fields)

These features combine two or more data fields for richer experiences:

### Word Discovery Engine
Combine `frequencyTier` + `subjects` + `allEtymLanguages` + `syllableCount` to create a multi-faceted discovery interface:
- "Show me 3-syllable Latin-origin botanical terms in the top 5000 most referenced words"
- Advanced search with combinable filters across all dimensions

### Vocabulary Level System
Combine `frequencyTier` + `complexityScore` + `definitionDifficulty` to create difficulty levels:
- Beginner: Tier 1-2, low complexity, high definition resolution
- Intermediate: Tier 3-4, medium complexity
- Advanced: Tier 5, high complexity, low resolution rate

### Word Relationship Map
Combine `seeAlso` + `thesaurusWords` + `antonyms` + `similarWords` + `familyWordIds` + `references` into a unified relationship view:
- Central word surrounded by concentric rings: synonyms (closest), see-also, antonyms, family members, similar words, references (outermost)
- Color-coded by relationship type
- Interactive — click to navigate

### Etymology + Subject Correlation
Combine `allEtymLanguages` + `subjects`:
- "Most medical terms come from Latin and Greek"
- "Nautical terms are often Dutch or Norse"
- Interactive heatmap of language × subject

### Complexity + Syllable + Frequency Analysis
Combine `complexityScore` + `syllableCount` + `frequencyTier`:
- Scatter plot: x = syllables, y = complexity, color = tier
- Discover patterns (short words tend to be high-frequency and simply defined)

---

## Implementation Priority

### Phase 1 — Core Experience (use immediately)
1. Part-of-speech and etymology language filters
2. Frequency tier indicator on word cards
3. See-also and thesaurus on word detail page
4. Subject tags as filterable badges
5. Word family tree on word detail

### Phase 2 — Discovery Features
6. Topic browsing page
7. Etymology language explorer
8. Similar words recommendations
9. Antonym display
10. Syllable count filter

### Phase 3 — Advanced Exploration
11. Interactive graph visualization
12. Shortest-path game
13. Complexity/difficulty indicators
14. Word discovery engine (composite filters)
15. Stats dashboard

### Phase 4 — Delight & Education
16. Vocabulary level system
17. "Forgotten words" daily feature
18. Etymology language journey visualization
19. Word relationship map (unified view)
20. "Six degrees of separation" game

---

## Technical Notes

- **Partition loading:** The app should lazy-load partitions as needed. Don't load all 224 JSON files at startup.
- **Edge graph:** The `edges.json` file is large (~50MB+). Consider loading it only for graph features, or pre-computing shortest paths for popular words.
- **Similarity pairs:** Only 82K of 99K words have similarity data (words with <3 meaningful definition tokens are excluded). Handle gracefully in UI.
- **Field presence:** All new fields are optional. Always check for presence before rendering. A word may have `subjects` but no `antonyms`, or `similarWords` but no `seeAlso`.
- **ID resolution:** To display a `WordToken` or `similarWords` entry, you need to look up the word data by ID. Ensure your data layer supports efficient ID → word lookups (use the `spellingsToWordIds` files or build an in-memory index).
- **Stats for UI chrome:** Use `stats.json` data for things like "Showing 1 of 98,860 words" counters, filter option counts, and chart data without needing to compute aggregates client-side.
