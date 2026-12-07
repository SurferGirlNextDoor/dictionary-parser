/**
 * Script that takes the cleaned dictionary file and produces a "fixed" version
 * that corrects known issues in the Gutenberg transcription:
 *
 * 1. Normalizes line endings to \n
 * 2. Joins hyphenated words that were split across line breaks
 *    (e.g., "faint-\nhearted" → "faint-hearted")
 * 3. Patches missing or garbled definitions (GROUNDSILL, HAEMIC, HEMICRANY, MONONOMIAL)
 * 4. Fixes known typos/misspellings in the source text
 *
 * Usage: npm run fix
 */

import fs from 'fs';

const inputPath = process.argv[2] || './data/gutenbergWebstersDictionaryCleaned.txt';
const outputPath = process.argv[3] || './data/gutenbergWebstersDictionaryFixed.txt';

// Known typos in the source text.
// These appear in Syn. sections as thesaurus entries and are
// misspellings from the 1913 Gutenberg transcription.
const TYPO_CORRECTIONS: Record<string, string> = {
  'conteplative': 'contemplative',
  'disaccomodate': 'disaccommodate',
  'disconsolable': 'disconsolate',
  'forbresign': 'foreign',
  'guibbling': 'quibbling',
  'relinquisment': 'relinquishment',
  'sober-mindeness': 'sober-mindedness',
  'swetacented': 'sweet-scented',
  'withold': 'withhold',
  'unauthorizod': 'unauthorized',
  'unscholary': 'unscholarly',
  'acqquiescence': 'acquiescence',
  'abudance': 'abundance',
  'adoratuon': 'adoration',
  'affiction': 'affliction',
  'afflicition': 'affliction',
  'allevation': 'alleviation',
  'animatioon': 'animation',
  'ansswer': 'answer',
  'apprehemsion': 'apprehension',
  'asquit': 'acquit',
  'authoruty': 'authority',
  'avarcious': 'avaricious',
  'brigang': 'brigand',
  'calamitious': 'calamitous',
  'chracterize': 'characterize',
  'colloque': 'colloquy',
  'congential': 'congenital',
};

/**
 * Definitions that are missing or badly garbled in the Gutenberg transcription.
 * Each entry maps the unique broken substring to its corrected replacement.
 * Replacements use verified 1913 Webster text so the parser can resolve tokens
 * to other dictionary entries and avoid producing isolated graph components.
 *
 * Sources: finedictionary.com (Webster's Revised Unabridged), GCIDE, wordnik.com.
 */
const DEFINITION_PATCHES: Array<{ broken: string; fixed: string }> = [
  // GROUNDSILL: definition was completely empty in the Gutenberg transcription.
  // Webster 1913: "The timber of a building which lies next to the ground; the ground-plate; the sill."
  {
    broken: 'Ground"sill`\n\nDefn:\n\nGROUNDWORK',
    fixed:  'Ground"sill`\n\nDefn: The timber of a building which lies next to the ground; the ground-plate; the sill.\n\nGROUNDWORK',
  },
  // HAEMIC: definition was garbled to a bare comma ("Defn: ,").
  // Webster 1913: "Pertaining to the blood; hemal."
  {
    broken: 'Defn: ,\n\nHAEMIN',
    fixed:  'Defn: Pertaining to the blood; hemal.\n\nHAEMIN',
  },
  // HEMICRANY: cross-referenced "Hemicranis" which is not its own dictionary entry.
  // The correct form in this dictionary is HEMICRANIA.
  {
    broken: 'Defn: Hemicranis.\n\nHEMICYCLE',
    fixed:  'Defn: Hemicrania.\n\nHEMICYCLE',
  },
  // MONONOMIAL: "Monomyal" is a garbled transcription of "Monomial".
  {
    broken: 'Defn: Monomyal.\n\nMONOOUSIAN',
    fixed:  'Defn: Monomial.\n\nMONOOUSIAN',
  },
];

// Read the input file.
console.log(`Reading: ${inputPath}`);
let text = fs.readFileSync(inputPath, 'utf-8');
const originalLength = text.length;

// Step 1: Normalize line endings.
text = text.replace(/\r\n/g, '\n');
console.log('  Normalized line endings');

// Step 2: Join hyphenated words split across lines.
// Pattern: a lowercase letter followed by a hyphen at end of line, then a lowercase
// letter at the start of the next line. This indicates a word broken across a line break.
// We join them by removing the newline (keeping the hyphen).
const hyphenJoinCount = (text.match(/([a-z])-\n([a-z])/g) || []).length;
text = text.replace(/([a-z])-\n([a-z])/g, '$1-$2');
console.log(`  Joined ${hyphenJoinCount} hyphenated words split across lines`);

// Step 3: Apply definition patches (missing/garbled definitions).
let patchCount = 0;
for (const patch of DEFINITION_PATCHES) {
  if (text.includes(patch.broken)) {
    text = text.replace(patch.broken, patch.fixed);
    patchCount++;
  } else {
    console.warn(`  WARNING: definition patch not found in source — broken string may have changed:\n  ${JSON.stringify(patch.broken).slice(0, 80)}`);
  }
}
console.log(`  Applied ${patchCount}/${DEFINITION_PATCHES.length} definition patches`);

// Step 4: Apply typo corrections (word-boundary safe).
// Use word boundaries to avoid corrupting longer words that contain the typo as a substring.
let typoFixCount = 0;
for (const [typo, correction] of Object.entries(TYPO_CORRECTIONS)) {
  const escapedTypo = typo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // \b ensures we only match complete words, not substrings of longer words.
  const regex = new RegExp(`\\b${escapedTypo}\\b`, 'gi');
  const matches = text.match(regex);
  if (matches) {
    text = text.replace(regex, correction);
    typoFixCount += matches.length;
  }
}
console.log(`  Applied ${typoFixCount} typo corrections (${Object.keys(TYPO_CORRECTIONS).length} patterns)`);

// Write the fixed file.
text = text.trim() + '\n';
fs.writeFileSync(outputPath, text, 'utf-8');
console.log(`\nWritten: ${outputPath}`);
console.log(`  Input: ${originalLength.toLocaleString()} characters`);
console.log(`  Output: ${text.length.toLocaleString()} characters`);
