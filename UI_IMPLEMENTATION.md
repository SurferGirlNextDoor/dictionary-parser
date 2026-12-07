# UI Implementation: Word Token Lookup

> **Note (2026-12-06):** app-template does not use this client-side lookup. It imports the pre-linked app export in `output/app/`, where every definition word is already a `[text, wordId]` segment (see README "App export"). This document still describes `wordDisplayData` and `wordTokenLookup.json` for any other consumer.

## Overview

The dictionary parser outputs definition sections with just a `text` field. The client tokenizes and resolves word IDs at display time using a separate `wordTokenLookup.json` file. No `tokens` or `words` arrays are stored in the output — `text` is the single source of truth.

## Data Changes

### Before (wordDisplayData files)

```json
{
  "sections": [{
    "type": "numbered",
    "text": "To prepare gradually...",
    "words": [
      { "text": "To", "id": "018cc253-5041-..." },
      { "text": "prepare", "id": "018cc252-fe6f-..." },
      { "text": "gradually", "id": "018cc252-85cb-..." },
      { "text": ";" }
    ]
  }]
}
```

### After (wordDisplayData files)

```json
{
  "sections": [{
    "type": "numbered",
    "text": "To prepare gradually...",
  }]
}
```

The `text` field is tokenized by the client at render time.

### New file: `wordTokenLookup.json`

The lookup uses two optimizations to reduce file size:

1. **Compact IDs**: UUIDs are stored without the shared prefix (`018cc25`) and without dashes. For example, `"018cc253-5041-73bd-bd9e-8b2caee8082b"` becomes `"35041-73bd-bd9e-8b2caee8082b"` → `"3504173bdbd9e8b2caee8082b"`.
2. **Suffix stemming**: Inflected forms (e.g., "preparing", "prepared", "prepares") are omitted when they can be derived from a base form ("prepare") using standard English suffix/prefix rules at runtime. Only the base form is stored.

```json
{
  "to": "3504173bdbd9e8b2caee8082b",
  "prepare": "2fe6f7b0d8d9be9f6a9032872",
  "gradual": "285cb79c19a9f92a435475031",
  ...
}
```

~57K base entries after stemming optimization, with compact 25-char IDs. The client applies suffix rules at runtime to resolve derived forms like "gradually" → "gradual" → lookup hit.

### Fields affected

- `variants[].sections[]` — no longer has `words` or `tokens`, just `text`
- `thesaurusWords` — now `string[]` (just the word text, was `WordToken[]`)
- `seeAlso` — now `string[]` (just the word text, was `WordToken[]`)
- `antonyms` — now `string[]` (just the word text, was `WordToken[]`)

## Client-Side Tokenization and Resolution

### ID expansion

The lookup stores compact IDs. Expand them back to full UUIDs:

```typescript
const UUID_PREFIX = '018cc25';

function expandCompactId(compact: string): string {
  const full = UUID_PREFIX + compact;
  return `${full.slice(0, 8)}-${full.slice(8, 12)}-${full.slice(12, 16)}-${full.slice(16, 20)}-${full.slice(20)}`;
}
```

### Suffix stemming (runtime derivation)

Many inflected forms are not stored in the lookup — the client derives them using the same suffix/prefix rules the parser uses. This is the ordered list of rules (longest-suffix-first for correct precedence):

