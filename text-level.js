// What JLPT level a Japanese text reads at (owner, 8 Dec: "make a level validator to rank them from N5 to N1"), for
// the Reading page's texts (tools/reading-texts.mjs). Three signals, each giving the easiest level that covers it:
//  - words: of the words written with kanji (wordSpans, words.js; kana-only matches are too noisy to count), the share
//    on the lists up to a level must reach LEVEL_RULES.words (a word on no list takes its hardest kanji's level);
//  - kanji: of the kanji characters, the share brought by the levels up to it (levels/manifest.json) must reach
//    LEVEL_RULES.kanji;
//  - sentences: the mean sentence length, reported (by.sentences) but not counted.
// The text's level is the harder of words and kanji; past N1, "N1+" (kept out of the page). Grammar is not counted yet:
// matching patterns in free text needs a parser this app does not have.
// Pure: the word matcher and the kanji table are passed in, so it runs in Node and in the page.
export const LEVELS = ["N5", "N4", "N3", "N2", "N1"];
// Calibrated on 236 reading passages of known level (the official workbooks 2012/2018 N5–N1 and Echo's N5–N3 papers,
// 8 Dec): 157 placed exactly with the school-grade fallback and the name slack (155 without), 230 within one level. Sentence length made it worse, so it is reported, not counted.
// slack: up to this many distinct kanji on no list (a name or a place: 智, 恭, 埼) are left out of the kanji count; a
// short graded reader was failed by its author's name (8 Dec). Kanji of a level are never let off: on the calibration
// passages that made it worse, and neither are unlisted kanji in a text that reads past `namesUpTo` without them (in
// an N1 passage a rare kanji is the difficulty).
export const LEVEL_RULES = Object.freeze({words: .85, kanji: .97, slack: 2, namesUpTo: "N3", sentence: {N5: 28, N4: 38, N3: 55, N2: 75, N1: Infinity}});
const KANJI = /[一-鿿々]/;
// Normalize only known lexical spelling variants for the word signal. The kanji
// signal still measures the text as actually printed; a mixed spelling must not
// be penalized as an isolated, more advanced kanji word.
const MIXED_SPELLINGS = Object.freeze({"友だち": "友達", "子ども": "子供"});
export function lexicalText(body, {wordSpans, word}) {
  return body.replace(/友だち|子ども/g, surface => {
    const canonical = MIXED_SPELLINGS[surface];
    const listedWhole = form => wordSpans(form).some(s => s.start === 0 && s.end === form.length && LEVELS.includes(word(s.id)?.jlpt));
    return !listedWhole(surface) && listedWhole(canonical) ? canonical : surface;
  });
}
const rank = level => { const i = LEVELS.indexOf(level); return i < 0 ? LEVELS.length : i; };
// A jōyō kanji no level brings (阪, 岡, 崎, 熊: places and names) reads at its school grade (kanji-readings.js):
// graded readers were put past N1 by 大阪 and 福岡 (8 Dec).
export const GRADE_LEVEL = Object.freeze({1: "N5", 2: "N4", 3: "N4", 4: "N3", 5: "N2", 6: "N2", 8: "N1"});
// kanjiLevels: {N5: "日一…", N4: …} (levels/manifest.json) → Map kanji → level; readings: kanji-readings.js READINGS.
export function kanjiTable(kanjiLevels, readings = {}) {
  const table = new Map(Object.entries(readings).filter(([, r]) => GRADE_LEVEL[r?.grade]).map(([k, r]) => [k, GRADE_LEVEL[r.grade]]));
  for (const l of LEVELS) for (const k of kanjiLevels?.[l] || "") table.set(k, l);
  return table;
}
// The easiest level at which the share of items at or under it reaches `need`; LEVELS.length past N1.
function levelFor(counts, total, need) {
  if (!total) return 0;
  let covered = 0;
  for (let i = 0; i < LEVELS.length; i++) { covered += counts[i] || 0; if (covered / total >= need) return i; }
  return LEVELS.length;
}
export function textLevel(text = "", {wordSpans, word, kanji = new Map()}) {
  const body = String(text).replace(/\s+/g, "");
  const sentences = body.split(/[。！？!?]+/).filter(s => s.length > 1);
  const mean = sentences.length ? body.length / sentences.length : body.length;
  const wordCounts = Array(LEVELS.length + 1).fill(0), kanjiCounts = Array(LEVELS.length + 1).fill(0), unknownWords = new Map(), rareKanji = new Map();
  let words = 0, chars = 0;
  const lexical = lexicalText(body, {wordSpans, word});
  for (const s of wordSpans(lexical)) {
    const surface = lexical.slice(s.start, s.end);
    if (!KANJI.test(surface)) continue;
    // A word on no list (日本人, 冬休み, 十二, ３時, 雨が降る) reads at the level of its hardest kanji; digits are N5.
    const w = word(s.id), listed = rank(w?.jlpt);
    const i = listed < LEVELS.length ? listed : Math.max(0, ...[...surface].filter(ch => KANJI.test(ch) && ch !== "々").map(ch => rank(kanji.get(ch))));
    wordCounts[i]++; words++;
    if (i === LEVELS.length) unknownWords.set(w?.w || surface, (unknownWords.get(w?.w || surface) || 0) + 1);
  }
  for (const ch of body) if (KANJI.test(ch) && ch !== "々") { const i = rank(kanji.get(ch)); kanjiCounts[i]++; chars++; if (i === LEVELS.length) rareKanji.set(ch, (rareKanji.get(ch) || 0) + 1); }
  const byWords = levelFor(wordCounts, words, LEVEL_RULES.words);
  let byKanji = levelFor(kanjiCounts, chars, LEVEL_RULES.kanji);
  if (rareKanji.size && rareKanji.size <= LEVEL_RULES.slack) {
    const n = [...rareKanji.values()].reduce((x, y) => x + y, 0), without = levelFor(kanjiCounts.map((c, i) => i === LEVELS.length ? c - n : c), chars - n, LEVEL_RULES.kanji);
    if (without <= LEVELS.indexOf(LEVEL_RULES.namesUpTo)) byKanji = Math.min(byKanji, without);
  }
  const bySentence = LEVELS.findIndex(l => mean <= LEVEL_RULES.sentence[l]);
  const i = Math.max(byWords, byKanji);
  const top = m => [...m].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k]) => k);
  return {level: LEVELS[i] || "N1+", by: {words: LEVELS[byWords] || "N1+", kanji: LEVELS[byKanji] || "N1+", sentences: LEVELS[bySentence] || "N1+"},
    chars: body.length, sentences: sentences.length, meanSentence: Math.round(mean), kanjiWords: words, unknown: top(unknownWords), rareKanji: top(rareKanji)};
}
