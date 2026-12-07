import fs from 'fs';
import { Command } from 'commander';
import { cleanCharacters } from './cleanCharacters';
import { cleanDefinitionTestingFiles } from './parseDefinition';
import { cleanWordTestingFiles, separateWords } from './separateWords';
import { parseWords, findInflectedWordId } from './parseWords';
import { partitionWordList } from './partitionWordList';
import { createWordDataForPartition } from './createWordDataForPartition';
import { buildPartOfSpeechLookup } from './buildPartOfSpeechLookup';
import { computeComponents } from './computeComponents';
import { extractSubjects } from './extractSubjects';
import { extractSeeAlso } from './extractSeeAlso';
import { extractAntonyms } from './extractAntonyms';
import { computeWordFamilies } from './computeWordFamilies';
import { computeWordComplexity } from './computeComplexity';
import { computeFrequencyTiers } from './computeFrequencyTiers';
import { computeDefinitionDifficulty } from './computeDefinitionDifficulty';
import { computeSimilarity } from './computeSimilarity';
import { estimateSyllables } from './computeSyllables';
import { computeStats } from './computeStats';
import { resolveThesaurusWords } from './resolveThesaurusWords';
import { WordExportData, WordOutputData } from './wordDataTypes';
import { optimizeTokenLookup } from './optimizeTokenLookup';
import { exportAppData } from './app/exportAppData';

// --- CLI setup ---
const program = new Command();
program
  .name('dictionary-parser')
  .description('Parses the Project Gutenberg Webster\'s dictionary into structured JSON')
  .version('2.0.0')
  .option('-i, --input <path>', 'Input dictionary text file', './data/gutenbergWebstersDictionaryFixed.txt')
  .option('-o, --output <dir>', 'Output directory', './output')
  .option('--verbose', 'Enable verbose logging', false)
  .option('--validate', 'Run validation passes (dual-pass word check)', true)
  .option('--skip-similarity', 'Skip the expensive similarity computation', false)
  .option('--skip-edges', 'Skip the edge list export', false)
  .option('--skip-app-export', 'Skip the app-template WordsTable export (output/app)', false)
  .option('--app-subsets <letters>', 'Comma-separated letter subsets to also export for test stages, e.g. "FG" → output/app-fg', 'FG')
  .parse(process.argv);

const opts = program.opts();
const dictionaryDataPath = opts.input;
const outputDir = opts.output;
const verbose = opts.verbose;
const skipSimilarity = opts.skipSimilarity;
const skipEdges = opts.skipEdges;
const skipAppExport = opts.skipAppExport;
const appSubsets: string[] = String(opts.appSubsets ?? '')
  .split(',')
  .map((letters: string) => letters.trim())
  .filter(Boolean);

// Output file paths.
const spellingsToWordIdsPathPrefix = `${outputDir}/spellingsToWordIds#`;
const wordsDataPathPrefix = `${outputDir}/wordDisplayData#`;

// --- Pipeline ---

console.log('Dictionary Parser v2.0.0');
console.log(`Input: ${dictionaryDataPath}`);
console.log(`Output: ${outputDir}`);
console.log('');

// Delete generated data from the last run.
cleanWordTestingFiles();
cleanDefinitionTestingFiles();

// Read the input file.
console.log('Reading input file...');
const rawDictionaryData = fs.readFileSync(dictionaryDataPath, 'utf-8');

// Clean the data.
console.log('Cleaning characters...');
const dictionaryData = cleanCharacters(rawDictionaryData);

// Separate the words and definition sections.
console.log('Separating words...');
const { wordIdToRawWord, wordIdList } = separateWords(dictionaryData);
console.log(`  Found ${wordIdList.length.toLocaleString()} words`);

// Parse words into structured format with reverse lookups.
console.log('Parsing definitions and building reverse lookups...');
const { wordIdToWord, wordIdToWordExport, unresolvedThesaurusWords, loweredWordToWordId } = parseWords(wordIdToRawWord, wordIdList);
console.log(`  Unresolved thesaurus words: ${unresolvedThesaurusWords.size}`);

// Ensure the output directory exists.
fs.mkdirSync(outputDir, { recursive: true });

