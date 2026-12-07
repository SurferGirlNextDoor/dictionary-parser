import fs from 'fs';
import path from 'path';

const byPosDir = './partsOfSpeech/by-part-of-speech';
const themeDir = './partsOfSpeech/by-theme-negative';
const outputDir = './output';

// Load all negative words into a Set for fast lookup
const negativeWords = new Set<string>();
const posFiles = [
  'nouns-negative.json',
  'verbs-negative.json',
  'adjectives-negative.json',
  'adverbs-negative.json',
];
for (const file of posFiles) {
  const words: string[] = JSON.parse(fs.readFileSync(path.join(byPosDir, file), 'utf-8'));
  words.forEach(w => negativeWords.add(w));
}
console.log(`Loaded ${negativeWords.size} negative words`);

const themes: Record<string, string[]> = {
  'conflict-aggression': [
    'war', 'battle', 'fight', 'combat', 'conflict', 'attack', 'assault',
    'siege', 'hostility', 'warfare', 'enemy', 'foe', 'adversary', 'oppose',
    'resistance', 'aggression', 'violent', 'violence',
  ],
  'destruction-ruin': [
    'destroy', 'ruin', 'demolish', 'wreck', 'collapse', 'devastate',
    'shatter', 'devastation', 'destruction', 'ravage', 'desolate', 'waste',
    'damage', 'spoil', 'impair', 'corrupt', 'undermine', 'overthrow',
  ],
  'pain-suffering': [
    'pain', 'suffer', 'hurt', 'ache', 'torment', 'agony', 'anguish',
    'misery', 'wound', 'injury', 'afflict', 'distress', 'grief', 'sorrow',
    'woe', 'lament', 'anguish', 'tribulation', 'hardship',
  ],
  'deception-treachery': [
    'lie', 'deceive', 'betray', 'fraud', 'corrupt', 'cheat', 'trick',
    'false', 'cunning', 'treachery', 'treacherous', 'dishonest', 'manipulate',
    'beguile', 'ensnare', 'lure', 'guile', 'cunning', 'perfidy',
  ],
  'fear-dread': [
    'fear', 'danger', 'terror', 'dread', 'horror', 'threat', 'peril',
    'menace', 'frighten', 'alarm', 'panic', 'hazard', 'dismay', 'apprehend',
    'timid', 'cowardly', 'coward', 'timidity',
  ],
  'anger-hatred': [
    'hate', 'hatred', 'anger', 'rage', 'fury', 'wrath', 'contempt',
    'despise', 'loathe', 'scorn', 'resent', 'bitter', 'hostile',
    'malice', 'spite', 'vengeance', 'vindictive', 'grudge', 'animosity',
  ],
  'death-decay': [
    'death', 'die', 'dead', 'decay', 'rot', 'corpse', 'grave',
    'wither', 'perish', 'mortal', 'fatal', 'deadly', 'lethal', 'doom',
    'demise', 'destroy', 'annihilate', 'extinguish', 'obliterate',
  ],
  'shame-disgrace': [
    'shame', 'disgrace', 'dishonor', 'humiliate', 'scandal', 'reproach',
    'ignominy', 'infamy', 'stigma', 'degradation', 'embarrass', 'dishonest',
    'slander', 'defame', 'libel', 'revile', 'mock', 'ridicule',
  ],
  'sickness-disease': [
    'sick', 'disease', 'illness', 'malady', 'ailment', 'infect',
    'plague', 'afflict', 'malaise', 'pestilence', 'contagion', 'poison',
    'contaminate', 'taint', 'pollute', 'venom', 'toxic', 'noxious',
  ],
  'loss-deprivation': [
    'poverty', 'poor', 'deprive', 'lack', 'destitute', 'needy',
    'hardship', 'scarcity', 'shortage', 'want', 'deficiency', 'deplete',
    'exhaust', 'drain', 'impoverish', 'bare', 'barren', 'stripped',
  ],
};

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

function isBusinessNameWorthy(spelling: string): boolean {
  if (spelling.includes(';')) return false;
  const primary = spelling.trim();
  if (primary.length < 4 || primary.length > 15) return false;
  if (!/^[A-Z][A-Z'-]*$/.test(primary)) return false;
  // Negating-prefix filter intentionally omitted for negative words —
  // DISGRACE, DISHONOR, MISERABLE, etc. are valid negative vocabulary.
  return true;
}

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
    if (!negativeWords.has(spelling)) continue;
    if (!isBusinessNameWorthy(spelling)) continue;

    // PRIMARY: first non-archaic defn/numbered section from any variant
    let primaryDefText = '';
    for (const variant of word.variants as any[]) {
      const sec = (variant.sections ?? [])
        .find((s: any) => s.type === 'defn' || s.type === 'numbered');
      if (!sec) continue;
      const candidate = ((sec.text as string) ?? '').toLowerCase();
      if (!isArchaicOrRare(candidate)) { primaryDefText = candidate; break; }
    }

    // FULL: all non-archaic sections across all variants concatenated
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
        if (fullDefText && re.test(fullDefText) && !(primaryDefText && re.test(primaryDefText))) {
          fullScore += hasNegatedKeyword(fullDefText, kw) ? -1 : 1;
        }
      }

      const totalScore = spellingScore + primaryScore + fullScore;
      if (totalScore > 0 && (spellingScore > 0 || primaryScore >= 1 || fullScore >= 2)) {
        themeScores[theme].set(spelling, totalScore);
      }
    }
  }
  processed++;
  if (processed % 20 === 0) process.stdout.write(`  processed ${processed}/${dataFiles.length} files\r`);
}
console.log(`\nProcessed ${processed} files`);

let written = 0;
let skipped = 0;
for (const [theme, scoreMap] of Object.entries(themeScores)) {
  const entries = Array.from(scoreMap.entries())
    .sort(([a, sa], [b, sb]) => {
      if (sb !== sa) return sb - sa;
      if (a.length !== b.length) return a.length - b.length;
      return a.localeCompare(b);
    });

  if (entries.length < 20) {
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
