/**
 * Extracts subject/field tags from definition text by detecting standard
 * Webster's field abbreviations like (Bot.), (Chem.), (Med.), (Naut.), etc.
 */

// Maps abbreviated subject labels to their normalized display names.
export const SUBJECT_ABBREVIATIONS: Record<string, string> = {
  Anat: 'Anatomy',
  Agric: 'Agriculture',
  Alg: 'Algebra',
  Antiq: 'Antiquity',
  Arch: 'Architecture',
  Arith: 'Arithmetic',
  Astrol: 'Astrology',
  Astron: 'Astronomy',
  Biol: 'Biology',
  Bot: 'Botany',
  Carp: 'Carpentry',
  Chem: 'Chemistry',
  Com: 'Commerce',
  Conch: 'Conchology',
  Cookery: 'Cookery',
  Crystallog: 'Crystallography',
  Dyeing: 'Dyeing',
  Eccl: 'Ecclesiastical',
  Elec: 'Electricity',
  Engin: 'Engineering',
  Entom: 'Entomology',
  Eth: 'Ethics',
  Ethnol: 'Ethnology',
  Falconry: 'Falconry',
  Feud: 'Feudal Law',
  Fort: 'Fortification',
  Geog: 'Geography',
  Geol: 'Geology',
  Geom: 'Geometry',
  Gram: 'Grammar',
  Gun: 'Gunnery',
  Her: 'Heraldry',
  Hort: 'Horticulture',
  Hydraul: 'Hydraulics',
  Ichth: 'Ichthyology',
  Law: 'Law',
  Log: 'Logic',
  Mach: 'Machinery',
  Man: 'Manege',
  Math: 'Mathematics',
  Mech: 'Mechanics',
  Med: 'Medicine',
  Metal: 'Metallurgy',
  Metaph: 'Metaphysics',
  Meteor: 'Meteorology',
  Mil: 'Military',
  Min: 'Mineralogy',
  Mining: 'Mining',
  Mus: 'Music',
  Myth: 'Mythology',
  Naut: 'Nautical',
  Nav: 'Navigation',
  Numis: 'Numismatics',
  Opt: 'Optics',
  Ornith: 'Ornithology',
  Paint: 'Painting',
  Paleon: 'Paleontology',
  Pathol: 'Pathology',
  Pharm: 'Pharmacy',
  Philol: 'Philology',
  Philos: 'Philosophy',
  Phon: 'Phonetics',
  Photog: 'Photography',
  Phrenol: 'Phrenology',
  Phys: 'Physics',
  Physiol: 'Physiology',
  Print: 'Printing',
  Pyrotech: 'Pyrotechnics',
  Rhet: 'Rhetoric',
  Script: 'Scripture',
  Sculp: 'Sculpture',
  Surg: 'Surgery',
  Surv: 'Surveying',
  Teleg: 'Telegraphy',
  Theol: 'Theology',
  Trig: 'Trigonometry',
  Typog: 'Typography',
  Zo: 'Zoology',
  Zool: 'Zoology',
  // Spelling variants Webster's actually uses. `Zoöl.` alone tags ~10,000
  // entries; without it Zoology looked like a 30-word subject.
  'Zoöl': 'Zoology',
  'Zoö': 'Zoology',
  'Zoöll': 'Zoology',
  Paleont: 'Paleontology',
  Cryst: 'Crystallography',
  Crystal: 'Crystallography',
  Crystalloq: 'Crystallography',
  Bacteriol: 'Biology',
  Electr: 'Electricity',
};

// "(R.)" / "[R.]" (rare) is a usage label, not a field of knowledge, so it is
// deliberately not a subject. Usage labels are extracted by app/usageLabels.ts.

// Sorted longest-first so multi-char abbreviations match before single-char prefixes.
const sortedAbbrevs = Object.keys(SUBJECT_ABBREVIATIONS).sort((a, b) => b.length - a.length);

// Pattern: matches abbreviations followed by a period, often in parentheses or at start of definition.
// We look for the abbreviation preceded by ( or start-of-line/whitespace and followed by a period.
const SUBJECT_PATTERN = new RegExp(
  `(?:^|[\\s(])(?:${sortedAbbrevs.join('|')})\\.`,
  'gm'
);

/**
 * Scans definition text and returns an array of detected subject/field tags.
 * Returns unique subjects in the order first encountered.
 */
export function extractSubjects(definitionText: string): string[] {
  const seen = new Set<string>();
  const subjects: string[] = [];

  SUBJECT_PATTERN.lastIndex = 0;
  let match;
  while ((match = SUBJECT_PATTERN.exec(definitionText)) !== null) {
    // Extract the abbreviation from the match (strip leading whitespace/paren and trailing period)
    const raw = match[0].trim().replace(/^[(]/, '').replace(/\.$/, '');
    const subject = SUBJECT_ABBREVIATIONS[raw];
    if (subject && !seen.has(subject)) {
      seen.add(subject);
      subjects.push(subject);
    }
  }

  return subjects;
}
