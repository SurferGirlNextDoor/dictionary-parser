/**
 * Turns a parsed variant into display-ready app sections:
 *   - hard-wrapped source lines are unwrapped into flowing text
 *   - usage markers ([Obs.], [Colloq.]…) become labels instead of inline text
 *   - inline usage examples ("…; as, a happy venture") become `example` sections
 *   - attributed quotations ("…of them. Boyle.") become `quote` sections
 *   - every resolvable word becomes a [text, appWordId] segment
 *
 * Examples and quotes directly follow the sense they belong to, so the UI can
 * group them under it.
 */

import { normalizeSpecialChars, resolveTokenId } from '../parseWords';
import { SectionExport, VariantExport } from '../wordDataTypes';
import { AppSection, AppSectionType, AppVariant, Segment, UsageLabel } from './appDataTypes';
import { extractUsageLabels } from './usageLabels';

const SENSE_TYPES: ReadonlySet<string> = new Set(['defn', 'numbered', 'lettered']);

export interface LinkContext {
  loweredWordToWordId: Map<string, string>;
  /** Parser UUID → app word id. */
  toAppId: (uuid: string) => string | undefined;
  /** App id of the word being formatted (never linked to itself). */
  selfAppId: string;
}

// ─── Text cleanup ────────────────────────────────────────────────────────────