```typescript
interface SuffixRule {
  suffix: string;
  minStem: number;
  candidates: (stem: string) => (string | undefined)[];
}

function dedoubled(stem: string): string | undefined {
  return stem.length > 2 && stem[stem.length - 1] === stem[stem.length - 2]
    ? stem.slice(0, -1)
    : undefined;
}

function iToY(stem: string): string | undefined {
  return stem.endsWith('i') ? stem.slice(0, -1) + 'y' : undefined;
}

const SUFFIX_RULES: SuffixRule[] = [
  { suffix: 'ification', minStem: 3, candidates: s => [s + 'y', s + 'ify', s] },
  { suffix: 'istically', minStem: 4, candidates: s => [s, s + 'e'] },
  { suffix: 'fulness',   minStem: 4, candidates: s => [s, s + 'e'] },
  { suffix: 'ousness',   minStem: 4, candidates: s => [s, s + 'e'] },
  { suffix: 'iveness',   minStem: 4, candidates: s => [s, s + 'e'] },
  { suffix: 'ization',   minStem: 4, candidates: s => [s, s + 'e'] },
  { suffix: 'isation',   minStem: 4, candidates: s => [s, s + 'e'] },
  { suffix: 'edness',    minStem: 4, candidates: s => [s, s + 'e', dedoubled(s)] },
  { suffix: 'ically',    minStem: 4, candidates: s => [s + 'ic', s, s + 'e'] },
  { suffix: 'ability',   minStem: 4, candidates: s => [s, s + 'e'] },
  { suffix: 'ibility',   minStem: 4, candidates: s => [s, s + 'e'] },
  { suffix: 'ation',     minStem: 4, candidates: s => [s + 'e', s, s + 'ate'] },
  { suffix: 'ition',     minStem: 4, candidates: s => [s + 'e', s] },
  { suffix: 'ingly',     minStem: 4, candidates: s => [s, s + 'e', s + 'ing'] },
  { suffix: 'ment',      minStem: 4, candidates: s => [s, s + 'e'] },
  { suffix: 'ness',      minStem: 4, candidates: s => [s, s + 'e', iToY(s)] },
  { suffix: 'less',      minStem: 4, candidates: s => [s, s + 'e'] },
  { suffix: 'like',      minStem: 4, candidates: s => [s, s + 'e'] },
  { suffix: 'wise',      minStem: 4, candidates: s => [s] },
  { suffix: 'ward',      minStem: 4, candidates: s => [s] },
  { suffix: 'ably',      minStem: 4, candidates: s => [s, s + 'e', s + 'able'] },
  { suffix: 'ibly',      minStem: 4, candidates: s => [s, s + 'ible', s + 'e'] },
  { suffix: 'iful',      minStem: 3, candidates: s => [s + 'y', s] },
  { suffix: 'ible',      minStem: 4, candidates: s => [s, s + 'e'] },
  { suffix: 'able',      minStem: 4, candidates: s => [s, s + 'e'] },
  { suffix: 'ious',      minStem: 4, candidates: s => [s, s + 'e'] },
  { suffix: 'eous',      minStem: 4, candidates: s => [s, s + 'e'] },
  { suffix: 'ance',      minStem: 4, candidates: s => [s, s + 'e'] },
  { suffix: 'ence',      minStem: 4, candidates: s => [s, s + 'e'] },
  { suffix: 'ally',      minStem: 4, candidates: s => [s + 'al', s] },
  { suffix: 'ical',      minStem: 4, candidates: s => [s, s + 'e'] },
  { suffix: 'ship',      minStem: 4, candidates: s => [s] },
  { suffix: 'edly',      minStem: 4, candidates: s => [s, s + 'e', dedoubled(s)] },
  { suffix: 'ling',      minStem: 4, candidates: s => [s, s + 'e'] },
  { suffix: 'sion',      minStem: 3, candidates: s => [s + 'd', s + 'de', s + 't', s] },
  { suffix: 'tion',      minStem: 3, candidates: s => [s + 'e', s] },
  { suffix: 'ology',     minStem: 4, candidates: s => [s, s + 'e'] },
  { suffix: 'ism',       minStem: 3, candidates: s => [s, s + 'e'] },
  { suffix: 'ist',       minStem: 3, candidates: s => [s, s + 'e'] },
  { suffix: 'ity',       minStem: 3, candidates: s => [s, s + 'e'] },
  { suffix: 'dom',       minStem: 3, candidates: s => [s] },
  { suffix: 'ure',       minStem: 3, candidates: s => [s, s + 'e'] },
  { suffix: 'ion',       minStem: 3, candidates: s => [s, s + 'e', s + 'te'] },
  { suffix: 'ing',       minStem: 3, candidates: s => [s, s + 'e', dedoubled(s)] },
  { suffix: 'ish',       minStem: 3, candidates: s => [s, s + 'e'] },
  { suffix: 'ful',       minStem: 3, candidates: s => [s, s + 'e'] },
  { suffix: 'ous',       minStem: 3, candidates: s => [s, s + 'e'] },
  { suffix: 'ive',       minStem: 3, candidates: s => [s + 'e', s] },
  { suffix: 'ant',       minStem: 3, candidates: s => [s, s + 'e'] },
  { suffix: 'ent',       minStem: 3, candidates: s => [s, s + 'e'] },
  { suffix: 'ic',        minStem: 3, candidates: s => [s, s + 'e'] },
  { suffix: 'cy',        minStem: 3, candidates: s => [s, s + 'e', s + 'ce'] },
  { suffix: 'ily',       minStem: 3, candidates: s => [s + 'y', s] },
  { suffix: 'ied',       minStem: 3, candidates: s => [s + 'y'] },
  { suffix: 'ies',       minStem: 2, candidates: s => [s + 'y'] },
  { suffix: 'est',       minStem: 3, candidates: s => [s, s + 'e'] },
  { suffix: 'er',        minStem: 3, candidates: s => [s, s + 'e'] },
  { suffix: 'en',        minStem: 3, candidates: s => [s, s + 'e'] },
  { suffix: 'al',        minStem: 3, candidates: s => [s, s + 'e'] },
  { suffix: 'ar',        minStem: 3, candidates: s => [s, s + 'e'] },
  { suffix: 'or',        minStem: 3, candidates: s => [s, s + 'e'] },
  { suffix: 'ly',        minStem: 3, candidates: s => [s, s + 'e', iToY(s)] },
  { suffix: 'ed',        minStem: 2, candidates: s => [s, s + 'e', dedoubled(s)] },
  { suffix: 'es',        minStem: 2, candidates: s => [s, s + 'e'] },
  { suffix: 's',         minStem: 2, candidates: s => [s] },
  { suffix: "'s",        minStem: 2, candidates: s => [s] },
];

const PREFIXES = ['super', 'un', 'dis', 'pro', 'im', 'in'];
```

