/**
 * Builds the Landscapes items from per-word region assignments:
 * LANDSCAPE/INDEX, LAND#{region}/META and ranked LAND#{region}/W#{rank}.
 */

import {
  IndexContinent, LandscapeIndexItem, Link, PosGroup, RegionMetaItem, RegionNeighbor, RegionWordItem,
} from './appDataTypes';
import { landscapeIndexKeys, regionMetaKeys, regionWordKeys } from './appKeys';
import { CONTINENTS, FIXED_REGIONS } from './landscapeTaxonomy';

export interface LandscapeWord {
  id: string;
  spellings: string;
  tier: number;
  refCount: number;
  pos: PosGroup[];
  bygone: boolean;
  regions: string[];
}

export interface RegionDef {
  id: string;
  continent: string;
  realm?: string;
  label: string;
}

const HERO_COUNT = 8;
const NEIGHBOR_COUNT = 6;

function compareImportance(a: LandscapeWord, b: LandscapeWord): number {
  return a.tier - b.tier || b.refCount - a.refCount || a.spellings.localeCompare(b.spellings);
}

export function buildLandscape(words: LandscapeWord[], dynamicRegions: RegionDef[]) {
  const regionDefs = new Map<string, RegionDef>();
  for (const r of [...dynamicRegions, ...FIXED_REGIONS]) regionDefs.set(r.id, r);

  // Members per region, most important first.
  const members = new Map<string, LandscapeWord[]>();
  for (const word of words) {
    for (const regionId of word.regions) {
      if (!regionDefs.has(regionId)) throw new Error(`Word ${word.id} assigned to unknown region ${regionId}`);
      let list = members.get(regionId);
      if (!list) members.set(regionId, (list = []));
      list.push(word);
    }
  }
  members.forEach(list => list.sort(compareImportance));

  // Region overlap → neighbors (drives map adjacency in the app).
  const pairCounts = new Map<string, number>();
  for (const word of words) {
    const rs = word.regions;
    for (let i = 0; i < rs.length; i++) {
      for (let j = i + 1; j < rs.length; j++) {
        const key = rs[i] < rs[j] ? `${rs[i]}|${rs[j]}` : `${rs[j]}|${rs[i]}`;
        pairCounts.set(key, (pairCounts.get(key) ?? 0) + 1);
      }
    }
  }
  const neighbors = new Map<string, RegionNeighbor[]>();
  pairCounts.forEach((shared, key) => {
    const [a, b] = key.split('|');
    const union = members.get(a)!.length + members.get(b)!.length - shared;
    const w = Math.round((shared / union) * 1000) / 1000;
    if (w <= 0) return;
    for (const [from, to] of [[a, b], [b, a]]) {
      let list = neighbors.get(from);
      if (!list) neighbors.set(from, (list = []));
      list.push({ id: to, w });
    }
  });

  const metaItems: RegionMetaItem[] = [];
  const wordItems: RegionWordItem[] = [];

  for (const [regionId, list] of members) {
    const def = regionDefs.get(regionId)!;
    const hero: Link[] = list.slice(0, HERO_COUNT).map(w => ({ s: w.spellings, id: w.id }));
    const meta: RegionMetaItem = {
      ...regionMetaKeys(regionId),
      id: regionId,
      label: def.label,
      continent: def.continent,
      wordCount: list.length,
      hero,
      neighbors: (neighbors.get(regionId) ?? []).sort((x, y) => y.w - x.w).slice(0, NEIGHBOR_COUNT),
    };
    if (def.realm) meta.realm = def.realm;
    metaItems.push(meta);

    list.forEach((w, i) => {
      const item: RegionWordItem = { ...regionWordKeys(regionId, i + 1), id: w.id, s: w.spellings, tier: w.tier };
      if (w.pos.length) item.pos = w.pos;
      if (w.bygone) item.bygone = true;
      wordItems.push(item);
    });
  }

  // Index: continents in taxonomy order; regions by realm order then size.
  const continents: IndexContinent[] = CONTINENTS.map(c => {
    const realmOrder = new Map((c.realms ?? []).map((r, i) => [r.id, i]));
    const regions = metaItems
      .filter(m => m.continent === c.id)
      .sort((a, b) =>
        (realmOrder.get(a.realm ?? '') ?? 0) - (realmOrder.get(b.realm ?? '') ?? 0) || b.wordCount - a.wordCount)
      .map(m => ({ id: m.id, label: m.label, wordCount: m.wordCount, ...(m.realm && { realm: m.realm }) }));
    const usedRealms = new Set(regions.map(r => r.realm));
    const continent: IndexContinent = { id: c.id, label: c.label, regions };
    if (c.realms) continent.realms = c.realms.filter(r => usedRealms.has(r.id));
    return continent;
  }).filter(c => c.regions.length > 0);

  const index: LandscapeIndexItem = { ...landscapeIndexKeys(), totalWords: words.length, continents };

  return { index, metaItems, wordItems };
}
