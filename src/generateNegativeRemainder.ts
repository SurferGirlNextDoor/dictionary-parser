import fs from 'fs';
import path from 'path';

const byPosDir = './partsOfSpeech/by-part-of-speech';
const themeDir = './partsOfSpeech/by-theme-negative';
const outputDir = './output';

// Load all negative words
const allNegativeWords = new Set<string>();
const posFiles = [
  'nouns-negative.json',
  'verbs-negative.json',
  'adjectives-negative.json',
  'adverbs-negative.json',
];
for (const file of posFiles) {
  const words: string[] = JSON.parse(fs.readFileSync(path.join(byPosDir, file), 'utf-8'));
  words.forEach(w => allNegativeWords.add(w));
}
console.log(`Total negative words: ${allNegativeWords.size}`);

// Load already-covered theme words
const allThemeWords = new Set<string>();
fs.readdirSync(themeDir)
  .filter(f => f.endsWith('.json'))
  .forEach(f => {
    const words: string[] = JSON.parse(fs.readFileSync(path.join(themeDir, f), 'utf-8'));
    words.forEach(w => allThemeWords.add(w));
  });
console.log(`Already in themes: ${allThemeWords.size}`);

const uncoveredWords = new Set([...allNegativeWords].filter(w => !allThemeWords.has(w)));
console.log(`To classify: ${uncoveredWords.size}`);

// isQualified: same shape-based filter as the theme generator but without
// the negating-prefix exclusion (DISGRACE, DISHONOR, MISERABLE are valid here).
function isQualified(spelling: string): boolean {
  if (spelling.includes(';')) return false;
  const primary = spelling.trim();
  if (primary.length < 4 || primary.length > 15) return false;
  return /^[A-Z][A-Z'-]*$/.test(primary);
}

const archaicTextMarkers = ['[obs.]', '[obs]', '[r.]', '[archaic]', '[poetic]'];

const technicalEtymMarkers = [
  '(bot.)', '(zool.)', '(zoöl.)', '(chem.)', '(med.)', '(anat.)',
  '(physiol.)', '(biol.)', '(geol.)', '(min.)', '(paleont.)', '(paleon.)',
  '(entom.)', '(ornith.)', '(ichth.)', '(conch.)', '(cryst.)', '(phys.)',
  '(astron.)', '(alg.)', '(arith.)', '(geom.)', '(math.)', '(bacteriol.)',
  '(hort.)', '(pathol.)', '(surg.)', '(pharm.)', '(electr.)',
];

const binomialRe = /\([A-Z][a-zÀ-ÿ]+ [a-z][a-z]+\)/;

function classifyWord(word: any): 'too-archaic' | 'too-technical' | 'broad-vocabulary' {
  const variants: any[] = word.variants ?? [];

  const defSections = variants.flatMap(v =>
    (v.sections ?? []).filter((s: any) => ['defn', 'numbered', 'lettered'].includes(s.type))
  );

  if (defSections.length === 0) return 'broad-vocabulary';

  const allArchaic = defSections.every(s => {
    const t = (s.text ?? '').toLowerCase();
    return !t || archaicTextMarkers.some(m => t.includes(m));
  });
  if (allArchaic) return 'too-archaic';

  const etymSections = variants.flatMap(v =>
    (v.sections ?? []).filter((s: any) => s.type === 'etym')
  );
  const etymText = etymSections.map(s => (s.text ?? '').toLowerCase()).join(' ');
  if (technicalEtymMarkers.some(m => etymText.includes(m))) return 'too-technical';

  const hasBinomial = defSections.some(s => {
    const t = s.text ?? '';
    const lower = t.toLowerCase();
    return binomialRe.test(t) && !archaicTextMarkers.some(m => lower.includes(m));
  });
  if (hasBinomial) return 'too-technical';

  return 'broad-vocabulary';
}

const tooArchaic: string[] = [];
const tooTechnical: string[] = [];
const broadVocabulary: string[] = [];

const classified = new Set<string>();

const dataFiles = fs.readdirSync(outputDir)
  .filter(f => f.startsWith('wordDisplayData#'))
  .sort();

let processed = 0;
for (const file of dataFiles) {
  const data: any[] = JSON.parse(fs.readFileSync(path.join(outputDir, file), 'utf-8'));
  for (const word of data) {
    const spelling: string = word.spellings;
    if (!uncoveredWords.has(spelling)) continue;

    const bucket = classifyWord(word);
    if (bucket === 'too-archaic') tooArchaic.push(spelling);
    else if (bucket === 'too-technical') tooTechnical.push(spelling);
    else broadVocabulary.push(spelling);

    classified.add(spelling);
  }
  processed++;
  if (processed % 20 === 0) process.stdout.write(`  ${processed}/${dataFiles.length} files\r`);
}
console.log(`\nProcessed ${dataFiles.length} files`);

for (const w of uncoveredWords) {
  if (!classified.has(w)) broadVocabulary.push(w);
}

tooArchaic.sort();
tooTechnical.sort();
broadVocabulary.sort();

fs.writeFileSync(path.join(themeDir, 'too-archaic.json'), JSON.stringify(tooArchaic, null, 2));
fs.writeFileSync(path.join(themeDir, 'too-technical.json'), JSON.stringify(tooTechnical, null, 2));
fs.writeFileSync(path.join(themeDir, 'broad-vocabulary.json'), JSON.stringify(broadVocabulary, null, 2));

const total = tooArchaic.length + tooTechnical.length + broadVocabulary.length;
console.log(`too-archaic:      ${tooArchaic.length.toLocaleString()} words`);
console.log(`too-technical:    ${tooTechnical.length.toLocaleString()} words`);
console.log(`broad-vocabulary: ${broadVocabulary.length.toLocaleString()} words`);
console.log(`total classified: ${total.toLocaleString()} (expected ~${uncoveredWords.size.toLocaleString()})`);