/** Joins hard-wrapped lines. A line ending in "letter-" continues the same word. */
export function unwrap(text: string): string {
  return text
    .split('\n')
    .map(l => l.trim())
    .filter(Boolean)
    .reduce((acc, line) => {
      if (!acc) return line;
      return /[A-Za-z]-$/.test(acc) ? acc + line : `${acc} ${line}`;
    }, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

// ─── Segmenting + linking ────────────────────────────────────────────────────

// Letters include Latin-1 accents and ligatures so "Æsculapian" stays one token.
const TOKEN_PATTERN = /[A-Za-zÀ-ÖØ-öø-ÿ][A-Za-zÀ-ÖØ-öø-ÿ'-]*[A-Za-zÀ-ÖØ-öø-ÿ]|[A-Za-zÀ-ÖØ-öø-ÿ]/g;

export function segmentText(text: string, ctx: LinkContext): Segment[] {
  const segments: Segment[] = [];
  let plain = '';
  let last = 0;
  TOKEN_PATTERN.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = TOKEN_PATTERN.exec(text)) !== null) {
    const token = match[0];
    // Trailing apostrophes/hyphens are punctuation, not part of the word.
    const word = token.replace(/['-]+$/, '');
    const letters = word.replace(/[^A-Za-zÀ-ÖØ-öø-ÿ]/g, '');
    let appId: string | undefined;
    if (letters.length >= 2) {
      const uuid = resolveTokenId(normalizeSpecialChars(word), ctx.loweredWordToWordId);
      appId = uuid ? ctx.toAppId(uuid) : undefined;
    }
    if (appId && appId !== ctx.selfAppId) {
      plain += text.slice(last, match.index);
      if (plain) segments.push(plain);
      plain = '';
      segments.push([word, appId]);
      last = match.index + word.length;
    }
  }
  plain += text.slice(last);
  if (plain) segments.push(plain);
  return segments;
}

// ─── Splitting senses into definition / example / quote ─────────────────────

/** First words that mark a cross-reference or definition sentence, never an author. */
const NON_AUTHOR_WORDS = new Set([
  'See', 'Cf', 'Same', 'Called', 'Also', 'So', 'Hence', 'Syn', 'Note', 'Compare', 'As', 'In', 'The', 'A', 'An',
  'It', 'This', 'Used', 'Written', 'Formerly', 'Sometimes', 'Usually', 'Often', 'Esp', 'Especially', 'Opposed',
  'Spelt', 'Spelled', 'Abbrev', 'Pl', 'Fem', 'Masc', 'Etym', 'Defn', 'Thus', 'Or', 'And', 'Of', 'To', 'By', 'For',
]);

const ATTRIBUTION_PATTERN = new RegExp(
  String.raw`^([\s\S]*?[.!?;,:'")\]”])\s+` +
    String.raw`((?:[A-Z][A-Za-z'&]*\.?|\d[\d.:,]*)` +
    String.raw`(?:\s+(?:[A-Z][A-Za-z'&]*\.?|[ivxlcdm]+\.?|\d[\d.:,]*\.?|of|de|von|van|the|and|in|on)){0,6})$`,
);

/** Splits "quoted text. Author." into its parts, or undefined if the block isn't an attributed quote. */
export function splitAttribution(block: string): { text: string; cite: string } | undefined {
  const m = block.match(ATTRIBUTION_PATTERN);
  if (!m) return undefined;
  const [, text, cite] = m;
  if (!cite.endsWith('.') || cite.length > 45 || text.trim().length < 15) return undefined;
  const firstWord = cite.split(/[\s.]/)[0];
  if (NON_AUTHOR_WORDS.has(firstWord)) return undefined;
  // "…in the U. S." is an abbreviation, not "U." quoted by "S.": the quote may not end
  // on a lone initial, and the citation must end in a name (2+ letters) or a number.
  if (/\b[A-Z]\.$/.test(text.trim())) return undefined;
  const lastToken = cite.trim().split(/\s+/).pop()!;
  if (!/^(?:[A-Za-z'&]{2,}|\d[\d.:,]*)\.$/.test(lastToken)) return undefined;
  return { text: text.trim(), cite };
}

/**
 * Splits a sense's raw (still wrapped) text into blocks. A new block starts on
 * a line that begins a sentence right after a line that ended one — which is
 * how Webster's lays out quotations and run-in phrase definitions.
 */
function splitBlocks(raw: string): string[] {
  const lines = raw.split('\n').filter(l => l.trim());
  const blocks: string[][] = [];
  for (const line of lines) {
    const current = blocks[blocks.length - 1];
    const prev = current?.[current.length - 1]?.trim() ?? '';
    const startsNew = !current
      || (/[.!?]["')\]”]?$/.test(prev) && /^\s*(?:["'(“]?[A-Z]|--)/.test(line));
    if (startsNew) blocks.push([line]);
    else current.push(line);
  }
  return blocks.map(b => unwrap(b.join('\n')));
}

const EXAMPLE_SPLIT = /;\s+as,\s+/;

function splitExample(text: string): { defn: string; example?: string } {
  const m = text.match(EXAMPLE_SPLIT);
  if (!m || m.index === undefined) return { defn: text };
  const defn = text.slice(0, m.index).trim();
  const example = text.slice(m.index + m[0].length).trim();
  if (!defn || example.length < 3) return { defn: text };
  return { defn: /[.!?]$/.test(defn) ? defn : `${defn}.`, example };
}

function formatSense(section: SectionExport, ctx: LinkContext): AppSection[] {
  const { labels, text: withoutMarkers } = extractUsageLabels(section.text);
  const blocks = splitBlocks(withoutMarkers);
  const out: AppSection[] = [];
  if (blocks.length === 0) {
    const empty: AppSection = { type: section.type as AppSectionType, t: [] };
    if (section.marker) empty.marker = section.marker;
    if (labels.length) empty.usage = labels;
    return [empty];
  }

  blocks.forEach((block, i) => {
    if (i > 0) {
      const quote = splitAttribution(block);
      if (quote) {
        out.push({ type: 'quote', cite: quote.cite, t: segmentText(quote.text, ctx) });
        return;
      }
    }
    const { defn, example } = splitExample(block);
    const sense: AppSection = { type: section.type as AppSectionType, t: segmentText(defn, ctx) };
    // The marker and labels belong to the sense's first block only; later
    // blocks are run-in phrase definitions that continue the same sense.
    if (i === 0) {
      if (section.marker) sense.marker = section.marker;
      if (labels.length) sense.usage = labels;
    }
    out.push(sense);
    if (example) out.push({ type: 'example', t: segmentText(example, ctx) });
  });

  return out;
}

function formatOther(section: SectionExport, ctx: LinkContext): AppSection {
  const out: AppSection = { type: section.type as AppSectionType, t: segmentText(unwrap(section.text), ctx) };
  if (section.marker && section.type !== 'etym') out.marker = section.marker;
  return out;
}

export interface FormattedVariant {
  variant: AppVariant;
  /** Usage labels per definition sense (variant labels included), for `bygone`. */
  senseLabels: UsageLabel[][];
}

export function formatVariant(variant: VariantExport, ctx: LinkContext): FormattedVariant {
  const { labels: variantLabels, text: pronunciation } = extractUsageLabels(unwrap(variant.pronunciation));
  const sections: AppSection[] = [];
  const senseLabels: UsageLabel[][] = [];

  for (const section of variant.sections) {
    if (SENSE_TYPES.has(section.type)) {
      const formatted = formatSense(section, ctx);
      sections.push(...formatted);
      senseLabels.push([...variantLabels, ...(formatted[0]?.usage ?? [])]);
    } else {
      sections.push(formatOther(section, ctx));
    }
  }

  const out: AppVariant = { pronunciation, sections };
  if (variant.partsOfSpeech?.length) out.pos = variant.partsOfSpeech;
  if (variant.etymLanguages?.length) out.origins = variant.etymLanguages;
  if (variantLabels.length) out.usage = variantLabels;
  return { variant: out, senseLabels };
}