// --- Enrichment: Subject/field tags ---
console.log('Extracting subjects...');
const subjectCounts: Record<string, number> = {};
for (const wordId of wordIdList) {
  const word = wordIdToWordExport[wordId];
  if (!word) continue;
  // Field markers like "(Biol.)" are often embedded in the pronunciation
  // line itself (e.g. "A`ër*o"bic, a. (Biol.)") rather than in a dedicated
  // etym section, so it must be scanned too.
  const allText = word.variants.map(v =>
    [v.pronunciation, ...v.sections.map(s => s.text)].join('\n')
  ).join('\n');
  const subjects = extractSubjects(allText);
  if (subjects.length > 0) {
    word.subjects = subjects;
    for (const s of subjects) {
      subjectCounts[s] = (subjectCounts[s] ?? 0) + 1;
    }
  }
}

// --- Enrichment: Top-level etymLanguages and allPartsOfSpeech ---
console.log('Merging etymology languages and parts of speech to top level...');
const etymLanguageCounts: Record<string, number> = {};
const partOfSpeechCounts: Record<string, number> = {};
for (const wordId of wordIdList) {
  const word = wordIdToWordExport[wordId];
  if (!word) continue;

  const allPos = new Set<string>();
  const allEtym = new Set<string>();
  for (const variant of word.variants) {
    if (variant.partsOfSpeech) {
      for (const pos of variant.partsOfSpeech) {
        allPos.add(pos);
      }
    }
    if (variant.etymLanguages) {
      for (const lang of variant.etymLanguages) {
        allEtym.add(lang);
      }
    }
  }

  if (allPos.size > 0) {
    word.allPartsOfSpeech = Array.from(allPos);
    for (const pos of allPos) {
      partOfSpeechCounts[pos] = (partOfSpeechCounts[pos] ?? 0) + 1;
    }
  }
  if (allEtym.size > 0) {
    word.allEtymLanguages = Array.from(allEtym);
    for (const lang of allEtym) {
      etymLanguageCounts[lang] = (etymLanguageCounts[lang] ?? 0) + 1;
    }
  }
}

// --- Enrichment: See Also extraction ---
console.log('Extracting see-also references...');
for (const wordId of wordIdList) {
  const word = wordIdToWordExport[wordId];
  if (!word) continue;
  const allText = word.variants.map(v =>
    v.sections.map(s => s.text).join('\n')
  ).join('\n');
  const seeAlso = extractSeeAlso(allText, loweredWordToWordId);
  if (seeAlso.length > 0) {
    word.seeAlso = seeAlso;
  }
}

// --- Enrichment: Antonym extraction ---
console.log('Extracting antonyms...');
for (const wordId of wordIdList) {
  const word = wordIdToWordExport[wordId];
  if (!word) continue;
  const allText = word.variants.map(v =>
    v.sections.map(s => s.text).join('\n')
  ).join('\n');
  const antonyms = extractAntonyms(allText, loweredWordToWordId);
  if (antonyms.length > 0) {
    word.antonyms = antonyms;
  }
}

// --- Enrichment: Word families ---
console.log('Computing word families...');
const wordFamilies = computeWordFamilies(wordIdList, wordIdToRawWord, loweredWordToWordId);
for (const [wordId, baseWordId] of wordFamilies.wordIdToBaseWordId) {
  if (wordIdToWordExport[wordId]) {
    wordIdToWordExport[wordId].baseWordId = baseWordId;
  }
}
for (const [baseId, members] of wordFamilies.baseWordIdToFamily) {
  if (wordIdToWordExport[baseId]) {
    // Store family members excluding the base itself.
    const familyMembers = members.filter(id => id !== baseId);
    if (familyMembers.length > 0) {
      wordIdToWordExport[baseId].familyWordIds = familyMembers;
    }
  }
}
console.log(`  Found ${wordFamilies.baseWordIdToFamily.size} word families`);

// --- Enrichment: Complexity score ---
console.log('Computing complexity scores...');
for (const wordId of wordIdList) {
  const word = wordIdToWordExport[wordId];
  if (!word) continue;
  const complexity = computeWordComplexity(word);
  word.complexityScore = complexity.score;
}

