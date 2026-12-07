/**
 * The Landscapes taxonomy: continents → (realms) → regions.
 * This is curation, not computation — tune labels and groupings here.
 *
 * Deliberately excluded: business-name themes (landscapes/by-theme*),
 * AFINN connotation, landscapes/candidates, placeNouns.txt.
 */

import { VOICE_REALMS } from './voices';

export interface ContinentDef {
  id: string;
  label: string;
  realms?: { id: string; label: string }[];
}

export const CONTINENTS: ContinentDef[] = [
  {
    id: 'knowledge',
    label: 'Fields of Knowledge',
    realms: [
      { id: 'living', label: 'Living World' },
      { id: 'body', label: 'Body & Healing' },
      { id: 'earth', label: 'Earth & Sky' },
      { id: 'matter', label: 'Matter & Force' },
      { id: 'number', label: 'Number & Measure' },
      { id: 'sea', label: 'Sea & Navigation' },
      { id: 'arms', label: 'Arms & Heraldry' },
      { id: 'faith', label: 'Faith, Myth & Antiquity' },
      { id: 'society', label: 'Law, Trade & Peoples' },
      { id: 'arts', label: 'Arts, Crafts & Machines' },
      { id: 'mind', label: 'Language & Thought' },
      { id: 'misc', label: 'Other Fields' },
    ],
  },
  {
    id: 'origins',
    label: 'Origins',
    realms: [
      { id: 'classical', label: 'Classical' },
      { id: 'romance', label: 'Romance' },
      { id: 'germanic', label: 'Germanic' },
      { id: 'norse', label: 'Norse' },
      { id: 'celtic', label: 'Celtic' },
      { id: 'far', label: 'Farther Shores' },
    ],
  },
  { id: 'voices', label: 'Voices', realms: VOICE_REALMS },
  { id: 'grammar', label: 'Grammar Plains' },
  { id: 'feelings', label: 'Feelings' },
  { id: 'usage', label: 'Time & Place' },
  { id: 'forms', label: 'Word Forms' },
  { id: 'uncharted', label: 'Uncharted Waters' },
];

export const SUBJECT_REALMS: Record<string, string> = {
  Botany: 'living', Zoology: 'living', Biology: 'living', Horticulture: 'living', Agriculture: 'living',
  Paleontology: 'living', Conchology: 'living', Entomology: 'living', Ichthyology: 'living', Ornithology: 'living',
  Anatomy: 'body', Physiology: 'body', Medicine: 'body', Surgery: 'body', Pathology: 'body', Pharmacy: 'body',
  Phrenology: 'body',
  Geology: 'earth', Mineralogy: 'earth', Crystallography: 'earth', Geography: 'earth', Meteorology: 'earth',
  Astronomy: 'earth', Astrology: 'earth', Mining: 'earth',
  Mathematics: 'number', Algebra: 'number', Arithmetic: 'number', Geometry: 'number', Trigonometry: 'number',
  Surveying: 'number',
  Physics: 'matter', Mechanics: 'matter', Optics: 'matter', Electricity: 'matter', Hydraulics: 'matter',
  Chemistry: 'matter', Telegraphy: 'matter',
  Nautical: 'sea', Navigation: 'sea',
  Military: 'arms', Fortification: 'arms', Gunnery: 'arms', Heraldry: 'arms', Pyrotechnics: 'arms',
  Ecclesiastical: 'faith', Theology: 'faith', Scripture: 'faith', Mythology: 'faith', Antiquity: 'faith',
  Law: 'society', 'Feudal Law': 'society', Commerce: 'society', Numismatics: 'society', Ethnology: 'society',
  Architecture: 'arts', Music: 'arts', Painting: 'arts', Sculpture: 'arts', Printing: 'arts', Typography: 'arts',
  Photography: 'arts', Carpentry: 'arts', Machinery: 'arts', Engineering: 'arts', Metallurgy: 'arts',
  Dyeing: 'arts', Cookery: 'arts', Manege: 'arts', Falconry: 'arts',
  Grammar: 'mind', Rhetoric: 'mind', Philology: 'mind', Phonetics: 'mind', Logic: 'mind', Metaphysics: 'mind',
  Philosophy: 'mind', Ethics: 'mind',
};

