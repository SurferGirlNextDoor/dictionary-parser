/**
 * App export: writes `output/app/` — the exact WordsTable items the
 * app-template importer streams into DynamoDB, plus `dataset.json`.
 *
 *   output/app/dataset.json            DatasetItem + shard file list (write this item LAST)
 *   output/app/items/words-NNN.jsonl   WORD#{id} / WORD
 *   output/app/items/refs-NNN.jsonl    WORD#{id} / REFS#{nnn}   (reference batching lives here now)
 *   output/app/items/spell-NNN.jsonl   SPELL#{AB} / #{REST}#{id}
 *   output/app/items/land-NNN.jsonl    LANDSCAPE / INDEX, LAND#{region} / META, LAND#{region} / W#{rank}
 *
 * Shards stay under ~25 MB so they can live in a git repository.
 *
 * With `letters` (e.g. "FG") the export is a self-consistent subset for test
 * stages: only words whose app id starts with one of those letters, written to
 * `output/app-{letters}/`. Links to words outside the subset lose their id
 * (definition text becomes plain, thesaurus/see-also keep the spelling), and
 * pointer lists (references, family, similar, base) drop them, so nothing in
 * the subset points at a word that isn't loaded. Landscape regions, ranks,
 * hero words and counts are built from the subset alone.
 */

import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

import { hasBareSynonymDefinition, hasInflectionOfReference, hasSameAsReference } from '../extractArchaicWords';
import { findClosedCompoundSplit } from '../extractClosedCompounds';
import { isDirectFeelingWord } from '../extractFeelingWords';
import { isUnderTaggedTechnical } from '../extractTechnicalWords';
import { WordDataRaw, WordExportData, WordToken } from '../wordDataTypes';
import {
  DatasetItem, Feeling, Link, PosGroup, RefsItem, ScoredLink, SpellItem, UsageLabel, WordItem,
} from './appDataTypes';
import { datasetKeys, generateAppWordId, refsKeys, spellKeys, wordKeys } from './appKeys';
import { buildLandscape, LandscapeWord, RegionDef } from './buildLandscape';
import { formatVariant, LinkContext } from './formatSections';
import { ORIGIN_REALMS, POS_GROUPS, SUBJECT_REALMS } from './landscapeTaxonomy';
import { BYGONE_LABELS } from './usageLabels';
import { voiceForCite } from './voices';

export const APP_SCHEMA_VERSION = 2;

const SHARD_MAX_BYTES = 25 * 1024 * 1024;
/** DynamoDB's limit is 400 KB; leave headroom for attribute-name overhead. */
const MAX_ITEM_BYTES = 350 * 1024;
const REFS_BATCH_SIZE = 500;
const FEELING_PROPAGATION_THRESHOLD = 2;

export interface AppExportInput {
  outputDir: string;
  wordIdList: string[];
  wordIdToRawWord: Record<string, WordDataRaw>;
  wordIdToWordExport: Record<string, WordExportData>;
  loweredWordToWordId: Map<string, string>;
  /** Extra thesaurus resolutions (lowered text → parser UUID) from resolveThesaurusWords. */
  thesaurusFallback: Map<string, string>;
  /** Export only words whose app id starts with one of these letters (e.g. "FG"). Omit for the full dictionary. */
  letters?: string;
}

/** Output folder name for an export: `app` for the full dictionary, `app-fg` for letters "FG". */
export function appExportDirName(letters?: string): string {
  return letters ? `app-${letters.toLowerCase()}` : 'app';
}

// ─── Sharded JSONL writer ────────────────────────────────────────────────────

class ShardedWriter {
  files: string[] = [];
  count = 0;
  maxItemBytes = 0;
  maxItemKey = '';
  private fd: number | undefined;
  private bytes = 0;

  constructor(private dir: string, private prefix: string, private hash: crypto.Hash) {}

