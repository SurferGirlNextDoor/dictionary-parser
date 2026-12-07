/**
 * Word IDs and DynamoDB keys for the app-template WordsTable.
 *
 * These MUST stay byte-for-byte compatible with the app:
 *   - generateAppWordId  ↔ app-template foundation/src/dbKeys/generateWordId.ts
 *   - spell index keys   ↔ app-template backend/src/app/webstersWords/dbKeys/{parseSpellings,wordKeys}.ts
 *
 * The parser's internal UUIDv7 ids never leave the parser; every id in the app
 * export is an app word id (a readable slug such as `HAPPY` or `MOUSE__MICE`).
 */

const wordIdSeparatorReplacementRegex = /[;][ ]*/g;
const wordIdRemovalRegex = /[,]/g;
const wordIdReplacementRegex = /[ '.]/g;
const wordIdSpellingRegex = /^[A-Z-][A-Z1_-]*$/;
const maxWordIdSpellingLength = 24;

export function generateAppWordId(spellings: string): string {
  const wordId = spellings
    .toUpperCase()
    .replace(wordIdSeparatorReplacementRegex, '__')
    .replace(wordIdRemovalRegex, '')
    .replace(wordIdReplacementRegex, '_')
    .substring(0, maxWordIdSpellingLength);
  if (!wordIdSpellingRegex.test(wordId)) {
    throw new Error(`Error generating app word id for "${spellings}"`);
  }
  return wordId;
}

/** Pads a number to a fixed width so sort keys order numerically. */
export function pad(n: number, width: number): string {
  return String(n).padStart(width, '0');
}

export function wordKeys(id: string) {
  return { pk: `WORD#${id}`, sk: 'WORD' };
}

export function refsKeys(id: string, batchNumber: number) {
  return { pk: `WORD#${id}`, sk: `REFS#${pad(batchNumber, 3)}` };
}

/**
 * Spell index keys. The word id is appended to the sort key so two words that
 * share a spelling (e.g. FORNICATE and FORNICATE; FORNICATED) each keep an
 * entry; `begins_with(sk, '#REST')` prefix search is unaffected.
 */
export function spellKeys(spelling: string, id: string) {
  const cleaned = spelling.toUpperCase().replace(/[^A-Z]/g, '_');
  const firstTwoLetters = cleaned.substring(0, 2).padEnd(2, 'A');
  const remainingLetters = cleaned.length > 2 ? cleaned.substring(2) : '';
  return { pk: `SPELL#${firstTwoLetters}`, sk: `#${remainingLetters}#${id}` };
}

export function landscapeIndexKeys() {
  return { pk: 'LANDSCAPE', sk: 'INDEX' };
}

export function regionMetaKeys(regionId: string) {
  return { pk: `LAND#${regionId}`, sk: 'META' };
}

export function regionWordKeys(regionId: string, rank: number) {
  return { pk: `LAND#${regionId}`, sk: `W#${pad(rank, 6)}` };
}

export function datasetKeys() {
  return { pk: 'SYSTEM', sk: 'DATASET' };
}