// --- Enrichment: Frequency tiers ---
console.log('Computing frequency tiers...');
const refCountMap = new Map<string, number>();
for (const wordId of wordIdList) {
  const word = wordIdToWordExport[wordId];
  if (word) refCountMap.set(wordId, word.referenceCount);
}
const frequencyTiers = computeFrequencyTiers(refCountMap);
for (const [wordId, tier] of frequencyTiers) {
  if (wordIdToWordExport[wordId]) {
    wordIdToWordExport[wordId].frequencyTier = tier;
  }
}

// --- Enrichment: Definition difficulty ---
console.log('Computing definition difficulty...');
for (const wordId of wordIdList) {
  const word = wordIdToWordExport[wordId];
  if (!word) continue;
  const difficulty = computeDefinitionDifficulty(word);
  word.definitionDifficulty = difficulty.resolutionRate;
}

// --- Enrichment: Syllable count ---
console.log('Estimating syllable counts...');
const syllableCounts = new Map<string, number>();
for (const wordId of wordIdList) {
  const word = wordIdToWordExport[wordId];
  if (!word) continue;
  const rawWord = wordIdToRawWord[wordId];
  const pronunciation = rawWord.variants[0]?.pronunciation ?? '';
  const syllables = estimateSyllables(word.spellings, pronunciation);
  word.syllableCount = syllables;
  syllableCounts.set(wordId, syllables);
}

// --- Connected components ---
console.log('Computing connected components...');
const { wordIdToComponentId, summary: componentSummary } = computeComponents(wordIdList, wordIdToWordExport);
wordIdList.forEach(wordId => {
  if (wordIdToWordExport[wordId]) {
    wordIdToWordExport[wordId].componentId = wordIdToComponentId.get(wordId) ?? 0;
  }
});
fs.writeFileSync(`${outputDir}/componentSummary.json`, JSON.stringify(componentSummary, null, 2));
console.log(`  ${componentSummary.totalComponents} components — main component: ${componentSummary.mainComponentSize.toLocaleString()} words`);

// --- Enrichment: Cross-definition similarity ---
let similarityCount = 0;
if (!skipSimilarity) {
  console.log('Computing cross-definition similarity (this may take a moment)...');
  try {
    const similarityMap = computeSimilarity(wordIdList, wordIdToWordExport);
    for (const [wordId, similar] of similarityMap) {
      if (wordIdToWordExport[wordId]) {
        wordIdToWordExport[wordId].similarWords = similar;
      }
    }
    similarityCount = similarityMap.size;
    console.log(`  Computed similarity for ${similarityCount.toLocaleString()} words`);
  } catch (err) {
    console.log(`  Similarity computation failed: ${err instanceof Error ? err.message : err}`);
    console.log('  Continuing without similarity data...');
  }
} else {
  console.log('Skipping similarity computation (--skip-similarity)');
}

// --- Build global word token lookup ---
// Collects every (lowercased text → wordId) mapping actually produced by tokenization.
// This is the lookup the client uses to resolve token strings back to word IDs.
console.log('Building word token lookup...');
const wordTokenLookup: Record<string, string> = {};
for (const wordId of wordIdList) {
  const word = wordIdToWordExport[wordId];
  if (!word) continue;
  for (const variant of word.variants) {
    for (const section of variant.sections) {
      for (const token of section.words) {
        if (token.id) {
          const key = token.text.toLowerCase();
          if (!wordTokenLookup[key]) {
            wordTokenLookup[key] = token.id;
          }
        }
      }
    }
  }
  if (word.thesaurusWords) {
    for (const token of word.thesaurusWords) {
      if (token.id) {
        const key = token.text.toLowerCase();
        if (!wordTokenLookup[key]) wordTokenLookup[key] = token.id;
      }
    }
  }
  if (word.seeAlso) {
    for (const token of word.seeAlso) {
      if (token.id) {
        const key = token.text.toLowerCase();
        if (!wordTokenLookup[key]) wordTokenLookup[key] = token.id;
      }
    }
  }
  if (word.antonyms) {
    for (const token of word.antonyms) {
      if (token.id) {
        const key = token.text.toLowerCase();
        if (!wordTokenLookup[key]) wordTokenLookup[key] = token.id;
      }
    }
  }
}
// Optimize: remove derivable entries (suffix/prefix stemming) and compact UUIDs.
const { optimizedLookup, derivedCount, originalCount } = optimizeTokenLookup(wordTokenLookup);
fs.writeFileSync(`${outputDir}/wordTokenLookup.json`, JSON.stringify(optimizedLookup));
console.log(`  ${originalCount.toLocaleString()} total token-to-id mappings`);
console.log(`  ${derivedCount.toLocaleString()} derivable entries removed (${(derivedCount / originalCount * 100).toFixed(1)}%)`);
console.log(`  ${Object.keys(optimizedLookup).length.toLocaleString()} entries written (with compact IDs)`);

