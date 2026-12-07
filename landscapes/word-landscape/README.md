# Word Landscape

A fetch-on-demand, facet-based landscape covering the **entire dictionary** (all 98,860 words — including archaic, obsolete, and negative-sentiment entries, unlike the business-name landscapes in `landscapes/by-theme/`).

## Folder structure

```text
word-landscape/
  manifest.json                 — index of every category: id, type, label, wordCount, file
  by-subject/<slug>.json        — 72 files, one per subject/field tag (multi-label)
  by-etymology/<slug>.json      — 27 files, one per etymology language (multi-label)
  multi-word-headwords.json     — phrase-style headwords (e.g. "ADAM'S APPLE")
  under-tagged-technical.json   — technical words missed by subject tagging
  prefixes-and-combining-forms.json — bound affixes recorded as their own headwords
  feeling-words.json            — direct/curated emotion & affect vocabulary
  feeling-words-inferred.json   — propagated feeling words, with a confidence (vote) count
  hyphenated-compounds.json     — hyphen-joined compounds (e.g. "AFTER-DINNER")
  closed-compounds.json         — unhyphenated compounds (e.g. "BOOKCASE"), with the split shown
  archaic-or-cross-reference.json — obsolete/rare-marked entries and cross-reference stubs
  dialect-or-colloquial.json    — regional/dialectal/colloquial usage labels
  obscure.json                  — everything not covered by any of the above
  README.md
```

Each category file is a plain sorted array of spelling strings, matching the convention already used by `landscapes/by-theme/*.json`. Word IDs are resolved client-side via the existing `output/spellingsToWordIds#*.json` lookups — no need to duplicate them here.

`manifest.json` is the fetchable landscape summary. A client can load it once to render a full landscape overview (category list + counts), then fetch only the individual category file the user drills into.

```json
{
  "totalWords": 98860,
  "coveredWords": 88863,
  "obscureWords": 9997,
  "coveragePercent": 89.9,
  "categories": [
    { "id": "subject-botany", "type": "subject", "label": "Botany", "wordCount": 5039, "file": "by-subject/botany.json" },
    ...
  ]
}
```

## Coverage

**89.9%** of the dictionary (88,863 of 98,860 words) is covered by at least one category below. Coverage is **not** a strict partition — a word can be tagged Botany *and* French-derived *and* multi-word all at once. The only mutually-exclusive bucket is `obscure`, which catches every word matching none of the categories.

Part of speech, frequency tier, and syllable count are deliberately **excluded** from the coverage check — they're present on ~100% of words and would trivially defeat the purpose of an overflow bucket. They remain useful as filtering axes *within* any landscape category, just not as landscape categories themselves.

### by-subject/ (72 categories, 23,362 words tagged)

Field/topic tags detected from Webster's abbreviation markers like `(Bot.)`, `(Chem.)`, `(Med.)` — scanned across **both** the pronunciation line and definition sections (`src/extractSubjects.ts`, invoked from `src/index.ts`). Top five: Botany (5,039), Chemistry (3,398), Medicine (2,348), Anatomy (1,978), Nautical (1,281).

> Fixed as part of this change: Webster's frequently embeds the field marker directly in the pronunciation line (e.g. AEROBIC's pronunciation ends in `(Biol.)`) rather than in a dedicated etym section. The extractor previously only scanned definition sections, silently missing these. Fixing it raised `wordsWithSubjects` from 17,478 → 23,362.

### by-etymology/ (27 categories, 34,663 words tagged)

Etymology languages cited in `Etym:` sections (`src/abbreviationLookup.ts`). Top five: Latin (22,510), French (10,154), Greek (8,924), Anglo-Saxon (3,250), Icelandic (1,764).

### multi-word-headwords.json (2,875 words)

Phrase-style dictionary entries whose primary spelling contains whitespace — `ADAM'S APPLE`, `A CAPPELLA`, `A FORTIORI`, `AARON'S ROD`. Detected purely from the spelling itself; no new pipeline field required.

### under-tagged-technical.json (7,129 words)

Words with **no** subject tag that still carry a technical signal (`src/extractTechnicalWords.ts`), via either:

1. A Latin binomial genus-species pattern in a definition (`(Genus species)`) — a strong biological/zoological signal even without a field marker.
2. A field-abbreviation spelling variant Webster's uses that `SUBJECT_ABBREVIATIONS` doesn't recognize (`Paleont.`, `Cryst.`, `Bacteriol.`, `Electr.`, `Zoöl.`).

This is a landscape-only classifier — it isn't written back into the core word schema.

### prefixes-and-combining-forms.json (266 words)

