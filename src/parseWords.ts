import { parseDefinition } from './parseDefinition';
import { populateReverseLookupForWordVariant } from './createReverseLookup';
import { PhraseWordLookups, buildPhraseWordLookups } from './buildPhraseWordLookups';
import { lookupAbbreviation, extractEtymLanguages } from './abbreviationLookup';
import { SectionExport, VariantExport, WordData, WordDataRaw, WordExportData, WordToken, WordVariantRaw } from './wordDataTypes';
import { DERIVATIONAL_SUFFIX_RULES, DERIVATIONAL_PREFIXES } from './suffixRules';

const referenceBatchSize = 500;

function chunkArray<T>(arr: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < arr.length; i += size) {
    chunks.push(arr.slice(i, i + size));
  }
  return chunks;
}

function getWordInfoForWordIds(spellings: string, wordIds: string[], wordIdToRawWord: Record<string, WordDataRaw>): string[] {
  const references: Set<string> = new Set();

  wordIds.forEach(wordId => {
    const rawWord = wordIdToRawWord[wordId];
    if (references.has(rawWord.spellingsString)) {
      throw new Error(`duplicate ${rawWord.spellingsString}`);
    }

    if (rawWord.spellingsString === spellings) {
      // Don't add a reference for a word to itself.
      return;
    }

    references.add(rawWord.spellingsString);
  });

  const uniqueReferences = Array.from(references.keys());

  return uniqueReferences;
}

// Split the pronunciation field into the actual pronunciation line and the etymology.
// Etym: may appear inline on the first line or on subsequent lines.
function extractEtym(pronunciation: string): { pron: string; etym?: string } {
  const etymIndex = pronunciation.indexOf('Etym:');
  if (etymIndex < 0) return { pron: pronunciation };
  return {
    pron: pronunciation.substring(0, etymIndex).trim(),
    etym: pronunciation.substring(etymIndex + 'Etym:'.length).trim(),
  };
}

/**
 * Try to find a dictionary word ID for an inflected or derived form.
 *
 * Uses the centralized DERIVATIONAL_SUFFIX_RULES list (longest-first) to
 * strip suffixes and generate candidate base spellings, then falls back to
 * prefix removal (DERIVATIONAL_PREFIXES) with the same suffix rules applied
 * to the prefix-stripped remainder.
 */
export function findInflectedWordId(word: string, loweredWordToWordId: Map<string, string>): string | undefined {
  const lookup = (w: string) => loweredWordToWordId.get(w);

  // --- Suffix rules (longest-suffix-first for correct precedence) ---
  for (const rule of DERIVATIONAL_SUFFIX_RULES) {
    if (word.endsWith(rule.suffix) && word.length - rule.suffix.length >= rule.minStem) {
      const stem = word.slice(0, -rule.suffix.length);
      for (const candidate of rule.candidates(stem)) {
        if (candidate) {
          const id = lookup(candidate);
          if (id) return id;
        }
      }
    }
  }

  // --- Prefix removal with suffix rules applied to the remainder ---
  for (const prefix of DERIVATIONAL_PREFIXES) {
    if (word.startsWith(prefix) && word.length > prefix.length + 3) {
      const remainder = word.slice(prefix.length);
      // Direct lookup of the prefix-stripped word
      const id = lookup(remainder);
      if (id) return id;
      // Apply suffix rules to the remainder
      for (const rule of DERIVATIONAL_SUFFIX_RULES) {
        if (remainder.endsWith(rule.suffix) && remainder.length - rule.suffix.length >= rule.minStem) {
          const stem = remainder.slice(0, -rule.suffix.length);
          for (const candidate of rule.candidates(stem)) {
            if (candidate) {
              const rid = lookup(candidate);
              if (rid) return rid;
            }
          }
        }
      }
    }
  }

  return undefined;
}

// Normalize Unicode ligatures that appear in 19th-century dictionary text so
// that the tokenizer regex and subsequent lookups operate on plain ASCII.
export function normalizeSpecialChars(text: string): string {
  return text
    .replace(/Æ/g, 'AE').replace(/æ/g, 'ae')
    .replace(/Œ/g, 'OE').replace(/œ/g, 'oe')
    .replace(/Å/g, 'A').replace(/å/g, 'a');
}

