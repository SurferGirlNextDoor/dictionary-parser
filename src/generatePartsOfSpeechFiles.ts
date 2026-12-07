import fs from 'fs';
import path from 'path';

// eslint-disable-next-line @typescript-eslint/no-var-requires
const { afinn165 } = require('afinn-165') as { afinn165: Record<string, number> };

const NOUN_POS = new Set(['n.']);
const VERB_POS = new Set(['v.', 'v.i.', 'v.t.']);
const ADVERB_POS = new Set(['adv.']);
const ADJECTIVE_POS = new Set(['adj.']);

type Connotation = 'positive' | 'neutral' | 'negative';

function getConnotation(spelling: string): Connotation {
  const score = afinn165[spelling.toLowerCase()];
  if (score === undefined || score === 0) return 'neutral';
  return score > 0 ? 'positive' : 'negative';
}

interface WordEntry {
  spellings: string;
  variants: Array<{ partsOfSpeech?: string[] }>;
}

function hasPartOfSpeech(word: WordEntry, posSet: Set<string>): boolean {
  return word.variants.some(v => v.partsOfSpeech?.some(p => posSet.has(p)));
}

const categories: Record<string, { posSet: Set<string>; words: Record<Connotation, string[]> }> = {
  nouns: { posSet: NOUN_POS, words: { positive: [], neutral: [], negative: [] } },
  verbs: { posSet: VERB_POS, words: { positive: [], neutral: [], negative: [] } },
  adverbs: { posSet: ADVERB_POS, words: { positive: [], neutral: [], negative: [] } },
  adjectives: { posSet: ADJECTIVE_POS, words: { positive: [], neutral: [], negative: [] } },
};

const outputDir = './output';
const posDir = './partsOfSpeech/by-part-of-speech';

const files = fs.readdirSync(outputDir).filter(f => f.startsWith('wordDisplayData#'));
files.forEach(file => {
  const data: WordEntry[] = JSON.parse(fs.readFileSync(path.join(outputDir, file), 'utf-8'));
  data.forEach(word => {
    const connotation = getConnotation(word.spellings);
    Object.values(categories).forEach(cat => {
      if (hasPartOfSpeech(word, cat.posSet)) {
        cat.words[connotation].push(word.spellings);
      }
    });
  });
});

fs.mkdirSync(posDir, { recursive: true });
Object.entries(categories).forEach(([categoryName, cat]) => {
  (['positive', 'neutral', 'negative'] as Connotation[]).forEach(connotation => {
    const words = cat.words[connotation].sort();
    const filePath = path.join(posDir, `${categoryName}-${connotation}.json`);
    fs.writeFileSync(filePath, JSON.stringify(words, null, 2));
    console.log(`${filePath}: ${words.length} words`);
  });
});