// --- Convert WordExportData to WordOutputData for serialization ---
function toWordOutputData(word: WordExportData): WordOutputData {
  const output: WordOutputData = {
    spellings: word.spellings,
    componentId: word.componentId,
    variants: word.variants.map(variant => ({
      pronunciation: variant.pronunciation,
      ...(variant.partsOfSpeech?.length && { partsOfSpeech: variant.partsOfSpeech }),
      ...(variant.isArchaic && { isArchaic: true }),
      ...(variant.isObsolete && { isObsolete: true }),
      ...(variant.etymLanguages?.length && { etymLanguages: variant.etymLanguages }),
      sections: variant.sections.map(section => ({
        type: section.type,
        ...(section.marker && { marker: section.marker }),
        text: section.text,
      })),
    })),
    referenceCount: word.referenceCount,
    references: word.references,
  };
  if (word.isArchaic) output.isArchaic = true;
  if (word.isObsolete) output.isObsolete = true;
  if (word.thesaurusWords?.length) output.thesaurusWords = word.thesaurusWords.map(t => t.text);
  if (word.allPartsOfSpeech?.length) output.allPartsOfSpeech = word.allPartsOfSpeech;
  if (word.allEtymLanguages?.length) output.allEtymLanguages = word.allEtymLanguages;
  if (word.subjects?.length) output.subjects = word.subjects;
  if (word.seeAlso?.length) output.seeAlso = word.seeAlso.map(t => t.text);
  if (word.antonyms?.length) output.antonyms = word.antonyms.map(t => t.text);
  if (word.baseWordId) output.baseWordId = word.baseWordId;
  if (word.familyWordIds?.length) output.familyWordIds = word.familyWordIds;
  if (word.frequencyTier !== undefined) output.frequencyTier = word.frequencyTier;
  if (word.complexityScore !== undefined) output.complexityScore = word.complexityScore;
  if (word.definitionDifficulty !== undefined) output.definitionDifficulty = word.definitionDifficulty;
  if (word.syllableCount !== undefined) output.syllableCount = word.syllableCount;
  if (word.similarWords?.length) output.similarWords = word.similarWords;
  return output;
}

// --- Write partitioned output ---
console.log('Writing partitioned output files...');
const nameToWordIdPartition = partitionWordList(wordIdList, wordIdToRawWord, verbose);
Object.keys(nameToWordIdPartition).forEach(partitionName => {
  const partitionWordIds = nameToWordIdPartition[partitionName];
  const wordData = createWordDataForPartition(partitionWordIds, wordIdToWordExport);
  const wordOutputData = wordData.map(toWordOutputData);

  const wordDataFilePath = `${wordsDataPathPrefix}${partitionName}.json`;
  const spellingsFilePath = `${spellingsToWordIdsPathPrefix}${partitionName}.json`;

  fs.writeFileSync(wordDataFilePath, JSON.stringify(wordOutputData, null, 2));

  // Write spelling → word UUID lookup for this partition.
  const spellingToWordId: Record<string, string> = {};
  partitionWordIds.forEach(wordId => {
    wordIdToRawWord[wordId].spellings.forEach(spelling => {
      spellingToWordId[spelling] = wordId;
    });
  });
  fs.writeFileSync(spellingsFilePath, JSON.stringify(spellingToWordId, null, 2));
});

