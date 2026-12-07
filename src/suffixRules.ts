/**
 * Centralized suffix and prefix rules for English derivational morphology.
 *
 * DERIVATIONAL_SUFFIX_RULES is the single source of truth used for:
 *   1. Resolving inflected/derived tokens in definition text (findInflectedWordId)
 *   2. Generating the per-word base-form lookup in parseWords (the "centralized list")
 *
 * Rules are ordered longest-suffix-first so that more specific patterns take precedence.
 * Each rule defines:
 *   suffix     – the string to strip from the end of the word
 *   minStem    – minimum character count the remaining stem must have
 *   candidates – function from stem to an array of base spellings to try in order
 *                (undefined entries are skipped)
 */

export interface SuffixRule {
  suffix: string;
  minStem: number;
  candidates: (stem: string) => (string | undefined)[];
}

function dedoubled(stem: string): string | undefined {
  return stem.length > 2 && stem[stem.length - 1] === stem[stem.length - 2]
    ? stem.slice(0, -1)
    : undefined;
}

function iToY(stem: string): string | undefined {
  return stem.endsWith('i') ? stem.slice(0, -1) + 'y' : undefined;
}

// Ordered longest-suffix-first for greedy precedence.
export const DERIVATIONAL_SUFFIX_RULES: SuffixRule[] = [
  { suffix: 'ification', minStem: 3, candidates: s => [s + 'y', s + 'ify', s] },
  { suffix: 'istically',  minStem: 4, candidates: s => [s, s + 'e'] },
  { suffix: 'fulness',    minStem: 4, candidates: s => [s, s + 'e'] },
  { suffix: 'ousness',    minStem: 4, candidates: s => [s, s + 'e'] },
  { suffix: 'iveness',    minStem: 4, candidates: s => [s, s + 'e'] },
  { suffix: 'ization',    minStem: 4, candidates: s => [s, s + 'e'] },
  { suffix: 'isation',    minStem: 4, candidates: s => [s, s + 'e'] },
  { suffix: 'edness',     minStem: 4, candidates: s => [s, s + 'e', dedoubled(s)] },
  { suffix: 'ically',     minStem: 4, candidates: s => [s + 'ic', s, s + 'e'] },
  { suffix: 'ability',    minStem: 4, candidates: s => [s, s + 'e'] },
  { suffix: 'ibility',    minStem: 4, candidates: s => [s, s + 'e'] },
  // -ation: try stem+e (creation→create), stem (devotion→devote already via tion), stem+ate (funambulation→funambulate)
  { suffix: 'ation',      minStem: 4, candidates: s => [s + 'e', s, s + 'ate'] },
  { suffix: 'ition',      minStem: 4, candidates: s => [s + 'e', s] },
  { suffix: 'ingly',      minStem: 4, candidates: s => [s, s + 'e', s + 'ing'] },
  { suffix: 'ment',       minStem: 4, candidates: s => [s, s + 'e'] },
  // -ness: try stem (kind→kindness), stem+e (profitabl→profitable), iToY (happi→happy)
  { suffix: 'ness',       minStem: 4, candidates: s => [s, s + 'e', iToY(s)] },
  { suffix: 'less',       minStem: 4, candidates: s => [s, s + 'e'] },
  { suffix: 'like',       minStem: 4, candidates: s => [s, s + 'e'] },
  { suffix: 'wise',       minStem: 4, candidates: s => [s] },
  { suffix: 'ward',       minStem: 4, candidates: s => [s] },
  // -ably: lamentably→lament (stem), imperishably→imperishable (stem+able)
  { suffix: 'ably',       minStem: 4, candidates: s => [s, s + 'e', s + 'able'] },
  // -ibly: imperceptibly→imperceptible (stem+ible), incontrovertibly→incontrovertible
  { suffix: 'ibly',       minStem: 4, candidates: s => [s, s + 'ible', s + 'e'] },
  { suffix: 'iful',       minStem: 3, candidates: s => [s + 'y', s] },
  // -ible/-able: try stem+ate (abdicable→abdicate) before plain stem/stem+e
  { suffix: 'ible',       minStem: 4, candidates: s => [s + 'ate', s, s + 'e'] },
  { suffix: 'able',       minStem: 4, candidates: s => [s + 'ate', s, s + 'e'] },
  { suffix: 'ious',       minStem: 4, candidates: s => [s, s + 'e'] },
  { suffix: 'eous',       minStem: 4, candidates: s => [s, s + 'e'] },
  // -ancy: accountancy→accountant, infancy→infant (drop the "t", add "ancy")
  { suffix: 'ancy',       minStem: 3, candidates: s => [s + 'ant', s, s + 'ance'] },
  { suffix: 'ance',       minStem: 4, candidates: s => [s, s + 'e'] },
  { suffix: 'ence',       minStem: 4, candidates: s => [s, s + 'e'] },
  { suffix: 'ally',       minStem: 4, candidates: s => [s + 'al', s] },
  { suffix: 'ical',       minStem: 4, candidates: s => [s, s + 'e'] },
  { suffix: 'ship',       minStem: 4, candidates: s => [s] },
  { suffix: 'edly',       minStem: 4, candidates: s => [s, s + 'e', dedoubled(s)] },
  { suffix: 'ling',       minStem: 4, candidates: s => [s, s + 'e'] },
  { suffix: 'sion',       minStem: 3, candidates: s => [s + 'd', s + 'de', s + 't', s] },
  { suffix: 'tion',       minStem: 3, candidates: s => [s + 'e', s] },
  // -ology: thereology→there (ther+e), terminology→term etc.
  { suffix: 'ology',      minStem: 4, candidates: s => [s, s + 'e'] },
  { suffix: 'ism',        minStem: 3, candidates: s => [s, s + 'e'] },
  // -ist: try stem+y before plain stem/stem+e (agrostologist→agrostology)
  { suffix: 'ist',        minStem: 3, candidates: s => [s, s + 'e', s + 'y'] },
  { suffix: 'ity',        minStem: 3, candidates: s => [s, s + 'e'] },
  { suffix: 'dom',        minStem: 3, candidates: s => [s] },
  { suffix: 'ure',        minStem: 3, candidates: s => [s, s + 'e'] },
  // -hood: childhood→child, likelihood→likely (iToY)
  { suffix: 'hood',       minStem: 3, candidates: s => [s, s + 'e', iToY(s)] },
  // -some: troublesome→trouble, wearisome→weary (iToY)
  { suffix: 'some',       minStem: 3, candidates: s => [s, s + 'e', dedoubled(s), iToY(s)] },
  { suffix: 'ion',        minStem: 3, candidates: s => [s, s + 'e', s + 'te'] },
  { suffix: 'ing',        minStem: 3, candidates: s => [s, s + 'e', dedoubled(s)] },
  { suffix: 'ish',        minStem: 3, candidates: s => [s, s + 'e'] },
  { suffix: 'ful',        minStem: 3, candidates: s => [s, s + 'e'] },
  { suffix: 'ous',        minStem: 3, candidates: s => [s, s + 'e'] },
  { suffix: 'ive',        minStem: 3, candidates: s => [s + 'e', s] },
  { suffix: 'ant',        minStem: 3, candidates: s => [s, s + 'e'] },
  { suffix: 'ent',        minStem: 3, candidates: s => [s, s + 'e'] },
  // -ic: haemic→haem, syndactylic→syndactyl (if in dict)
  { suffix: 'ic',         minStem: 3, candidates: s => [s, s + 'e'] },
  // -ory: narratory→narrate, advisory→advise, obligatory→obligate.
  // minStem 5 (not 3) — factory→"fact" and history→"hist" are false
  // links at minStem 3; the shortest legitimate stems (advis-, narrat-)
  // are 5+ chars.
  { suffix: 'ory',        minStem: 5, candidates: s => [s + 'e', s] },
  // -cy: irrelevancy→irrelevance (stem+e), urgency→urge etc.
  { suffix: 'cy',         minStem: 3, candidates: s => [s, s + 'e', s + 'ce'] },
  // -ily: bawdily→bawdy, happily→happy
  { suffix: 'ily',        minStem: 3, candidates: s => [s + 'y', s] },
  { suffix: 'ied',        minStem: 3, candidates: s => [s + 'y'] },
  { suffix: 'ies',        minStem: 2, candidates: s => [s + 'y'] },
  { suffix: 'est',        minStem: 3, candidates: s => [s, s + 'e'] },
  // -er: try iToY last (accompanier→accompany)
  { suffix: 'er',         minStem: 3, candidates: s => [s, s + 'e', iToY(s)] },
  { suffix: 'en',         minStem: 3, candidates: s => [s, s + 'e'] },
  { suffix: 'al',         minStem: 3, candidates: s => [s, s + 'e'] },
  { suffix: 'ar',         minStem: 3, candidates: s => [s, s + 'e'] },
  { suffix: 'or',         minStem: 3, candidates: s => [s, s + 'e'] },
  // -ess: lioness→lion, princess→prince, goddess→god (dedoubled)
  { suffix: 'ess',        minStem: 3, candidates: s => [s, s + 'e', dedoubled(s)] },
  // -eer/-ee: auctioneer→auction, employee→employ. minStem 4 avoids
  // short accidental stems (career→"car", fee→"f").
  { suffix: 'eer',        minStem: 4, candidates: s => [s, s + 'e'] },
  { suffix: 'ee',         minStem: 4, candidates: s => [s, s + 'e'] },
  // -let: diminutive (hooklet→hook, booklet→book). Some -let words
  // aren't true diminutives (e.g. gauntlet→"gaunt") and will resolve to
  // an unrelated same-spelling word; accepted as the same class of
  // imprecision already tolerated by the -ic/-or/-ar rules above.
  // (-kin was tried and dropped: napkin→"nap", pumpkin→"pump", and
  // bodkin→"bode" were false links outnumbering genuine hits like
  // ladkin/lambkin at every minStem that still caught the real ones.)
  { suffix: 'let',        minStem: 4, candidates: s => [s, s + 'e'] },
  { suffix: 'ly',         minStem: 3, candidates: s => [s, s + 'e', iToY(s)] },
  { suffix: 'ed',         minStem: 2, candidates: s => [s, s + 'e', dedoubled(s)] },
  { suffix: 'es',         minStem: 2, candidates: s => [s, s + 'e'] },
  { suffix: 's',          minStem: 2, candidates: s => [s] },
  { suffix: "'s",         minStem: 2, candidates: s => [s] },
];

/**
 * Prefixes to strip when looking up a derived token.
 * Ordered longest-first so that "super" is tried before "un".
 */
// 're' was tried and dropped: at only 2 characters it collides with far too
// many unrelated words (REPORT→"port", REMAIN→"main", RECORD→"cord",
// REMOTE→"mote", RECENT→"cent" are all false links) — a much higher
// false-positive rate than the other prefixes below, and on much more
// common, visible words.
export const DERIVATIONAL_PREFIXES: string[] = [
  'counter', 'under', 'super', 'fore', 'over', 'non', 'mis', 'out', 'un', 'dis', 'pro', 'im', 'in',
];