Bound prefixes and combining forms that Webster's records as their own headwords — `A-`, `AB-`, `AD-`, `ANGIO-`, `ANGLO-`, and (the one true bound suffix in this edition) `-ABLE`/`-IBLE`. Detected structurally: any alternate spelling starting or ending with a hyphen.

### feeling-words.json (552 words) + feeling-words-inferred.json (244 words)

Emotion/affect vocabulary (`src/extractFeelingWords.ts`), in two confidence tiers:

1. **Direct** (`feeling-words.json`, plain spelling array): the word itself is in a curated ~100-word core emotion seed list (`JOY`, `FEAR`, `AFRAID`, `MELANCHOLY`...), or its own primary (first) definition sense literally names the concept ("a feeling of...", "an emotion excited by..."). Restricting the keyword check to the primary sense — not the whole entry — matters: it's what excludes incidental uses like ACCESS's buried third sense ("a fit of...passion").
2. **Inferred** (`feeling-words-inferred.json`, array of `{ spelling, votes }` objects — the one category that isn't a plain spelling array, since the vote count is the confidence signal): words not in the direct set whose top-5 `similarWords` neighbors include at least 2 direct feeling words. Prototyped at vote thresholds 1/2/3 — threshold 1 was too noisy, 3 was clean but small, 2 was the chosen balance (a few borderline inclusions like `AMBIGUOUS`, but mostly correct: `AWFUL`, `BRUTAL`, `CRUEL`, `DESPERATE`, `ENMITY`, `GLADDEN`).

Both tiers count toward `covered`. Unlike the other new categories, this one barely dents the obscure bucket (most emotion words already carry an etymology tag) — its value is as a browsable, human-relatable lens layered on top of already-covered words rather than an obscure-bucket fix. `AFRAID` is the motivating example: it has no subject/etymology/family/multi-word signal at all and would otherwise sit in `obscure` next to one-line technical stubs, despite being a common word with an obvious synonym set (`Fearful, timid, timorous, alarmed, anxious`).

### hyphenated-compounds.json (3,170 words)

The same idea as `multi-word-headwords.json`, but for compounds Webster's joins with a hyphen instead of a space — `AFTER-DINNER`, `AFTER-GLOW`, `ABLE-BODIED`, `ACUTE-ANGLED`, `ABOVE-MENTIONED`. Detected structurally: any alternate spelling with a hyphen that has letters on both sides (excludes the leading/trailing-hyphen prefix forms already handled by `prefixes-and-combining-forms.json`).

### closed-compounds.json (2,154 words)

Unhyphenated, unspaced compound words — `BOOKCASE` (book+case), `CANDLEHOLDER` (candle+holder), `AXLETREE`, `BREWHOUSE`, `FOOTBRIDGE`, `QUICKSAND`, `SNOWFLAKE`, `TRAPDOOR` — invisible to the space- and hyphen-based detectors since there's no structural separator at all (`src/extractClosedCompounds.ts`). This is the riskiest classifier in the landscape: word-segmentation by spelling alone produces plenty of coincidental non-compounds (the classic example is `OUTRAGE` → "out" + "rage", which is not how the word actually formed). Guards, in the order they mattered empirically:

1. The split must be **unique** — if more than one two-word split of the spelling exists with both halves as real headwords, the word is ambiguous and skipped.
2. The word's own definition text must corroborate at least one half, as a **whole word** — but with the headword's own spelling stripped out first. This was the dominant bug during development: Webster's example sentences routinely reuse the headword itself (`"...bandit, or mountaineer."` for `BANDIT`), and since a word's own spelling trivially contains both halves of any split of itself, that self-reference was satisfying the corroboration check for nearly everything, producing wrong splits like `BANDIT`→"ban"+"dit" and `SEXTON`→"sex"+"ton". Stripping self-references before checking cut the false-positive rate dramatically.
3. `MIN_HALF_LENGTH` is 4, not 3 — most of the remaining coincidental wrong splits involved a 3-letter half.
4. Words already resolved by the suffix/prefix engine (`hasFamily`) are skipped entirely — re-finding `BREEDING` as "breed"+"ing" or `SEXTON`'s already-linked form here would mislabel a derivation as a two-word compound.

Result: dropped from an initial 18,245 candidates (before the self-reference fix) to 2,154 clean ones. Spot-checking ~90 words from the final set found one remaining error (`UMBELLATE` → "umbel"+"late", which is actually `UMBEL` + the `-ate` suffix, not a compound) — an accepted, documented exception in the same spirit as `GAUNTLET` in the suffix-rule section below. The tradeoff leans toward precision over recall: `BOXKEEPER` and `INNKEEPER` are genuine compounds that were **not** captured because their definitions ("has charge of the boxes", "An innholder") don't corroborate with a matching whole word.

### archaic-or-cross-reference.json (39,299 words dictionary-wide; 8,725 + further recoveries were the single biggest obscure-bucket contributor)

Words whose definition doesn't carry original content but instead points at another headword, or is flagged obsolete/rare in every sense (`src/extractArchaicWords.ts`), via any of:

1. **Every** definition sense (across all variants) carries an `[Obs.]`, `[R.]`, `[Archaic]`, or `[Poetic]` marker — ported directly from the `too-archaic` classifier already proven in `generatePartsOfSpeechRemainder.ts`.
2. The word's existing `seeAlso` field is populated (Webster's own "See X"/"Cf. X" cross-references, extracted by `src/extractSeeAlso.ts` since the very first pipeline run) — this data already existed on every word, it just wasn't counted toward landscape coverage until now.
3. The definition uses Webster's "Same as X" cross-reference phrasing (e.g. `ACANTH :: Same as Acanthus.`) — a pattern distinct from "See"/"Cf." that `extractSeeAlso` doesn't catch.
4. The definition states an irregular inflected-form relationship in Webster's own template phrasing — "pl. of X", "p. p. of X", "imp. & p. p. of X" (e.g. `BEAUX :: pl. of Beau.`, `BRETHREN :: pl. of Brother.`) — irregular forms the suffix engine can never derive mechanically, but Webster's states outright.
5. The sole definition (exactly one sense, dictionary-wide) is nothing but a single bare capitalized word — an implicit synonym pointer with no "See"/"Same as" phrasing at all (e.g. `ABHOMINABLE :: "Abominable."`, `ACAUDATE :: "Tailless."`).

