# Parts of Speech Word Lists

Word lists extracted from Webster's 1913 dictionary, organized for browsing and business name ideation.

## Folder Structure

```text
partsOfSpeech/
  by-part-of-speech/      12 files — every word grouped by grammatical role and connotation
  by-theme/               30 files — 27 curated business-name themes + 3 remainder buckets
  by-theme-negative/      13 files — 10 negative themes + 3 remainder buckets
  README.md
```

All ~93,800 positive and neutral words appear in exactly one `by-theme/` file.
All ~1,130 negative words appear in exactly one `by-theme-negative/` file.

---

## by-part-of-speech/

Each file is a sorted JSON array of word spellings. All ~99,000 dictionary words appear in exactly one file per part of speech (a word with multiple POS appears in each relevant file).

| File | Words | Description |
|------|-------|-------------|
| `nouns-positive.json` | 392 | Nouns with positive sentiment (ACCLAIM, BLESSING, TRIUMPH…) |
| `nouns-neutral.json` | 61,273 | Nouns with neutral sentiment — the bulk of the dictionary |
| `nouns-negative.json` | 710 | Nouns with negative sentiment (ABUSE, ACCUSATION, GRIEF…) |
| `verbs-positive.json` | 267 | Verbs with positive sentiment (ACCOMPLISH, ADMIRE, INSPIRE…) |
| `verbs-neutral.json` | 15,796 | Verbs with neutral sentiment |
| `verbs-negative.json` | 465 | Verbs with negative sentiment (ACCUSE, ACHE, ABANDON…) |
| `adjectives-positive.json` | 348 | Adjectives with positive sentiment (BOLD, BRIGHT, CAPABLE…) |
| `adjectives-neutral.json` | 27,279 | Adjectives with neutral sentiment |
| `adjectives-negative.json` | 515 | Adjectives with negative sentiment (ABUSIVE, CRUEL, HARSH…) |
| `adverbs-positive.json` | 55 | Adverbs with positive sentiment (BOLDLY, BRILLIANTLY…) |
| `adverbs-neutral.json` | 3,870 | Adverbs with neutral sentiment |
| `adverbs-negative.json` | 50 | Adverbs with negative sentiment |