// Resolve a single hyphenated compound token (e.g. "Rock-inhabiting") by trying
// each hyphen-delimited part individually, returning the ID of the first part that
// resolves to a dictionary entry (or undefined if none resolves).
function resolveHyphenatedParts(tokenText: string, loweredWordToWordId: Map<string, string>): string | undefined {
  const parts = tokenText.split('-');
  for (const part of parts) {
    const p = part.replace(/^['-]+|['-]+$/g, '').toLowerCase();
    if (p.length < 2) continue;
    const id = loweredWordToWordId.get(p)
      ?? lookupAbbreviation(part, loweredWordToWordId)
      ?? findInflectedWordId(p, loweredWordToWordId);
    if (id) return id;
  }
  return undefined;
}

/**
 * Resolves one alphabetic token (already ligature-normalized) to a dictionary
 * word ID: exact spelling, then abbreviation, then suffix/prefix derivation,
 * then hyphen-delimited parts ("Rock-inhabiting" → ROCK).
 * Shared by tokenizeText and the app export so both resolve identically.
 */
export function resolveTokenId(tokenText: string, loweredWordToWordId: Map<string, string>): string | undefined {
  const original = tokenText.replace(/^['-]+|['-]+$/g, '');
  const cleaned = original.toLowerCase();
  let id = loweredWordToWordId.get(cleaned)
    ?? lookupAbbreviation(original, loweredWordToWordId)
    ?? findInflectedWordId(cleaned, loweredWordToWordId);
  if (!id && cleaned.includes('-')) {
    id = resolveHyphenatedParts(original, loweredWordToWordId);
  }
  return id;
}