// --- Write edge list ---
if (!skipEdges) {
  console.log('Writing graph edge list...');
  const edges: [string, string][] = [];
  for (const wordId of wordIdList) {
    const word = wordIdToWordExport[wordId];
    if (!word) continue;
    for (const variant of word.variants) {
      for (const section of variant.sections) {
        for (const token of section.words) {
          if (token.id && token.id !== wordId) {
            edges.push([wordId, token.id]);
          }
        }
      }
    }
  }
  // Deduplicate edges (keep unique pairs).
  const edgeSet = new Set(edges.map(e => `${e[0]}\t${e[1]}`));
  const uniqueEdges = Array.from(edgeSet).map(e => e.split('\t') as [string, string]);
  fs.writeFileSync(`${outputDir}/edges.json`, JSON.stringify(uniqueEdges));
  console.log(`  ${uniqueEdges.length.toLocaleString()} unique directed edges`);
} else {
  console.log('Skipping edge export (--skip-edges)');
}

// --- Write unresolved thesaurus words ---
// Attempt additional resolution strategies on remaining unresolved words.
console.log('Resolving remaining thesaurus words...');
const resolutionResult = resolveThesaurusWords(unresolvedThesaurusWords, loweredWordToWordId);
console.log(`  Resolved ${resolutionResult.resolved.size} additional words`);
console.log(`  Split-resolved ${resolutionResult.splitResolved.size} comma/colon entries`);
console.log(`  Filtered ${resolutionResult.filteredArtifacts.length} parsing artifacts`);
console.log(`  Still unresolved: ${resolutionResult.stillUnresolved.length}`);

// Write all resolution details for review.
fs.writeFileSync(`${outputDir}/unresolvedThesaurusWords.json`, JSON.stringify(resolutionResult.stillUnresolved.sort(), null, 2));
fs.writeFileSync(`${outputDir}/thesaurusResolutionDetails.json`, JSON.stringify({
  resolved: Array.from(resolutionResult.resolved.values()),
  splitResolved: Array.from(resolutionResult.splitResolved.entries()).map(([orig, tokens]) => ({ original: orig, tokens })),
  filteredArtifacts: resolutionResult.filteredArtifacts.sort(),
  stillUnresolved: resolutionResult.stillUnresolved.sort(),
}, null, 2));

// --- App export: DynamoDB-ready WordsTable items for app-template ---
if (!skipAppExport) {
  console.log('Writing app export (output/app)...');
  const thesaurusFallback = new Map<string, string>();
  resolutionResult.resolved.forEach((r, lowered) => thesaurusFallback.set(lowered, r.wordId));
  const exportInput = { outputDir, wordIdList, wordIdToRawWord, wordIdToWordExport, loweredWordToWordId, thesaurusFallback };
  exportAppData(exportInput);
  // Self-consistent letter subsets for test stages (e.g. output/app-fg).
  for (const letters of appSubsets) exportAppData({ ...exportInput, letters });
} else {
  console.log('Skipping app export (--skip-app-export)');
}

// --- Write parts of speech lookup ---
const partOfSpeechToWordIds = buildPartOfSpeechLookup(wordIdToWord);
fs.writeFileSync(`${outputDir}/partsOfSpeechLookup.json`, JSON.stringify(partOfSpeechToWordIds, null, 2));

// --- Write summary stats ---
console.log('Computing and writing stats...');
const stats = computeStats(wordIdList, wordIdToWordExport, {
  partOfSpeechCounts,
  etymLanguageCounts,
  subjectCounts,
  frequencyTiers,
  wordFamilies,
  syllableCounts,
  componentSummary,
  similarityCount,
});
fs.writeFileSync(`${outputDir}/stats.json`, JSON.stringify(stats, null, 2));

console.log('');
console.log('Done!');
console.log(`  Total words: ${stats.totalWords.toLocaleString()}`);
console.log(`  Token resolution rate: ${stats.tokenResolutionRate}%`);
console.log(`  Words with subjects: ${stats.wordsWithSubjects.toLocaleString()}`);
console.log(`  Words with etymology: ${stats.wordsWithEtymology.toLocaleString()}`);
console.log(`  Words with antonyms: ${stats.wordsWithAntonyms.toLocaleString()}`);
console.log(`  Words with see-also: ${stats.wordsWithSeeAlso.toLocaleString()}`);
console.log(`  Word families: ${stats.wordFamilyCount.toLocaleString()}`);
console.log(`  Avg syllables: ${stats.avgSyllables}`);