This was the highest-value, lowest-risk category added: two of the five signals were already fully computed by the pipeline, and the rest are one-line regexes/structural checks. It alone accounts for the majority of everything recovered from the obscure bucket.

### dialect-or-colloquial.json (2,686 words)

A sibling of the archaic classifier but semantically distinct — `[Scot.]`, `[Colloq.]`, `[U.S.]`, and `[Prov. Eng.]` mark regional or informal usage, not obsolescence (`src/extractDialectWords.ts`). A word tagged this way may be in perfectly current use, just non-standard: `AYONT :: "Beyond. [Scot.]"`, `APPLE-JACK :: "Apple brandy. [U.S.]"`, `ARGUFY :: "To argue pertinaciously. [Colloq.]"`.

### obscure.json (9,997 words, 10.1% of the dictionary)

Every word not covered by any category above. Commonalities, after the pointer/dialect/compound/prefix passes removed most of the identifiable structure:

- **Overwhelmingly rare**: 91.3% sit in frequency tier 5 (vs. 77% dictionary-wide) — words almost nothing else in the dictionary points to.
- **Thin entries**: average complexity score ~6.65, well below the dictionary average — one-line, single-sense entries too minor for Webster's to have tagged with a field, etymology, or cross-reference.
- **Skews noun/adjective**: 6,064 nouns, 3,105 adjectives — roughly the dictionary's overall part-of-speech mix, not a distinguishing trait on its own.
- **Remaining closed compounds**: genuine compounds whose definition doesn't textually corroborate the split — `BOXKEEPER` ("An attendant at a theater who has charge of the boxes") and `INNKEEPER` ("An innholder.") are both real compounds the `closed-compounds.json` detector deliberately left out for lack of corroborating evidence, a precision-over-recall tradeoff.
- **The genuine long tail**: legitimately standalone rare/dialectal/regional vocabulary or proper-noun-adjacent entries (`BLUCHER`, named after a Prussian general; `TYCOON`; `PACHACAMAC`) with no structural hook left to exploit — this is where deterministic heuristics run out of leverage without a fundamentally different technique (e.g. LLM-based classification).
- **Occasional genuine data artifacts**: e.g. `IRRELAVANCE`, a one-line stub ("Defn: Irrelevancy.") that cross-references a spelling ("Irrelevancy") that doesn't literally match any headword in this edition (the dictionary consistently misspells it `IRRELAVANCY`) — a source-text inconsistency, not a parser bug.

## Word families (coverage input, not a browsable category)

Word-family membership (`baseWordId`/`familyWordIds`, computed by `src/computeWordFamilies.ts`) counts toward the `covered` check but isn't published as its own landscape category — that data already lives on each word's own record in `wordDisplayData`, so a word detail page can render it without a separate fetch. `computeWordFamilies` was switched from a smaller, duplicate suffix list to the centralized, more capable `findInflectedWordId` (`src/parseWords.ts` / `src/suffixRules.ts`).