### stemLookup: resolve a token with fallback to derivation

```typescript
/**
 * Look up a token in the compact lookup. If not found directly,
 * attempt derivation via suffix/prefix rules.
 * Returns the compact ID or undefined.
 */
function stemLookup(
  token: string,
  lookup: Record<string, string>
): string | undefined {
  const key = token.toLowerCase();
  const direct = lookup[key];
  if (direct) return direct;

  // Try suffix rules
  for (const rule of SUFFIX_RULES) {
    if (key.endsWith(rule.suffix) && key.length - rule.suffix.length >= rule.minStem) {
      const stem = key.slice(0, -rule.suffix.length);
      for (const candidate of rule.candidates(stem)) {
        if (candidate) {
          const id = lookup[candidate];
          if (id) return id;
        }
      }
      // Doubled consonant: running → run
      if (stem.length > 2 && stem[stem.length - 1] === stem[stem.length - 2]) {
        const id = lookup[stem.slice(0, -1)];
        if (id) return id;
      }
    }
  }

  // Try prefix removal
  for (const prefix of PREFIXES) {
    if (key.startsWith(prefix) && key.length > prefix.length + 3) {
      const remainder = key.slice(prefix.length);
      const id = lookup[remainder];
      if (id) return id;
      // Apply suffix rules to remainder
      for (const rule of SUFFIX_RULES) {
        if (remainder.endsWith(rule.suffix) && remainder.length - rule.suffix.length >= rule.minStem) {
          const stem = remainder.slice(0, -rule.suffix.length);
          for (const candidate of rule.candidates(stem)) {
            if (candidate) {
              const rid = lookup[candidate];
              if (rid) return rid;
            }
          }
        }
      }
    }
  }

  return undefined;
}
```

### Tokenization regex (same as the parser uses)

```typescript
// This regex produces the same token sequence the parser would.
// Matches: multi-char word, single letter, digit run, or single punctuation/symbol.
const TOKEN_REGEX = /[a-zA-Z][a-zA-Z'-]*[a-zA-Z]|[a-zA-Z]|\d+|[^\s\w]/g;

interface WordToken {
  text: string;
  id?: string;
}

function tokenizeAndResolve(
  text: string,
  lookup: Record<string, string>
): WordToken[] {
  const tokens: WordToken[] = [];
  let match;
  TOKEN_REGEX.lastIndex = 0;
  while ((match = TOKEN_REGEX.exec(text)) !== null) {
    const tokenText = match[0];
    const compactId = stemLookup(tokenText, lookup);
    tokens.push(compactId
      ? { text: tokenText, id: expandCompactId(compactId) }
      : { text: tokenText }
    );
  }
  return tokens;
}
```

