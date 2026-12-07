import fs from 'fs';
import path from 'path';

const byPosDir = './partsOfSpeech/by-part-of-speech';
const themeDir = './partsOfSpeech/by-theme';
const outputDir = './output';

// Load all positive/neutral words into a Set for fast lookup
const relevantWords = new Set<string>();
const posFiles = [
  'nouns-positive.json', 'nouns-neutral.json',
  'verbs-positive.json', 'verbs-neutral.json',
  'adjectives-positive.json', 'adjectives-neutral.json',
  'adverbs-positive.json', 'adverbs-neutral.json',
];
for (const file of posFiles) {
  const words: string[] = JSON.parse(fs.readFileSync(path.join(byPosDir, file), 'utf-8'));
  words.forEach(w => relevantWords.add(w));
}
console.log(`Loaded ${relevantWords.size} relevant words`);

// Themes for business naming: keywords matched against primary definition text
const themes: Record<string, string[]> = {
  'nature-mountains': [
    'mountain', 'peak', 'summit', 'ridge', 'highland', 'cliff', 'plateau',
    'alpine', 'elevation', 'hillside', 'mount', 'pinnacle', 'ascent', 'crest',
  ],
  'nature-water-ocean': [
    'ocean', 'sea', 'river', 'lake', 'stream', 'wave', 'tide', 'harbor',
    'bay', 'current', 'cascade', 'waterfall', 'brook', 'aquatic', 'maritime',
    'nautical', 'tidal', 'shore', 'coast', 'inlet', 'estuary',
  ],
  'nature-forest-plants': [
    'forest', 'woodland', 'grove', 'tree', 'leaf', 'branch', 'root', 'bark',
    'blossom', 'bloom', 'flower', 'seed', 'botanical', 'vine', 'herb',
    'foliage', 'verdant', 'thicket',
  ],
  'nature-sky-stars': [
    'sky', 'star', 'stellar', 'solar', 'lunar', 'moon', 'sun', 'aurora',
    'horizon', 'zenith', 'celestial', 'cosmic', 'dawn', 'dusk', 'twilight',
    'atmosphere', 'constellation',
  ],
  'nature-earth-minerals': [
    'stone', 'rock', 'crystal', 'mineral', 'gem', 'gemstone', 'granite',
    'quartz', 'marble', 'ore', 'clay', 'slate', 'onyx', 'basalt',
    'volcanic', 'geological', 'crystalline',
  ],
  'animals-birds': [
    'bird', 'eagle', 'hawk', 'falcon', 'crane', 'heron', 'osprey', 'raven',
    'robin', 'sparrow', 'plumage', 'feather', 'wing', 'nest', 'avian',
    'migratory', 'raptor',
  ],
  'animals-land': [
    'lion', 'tiger', 'bear', 'wolf', 'deer', 'elk', 'stallion', 'horse',
    'fox', 'lynx', 'panther', 'leopard', 'bison', 'stag', 'beast',
    'mammal', 'canine', 'feline', 'equine',
  ],
  'strength-power': [
    'strength', 'strong', 'power', 'force', 'might', 'robust', 'solid',
    'firm', 'endure', 'durable', 'foundation', 'pillar', 'backbone',
    'resilient', 'tenacious', 'steadfast', 'stalwart', 'indomitable',
    'giant', 'colossal', 'titan', 'herculean', 'massive',
  ],
  'speed-motion': [
    'swift', 'rapid', 'fast', 'speed', 'agile', 'fleet', 'nimble', 'quick',
    'momentum', 'velocity', 'dynamic', 'brisk', 'sprint', 'dash', 'surge',
    'propel', 'accelerate',
  ],
  'light-clarity': [
    'light', 'bright', 'radiant', 'beacon', 'luminous', 'brilliant',
    'torch', 'lantern', 'illuminate', 'glow', 'shine', 'gleam', 'glimmer',
    'luminescence', 'clarity', 'transparent', 'luminance',
  ],
  'innovation-technology': [
    'technology', 'innovation', 'innovate', 'digital', 'engineer',
    'engineering', 'circuit', 'electronic', 'machine', 'mechanism',
    'algorithm', 'compute', 'device', 'system', 'instrument', 'apparatus',
  ],
  'creation-craft': [
    'craft', 'artisan', 'forge', 'fabricate', 'construct', 'workshop',
    'studio', 'blueprint', 'design', 'manufacture', 'masonry', 'carpenter',
    'artistry', 'handiwork', 'workmanship', 'skilled',
  ],
  'growth-prosperity': [
    'grow', 'growth', 'prosper', 'flourish', 'thrive', 'harvest', 'bloom',
    'abundance', 'fertile', 'fruitful', 'bounty', 'cultivate', 'expand',
    'ascend', 'advance', 'progress',
  ],
  'wisdom-knowledge': [
    'wisdom', 'knowledge', 'insight', 'intelligence', 'intellect', 'scholar',
    'sage', 'expertise', 'understanding', 'enlighten', 'learned', 'erudite',
    'acumen', 'discernment', 'perception',
  ],
  'trust-integrity': [
    'trust', 'honest', 'integrity', 'genuine', 'authentic', 'faithful',
    'sincere', 'loyal', 'honor', 'reliable', 'steadfast', 'truthful',
    'upright', 'principled', 'veracity',
  ],
  'leadership-direction': [
    'lead', 'leader', 'guide', 'pioneer', 'vanguard', 'compass', 'helm',
    'command', 'direct', 'captain', 'steer', 'navigate', 'champion',
    'visionary', 'trailblaze',
  ],
  'connection-community': [
    'connect', 'connection', 'bridge', 'network', 'community', 'partnership',
    'together', 'unite', 'join', 'bond', 'alliance', 'coalition', 'collaborate',
    'synergy', 'fellowship',
  ],
  'art-creativity': [
    'art', 'artistic', 'creative', 'creativity', 'beauty', 'aesthetic',
    'inspire', 'imagination', 'sculpture', 'painting', 'poetry', 'narrative',
    'expressive', 'canvas', 'palette',
  ],
  'health-vitality': [
    'health', 'wellness', 'vitality', 'energy', 'vigor', 'balance', 'harmony',
    'pure', 'clean', 'fresh', 'organic', 'natural', 'restore', 'renew', 'vital',
    'wholesome', 'healing',
  ],
  'exploration-discovery': [
    'explore', 'discover', 'discovery', 'venture', 'expedition', 'frontier',
    'adventure', 'survey', 'navigate', 'voyage', 'traverse', 'journey', 'trek',
  ],
  'fire-energy': [
    'fire', 'flame', 'blaze', 'spark', 'ember', 'ignite', 'kindle',
    'inferno', 'furnace', 'torch', 'flare', 'ardor', 'incandescent',
    'combustion', 'pyro',
  ],
  'colors-hues': [
    'gold', 'silver', 'azure', 'crimson', 'indigo', 'amber', 'scarlet',
    'ivory', 'violet', 'emerald', 'sapphire', 'ruby', 'pearl', 'ebony',
    'tawny', 'vermilion', 'cerulean', 'cobalt',
  ],
  'metals-materials': [
    'steel', 'iron', 'copper', 'bronze', 'alloy', 'titanium', 'chrome',
    'platinum', 'mercury', 'aluminum', 'nickel', 'cobalt', 'tungsten',
    'forged', 'metallic', 'tempered',
  ],
  'courage-valor': [
    'brave', 'courage', 'valor', 'bold', 'daring', 'gallant', 'heroic',
    'valiant', 'fearless', 'intrepid', 'audacious', 'dauntless', 'resolute',
    'pluck', 'fortitude', 'tenacity',
  ],
  'prestige-excellence': [
    'elite', 'prime', 'premier', 'royal', 'crown', 'grand', 'supreme',
    'superior', 'excellent', 'noble', 'imperial', 'sovereign', 'regal',
    'majestic', 'magnificent', 'finest', 'pinnacle', 'apex',
  ],
  'heritage-legacy': [
    'heritage', 'legacy', 'tradition', 'classic', 'historical', 'ancient',
    'century', 'ancestral', 'lineage', 'enduring', 'timeless', 'storied',
    'established', 'founded', 'memorial',
  ],
  'places-spaces': [
    'salon', 'parlor', 'atelier', 'studio', 'alcove', 'veranda', 'portico',
    'loggia', 'gallery', 'courtyard', 'garden', 'arbor', 'bower', 'grove',
    'glade', 'haven', 'harbor', 'terrace', 'pavilion', 'vestibule', 'foyer',
    'atrium', 'rotunda', 'piazza', 'plaza', 'cloister', 'hearth', 'quay',
    'wharf', 'mews', 'croft', 'manse', 'lodge', 'cottage', 'loft',
    'dwelling', 'apartment', 'chamber', 'sanctuary', 'retreat', 'solarium',
    'orangery',
  ],
};

