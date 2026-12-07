/**
 * Voices: the authors Webster's quotes. Maps a quote citation ("Shak.",
 * "Jer. Taylor.", "Ps. cxliv. 15.") to a curated voice region.
 *
 * Only voices quoted on 75+ words are regions (the long tail of ~2,000 cited
 * names stays as plain citations on the quotes themselves).
 */

export interface VoiceDef {
  id: string;
  label: string;
  realm: 'scripture' | 'poets' | 'prose' | 'thinkers';
}

export const VOICE_REALMS = [
  { id: 'scripture', label: 'Scripture' },
  { id: 'poets', label: 'Poets & Playwrights' },
  { id: 'prose', label: 'Storytellers & Historians' },
  { id: 'thinkers', label: 'Thinkers & Preachers' },
];

/** Normalized citation (numbers removed, no trailing period) → voice. */
const VOICES: Record<string, Omit<VoiceDef, 'id'>> = {
  'Shak': { label: 'Shakespeare', realm: 'poets' },
  'Milton': { label: 'Milton', realm: 'poets' },
  'Dryden': { label: 'Dryden', realm: 'poets' },
  'Pope': { label: 'Pope', realm: 'poets' },
  'Spenser': { label: 'Spenser', realm: 'poets' },
  'Chaucer': { label: 'Chaucer', realm: 'poets' },
  'Tennyson': { label: 'Tennyson', realm: 'poets' },
  'Cowper': { label: 'Cowper', realm: 'poets' },
  'Prior': { label: 'Matthew Prior', realm: 'poets' },
  'Longfellow': { label: 'Longfellow', realm: 'poets' },
  'Byron': { label: 'Byron', realm: 'poets' },
  'Coleridge': { label: 'Coleridge', realm: 'poets' },
  'B. Jonson': { label: 'Ben Jonson', realm: 'poets' },
  'Wordsworth': { label: 'Wordsworth', realm: 'poets' },
  'Chapman': { label: 'Chapman', realm: 'poets' },
  'Sir P. Sidney': { label: 'Sir Philip Sidney', realm: 'poets' },
  'Thomson': { label: 'James Thomson', realm: 'poets' },
  'I. Watts': { label: 'Isaac Watts', realm: 'poets' },
  'Keble': { label: 'Keble', realm: 'poets' },
  'Young': { label: 'Edward Young', realm: 'poets' },
  'Waller': { label: 'Waller', realm: 'poets' },
  'Fairfax': { label: 'Fairfax', realm: 'poets' },
  'Denham': { label: 'Denham', realm: 'poets' },
  'Macaulay': { label: 'Macaulay', realm: 'prose' },
  'Addison': { label: 'Addison', realm: 'prose' },
  'Sir W. Scott': { label: 'Sir Walter Scott', realm: 'prose' },
  'Swift': { label: 'Swift', realm: 'prose' },
  'Fuller': { label: 'Thomas Fuller', realm: 'prose' },
  'De Quincey': { label: 'De Quincey', realm: 'prose' },
  'Goldsmith': { label: 'Goldsmith', realm: 'prose' },
  'Sir T. Browne': { label: 'Sir Thomas Browne', realm: 'prose' },
  "L'Estrange": { label: "L'Estrange", realm: 'prose' },
  'Arbuthnot': { label: 'Arbuthnot', realm: 'prose' },
  'Clarendon': { label: 'Clarendon', realm: 'prose' },
  'W. Irving': { label: 'Washington Irving', realm: 'prose' },
  'Holland': { label: 'Philemon Holland', realm: 'prose' },
  'Thackeray': { label: 'Thackeray', realm: 'prose' },
  'Prescott': { label: 'Prescott', realm: 'prose' },
  'Evelyn': { label: 'Evelyn', realm: 'prose' },
  'Hawthorne': { label: 'Hawthorne', realm: 'prose' },
  'Dickens': { label: 'Dickens', realm: 'prose' },
  'Johnson': { label: 'Samuel Johnson', realm: 'prose' },
  'Hallam': { label: 'Hallam', realm: 'prose' },
  'Carlyle': { label: 'Carlyle', realm: 'prose' },
  'Bacon': { label: 'Bacon', realm: 'thinkers' },
  'South': { label: 'Robert South', realm: 'thinkers' },
  'Burke': { label: 'Burke', realm: 'thinkers' },
  'Locke': { label: 'Locke', realm: 'thinkers' },
  'Jer. Taylor': { label: 'Jeremy Taylor', realm: 'thinkers' },
  'Hooker': { label: 'Hooker', realm: 'thinkers' },
  'I. Taylor': { label: 'Isaac Taylor', realm: 'thinkers' },
  'Blackstone': { label: 'Blackstone', realm: 'thinkers' },
  'Atterbury': { label: 'Atterbury', realm: 'thinkers' },
  'Boyle': { label: 'Boyle', realm: 'thinkers' },
  'Tillotson': { label: 'Tillotson', realm: 'thinkers' },
  'Sir W. Hamilton': { label: 'Sir William Hamilton', realm: 'thinkers' },
  'Barrow': { label: 'Isaac Barrow', realm: 'thinkers' },
  'Bp. Hall': { label: 'Bishop Hall', realm: 'thinkers' },
  'Sir M. Hale': { label: 'Sir Matthew Hale', realm: 'thinkers' },
  'Motley': { label: 'Motley', realm: 'prose' },
};

/** Abbreviated book names Webster's uses for Bible citations ("Ps. cxliv. 15."). */
const BIBLE_BOOKS = new Set([
  'Gen', 'Ex', 'Exod', 'Lev', 'Num', 'Deut', 'Josh', 'Judg', 'Ruth', 'Sam', 'Kings', 'Chron', 'Ezra', 'Neh',
  'Esth', 'Job', 'Ps', 'Prov', 'Eccl', 'Eccles', 'Cant', 'Isa', 'Is', 'Jer', 'Lam', 'Ezek', 'Dan', 'Daniel',
  'Hos', 'Joel', 'Amos', 'Jonah', 'Mic', 'Nah', 'Hab', 'Zeph', 'Hag', 'Zech', 'Mal', 'Matt', 'Mark', 'Luke',
  'John', 'Acts', 'Rom', 'Cor', 'Gal', 'Eph', 'Phil', 'Col', 'Thess', 'Tim', 'Tit', 'Philem', 'Heb', 'James',
  'Pet', 'Jude', 'Rev',
]);

const CHAPTER_TOKEN = /^(?:[ivxlcdm]+\.?|\d[\d.:,]*)$/;

const BIBLE: VoiceDef = { id: 'voice-bible', label: 'The Bible', realm: 'scripture' };

function slugify(label: string): string {
  return label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

/** Resolves a quote citation to a voice region, or undefined for the long tail. */
export function voiceForCite(cite: string): VoiceDef | undefined {
  const tokens = cite.replace(/\.$/, '').split(/\s+/);
  const nameTokens = tokens.filter(t => !CHAPTER_TOKEN.test(t));
  const hasChapter = nameTokens.length < tokens.length;
  const key = nameTokens.join(' ').replace(/\.$/, '');
  const book = key.replace(/\.$/, '').split(' ').pop() ?? '';
  // "Jer. xxii. 4." is Jeremiah; "Jer. Taylor." is Jeremy Taylor.
  if (hasChapter && nameTokens.length <= 2 && BIBLE_BOOKS.has(book.replace(/\.$/, ''))) return BIBLE;
  const voice = VOICES[key];
  return voice ? { id: `voice-${slugify(voice.label)}`, ...voice } : undefined;
}