// Tokenize text into words (with optional id lookup), digits, and punctuation/symbols.
// Words preserve their original case; id is set when the word exists in the dictionary.
// Non-alphabetic, non-whitespace characters are emitted as symbol tokens with no id.
function tokenizeText(text: string, loweredWordToWordId: Map<string, string>): WordToken[] {
  // Normalize ligatures (Æ→AE, æ→ae, etc.) before tokenizing so the regex
  // and dictionary lookups work correctly for entries like "Æsculapian".
  const normalizedText = normalizeSpecialChars(text);

  const tokens: WordToken[] = [];
  // Matches: multi-char word (may contain internal hyphens/apostrophes), single
  // letter, digit run, or single non-whitespace symbol.
  const tokenRegex = /[a-zA-Z][a-zA-Z'-]*[a-zA-Z]|[a-zA-Z]|\d+|[^\s\w]/g;
  let match;
  while ((match = tokenRegex.exec(normalizedText)) !== null) {
    const tokenText = match[0];
    if (/^[a-zA-Z]/.test(tokenText)) {
      const id = resolveTokenId(tokenText, loweredWordToWordId);
      const token: WordToken = { text: tokenText };
      if (id) token.id = id;
      tokens.push(token);
    } else {
      tokens.push({ text: tokenText });
    }
  }
  return tokens;
}

function buildVariantExport(rawVariant: WordVariantRaw, parsedVariant: WordData['variants'][number], loweredWordToWordId: Map<string, string>): VariantExport {
  const { pron, etym } = extractEtym(rawVariant.pronunciation);

  const sections: SectionExport[] = [];

  if (etym) {
    sections.push({ type: 'etym', marker: 'Etym:', text: etym, words: tokenizeText(etym, loweredWordToWordId) });
  }

  for (const section of parsedVariant.sections) {
    const exported: SectionExport = {
      type: section.type,
      text: section.text,
      words: tokenizeText(section.text, loweredWordToWordId),
    };
    if (section.marker) exported.marker = section.marker;
    sections.push(exported);
  }

  const etymLanguages = etym ? extractEtymLanguages(etym) : [];

  const result: VariantExport = { pronunciation: pron, sections };
  if (parsedVariant.partsOfSpeech?.length) result.partsOfSpeech = parsedVariant.partsOfSpeech;
  if (parsedVariant.isArchaic) result.isArchaic = true;
  if (parsedVariant.isObsolete) result.isObsolete = true;
  if (etymLanguages.length) result.etymLanguages = etymLanguages;
  return result;
}

export function parseWords(wordIdToRawWord: Record<string, WordDataRaw>, wordIdList: string[]): {wordIdToWord: {[index: string]: WordData}, wordIdToWordExport: {[index: string]: WordExportData}, unresolvedThesaurusWords: Set<string>, loweredWordToWordId: Map<string, string>} {
  // Find the spellings of all the available words, including words with spaces,
  // and populate a lookup based on word id for all available words.
  const phraseWordLookups: PhraseWordLookups = buildPhraseWordLookups(wordIdList, wordIdToRawWord);

  // Process each word into its variant definitions,
  // populating a reverse lookup as we go through each definition.
  const wordIdToWord: {[index: string]: WordData} = {};
  const wordIdToReferenceWordIds: Map<string, Map<string, boolean>> = new Map();

  wordIdList.forEach(wordId => {
    const wordDataRaw: WordDataRaw = wordIdToRawWord[wordId];

    const wordData: WordData = {
      id: wordDataRaw.id,
      spellingsString: wordDataRaw.spellingsString,
      spellings: wordDataRaw.spellings,
      variants: [],
    };

    // console.log('parsing word: ', word)
    wordDataRaw.variants.forEach((variant: WordVariantRaw) => {
      const wordVariant = parseDefinition(wordData.spellingsString, variant);
      wordData.variants.push(wordVariant);
      populateReverseLookupForWordVariant(wordData.id, wordData.spellings, wordVariant.rawData, phraseWordLookups, wordIdToReferenceWordIds);
    });

    wordIdToWord[wordData.id] = wordData;
  });

  // Populate reverse lookup reference data.
  const wordIdToWordExport: {[index: string]: WordExportData} = {};
  const unresolvedThesaurusWords = new Set<string>();

  // Find words that reference this word.
  wordIdList.forEach(wordId => {
    const rawWord = wordIdToRawWord[wordId];
    const parsedWord = wordIdToWord[wordId];
    const referenceWordIds: string[] = Array.from(wordIdToReferenceWordIds.get(wordId)?.keys() || []);
    if (referenceWordIds) {
      const references = getWordInfoForWordIds(rawWord.spellingsString, referenceWordIds, wordIdToRawWord);

      const variants: VariantExport[] = rawWord.variants.map((rawVariant, i) =>
        buildVariantExport(rawVariant, parsedWord.variants[i], phraseWordLookups.loweredWordToWordId)
      );

      const thesaurusSpellingsSeen = new Set<string>();
      const thesaurusTokens: WordToken[] = [];
      parsedWord.variants.forEach(variant => {
        (variant.thesaurusWords || []).forEach(word => {
          const lowered = word.toLowerCase();
          if (!thesaurusSpellingsSeen.has(lowered)) {
            thesaurusSpellingsSeen.add(lowered);
            const id = phraseWordLookups.loweredWordToWordId.get(lowered)
              ?? findInflectedWordId(lowered, phraseWordLookups.loweredWordToWordId);
            const token: WordToken = { text: word };
            if (id) {
              token.id = id;
            } else {
              unresolvedThesaurusWords.add(lowered);
            }
            thesaurusTokens.push(token);
          }
        });
      });

      const wordIsArchaic = parsedWord.variants.some(v => v.isArchaic);
      const wordIsObsolete = parsedWord.variants.some(v => v.isObsolete);

      wordIdToWordExport[wordId] = {
        spellings: rawWord.spellingsString,
        ...(wordIsArchaic && { isArchaic: true }),
        ...(wordIsObsolete && { isObsolete: true }),
        componentId: 0, // populated after computeComponents runs in index.ts
        variants,
        ...(thesaurusTokens.length > 0 && { thesaurusWords: thesaurusTokens }),
        referenceCount: references.length,
        references: chunkArray(references, referenceBatchSize),
      }
    }
  });

  // --- Generated centralized list: word's own spelling → base word ID ---
  //
  // For each dictionary word, apply the same suffix/prefix lookup used during
  // token resolution (findInflectedWordId) to the word's OWN primary spelling.
  // If a base word is found that differs from the word itself, record it as
  // `derivedFromId`.  This creates graph edges for words whose definitions
  // alone don't resolve to any other entry (empty defs, typos, self-references).
  const lowered = phraseWordLookups.loweredWordToWordId;
  for (const wordId of wordIdList) {
    const exportData = wordIdToWordExport[wordId];
    if (!exportData) continue;

    const rawWord = wordIdToRawWord[wordId];
    // Use the primary (first) spelling for base-form detection.
    const primaryLowered = rawWord.spellings[0].toLowerCase();

    let baseId = findInflectedWordId(primaryLowered, lowered);

    // For hyphenated compound spellings (e.g. INCITO-MOTORY), also try
    // resolving each hyphen-delimited part individually.
    if (!baseId && primaryLowered.includes('-')) {
      baseId = resolveHyphenatedParts(rawWord.spellings[0], lowered);
    }

    if (baseId && baseId !== wordId) {
      exportData.derivedFromId = baseId;
    }
  }

  return {
    wordIdToWord,
    wordIdToWordExport,
    unresolvedThesaurusWords,
    loweredWordToWordId: phraseWordLookups.loweredWordToWordId,
  };
}
