/**
 * Standalone script that takes the original Gutenberg dictionary file and produces
 * the cleaned version ready for parsing.
 *
 * Steps:
 * 1. Strips the Project Gutenberg header (everything before the first dictionary entry "A")
 * 2. Strips the Project Gutenberg footer (everything after the last entry "ZYTHUM" + its definition)
 * 3. Appends "ENDOFFILE" sentinel marker
 * 4. Normalizes newlines to \n
 * 5. Validates character set
 *
 * Usage: npm run clean
 */

import fs from 'fs';
import { cleanCharacters } from './cleanCharacters';

const inputPath = process.argv[2] || './data/gutenbergWebstersDictionaryOriginal.txt';
const outputPath = process.argv[3] || './data/gutenbergWebstersDictionaryCleaned.txt';

// Read the raw Gutenberg file.
const rawText = fs.readFileSync(inputPath, 'utf-8');

// The dictionary entries start with the first standalone "A" line.
// The Gutenberg header ends just before the first dictionary word.
// We detect it by finding the pattern: a line that is exactly "A" followed by
// a pronunciation line (the first entry in the dictionary).
const firstEntryPattern = /(?:^|\n)(A\n[A-Z])/m;
const firstEntryMatch = firstEntryPattern.exec(rawText);
if (!firstEntryMatch) {
  console.error('Could not find the start of dictionary entries (first "A" entry).');
  process.exit(1);
}
const startIndex = rawText.indexOf(firstEntryMatch[1], firstEntryMatch.index);

// The dictionary ends after ZYTHUM's definition.
// The Gutenberg footer typically starts with "End of" or "*** END OF".
const footerPattern = /\n(?:\*{3}\s*END OF|End of the Project|End of Project)/m;
const footerMatch = footerPattern.exec(rawText);
const endIndex = footerMatch ? footerMatch.index : rawText.length;

// Extract dictionary content.
let dictionaryText = rawText.slice(startIndex, endIndex).trim();

// Append the ENDOFFILE sentinel used by the parser to detect completion.
dictionaryText += '\n\nENDOFFILE\n';

// Normalize newlines and validate characters.
const cleaned = cleanCharacters(dictionaryText);

// Write the cleaned file.
fs.writeFileSync(outputPath, cleaned, 'utf-8');
console.log(`Cleaned dictionary written to ${outputPath}`);
console.log(`  Input: ${rawText.length.toLocaleString()} characters`);
console.log(`  Output: ${cleaned.length.toLocaleString()} characters`);