**Connotation** is determined by the [AFINN-165](https://github.com/words/afinn-165) sentiment lexicon (scores −5 to +5). Words with a positive score are positive, negative score are negative, and all others (including words not in the lexicon) are neutral. AFINN covers ~3,400 common sentiment-carrying words out of ~99,000 total.

**Parts of speech** are extracted from each word's dictionary entry. Abbreviations: `n.` (noun), `v.` / `v.i.` / `v.t.` (verb), `adj.` (adjective), `adv.` (adverb).

---

## by-theme/

### Business-name theme files (27 files, 50–500 words each)

Selected and ranked by how closely each word's dictionary definition matches the theme. Words are sorted by relevance score (descending) then length (ascending) — concise, on-theme words appear first. A word may appear in more than one theme file. These files cover **~9,700 unique words** out of ~93,800.

#### Nature & Environment

| File | Words | Representative words |
|------|-------|---------------------|
| `nature-mountains.json` | 273 | SUMMIT, CLIFF, MOUNT, HIGHLAND, PEAK, CREST, RIDGE, ALPINE |
| `nature-water-ocean.json` | 500 | TIDE, CASCADE, BROOK, SEACOAST, BAYOU, WAVE, HARBOR, CURRENT |
| `nature-forest-plants.json` | 500 | GROVE, BLOSSOM, WOODLAND, BLOOM, FOLIAGE, OAK, CEDAR, VERDANT |
| `nature-sky-stars.json` | 500 | AURORA, HORIZON, ZENITH, DAWN, STAR, LUNAR, DUSK, CELESTIAL |
| `nature-earth-minerals.json` | 500 | CRYSTAL, GRANITE, QUARTZ, ONYX, SLATE, BASALT, MINERAL, GEM |

#### Animals

| File | Words | Representative words |
|------|-------|---------------------|
| `animals-birds.json` | 500 | EAGLE, HAWK, HERON, RAVEN, FALCON, CRANE, OSPREY, SPARROW |
| `animals-land.json` | 500 | LION, WOLF, STALLION, LYNX, STAG, BISON, PANTHER, FOX |

#### Qualities & Values

| File | Words | Representative words |
|------|-------|---------------------|
| `strength-power.json` | 500 | TITAN, SOLID, STRONG, INDOMITABLE, MIGHT, POWER, BACKBONE, GIANT |
| `courage-valor.json` | 258 | INTREPID, DAUNTLESS, BOLD, BRAVE, VALOR, GALLANT, FEARLESS, DARING |
| `speed-motion.json` | 500 | AGILE, NIMBLE, SPRINT, VELOCITY, MOMENTUM, FLEET, BRISK, SWIFT |
| `light-clarity.json` | 500 | TORCH, GLIMMER, RADIANT, CLARITY, BEACON, LANTERN, GLEAM, GLOW |
| `trust-integrity.json` | 345 | GENUINE, TRUST, RELIABLE, TRUTHFUL, VERACITY, HONOR, LOYAL, SINCERE |
| `prestige-excellence.json` | 500 | ROYAL, MAJESTIC, SOVEREIGN, APEX, CROWN, GRAND, NOBLE, PRIME |
| `heritage-legacy.json` | 500 | LEGACY, LINEAGE, CLASSIC, ENDURING, HERITAGE, TRADITION, TIMELESS |

#### Innovation & Creation

| File | Words | Representative words |
|------|-------|---------------------|
| `innovation-technology.json` | 500 | ENGINEERING, CIRCUIT, MECHANISM, APPARATUS, DEVICE, COMPUTE, SYSTEM |
| `creation-craft.json` | 418 | WORKSHOP, CRAFT, FORGE, STUDIO, ARTISAN, DESIGN, HANDIWORK, SKILLED |
| `art-creativity.json` | 500 | ARTFUL, CREATIVE, PAINTING, ARTISTRY, AESTHETIC, IMAGINATIVE, CANVAS |

#### Growth & Human Connection

| File | Words | Representative words |
|------|-------|---------------------|
| `growth-prosperity.json` | 471 | FRUITFUL, BLOOM, PROSPER, ABUNDANCE, THRIVE, ADVANCE, FERTILE, BOUNTY |
| `wisdom-knowledge.json` | 500 | ERUDITE, SAGE, ACUMEN, INTELLECT, INSIGHT, SCHOLAR, ENLIGHTEN, WISDOM |
| `leadership-direction.json` | 500 | LEAD, HELM, COMPASS, PIONEER, CAPTAIN, CHAMPION, GUIDE, NAVIGATE |
| `connection-community.json` | 500 | BRIDGE, BOND, ALLIANCE, COALITION, SYNERGY, FELLOWSHIP, NETWORK, UNITE |
| `exploration-discovery.json` | 170 | TRAVERSE, TREK, VOYAGE, EXPLORE, VENTURE, EXPEDITION, ADVENTURE, JOURNEY |
| `health-vitality.json` | 500 | VITALITY, RESTORE, BALANCE, HEALING, HARMONY, PURE, ORGANIC, RENEW |

#### Materials & Elements

| File | Words | Representative words |
|------|-------|---------------------|
| `fire-energy.json` | 404 | EMBER, BLAZE, FLAME, IGNITE, ARDOR, FLARE, INCANDESCENT, KINDLE |
| `colors-hues.json` | 500 | AZURE, INDIGO, CRIMSON, CERULEAN, IVORY, RUBY, SAPPHIRE, GOLD, VIOLET |
| `metals-materials.json` | 500 | STEEL, IRON, TITANIUM, PLATINUM, TEMPERED, CHROME, COBALT, TUNGSTEN |

#### Places & Spaces

| File | Words | Representative words |
|------|-------|---------------------|
| `places-spaces.json` | 448 | SALON, ATELIER, VERANDA, HAVEN, HEARTH, MEWS, ALCOVE, LOGGIA |

---

### Remainder files (3 files — complete coverage of all remaining words)

Every positive and neutral word not in a theme file appears in exactly one of these three files. Together they account for the remaining ~84,100 words.

| File | Words | What it contains |
|------|-------|-----------------|
| `too-archaic.json` | 12,791 | Words whose every definition section carries an `[Obs.]` or `[R.]` marker — obsolete or very rare forms no longer in active use (ABACINATE, ABAND, ABDICATIVE…) |
| `too-technical.json` | 10,532 | Words identified as specialist scientific or medical terms by their etymology field marker (`(Bot.)`, `(Zoöl.)`, `(Chem.)`, `(Med.)`, `(Anat.)` etc.) or a Latin binomial genus-species name in the definition (AARD-VARK, ABACTINAL, ABIOGENESIS…) |
| `broad-vocabulary.json` | 60,806 | Everything else — words that are not archaic and not specialist, but whose meanings are too broad, too common, or too specific to a particular context to map cleanly onto a business-name theme (CLIENT, ABLE, ABSTRACT, ACCOUNT…). This is the largest bucket and a good place to look for unusual or unexpected naming ideas. |

---

## How to Regenerate

```bash
# 1. Rebuild output/ from the dictionary source
npm run parse

# 2. Generate by-part-of-speech files
npx tsc && node dist/generatePartsOfSpeechFiles.js

# 3. Generate the 27 theme files (reads from by-part-of-speech/)
node dist/generatePartsOfSpeechThemes.js

# 4. Generate the 3 remainder files (reads themes + by-part-of-speech/)
node dist/generatePartsOfSpeechRemainder.js
```

### How themes are scored

Each word is evaluated against two definition passes before assigning to a theme:

**Pass 1 — primary definition:** The first non-archaic `defn` or `numbered` section from any variant (focused, one-sentence definition).

**Pass 2 — full definition:** All non-archaic sections across all variants concatenated (catches words whose relevant sense is in a later section, e.g. CROWN, EMPIRE).

**Scoring:**
- **+5** — spelling exactly equals a theme keyword, or is a hyphenated compound starting with one (e.g. STAR-GAZER matches `star`)
- **+1** — whole-word keyword match in the primary definition
- **+1** — whole-word keyword match in full text but not primary (second-pass bonus)
- **−1** — keyword appears in a negating context ("deprive of", "want of", etc.)

**Inclusion rule:** included if `total score > 0` AND (`spelling bonus > 0` OR `primary score ≥ 1` OR `full-text exclusive score ≥ 2`).

Each file is capped at 500 words. Additional filters: no negating prefixes (UN-, MIS-, NON-, ANTI-, COUNTER-, PSEUDO-, QUASI-, DIS-), 4–15 characters, letters and hyphens only, no semicolons.

### How remainder files are classified

- **too-archaic** — every `defn`/`numbered`/`lettered` section across all variants contains `[Obs.]`, `[R.]`, or similar archaic markers
- **too-technical** — any `etym` section contains a scientific field abbreviation (`(Bot.)`, `(Zoöl.)`, `(Chem.)`, `(Med.)`, `(Anat.)`, `(Physiol.)`, `(Geol.)`, `(Min.)`, `(Astron.)`, and others), OR any non-archaic definition contains a Latin binomial genus-species name
- **broad-vocabulary** — everything else (not archaic, not specialist technical)
