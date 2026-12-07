# Negative Word Theme Files

Negative-sentiment word lists extracted from Webster's 1913 dictionary, grouped by theme.

All 1,130 unique negative words from the `by-part-of-speech/` files appear in exactly one file here.

---

## Theme files (10 files)

Words are sorted by relevance score (descending) then length (ascending), so the most on-theme, concise words appear first. Files are capped at 500 words; all themes produced far fewer matches.

| File | Words | Representative words |
|------|-------|---------------------|
| `conflict-aggression.json` | 81 | FIGHT, ASSAULT, VIOLENCE, WARFARE, COMBAT, ENEMY, ATTACK, AGGRESSION |
| `pain-suffering.json` | 110 | PAIN, DISTRESS, SUFFER, MISERY, ANGUISH, ACHE, HURT, GRIEF, TORMENT |
| `death-decay.json` | 68 | DEADLY, FATAL, LETHAL, CORPSE, DOOM, DEATH, GRAVE, DESTROY |
| `fear-dread.json` | 63 | FEAR, PANIC, DREAD, TERROR, PERIL, ALARM, COWARD, MENACE |
| `anger-hatred.json` | 53 | RAGE, SCORN, CONTEMPT, HATE, HATRED, ANGER, BITTER, LOATHE |
| `deception-treachery.json` | 50 | CHEAT, BETRAY, DECEIVE, FRAUD, CORRUPT, DISHONEST, DECEIT, CUNNING |
| `destruction-ruin.json` | 49 | RUIN, WRECK, DESTRUCTION, DEVASTATE, WASTE, CORRUPT, DESTROY, SPOIL |
| `loss-deprivation.json` | 46 | POVERTY, POOR, SHORTAGE, LACK, HARDSHIP, DEFICIENCY, DEPRIVE, NEEDY |
| `sickness-disease.json` | 30 | INFECT, TAINT, PLAGUE, POISON, DISEASE, SICK, ILLNESS, CONTAMINATE |
| `shame-disgrace.json` | 25 | SHAME, DISGRACE, SCANDAL, MOCK, DISHONEST, EMBARRASS, ABUSE, SCORN |

Themes can overlap — a word like CORRUPT appears in both `destruction-ruin` and `deception-treachery`.

Unlike the positive theme files, the negating-prefix filter (UN-, DIS-, MIS-…) is **not** applied here, so DISHONEST, DISGRACE, MISERY, and similar words are included.

---

## Remainder files (3 files)

Every negative word not in a theme file appears in exactly one of these.

| File | Words | What it contains |
|------|-------|-----------------|
| `too-archaic.json` | 10 | Words whose every definition section carries an `[Obs.]` or `[R.]` marker — obsolete forms no longer in active use (ASHAME, RAGEFUL, TYRAN…) |
| `too-technical.json` | 13 | Negative words identified as specialist terms by their etymology field marker — e.g. HYSTERIA `(Med.)`, VITRIOLIC `(Chem.)`, RAPE `(Bot.)` (botanical sense) |
| `broad-vocabulary.json` | 687 | Everything else — negative words not archaic, not specialist, and not strongly on-theme (BIAS, BIZARRE, BOASTFUL, BOMB, BORE…) |

---

## How to Regenerate

```bash
# Generate the 10 theme files (reads from by-part-of-speech/)
npx tsc && node dist/generateNegativeThemes.js

# Generate the 3 remainder files (reads themes + by-part-of-speech/)
node dist/generateNegativeRemainder.js
```