### For thesaurusWords, seeAlso, antonyms

These are plain `string[]` in the output. Resolve them directly:

```typescript
function resolveWordList(
  words: string[],
  lookup: Record<string, string>
): WordToken[] {
  return words.map(text => {
    const compactId = stemLookup(text, lookup);
    return compactId
      ? { text, id: expandCompactId(compactId) }
      : { text };
  });
}
```

## Orval Integration

The `wordTokenLookup.json` should be served via an API endpoint and cached using the same Orval-generated query pattern as other dictionary data.

### Recommended approach

1. Add a GET endpoint (e.g., `/api/word-token-lookup`) that serves the lookup JSON.

2. Define it in your OpenAPI spec:

```yaml
/api/word-token-lookup:
  get:
    operationId: getWordTokenLookup
    summary: Get the global word-to-id token lookup
    responses:
      '200':
        description: Mapping of lowercased token text to word UUIDs
        content:
          application/json:
            schema:
              type: object
              additionalProperties:
                type: string
```

3. Orval will generate a hook like `useGetWordTokenLookup`. Configure it with aggressive caching since this data is static:

```typescript
// In your Orval-generated query usage:
const { data: tokenLookup } = useGetWordTokenLookup({
  query: {
    staleTime: Infinity,        // Never refetch automatically
    gcTime: Infinity,           // Never garbage collect
    refetchOnWindowFocus: false,
    refetchOnMount: false,
  },
});
```

4. Prefetch at search box focus time so it's ready when the first word loads:

```typescript
import { getGetWordTokenLookupQueryOptions } from './generated/api';

// In your search component or app initialization:
function onSearchFocus() {
  queryClient.prefetchQuery(getGetWordTokenLookupQueryOptions());
}
```

5. Use the lookup in your word display component:

```typescript
function useResolvedTokens(tokens: string[] | undefined): WordToken[] {
  const { data: lookup } = useGetWordTokenLookup({
    query: { staleTime: Infinity, gcTime: Infinity },
  });

  return useMemo(() => {
    if (!tokens || !lookup) return [];
    return resolveTokens(tokens, lookup);
  }, [tokens, lookup]);
}
```

### Alternative: Static file fetch (no API endpoint)

If the lookup is served as a static file alongside the other partition files:

```typescript
// Custom query that fetches the static JSON file
export function useWordTokenLookup() {
  return useQuery({
    queryKey: ['wordTokenLookup'],
    queryFn: () => fetch('/data/wordTokenLookup.json').then(r => r.json()),
    staleTime: Infinity,
    gcTime: Infinity,
  });
}
```

## Loading Strategy

- Fetch at search box focus or app mount time
- Cache indefinitely (content is static per deployment)
- Display tokens as plain text immediately; resolve to links once lookup arrives
- Consider content-hashing the filename for cache-busting on new deployments

## Size Impact

| Metric | Before | After |
|--------|--------|-------|
| wordDisplayData total | ~2.4 GB | ~400-500 MB (estimated) |
| Per-word payload reduction | - | ~80-85% on definition portion |
| One-time lookup cost | 0 | ~400-500 KB gzipped |
| Client memory for lookup | 0 | ~2 MB |

### Optimization details

The lookup file applies two size optimizations:

1. **Suffix/prefix stemming** (~28% entry reduction): Inflected forms whose base is already in the lookup are omitted. The client applies `stemLookup()` at runtime using the same `SUFFIX_RULES` and `PREFIXES` arrays to derive them.

2. **UUID prefix stripping** (~30% value-size reduction): All word IDs in this dataset share the prefix `018cc25`. IDs are stored without this prefix and without dashes (25 hex chars instead of 36-char UUID). The client calls `expandCompactId()` to reconstruct the full UUID.

Combined, these reduce `wordTokenLookup.json` from ~3.9 MB to ~2.0 MB uncompressed (~49% reduction), and ~400-500 KB gzipped.