export const ORIGIN_REALMS: Record<string, string> = {
  Latin: 'classical', Greek: 'classical',
  French: 'romance', Italian: 'romance', Spanish: 'romance', Portuguese: 'romance', 'Provençal': 'romance',
  Romance: 'romance',
  'Anglo-Saxon': 'germanic', Saxon: 'germanic', German: 'germanic', Dutch: 'germanic', Gothic: 'germanic',
  Teutonic: 'germanic',
  Icelandic: 'norse', Danish: 'norse', Swedish: 'norse', Norwegian: 'norse',
  Welsh: 'celtic', Irish: 'celtic', Gaelic: 'celtic',
  Hebrew: 'far', Persian: 'far', Sanskrit: 'far', Turkish: 'far', Russian: 'far', Slavonic: 'far',
  Japanese: 'far', Arabic: 'far',
};

/** Fixed (non-subject, non-origin) regions, in display order per continent. */
export const FIXED_REGIONS: { id: string; continent: string; label: string }[] = [
  { id: 'subject-untagged-technical', continent: 'knowledge', label: 'Technical (untagged)' },
  { id: 'pos-noun', continent: 'grammar', label: 'Nouns' },
  { id: 'pos-verb', continent: 'grammar', label: 'Verbs' },
  { id: 'pos-adjective', continent: 'grammar', label: 'Adjectives' },
  { id: 'pos-adverb', continent: 'grammar', label: 'Adverbs' },
  { id: 'pos-verbForm', continent: 'grammar', label: 'Verb Forms' },
  { id: 'pos-function', continent: 'grammar', label: 'Small Words' },
  { id: 'feeling-direct', continent: 'feelings', label: 'Feelings' },
  { id: 'feeling-kindred', continent: 'feelings', label: 'Kindred Feelings' },
  { id: 'usage-obsolete', continent: 'usage', label: 'Obsolete & Archaic' },
  { id: 'usage-rare', continent: 'usage', label: 'Rare & Poetic' },
  { id: 'usage-regional', continent: 'usage', label: 'Regional & Dialect' },
  { id: 'usage-colloquial', continent: 'usage', label: 'Colloquial & Slang' },
  { id: 'usage-recent', continent: 'usage', label: 'New in 1913' },
  { id: 'form-phrase', continent: 'forms', label: 'Phrases' },
  { id: 'form-hyphenated', continent: 'forms', label: 'Hyphenated Compounds' },
  { id: 'form-compound', continent: 'forms', label: 'Closed Compounds' },
  { id: 'form-affix', continent: 'forms', label: 'Prefixes & Combining Forms' },
  { id: 'form-pointer', continent: 'forms', label: 'Variants & Pointers' },
  { id: 'form-family', continent: 'forms', label: 'Word Families' },
  // Uncharted words (no region outside Grammar), split by how common they are.
  { id: 'uncharted-shallows', continent: 'uncharted', label: 'Sunlit Shallows' },
  { id: 'uncharted-open', continent: 'uncharted', label: 'Open Sea' },
  { id: 'uncharted-deep', continent: 'uncharted', label: 'Deep Waters' },
];

/** Webster's part-of-speech abbreviations → grammar region groups. */
export const POS_GROUPS: Record<string, 'noun' | 'verb' | 'adjective' | 'adverb' | 'verbForm' | 'function'> = {
  'n.': 'noun',
  'v.': 'verb',
  'v.t.': 'verb',
  'v.i.': 'verb',
  'adj.': 'adjective',
  'adv.': 'adverb',
  'p.pr.': 'verbForm',
  'p.p.': 'verbForm',
  'imp.': 'verbForm',
  'prep.': 'function',
  'conj.': 'function',
  'interj.': 'function',
};
