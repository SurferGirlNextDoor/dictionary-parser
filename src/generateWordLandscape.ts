/**
 * Generates the full-dictionary "word landscape" — a set of browsable,
 * fetch-on-demand category files covering all 98,860 words, plus a
 * manifest.json index describing every category and its word count.
 *
 * Unlike the business-name theme landscape (landscapes/by-theme), this
 * covers every word (archaic, obsolete, and negative-sentiment included)
 * and treats subject/etymology as multi-label tags rather than a forced
 * single assignment. The only mutually-exclusive bucket is "obscure",
 * which catches every word not covered by any other category.
 */

import fs from 'fs';
import path from 'path';
import { WordOutputData } from './wordDataTypes';
import { isUnderTaggedTechnical } from './extractTechnicalWords';
import { isDirectFeelingWord } from './extractFeelingWords';
import {
  isAllArchaicOrRare, hasSameAsReference, hasInflectionOfReference, hasBareSynonymDefinition,
} from './extractArchaicWords';
import { isDialectOrColloquial } from './extractDialectWords';
import { findClosedCompoundSplit } from './extractClosedCompounds';

const outputDir = './output';
const landscapeDir = './landscapes/word-landscape';
const bySubjectDir = path.join(landscapeDir, 'by-subject');
const byEtymologyDir = path.join(landscapeDir, 'by-etymology');

// Minimum number of similarWords neighbors that must be direct feeling
// words before a word is inferred as feeling-adjacent. Prototyped against
// the real data: >=1 is too noisy, >=3 is clean but small, >=2 is the best
// balance (mostly clean, a handful of borderline inclusions).
const FEELING_PROPAGATION_THRESHOLD = 2;

// NFD-normalizing an accented character (e.g. "ç") splits it into a base
// letter + a combining diacritical mark (code points 0x0300-0x036F). Strip
// those marks by code point to avoid embedding literal combining characters
// in a regex, which render invisibly in most editors.
function stripDiacritics(s: string): string {
  return Array.from(s.normalize('NFD'))
    .filter(ch => {
      const code = ch.codePointAt(0)!;
      return code < 0x0300 || code > 0x036f;
    })
    .join('');
}

