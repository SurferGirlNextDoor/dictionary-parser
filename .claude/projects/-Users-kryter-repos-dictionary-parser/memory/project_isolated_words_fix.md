---
name: project-isolated-words-fix
description: How isolated-word islands in the word graph were fixed (32 → 4 isolated)
metadata:
  type: project
---

Isolated words were fixed in June 2026 by:

1. **`src/suffixRules.ts`** — centralized `DERIVATIONAL_SUFFIX_RULES` + `DERIVATIONAL_PREFIXES` lists (single source of truth).

2. **`src/parseWords.ts`** changes:
   - `findInflectedWordId` rewritten to use the centralized rules (data-driven loop, not hardcoded if-blocks). Added: -like, -ably→able, -ibly→ible, -ingly→+e, -ology, -ic, -cy→+e, -ation+ate (funambulation→funambulate), -ness+e, super- prefix.
   - `tokenizeText` now normalizes Æ/æ/Œ/œ before tokenizing (fixes ESCULAPIAN, DASYPAEDAL, LEUKAEMIA). Also splits hyphenated compound tokens (e.g. "Rock-inhabiting") on `-` and resolves each part.
   - **Generated centralized list**: at end of `parseWords`, each word's own primary spelling is run through `findInflectedWordId` (and hyphen-split for hyphenated spellings). If a base word is found, `derivedFromId` is set on the export.

3. **`src/wordDataTypes.ts`** — added `derivedFromId?: string` to `WordExportData`.

4. **`src/computeComponents.ts`** — added `word.derivedFromId` as a graph edge.

**Result**: 32 → 4 isolated words (GROUNDSILL, HAEMIC, HEMICRANY, MONONOMIAL remain — all have empty/typo definitions AND their spellings don't suffix-strip to a base in the dict).

**Why:** computeWordFamilies already computed baseWordId but computeComponents didn't use it. The new derivedFromId (computed earlier, in parseWords) fills the same role but is populated before component computation runs.