### Suffix rule expansion

`src/suffixRules.ts`'s `DERIVATIONAL_SUFFIX_RULES` grew in two passes, driven directly by words spotted in the obscure bucket:

- `-able`/`-ible` now try a `+ate` candidate first (`ABDICABLE` → `ABDICATE`).
- A new `-ancy` rule maps to a `+ant` candidate (`ACCOUNTANCY` → `ACCOUNTANT`, `INFANCY` → `INFANT`).
- `-ist` now also tries a `+y` candidate (`AGROSTOLOGIST` → `AGROSTOLOGY`).
- `-er` now also tries an `iToY` transform (`ACCOMPANIER` → `ACCOMPANY`).
- New `-hood` (`CHILDHOOD` → `CHILD`, `LIKELIHOOD` → `LIKELY`), `-some` (`TROUBLESOME` → `TROUBLE`, `WEARISOME` → `WEARY`), `-ess` (`LIONESS` → `LION`, `GODDESS` → `GOD`), `-eer`/`-ee` (`AUCTIONEER` → `AUCTION`, `EMPLOYEE` → `EMPLOY`), `-ory` (`NARRATORY` → `NARRATE`, `ADVISORY` → `ADVISE`), and `-let` (`HOOKLET` → `HOOK`, `BOOKLET` → `BOOK`) rules.

Every addition was validated against the real dictionary lookup before shipping — both the target gap words above and a set of known-risky collisions (common words that coincidentally end in the same suffix but aren't actually derived forms). Two rules were tuned or dropped as a result:

- **`-ory`** ships at `minStem: 5`, not 3 — at `minStem: 3`, `FACTORY` and `HISTORY` resolved to the unrelated words `FACT` and `HIST` (an interjection). `minStem: 5` excludes those 4-character stems while keeping the legitimate 5+-character ones (`advis-`, `narrat-`).
- **`-kin` was tried and dropped entirely.** `NAPKIN` → `NAP`, `PUMPKIN` → `PUMP`, and `BODKIN` → `BODE` are false links that occur at the same stem lengths as the genuine diminutives (`LADKIN` → `LAD`, `LAMBKIN` → `LAMB`), so no `minStem` threshold separates the good matches from the bad ones — the false-positive rate wasn't worth the modest recovery.
- **`-let` was kept** despite one known false link (`GAUNTLET` → `GAUNT`, unrelated etymology) because it recovers more genuine diminutives (`HOOKLET`, `BOOKLET`, `LEAFLET`, `RINGLET`) than it corrupts, at `minStem: 4` — the same class of imprecision the pre-existing `-ic`/`-or`/`-ar` rules already accept for coverage.

### Prefix list expansion

`DERIVATIONAL_PREFIXES` grew from 6 entries (`super`, `un`, `dis`, `pro`, `im`, `in`) to 13, adding `counter`, `under`, `fore`, `over`, `non`, `mis`, `out`. Validated the same way as the suffix rules — target gap words plus a systematic scan of every word in the dictionary starting with each new prefix, checking for suspicious short-remainder matches:

- The 7 prefixes together resolved **1,651** additional words cleanly (`nonability`→`ABILITY`, `overabound`→`ABOUND`, `misadjust`→`ADJUST`, `outargue`→`ARGUE`, `underback`→`BACK`, `foreadmonish`→`ADMONISH`, `counteraction`→`COUNTERACT`), with only a handful of known false positives across the whole scan (`OUTRAGE`→`RAGE`, `MISCHIEF`→`CHIEF`, `MISSILE`→`SILE`, `COUNTERPANE`→`PANE`, `NONAGON`→`AGON` — all coincidental spelling collisions, accepted as the same class of imprecision as `GAUNTLET`/`-let` above).
- **`re` was tried and dropped.** At only 2 characters it collides with far more unrelated words than it correctly resolves: `REPORT`→`PORT`, `REMAIN`→`MAIN`, `RECORD`→`CORD`, `REMOTE`→`MOTE`, `RECENT`→`CENT` are all false links, and on much more common, visible words than the other prefixes' exceptions — the false-positive rate there was categorically worse, not just a few isolated misses.

This grew word families from 13,080 → 15,715 and shrank the "no facet at all" leftover meaningfully, though in smaller, more scattered amounts per rule than the archaic-or-cross-reference category above — suffix/prefix-rule work has a much lower ceiling per addition once the highest-value, lowest-risk patterns are exhausted.

## How to regenerate

```bash
# 1. Rebuild output/ from the dictionary source (bakes in suffix-rule/subject-extraction changes)
npm run parse

# 2. Generate the word landscape from output/
npx tsc && node dist/generateWordLandscape.js
```