function slugify(label: string): string {
  return stripDiacritics(label.toLowerCase())
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function isMultiWordHeadword(word: WordOutputData): boolean {
  const primarySpelling = word.spellings.split(';')[0].trim();
  return /\s/.test(primarySpelling);
}

// Prefixes and combining forms are recorded as their own headwords in
// Webster's (e.g. "A-", "AB-", "ANGIO-"), and occasionally as bound
// suffixes ("-ABLE"). Any alternate spelling with a leading/trailing
// hyphen is a reliable, structural signal — no heuristics needed.
function isPrefixOrCombiningForm(word: WordOutputData): boolean {
  return word.spellings.split(';').some(s => {
    const trimmed = s.trim();
    return trimmed.startsWith('-') || trimmed.endsWith('-');
  });
}

// A hyphen with word characters on both sides (not a leading/trailing
// hyphen, which is a prefix/combining form handled above) — the same
// structural idea as isMultiWordHeadword, for compounds Webster's joins
// with a hyphen instead of a space (AFTER-DINNER, ABLE-BODIED).
function isHyphenatedCompound(word: WordOutputData): boolean {
  return word.spellings.split(';').some(s => {
    const trimmed = s.trim();
    return /[A-Za-z]-[A-Za-z]/.test(trimmed);
  });
}

function getDefinitionText(word: WordOutputData): string {
  return word.variants
    .flatMap(v => v.sections.filter(s => ['defn', 'numbered', 'lettered'].includes(s.type)))
    .map(s => s.text ?? '')
    .join(' ');
}

fs.mkdirSync(bySubjectDir, { recursive: true });
fs.mkdirSync(byEtymologyDir, { recursive: true });

const dataFiles = fs.readdirSync(outputDir)
  .filter(f => f.startsWith('wordDisplayData#'))
  .sort();
const idFiles = fs.readdirSync(outputDir)
  .filter(f => f.startsWith('spellingsToWordIds#'));

// --- Pass 0: build the full lowered-spelling set up front ---
//
// Closed-compound detection (findClosedCompoundSplit) needs to know
// whether ANY dictionary word matches each candidate half, including
// words in partitions not yet processed in Pass 1 — so this has to be
// complete before Pass 1 runs, not built incrementally alongside it.
console.log('Building full word set for compound-splitting...');
const loweredWordSet = new Set<string>();
for (const idFile of idFiles) {
  const spellingToId: Record<string, string> = JSON.parse(fs.readFileSync(path.join(outputDir, idFile), 'utf-8'));
  for (const spelling of Object.keys(spellingToId)) {
    loweredWordSet.add(spelling.toLowerCase());
  }
}

interface WordRecord {
  spellings: string;
  subjects: string[];
  etymLanguages: string[];
  hasFamily: boolean;
  multiWord: boolean;
  technical: boolean;
  affix: boolean;
  hyphenatedCompound: boolean;
  closedCompound: boolean;
  isDirectFeeling: boolean;
  archaicOrCrossReference: boolean;
  dialectOrColloquial: boolean;
  similarWords: [string, number][];
}

const bySubject = new Map<string, { label: string; words: string[] }>();
const byEtymology = new Map<string, { label: string; words: string[] }>();
const multiWordHeadwords: string[] = [];
const underTaggedTechnical: string[] = [];
const prefixesAndCombiningForms: string[] = [];
const hyphenatedCompounds: string[] = [];
const closedCompounds: { spelling: string; first: string; second: string }[] = [];
const archaicOrCrossReferenceWords: string[] = [];
const dialectOrColloquialWords: string[] = [];

// --- Pass 1: per-word facets (everything that doesn't need cross-word data) ---
//
// allRecords is the source of truth for totals/coverage — one entry per
// dictionary entry, guaranteed no drops. idToRecord is a secondary index
// used only to look up a similarWords neighbor's tags during propagation;
// a handful of homographs share an identical primary spelling and thus
// collide in spellingsToWordIds (many-to-one), so idToRecord may not have
// a slot for every entry — that only slightly softens propagation, it
// must never cause an entry to go missing from allRecords/totals.

const allRecords: WordRecord[] = [];
const idToRecord = new Map<string, WordRecord>();

let processed = 0;
for (const file of dataFiles) {
  const partition = file.replace('wordDisplayData#', '').replace('.json', '');
  const idFile = `spellingsToWordIds#${partition}.json`;
  const data: WordOutputData[] = JSON.parse(fs.readFileSync(path.join(outputDir, file), 'utf-8'));
  const spellingToId: Record<string, string> = JSON.parse(fs.readFileSync(path.join(outputDir, idFile), 'utf-8'));

  for (const word of data) {
    const subjects = word.subjects ?? [];
    const etymLanguages = word.allEtymLanguages ?? [];
    const hasFamily = !!word.baseWordId || (word.familyWordIds?.length ?? 0) > 0;
    const multiWord = isMultiWordHeadword(word);
    const technical = isUnderTaggedTechnical(word);
    const affix = isPrefixOrCombiningForm(word);
    const hyphenatedCompound = isHyphenatedCompound(word);
    const primarySpelling = word.spellings.split(';')[0].trim();
    // Skip words already resolved by the suffix/prefix engine — re-finding
    // them here would mislabel a derivation (e.g. BREEDING = breed + -ing)
    // as a two-word compound.
    const compoundSplit = hasFamily || /\s/.test(primarySpelling) || /-/.test(primarySpelling)
      ? undefined
      : findClosedCompoundSplit(primarySpelling, loweredWordSet, getDefinitionText(word));
    const closedCompound = compoundSplit !== undefined;
    const isDirectFeeling = isDirectFeelingWord(word);
    const archaicOrCrossReference = isAllArchaicOrRare(word)
      || (word.seeAlso?.length ?? 0) > 0
      || hasSameAsReference(word)
      || hasInflectionOfReference(word)
      || hasBareSynonymDefinition(word);
    const dialectOrColloquial = isDialectOrColloquial(word);

    for (const subject of subjects) {
      const slug = slugify(subject);
      if (!bySubject.has(slug)) bySubject.set(slug, { label: subject, words: [] });
      bySubject.get(slug)!.words.push(word.spellings);
    }

    for (const lang of etymLanguages) {
      const slug = slugify(lang);
      if (!byEtymology.has(slug)) byEtymology.set(slug, { label: lang, words: [] });
      byEtymology.get(slug)!.words.push(word.spellings);
    }

    if (multiWord) multiWordHeadwords.push(word.spellings);
    if (technical) underTaggedTechnical.push(word.spellings);
    if (affix) prefixesAndCombiningForms.push(word.spellings);
    if (hyphenatedCompound) hyphenatedCompounds.push(word.spellings);
    if (compoundSplit) closedCompounds.push({ spelling: word.spellings, first: compoundSplit.first, second: compoundSplit.second });
    if (archaicOrCrossReference) archaicOrCrossReferenceWords.push(word.spellings);
    if (dialectOrColloquial) dialectOrColloquialWords.push(word.spellings);

    const record: WordRecord = {
      spellings: word.spellings,
      subjects, etymLanguages, hasFamily, multiWord, technical, affix, hyphenatedCompound, closedCompound,
      isDirectFeeling, archaicOrCrossReference, dialectOrColloquial,
      similarWords: word.similarWords ?? [],
    };
    allRecords.push(record);

    const primary = word.spellings.split(';')[0].trim();
    const id = spellingToId[primary];
    if (id) idToRecord.set(id, record);
  }

  processed++;
  if (processed % 20 === 0) process.stdout.write(`  ${processed}/${dataFiles.length} files\r`);
}
console.log(`\nProcessed ${dataFiles.length} files, ${allRecords.length.toLocaleString()} words`);

// --- Pass 2: propagate "feeling word" through similarWords neighbors ---

const feelingWordsDirect: string[] = [];
const feelingWordsInferred: { spelling: string; votes: number }[] = [];

for (const record of allRecords) {
  if (record.isDirectFeeling) {
    feelingWordsDirect.push(record.spellings);
    continue;
  }
  if (record.similarWords.length === 0) continue;

  let votes = 0;
  for (const [neighborId] of record.similarWords) {
    const neighbor = idToRecord.get(neighborId);
    if (neighbor?.isDirectFeeling) votes++;
  }
  if (votes >= FEELING_PROPAGATION_THRESHOLD) {
    feelingWordsInferred.push({ spelling: record.spellings, votes });
  }
}

const inferredFeelingSpellings = new Set(feelingWordsInferred.map(f => f.spelling));

// --- Pass 3: final coverage + obscure bucket ---

const obscure: string[] = [];
let totalWords = 0;
let coveredWords = 0;

for (const record of allRecords) {
  totalWords++;
  const isFeeling = record.isDirectFeeling || inferredFeelingSpellings.has(record.spellings);
  const covered = record.subjects.length > 0 || record.etymLanguages.length > 0 || record.hasFamily
    || record.multiWord || record.technical || record.affix || record.hyphenatedCompound || record.closedCompound
    || isFeeling || record.archaicOrCrossReference || record.dialectOrColloquial;
  if (covered) {
    coveredWords++;
  } else {
    obscure.push(record.spellings);
  }
}

// --- Write per-category files ---

interface ManifestEntry {
  id: string;
  type: 'subject' | 'etymology' | 'multi-word-headword' | 'under-tagged-technical'
    | 'prefix-or-combining-form' | 'hyphenated-compound' | 'closed-compound' | 'feeling-word' | 'feeling-word-inferred'
    | 'archaic-or-cross-reference' | 'dialect-or-colloquial' | 'obscure';
  label: string;
  wordCount: number;
  file: string;
}

const manifestEntries: ManifestEntry[] = [];

for (const [slug, { label, words }] of Array.from(bySubject.entries()).sort()) {
  words.sort();
  const relPath = `by-subject/${slug}.json`;
  fs.writeFileSync(path.join(landscapeDir, relPath), JSON.stringify(words, null, 2));
  manifestEntries.push({ id: `subject-${slug}`, type: 'subject', label, wordCount: words.length, file: relPath });
}

for (const [slug, { label, words }] of Array.from(byEtymology.entries()).sort()) {
  words.sort();
  const relPath = `by-etymology/${slug}.json`;
  fs.writeFileSync(path.join(landscapeDir, relPath), JSON.stringify(words, null, 2));
  manifestEntries.push({ id: `etymology-${slug}`, type: 'etymology', label, wordCount: words.length, file: relPath });
}

multiWordHeadwords.sort();
fs.writeFileSync(path.join(landscapeDir, 'multi-word-headwords.json'), JSON.stringify(multiWordHeadwords, null, 2));
manifestEntries.push({
  id: 'multi-word-headwords', type: 'multi-word-headword', label: 'Multi-word Headwords',
  wordCount: multiWordHeadwords.length, file: 'multi-word-headwords.json',
});

underTaggedTechnical.sort();
fs.writeFileSync(path.join(landscapeDir, 'under-tagged-technical.json'), JSON.stringify(underTaggedTechnical, null, 2));
manifestEntries.push({
  id: 'under-tagged-technical', type: 'under-tagged-technical', label: 'Under-tagged Technical Words',
  wordCount: underTaggedTechnical.length, file: 'under-tagged-technical.json',
});

prefixesAndCombiningForms.sort();
fs.writeFileSync(path.join(landscapeDir, 'prefixes-and-combining-forms.json'), JSON.stringify(prefixesAndCombiningForms, null, 2));
manifestEntries.push({
  id: 'prefixes-and-combining-forms', type: 'prefix-or-combining-form', label: 'Prefixes & Combining Forms',
  wordCount: prefixesAndCombiningForms.length, file: 'prefixes-and-combining-forms.json',
});

feelingWordsDirect.sort();
fs.writeFileSync(path.join(landscapeDir, 'feeling-words.json'), JSON.stringify(feelingWordsDirect, null, 2));
manifestEntries.push({
  id: 'feeling-words', type: 'feeling-word', label: 'Feeling Words',
  wordCount: feelingWordsDirect.length, file: 'feeling-words.json',
});

// Inferred feeling words carry a confidence marker (neighbor vote count),
// so unlike every other category this file is an array of objects rather
// than plain spelling strings.
feelingWordsInferred.sort((a, b) => a.spelling.localeCompare(b.spelling));
fs.writeFileSync(path.join(landscapeDir, 'feeling-words-inferred.json'), JSON.stringify(feelingWordsInferred, null, 2));
manifestEntries.push({
  id: 'feeling-words-inferred', type: 'feeling-word-inferred', label: 'Feeling Words (inferred)',
  wordCount: feelingWordsInferred.length, file: 'feeling-words-inferred.json',
});

hyphenatedCompounds.sort();
fs.writeFileSync(path.join(landscapeDir, 'hyphenated-compounds.json'), JSON.stringify(hyphenatedCompounds, null, 2));
manifestEntries.push({
  id: 'hyphenated-compounds', type: 'hyphenated-compound', label: 'Hyphenated Compounds',
  wordCount: hyphenatedCompounds.length, file: 'hyphenated-compounds.json',
});

// Closed compounds carry the resolved split (first/second half) so the
// client can show/verify why the word was included — unlike the plain
// spelling arrays used everywhere else, since this is the riskiest,
// least-certain classifier in the landscape.
closedCompounds.sort((a, b) => a.spelling.localeCompare(b.spelling));
fs.writeFileSync(path.join(landscapeDir, 'closed-compounds.json'), JSON.stringify(closedCompounds, null, 2));
manifestEntries.push({
  id: 'closed-compounds', type: 'closed-compound', label: 'Closed Compounds',
  wordCount: closedCompounds.length, file: 'closed-compounds.json',
});

archaicOrCrossReferenceWords.sort();
fs.writeFileSync(path.join(landscapeDir, 'archaic-or-cross-reference.json'), JSON.stringify(archaicOrCrossReferenceWords, null, 2));
manifestEntries.push({
  id: 'archaic-or-cross-reference', type: 'archaic-or-cross-reference', label: 'Archaic, Rare & Cross-Reference Words',
  wordCount: archaicOrCrossReferenceWords.length, file: 'archaic-or-cross-reference.json',
});

dialectOrColloquialWords.sort();
fs.writeFileSync(path.join(landscapeDir, 'dialect-or-colloquial.json'), JSON.stringify(dialectOrColloquialWords, null, 2));
manifestEntries.push({
  id: 'dialect-or-colloquial', type: 'dialect-or-colloquial', label: 'Dialect, Regional & Colloquial Words',
  wordCount: dialectOrColloquialWords.length, file: 'dialect-or-colloquial.json',
});

obscure.sort();
fs.writeFileSync(path.join(landscapeDir, 'obscure.json'), JSON.stringify(obscure, null, 2));
manifestEntries.push({
  id: 'obscure', type: 'obscure', label: 'Obscure (uncategorized)',
  wordCount: obscure.length, file: 'obscure.json',
});

// --- Write manifest ---

const manifest = {
  totalWords,
  coveredWords,
  obscureWords: obscure.length,
  coveragePercent: Math.round((coveredWords / totalWords) * 1000) / 10,
  categories: manifestEntries,
};
fs.writeFileSync(path.join(landscapeDir, 'manifest.json'), JSON.stringify(manifest, null, 2));

// --- Summary ---

console.log(`\nTotal words:      ${totalWords.toLocaleString()}`);
console.log(`Covered words:    ${coveredWords.toLocaleString()} (${manifest.coveragePercent}%)`);
console.log(`Obscure words:    ${obscure.length.toLocaleString()}`);
console.log(`Subjects:         ${bySubject.size} categories`);
console.log(`Etymology langs:  ${byEtymology.size} categories`);
console.log(`Multi-word:       ${multiWordHeadwords.length.toLocaleString()} words`);
console.log(`Under-tagged tech:${underTaggedTechnical.length.toLocaleString()} words`);
console.log(`Prefixes/combining forms: ${prefixesAndCombiningForms.length.toLocaleString()} words`);
console.log(`Feeling words (direct):   ${feelingWordsDirect.length.toLocaleString()} words`);
console.log(`Feeling words (inferred): ${feelingWordsInferred.length.toLocaleString()} words`);
console.log(`Hyphenated compounds:     ${hyphenatedCompounds.length.toLocaleString()} words`);
console.log(`Closed compounds:         ${closedCompounds.length.toLocaleString()} words`);
console.log(`Archaic/cross-reference:  ${archaicOrCrossReferenceWords.length.toLocaleString()} words`);
console.log(`Dialect/colloquial:       ${dialectOrColloquialWords.length.toLocaleString()} words`);