  write(item: { pk: string; sk: string }) {
    const line = JSON.stringify(item) + '\n';
    const size = Buffer.byteLength(line);
    if (size > MAX_ITEM_BYTES) throw new Error(`Item ${item.pk} ${item.sk} is ${size} bytes (max ${MAX_ITEM_BYTES})`);
    if (size > this.maxItemBytes) {
      this.maxItemBytes = size;
      this.maxItemKey = `${item.pk} ${item.sk}`;
    }
    if (this.fd === undefined || this.bytes + size > SHARD_MAX_BYTES) this.rotate();
    fs.writeSync(this.fd!, line);
    this.hash.update(line);
    this.bytes += size;
    this.count++;
  }

  close() {
    if (this.fd !== undefined) fs.closeSync(this.fd);
    this.fd = undefined;
  }

  private rotate() {
    this.close();
    const name = `${this.prefix}-${String(this.files.length).padStart(3, '0')}.jsonl`;
    this.files.push(`items/${name}`);
    this.fd = fs.openSync(path.join(this.dir, name), 'w');
    this.bytes = 0;
  }
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function slugify(label: string): string {
  return label
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function definitionText(word: WordExportData): string {
  return word.variants
    .flatMap(v => v.sections.filter(s => ['defn', 'numbered', 'lettered'].includes(s.type)))
    .map(s => s.text)
    .join(' ');
}

function uniqueLinks(links: Link[]): Link[] {
  const seen = new Set<string>();
  return links.filter(l => {
    const key = l.id ?? `text:${l.s.toLowerCase()}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

// ─── Export ──────────────────────────────────────────────────────────────────

export function exportAppData(input: AppExportInput) {
  const { outputDir, wordIdList, wordIdToRawWord, wordIdToWordExport, loweredWordToWordId, thesaurusFallback } = input;
  const letters = input.letters?.toUpperCase();
  if (letters !== undefined && !/^[A-Z]+$/.test(letters)) throw new Error(`Invalid app export letters "${input.letters}"`);
  const appDir = path.join(outputDir, appExportDirName(letters));
  const itemsDir = path.join(appDir, 'items');
  fs.rmSync(appDir, { recursive: true, force: true });
  fs.mkdirSync(itemsDir, { recursive: true });

  // --- IDs: parser UUID → app word id (must be unique) ---
  const uuidToAppId = new Map<string, string>();
  const spellingsToAppId = new Map<string, string>();
  const appIdToUuid = new Map<string, string>();
  for (const uuid of wordIdList) {
    const raw = wordIdToRawWord[uuid];
    const appId = generateAppWordId(raw.spellingsString);
    const clash = appIdToUuid.get(appId);
    if (clash) {
      throw new Error(`App word id collision: ${appId} for "${raw.spellingsString}" and "${wordIdToRawWord[clash].spellingsString}"`);
    }
    appIdToUuid.set(appId, uuid);
    uuidToAppId.set(uuid, appId);
    spellingsToAppId.set(raw.spellingsString, appId);
  }
  /** Whether an app id is part of this export (always, for the full dictionary). */
  const included = (appId: string | undefined): appId is string =>
    appId !== undefined && (letters === undefined || letters.includes(appId[0]));
  const toAppId = (uuid: string) => {
    const id = uuidToAppId.get(uuid);
    return included(id) ? id : undefined;
  };
  const exportedIds = letters === undefined ? wordIdList : wordIdList.filter(uuid => included(uuidToAppId.get(uuid)));

  const linkTo = (uuid: string | undefined): Link | undefined => {
    if (!uuid) return undefined;
    const id = toAppId(uuid);
    return id ? { s: wordIdToRawWord[uuid].spellingsString, id } : undefined;
  };
  const tokenLinks = (tokens: WordToken[] | undefined, selfId: string): Link[] =>
    uniqueLinks((tokens ?? []).map(t => {
      const uuid = t.id ?? thesaurusFallback.get(t.text.toLowerCase());
      const id = uuid ? toAppId(uuid) : undefined;
      return id && id !== selfId ? { s: t.text, id } : { s: t.text };
    }));

  // --- Pass 1: cheap per-word facts (needed before feelings can propagate) ---
  console.log('  App export: classifying words...');
  const loweredWordSet = new Set<string>();
  for (const uuid of wordIdList) wordIdToRawWord[uuid].spellings.forEach(s => loweredWordSet.add(s.toLowerCase()));

  const directFeeling = new Set<string>();
  for (const uuid of wordIdList) {
    if (isDirectFeelingWord(wordIdToWordExport[uuid])) directFeeling.add(uuid);
  }
  const feelingOf = (uuid: string): Feeling | undefined => {
    if (directFeeling.has(uuid)) return 'direct';
    const votes = (wordIdToWordExport[uuid].similarWords ?? []).filter(([n]) => directFeeling.has(n)).length;
    return votes >= FEELING_PROPAGATION_THRESHOLD ? 'inferred' : undefined;
  };

  const dynamicRegions = new Map<string, RegionDef>();
  const addDynamicRegion = (prefix: 'subject' | 'origin', label: string): string => {
    const id = `${prefix}-${slugify(label)}`;
    if (!dynamicRegions.has(id)) {
      const realm = (prefix === 'subject' ? SUBJECT_REALMS : ORIGIN_REALMS)[label] ?? (prefix === 'subject' ? 'misc' : 'far');
      dynamicRegions.set(id, { id, label, realm, continent: prefix === 'subject' ? 'knowledge' : 'origins' });
    }
    return id;
  };

  const hash = crypto.createHash('sha256');
  const words = new ShardedWriter(itemsDir, 'words', hash);
  const refs = new ShardedWriter(itemsDir, 'refs', hash);
  const spell = new ShardedWriter(itemsDir, 'spell', hash);

  const landscapeWords: LandscapeWord[] = [];
  const sectionTypeCounts: Record<string, number> = {};
  const usageCounts: Record<string, number> = {};
  let linkedTokens = 0;

  // --- Pass 2: format, link, classify and write each word ---
  console.log(`  App export: formatting and writing ${exportedIds.length.toLocaleString()} words...`);
  for (const uuid of exportedIds) {
    const raw = wordIdToRawWord[uuid];
    const word = wordIdToWordExport[uuid];
    const id = uuidToAppId.get(uuid)!;
    const ctx: LinkContext = { loweredWordToWordId, toAppId, selfAppId: id };

    const formatted = word.variants.map(v => formatVariant(v, ctx));
    const variants = formatted.map(f => f.variant);
    const senseLabels = formatted.flatMap(f => f.senseLabels);

    const usage = new Set<UsageLabel>();
    formatted.forEach(f => {
      f.variant.usage?.forEach(l => usage.add(l));
      f.senseLabels.forEach(ls => ls.forEach(l => usage.add(l)));
    });
    const bygone = senseLabels.length > 0 && senseLabels.every(ls => ls.some(l => BYGONE_LABELS.has(l)));

    for (const v of variants) {
      for (const s of v.sections) {
        sectionTypeCounts[s.type] = (sectionTypeCounts[s.type] ?? 0) + 1;
        linkedTokens += s.t.filter(seg => typeof seg !== 'string').length;
      }
    }
    usage.forEach(l => (usageCounts[l] = (usageCounts[l] ?? 0) + 1));

    // References: most important referencing words first, then batched.
    const refLinks: (Link & { tier: number; refCount: number })[] = word.references.flat().flatMap(spellings => {
      const refId = spellingsToAppId.get(spellings);
      if (!included(refId)) return [];
      const refWord = wordIdToWordExport[appIdToUuid.get(refId)!];
      return [{ s: spellings, id: refId, tier: refWord.frequencyTier ?? 5, refCount: refWord.referenceCount }];
    });
    refLinks.sort((a, b) => a.tier - b.tier || b.refCount - a.refCount || a.s.localeCompare(b.s));
    const refBatches = Math.ceil(refLinks.length / REFS_BATCH_SIZE);
    for (let b = 0; b < refBatches; b++) {
      const item: RefsItem = {
        ...refsKeys(id, b + 1),
        batch: b + 1,
        words: refLinks.slice(b * REFS_BATCH_SIZE, (b + 1) * REFS_BATCH_SIZE).map(({ s, id: refId }) => ({ s, id: refId })),
      };
      refs.write(item);
    }

    // Landscape regions.
    const posGroups = Array.from(new Set((word.allPartsOfSpeech ?? []).map(p => POS_GROUPS[p]).filter(Boolean))) as PosGroup[];
    const primary = raw.spellings[0];
    const hasFamily = !!word.baseWordId || (word.familyWordIds?.length ?? 0) > 0;
    const feeling = feelingOf(uuid);
    const regions: string[] = [];
    (word.subjects ?? []).forEach(s => regions.push(addDynamicRegion('subject', s)));
    (word.allEtymLanguages ?? []).forEach(l => regions.push(addDynamicRegion('origin', l)));
    if (isUnderTaggedTechnical(word)) regions.push('subject-untagged-technical');
    if (feeling === 'direct') regions.push('feeling-direct');
    if (feeling === 'inferred') regions.push('feeling-kindred');
    if (bygone) {
      const obsolete = senseLabels.some(ls => ls.includes('obsolete') || ls.includes('archaic'));
      regions.push(obsolete ? 'usage-obsolete' : 'usage-rare');
    }
    if (usage.has('regional')) regions.push('usage-regional');
    if (usage.has('colloquial') || usage.has('slang')) regions.push('usage-colloquial');
    if (usage.has('recent')) regions.push('usage-recent');
    if (/\s/.test(primary)) regions.push('form-phrase');
    if (raw.spellings.some(s => /[A-Za-z]-[A-Za-z]/.test(s))) regions.push('form-hyphenated');
    if (!hasFamily && !/[\s-]/.test(primary) && findClosedCompoundSplit(primary, loweredWordSet, definitionText(word))) {
      regions.push('form-compound');
    }
    if (raw.spellings.some(s => s.startsWith('-') || s.endsWith('-'))) regions.push('form-affix');
    if (hasSameAsReference(word) || hasInflectionOfReference(word) || hasBareSynonymDefinition(word)) {
      regions.push('form-pointer');
    }
    if (hasFamily) regions.push('form-family');
    for (const v of variants) {
      for (const s of v.sections) {
        const voice = s.type === 'quote' && s.cite ? voiceForCite(s.cite) : undefined;
        if (voice) {
          if (!dynamicRegions.has(voice.id)) {
            dynamicRegions.set(voice.id, { id: voice.id, label: voice.label, realm: voice.realm, continent: 'voices' });
          }
          regions.push(voice.id);
        }
      }
    }
    if (regions.length === 0) {
      const tier = word.frequencyTier ?? 5;
      regions.push(tier <= 3 ? 'uncharted-shallows' : tier === 4 ? 'uncharted-open' : 'uncharted-deep');
    }
    posGroups.forEach(g => regions.push(`pos-${g}`));
    const uniqueRegions = Array.from(new Set(regions));

    const item: WordItem = {
      ...wordKeys(id),
      id,
      spellings: raw.spellingsString,
      variants,
      tier: word.frequencyTier ?? 5,
      complexity: word.complexityScore ?? 0,
      difficulty: word.definitionDifficulty ?? 0,
      syllables: word.syllableCount ?? 0,
      refCount: refLinks.length,
      refBatches,
      regions: uniqueRegions,
    };
    if (word.allPartsOfSpeech?.length) item.pos = word.allPartsOfSpeech;
    if (word.allEtymLanguages?.length) item.origins = word.allEtymLanguages;
    if (word.subjects?.length) item.subjects = word.subjects;
    if (usage.size) item.usage = Array.from(usage);
    if (bygone) item.bygone = true;
    if (feeling) item.feeling = feeling;
    const thesaurus = tokenLinks(word.thesaurusWords, id);
    if (thesaurus.length) item.thesaurus = thesaurus;
    const seeAlso = tokenLinks(word.seeAlso, id);
    if (seeAlso.length) item.seeAlso = seeAlso;
    const antonyms = tokenLinks(word.antonyms, id);
    if (antonyms.length) item.antonyms = antonyms;
    const base = linkTo(word.baseWordId);
    if (base && base.id !== id) item.base = base;
    const family = uniqueLinks((word.familyWordIds ?? []).map(linkTo).filter((l): l is Link => !!l));
    if (family.length) item.family = family;
    const similar = (word.similarWords ?? []).flatMap(([simUuid, score]): ScoredLink[] => {
      const link = linkTo(simUuid);
      return link?.id ? [{ s: link.s, id: link.id, score }] : [];
    });
    if (similar.length) item.similar = similar;
    words.write(item);

    // Spell index (plus a ligature-free form so "AEGIS" finds ÆGIS).
    const spellSeen = new Set<string>();
    for (const spelling of raw.spellings) {
      const forms = [spelling, spelling.replace(/Æ/g, 'AE').replace(/Œ/g, 'OE')];
      for (const form of forms) {
        if (form.replace(/[^A-Za-z]/g, '').length < 2) continue;
        const keys = spellKeys(form, id);
        const key = `${keys.pk}${keys.sk}`;
        if (spellSeen.has(key)) continue;
        spellSeen.add(key);
        const spellItem: SpellItem = { ...keys, id, spellings: raw.spellingsString };
        spell.write(spellItem);
      }
    }

    landscapeWords.push({
      id, spellings: raw.spellingsString, tier: item.tier, refCount: item.refCount, pos: posGroups, bygone,
      regions: uniqueRegions,
    });
  }
  words.close();
  refs.close();
  spell.close();

  // --- Landscape items ---
  console.log('  App export: building landscape...');
  const land = new ShardedWriter(itemsDir, 'land', hash);
  const { index, metaItems, wordItems } = buildLandscape(landscapeWords, Array.from(dynamicRegions.values()));
  land.write(index);
  metaItems.forEach(m => land.write(m));
  wordItems.forEach(w => land.write(w));
  land.close();

  // --- Dataset manifest (the importer writes this item LAST) ---
  const writers = { words, refs, spell, land };
  const itemCounts = Object.fromEntries(Object.entries(writers).map(([k, w]) => [k, w.count]));
  const dataset: DatasetItem = {
    ...datasetKeys(),
    version: hash.digest('hex').slice(0, 16),
    schemaVersion: APP_SCHEMA_VERSION,
    wordCount: exportedIds.length,
    itemCounts,
  };
  const files = Object.values(writers).flatMap(w => w.files);
  fs.writeFileSync(
    path.join(appDir, 'dataset.json'),
    JSON.stringify({ dataset, files, ...(letters && { letters }) }, null, 2),
  );

  const regionSizes = metaItems.map(m => [m.id, m.wordCount] as [string, number]).sort((a, b) => b[1] - a[1]);
  const report = {
    dataset,
    largestItems: Object.fromEntries(Object.entries(writers).map(([k, w]) => [k, { bytes: w.maxItemBytes, key: w.maxItemKey }])),
    sectionTypeCounts,
    usageCounts,
    linkedTokens,
    regionCount: metaItems.length,
    regionSizes,
  };
  fs.writeFileSync(path.join(appDir, 'report.json'), JSON.stringify(report, null, 2));

  console.log(`  App export (${appExportDirName(letters)}): ${dataset.wordCount.toLocaleString()} words, version ${dataset.version}`);
  Object.entries(itemCounts).forEach(([k, n]) => console.log(`    ${k}: ${n.toLocaleString()} items`));
  console.log(`    ${metaItems.length} landscape regions; ${linkedTokens.toLocaleString()} linked tokens`);
  return report;
}