// Phrases that suggest the theme keyword is used in a negating/antonym context
const negationPhrases = [
  'deprive of', 'want of', 'without', 'lacking', 'absence of',
  'opposed to', 'contrary to', 'opposite of', 'not having',
];

function hasNegatedKeyword(defText: string, keyword: string): boolean {
  for (const phrase of negationPhrases) {
    const idx = defText.indexOf(phrase);
    if (idx !== -1) {
      const nearby = defText.slice(idx, idx + phrase.length + 40);
      if (nearby.includes(keyword)) return true;
    }
  }
  return false;
}

// Prefixes that signal negation or opposition — less useful for business naming
const negatingPrefixes = ['UN', 'MIS', 'NON', 'ANTI', 'COUNTER', 'PSEUDO', 'QUASI', 'DIS'];

// Primary spelling validity: all letters/hyphens, 4-15 chars, no semicolons,
// and not starting with a negating prefix followed by another uppercase letter
function isBusinessNameWorthy(spelling: string): boolean {
  if (spelling.includes(';')) return false;
  const primary = spelling.trim();
  if (primary.length < 4 || primary.length > 15) return false;
  if (!/^[A-Z][A-Z'-]*$/.test(primary)) return false;
  for (const prefix of negatingPrefixes) {
    if (primary.startsWith(prefix) && primary.length > prefix.length) return false;
  }
  return true;
}

// Markers in dictionary text that indicate archaic or very rare words
const archaicMarkers = ['[obs.]', '[obs]', '[r.]', '[archaic]', '[poetic]'];

function isArchaicOrRare(defText: string): boolean {
  const lower = defText.toLowerCase();
  return archaicMarkers.some(m => lower.includes(m));
}

const themeScores: Record<string, Map<string, number>> = {};
for (const theme of Object.keys(themes)) {
  themeScores[theme] = new Map();
}

const dataFiles = fs.readdirSync(outputDir)
  .filter(f => f.startsWith('wordDisplayData#'))
  .sort();

let processed = 0;
for (const file of dataFiles) {
  const data: any[] = JSON.parse(fs.readFileSync(path.join(outputDir, file), 'utf-8'));
  for (const word of data) {
    const spelling: string = word.spellings;
    if (!relevantWords.has(spelling)) continue;
    if (!isBusinessNameWorthy(spelling)) continue;

    // PRIMARY: first non-archaic defn/numbered section from any variant.
    // This is the original high-quality pass — one focused definition sentence.
    let primaryDefText = '';
    for (const variant of word.variants as any[]) {
      const sec = (variant.sections ?? [])
        .find((s: any) => s.type === 'defn' || s.type === 'numbered');
      if (!sec) continue;
      const candidate = ((sec.text as string) ?? '').toLowerCase();
      if (!isArchaicOrRare(candidate)) { primaryDefText = candidate; break; }
    }

    // FULL: all non-archaic sections across all variants concatenated.
    // Second pass — catches words whose relevant sense is buried in a later
    // variant or sub-definition (e.g. CAPITAL, STERLING).
    const fullDefParts: string[] = [];
    for (const variant of word.variants as any[]) {
      for (const sec of (variant.sections ?? [])) {
        if (!['defn', 'numbered', 'lettered'].includes(sec.type)) continue;
        const t = ((sec.text as string) ?? '').toLowerCase();
        if (t && !isArchaicOrRare(t)) fullDefParts.push(t);
      }
    }
    const fullDefText = fullDefParts.join(' ');

    if (!primaryDefText && !fullDefText) continue;

    const spellingLower = spelling.toLowerCase();

    for (const [theme, keywords] of Object.entries(themes)) {
      let spellingScore = 0;
      let primaryScore = 0;
      let fullScore = 0;

      for (const kw of keywords) {
        if (spellingLower === kw || spellingLower.startsWith(kw + '-')) {
          spellingScore += 5;
          break;
        }
      }

      for (const kw of keywords) {
        const re = new RegExp(`\\b${kw}\\b`);
        if (primaryDefText && re.test(primaryDefText)) {
          primaryScore += hasNegatedKeyword(primaryDefText, kw) ? -1 : 1;
        }
        // Only count extra hits from full text (beyond what primary already caught)
        if (fullDefText && re.test(fullDefText) && !(primaryDefText && re.test(primaryDefText))) {
          fullScore += hasNegatedKeyword(fullDefText, kw) ? -1 : 1;
        }
      }

      const totalScore = spellingScore + primaryScore + fullScore;
      // Include if: spelling match, OR primary definition match (≥1 kw),
      // OR strong full-text match (≥2 kw not already counted in primary).
      if (totalScore > 0 && (spellingScore > 0 || primaryScore >= 1 || fullScore >= 2)) {
        themeScores[theme].set(spelling, totalScore);
      }
    }
  }
  processed++;
  if (processed % 20 === 0) process.stdout.write(`  processed ${processed}/${dataFiles.length} files\r`);
}
console.log(`\nProcessed ${processed} files`);

// Write output: sort by score desc, word length asc, alpha; cap 500; skip < 50
let written = 0;
let skipped = 0;
for (const [theme, scoreMap] of Object.entries(themeScores)) {
  const entries = Array.from(scoreMap.entries())
    .sort(([a, sa], [b, sb]) => {
      if (sb !== sa) return sb - sa;
      if (a.length !== b.length) return a.length - b.length;
      return a.localeCompare(b);
    });

  if (entries.length < 50) {
    console.log(`Skipping ${theme}: only ${entries.length} words`);
    skipped++;
    continue;
  }

  const output = entries.slice(0, 500).map(([w]) => w);
  const filePath = path.join(themeDir, `${theme}.json`);
  fs.writeFileSync(filePath, JSON.stringify(output, null, 2));
  console.log(`${theme}.json: ${output.length} words (from ${entries.length} matches)`);
  written++;
}

console.log(`\nWrote ${written} theme files, skipped ${skipped}`);
