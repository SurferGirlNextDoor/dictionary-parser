import fs from 'fs';
import path from 'path';

const byPosDir = './partsOfSpeech/by-part-of-speech';
const themeDir = './partsOfSpeech/by-theme';
const outputDir = './output';

// Load all positive/neutral POS words
const allPosWords = new Set<string>();
const posFiles = [
  'nouns-positive.json', 'nouns-neutral.json',
  'verbs-positive.json', 'verbs-neutral.json',
  'adjectives-positive.json', 'adjectives-neutral.json',
  'adverbs-positive.json', 'adverbs-neutral.json',
];
for (const file of posFiles) {
  const words: string[] = JSON.parse(fs.readFileSync(path.join(byPosDir, file), 'utf-8'));
  words.forEach(w => allPosWords.add(w));
}
console.log(`Total positive/neutral POS words: ${allPosWords.size}`);

// Load all existing theme words (already categorized)
const allThemeWords = new Set<string>();
fs.readdirSync(themeDir)
  .filter(f => f.endsWith('.json'))
  .forEach(f => {
    const words: string[] = JSON.parse(fs.readFileSync(path.join(themeDir, f), 'utf-8'));
    words.forEach(w => allThemeWords.add(w));
  });
console.log(`Already in themes: ${allThemeWords.size}`);

// Words remaining to classify
const uncoveredWords = new Set([...allPosWords].filter(w => !allThemeWords.has(w)));
console.log(`To classify: ${uncoveredWords.size}`);

// --- Detection helpers ---

const archaicTextMarkers = ['[obs.]', '[obs]', '[r.]', '[archaic]', '[poetic]'];

// Scientific/technical field abbreviations found in etym sections.
// Architecture, music, law, heraldry, nautical etc. are excluded because
// they have business-naming value.
const technicalEtymMarkers = [
  '(bot.)', '(zool.)', '(zoöl.)', '(chem.)', '(med.)', '(anat.)',
  '(physiol.)', '(biol.)', '(geol.)', '(min.)', '(paleont.)', '(paleon.)',
  '(entom.)', '(ornith.)', '(ichth.)', '(conch.)', '(cryst.)', '(phys.)',
  '(astron.)', '(alg.)', '(arith.)', '(geom.)', '(math.)', '(bacteriol.)',
  '(hort.)', '(pathol.)', '(surg.)', '(pharm.)', '(electr.)',
];

// Latin binomial name pattern: "(Genus species)" in a definition — strong
// indicator of a biological/zoological term.
const binomialRe = /\([A-Z][a-zÀ-ÿ]+ [a-z][a-z]+\)/;

function classifyWord(word: any): 'too-archaic' | 'too-technical' | 'broad-vocabulary' {
  const variants: any[] = word.variants ?? [];

  // Collect all definition-type sections across all variants
  const defSections = variants.flatMap(v =>
    (v.sections ?? []).filter((s: any) => ['defn', 'numbered', 'lettered'].includes(s.type))
  );

  // --- Too-archaic ---
  // Every non-empty definition section carries an archaic marker, or there are none.
  if (defSections.length === 0) return 'broad-vocabulary'; // cross-refs / no body
  const allArchaic = defSections.every(s => {
    const t = (s.text ?? '').toLowerCase();
    return !t || archaicTextMarkers.some(m => t.includes(m));
  });
  if (allArchaic) return 'too-archaic';

  // --- Too-technical ---
  // Technical field marker in any etym section.
  const etymSections = variants.flatMap(v =>
    (v.sections ?? []).filter((s: any) => s.type === 'etym')
  );
  const etymText = etymSections.map(s => (s.text ?? '').toLowerCase()).join(' ');
  if (technicalEtymMarkers.some(m => etymText.includes(m))) return 'too-technical';

  // Latin binomial name in any non-archaic definition section.
  const hasBinomial = defSections.some(s => {
    const t = s.text ?? '';
    const lower = t.toLowerCase();
    return binomialRe.test(t) && !archaicTextMarkers.some(m => lower.includes(m));
  });
  if (hasBinomial) return 'too-technical';

  return 'broad-vocabulary';
}

// --- Process all wordDisplayData files ---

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

// Any words not found in wordDisplayData fall through to broad-vocabulary
for (const w of uncoveredWords) {
  if (!classified.has(w)) broadVocabulary.push(w);
}

// Sort and write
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
