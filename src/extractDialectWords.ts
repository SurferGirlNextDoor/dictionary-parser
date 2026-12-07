/**
 * Landscape-only detector for regional, dialectal, and colloquial
 * vocabulary — a sibling of the archaic/rare classifier in
 * extractArchaicWords.ts, but semantically distinct: a word marked
 * [Scot.] or [Colloq.] isn't obsolete, it's just non-standard/regional
 * usage. Runs against already-serialized wordDisplayData; not part of
 * the core parser schema.
 */

const DIALECT_MARKERS = ['[prov. eng.]', '[scot.]', '[local]', '[colloq.]', '[dial.]', '[u.s.]', '[eng.]'];

interface VariantLike {
  sections: { type: string; text: string }[];
}

interface WordLike {
  variants: VariantLike[];
}

/** True if any definition sense carries a regional/dialectal/colloquial usage marker. */
export function isDialectOrColloquial(word: WordLike): boolean {
  const sections = word.variants.flatMap(v =>
    v.sections.filter(s => ['defn', 'numbered', 'lettered'].includes(s.type))
  );
  return sections.some(s => {
    const text = (s.text ?? '').toLowerCase();
    return DIALECT_MARKERS.some(m => text.includes(m));
  });
}
