// Quick round: a fast, mixed, multiple-choice game over all of Echo's N2
// material. A few seconds a question, points for right and fast, a streak,
// an honest "I don't know", and a review of every miss after the round.
//
// Question kinds, all from material already in Echo:
//   reading     a word in its deck sentence; pick its reading among near
//               misses (voicing, long vowel, small っ: the 問題1 traps)
//   meaning     a word; pick its meaning among words that share a kanji
//   definition  a definition; pick the word it defines
//   listen      a word heard (device voice, with its reading); pick its meaning
//   homophone   a reading in a sentence; pick the word (問題2 表記)
//   grammar     a pattern underlined in its deck sentence; pick its meaning
//   connective  問題9 文章の文法: a passage excerpt with a connective blanked,
//               four connectives to choose from, wrong ones from jobs that
//               cannot stand in for the answer's (n2-connectives.js)
//   exam        short authored questions (問題1–5, 7) from sets the learner
//               has already sat, so an unseen set stays unseen for a mock
//
// Recognition is not recall: a right answer or timeout saves no recall check;
// a wrong answer or "I don't know" saves a missed recall check (source "game"), so
// game misses join Today's checks, Evening recall and the Night Radio.
// Pure (no DOM, no storage): test/n2-game.test.js holds it.
import {READINGS as KANJI_READINGS} from "./kanji-readings.js";
import {recallItems, localDay} from "./n2-study.js";
import {HELD_OUT} from "./n2-comprehension.js";
import {connectiveSites, jobOf, glossOf, JOBS, OVERLAP, CHOICE_FOR_JOB, CONNECTIVES} from "./n2-connectives.js";
import {ACCEPTED_READINGS, READING_KEY, EXCLUDED, GLOSS_FIX, GRAMMAR_SPANS, REVIEWED_LEVELS, REVIEWED_GRAMMAR_BLOCKS, REVIEWED_AFFIXES, AFFIX_GLOSS, AFFIX_CONFUSABLE, AFFIX_SHOWN, AFFIX_READING, LINK_NOT_WRONG, LINK_SHOWN, LINK_WHY, LINK_PARTS, WORD_PIECES, LIST_LABEL, LEVEL_GLOSS, LEVEL_DROP, LEVEL_READING, NOT_WRONG, SCORE_ALL, GRAMMAR_CONFUSABLE} from "./n2-game-review.js";
import {exampleSegments, patternNeedles} from "./n2-delayed.js";
import {LEVELS} from "./jlpt-levels.js";
import {BLUEPRINT, listeningShape, listeningScript} from "./n2-forms.js";
import {leagueOf, leagueBoss, leagueLevel, leagueProgress, leagueSpend, LEAGUE_SPAN} from "./n2-league.js";

const keyOf = target => JSON.stringify(target);
export const GAME_KEY = "echo-n2-game";
export const GAME_SOURCE = "game";
// Rounds are short so a few spare seconds are enough; every answer is saved
// as it is given, so closing the page mid-round loses nothing.
// Blitz chess, not shogi (owner, 26 Nov): seconds, not minutes, per question.
// The day's goal is rounds, not questions or points (v371): points swing with skill and go below zero, and the old
// 1,000 questions were a hundred rounds. DAILY_ROUNDS rounds of ten are about a quarter of an hour.
export const ROUND_SIZE = 10, REVIEW_SECONDS = 5, DAILY_ROUNDS = 10, RECENT_MS = 4 * 3600_000;
export const SECONDS = Object.freeze({kana: 3, kanji: 3, reading: 3, meaning: 3, meaningInSentence: 4, definition: 4, listen: 5, homophone: 5, grammar: 6, affix: 5, gap: 8, partgap: 6, link: 3, linkBuilt: 5, para: 8, pair: 6, order: 8, connective: 7, exam: {1: 4, 2: 5, 3: 5, 4: 7, 5: 6, 7: 8}});
// The pause after an answer before the next question, in milliseconds.
export const PAUSE = Object.freeze({right: 250, miss: 800});
export const KIND_LABEL = Object.freeze({kana: "Kana", kanji: "Kanji", reading: "Reading", meaning: "Meaning", definition: "Which word", listen: "Listen", connective: "Connective · 問題9", homophone: "Which kanji", grammar: "Grammar", block: "Grammar piece", build: "Grammar parts", infer: "New grammar", exam: "Exam question", affix: "Word part", link: "Connective", gap: "Grammar · fill the gap", partgap: "Word part · fill the gap",
  para: "Same meaning", pair: "Connective · fill the gap", order: "Sentence order · ★", sprint: "Reading sprint"});
const EXAM_MONDAI = new Set([1, 2, 3, 4, 5, 7]), WRITTEN = new Set(["Vocabulary", "Grammar"]);
const KANJI = /[一-鿿々]/g;
const plain = s => String(s || "").replace(/【[^】]*】/g, "");
// A short English gloss with no Japanese in it: JMdict's "(same as 親戚 (しんせき))"
// would give the answer away.
export const JP = /[ぁ-んァ-ヶ一-龯々]/;
// Memoized (boot audit, 3 Dec): gamePool asks the same few thousand glosses tens of thousands of times.
const memo = (fn, max = 50000) => { const cache = new Map(); return s => { const k = String(s ?? ""); let v = cache.get(k); if (v === undefined) { if (cache.size >= max) cache.clear(); v = fn(k); cache.set(k, v); } return v; }; };
export const gloss = memo(s => {
  const text = String(s || "").replace(/\((?:[^()]|\([^()]*\))*\)/g, m => JP.test(m) ? "" : m);
  const parts = []; let depth = 0, cur = "";
  for (const ch of text) { if (ch === "(") depth++; if (ch === ")") depth = Math.max(0, depth - 1); if ((ch === "," || ch === ";") && !depth) { parts.push(cur); cur = ""; } else cur += ch; }
  parts.push(cur);
  return parts.map(x => x.replace(/\s+/g, " ").trim()).filter(x => x && !JP.test(x)).slice(0, 2).join(", ");
});
// Two English meanings compete when they share a content word ("steam" and
// "water vapor, steam"): then one can't be the wrong choice for the other.
const STOP = new Set("to the a an of in on at by for with and or one's oneself someone something etc e.g. be is as from up out into over not no it its that this who which what".split(" "));
// A frozen set, shared through the memo: never add to it.
const senseWords = memo(text => new Set(String(text || "").toLowerCase().replace(/\([^)]*\)/g, " ").split(/[^a-z]+/).filter(t => t.length > 2 && !STOP.has(t)).map(t => t.replace(/(ing|ed|es|s)$/, ""))));
export function sameSense(a, b) {
  if (!a || !b) return false;
  if (a === b) return true;
  const x = senseWords(a), y = senseWords(b);
  for (const t of x) if (y.has(t)) return true;
  return false;
}

// A seeded shuffle, so tests can fix the order.
export function shuffle(list, random = Math.random) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}

// ---- Reading near misses ----
// The traps 問題1 sets: a voiced or unvoiced sound, a long or short vowel, a small っ added or dropped. A small ゃゅょ
// made big, or a small っ written big, is not one (owner's data, 28 Nov: reading cards missed 68%, 社会科学 10 of 10,
// against しやかいかがく: at three seconds it tested the eye, not the reading). fairMisses adds the sound change left
// undone (学会: がくかい) and the kanji's other readings (就任: じゅにん).
const VOICE = {か:"が",き:"ぎ",く:"ぐ",け:"げ",こ:"ご",さ:"ざ",し:"じ",す:"ず",せ:"ぜ",そ:"ぞ",た:"だ",ち:"ぢ",つ:"づ",て:"で",と:"ど",は:"ば",ひ:"び",ふ:"ぶ",へ:"べ",ほ:"ぼ"};
const UNVOICE = Object.fromEntries(Object.entries(VOICE).map(([a, b]) => [b, a]));
const HALF = {ば:"ぱ",び:"ぴ",ぶ:"ぷ",べ:"ぺ",ぼ:"ぽ",ぱ:"ば",ぴ:"び",ぷ:"ぶ",ぺ:"べ",ぽ:"ぼ"};
const SMALL = {ゃ:"や",ゅ:"ゆ",ょ:"よ"};
const O_ROW = new Set([..."おこごそぞとどのほぼぽもよろ"]);
const STOP_AFTER = new Set([..."かきくけこさしすせそたちつてとぱぴぷぺぽ"]);
const STOP_FROM = {く: true, つ: true, ち: true, き: true};
export function nearMisses(reading = "") {
  const r = [...reading], out = new Set();
  const put = arr => { const s = arr.join(""); if (s && s !== reading && !/^[っー]|っ$|っっ|うう/.test(s)) out.add(s); };
  r.forEach((ch, i) => {
    const next = r[i + 1], swap = c => put([...r.slice(0, i), c, ...r.slice(i + 1)]);
    for (const map of [VOICE, UNVOICE, HALF]) if (map[ch]) swap(map[ch]);
    // Long and short vowels: こう/こ, しゅう/しゅ, しょう/しょ.
    if (ch === "う" && i > 0 && (O_ROW.has(r[i - 1]) || r[i - 1] === "ゅ" || r[i - 1] === "ょ")) put([...r.slice(0, i), ...r.slice(i + 1)]);
    if ((O_ROW.has(ch) || ch === "ゅ" || ch === "ょ") && next && next !== "う" && next !== "ゃ" && next !== "ゅ" && next !== "ょ") put([...r.slice(0, i + 1), "う", ...r.slice(i + 1)]);
    // Small っ where two kanji meet: がっこう/がくこう, いっさい/いちさい.
    if (ch === "っ") swap("く");
    if (STOP_FROM[ch] && next && STOP_AFTER.has(next) && i > 0) swap("っ");
  });
  return [...out];
}
// The first sound made voiced (ひとり: びとり, さげる: ざげる) is a weak trap (audit, 25 Dec): few words begin so and
// no learner reads one that way. A card takes it only when it has nothing else. かくせい for がくせい stays a trap.
const voicedFirst = (reading, miss) => !!VOICE[reading[0]] && miss === VOICE[reading[0]] + reading.slice(1);

// base: the word's reading kanji by kanji, before sound changes (n2-kanji-parts.json: "がく|かい"); kanji: the word's
// kanji; readings: KANJIDIC (kanji-readings.js), for each kanji's other on'yomi.
const toHira = text => String(text || "").replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60));
// text: the word as written. Its kana stay in place around the pieces: 当てはめる is あ|てはめる, so 当's other reading
// gives とうてはめる, never とう alone (owner's flags, 1 Dec: とう and せい stood as readings of 当てはめる and 生ずる).
// A word whose kanji do not line up with the pieces one to one gives no rebuilt reading. An on'yomi over three kana is
// a unit's spelling (立: リットル), not a reading.
export function fairMisses(reading = "", {base = "", kanji = [], readings = null, text = ""} = {}) {
  const out = nearMisses(reading), pieces = base ? base.split("|") : [];
  const add = m => { if (m && m !== reading && !out.includes(m)) out.push(m); };
  const chars = [...(text || kanji.join(""))], slots = chars.flatMap((c, i) => /[一-龯々]/.test(c) ? [i] : []);
  if (!pieces.length || (chars.length ? slots.length !== pieces.length : false)) return out;
  const compose = parts => chars.length ? chars.map((c, i) => slots.includes(i) ? parts[slots.indexOf(i)] : toHira(c)).join("") : parts.join("");
  add(compose(pieces));
  if (readings) pieces.forEach((piece, i) => { const k = chars[slots[i]]; if (!k || k === "々") return;
    for (const on of (readings[k]?.on || []).map(toHira)) if (on && on !== piece && [...on].length <= 3) add(compose([...pieces.slice(0, i), on, ...pieces.slice(i + 1)])); });
  return out;
}
// The reading taken apart after an answer: 学 がく + 会 かい → がっかい, and the change named when there is one.
export function readingRule(text = "", reading = "", base = "") {
  const pieces = base ? base.split("|") : [], kanji = (text.match(/[一-龯々]/g) || []);
  if (!pieces.length || pieces.length !== kanji.length || kanji.length < 2 || kanji.join("") !== text) return null;
  const joined = pieces.join(""), parts = kanji.map((k, i) => k + " " + pieces[i]).join(" · ");
  if (joined === reading) return {parts, literal: pieces.join(" + ") + " → " + reading, change: ""};
  const changes = [];
  for (let i = 0; i + 1 < pieces.length; i++) { const end = pieces[i].slice(-1), next = pieces[i + 1][0];
    if (["く", "つ", "ち", "き"].includes(end) && reading.includes(pieces[i].slice(0, -1) + "っ" + next)) changes.push(end + " → っ before " + next);
    if (VOICE[next] && reading.includes(VOICE[next] + pieces[i + 1].slice(1))) changes.push(next + " → " + VOICE[next]);
    if (HALF[next] && reading.includes(HALF[next] + pieces[i + 1].slice(1))) changes.push(next + " → " + HALF[next]); }
  return {parts, literal: pieces.join(" + ") + " → " + reading + (changes.length ? ": " + changes.join(", ") : ""), change: changes.join(", ")};
}

// A long reading needs time to be read, not only recalled: 3 s, and half a second a kana past four, up to 6 s.
export const readingSeconds = (reading = "") => Math.min(6, SECONDS.reading + Math.max(0, [...reading].length - 4) * .5);

// A word's kanji, one row each: the kanji with its reading in this word (from the split, when the word splits) and
// its first meanings (KANJIDIC, radical names left out), then the reading put back together (readingRule).
export function compoundOf(text = "", reading = "", base = "", readings = null) {
  const kanji = (text.match(/[一-龯]/g) || []), pieces = base ? base.split("|") : [];
  if (!kanji.length || !readings) return null;
  const split = pieces.length === kanji.length;
  const parts = kanji.map((k, i) => { const en = (readings[k]?.en || []).filter(m => !/radical \(no\.\s*\d+\)/i.test(m));
    return {text: k + (split ? " " + pieces[i] : ""), gloss: en.slice(0, 2).join(", ")}; }).filter(p => p.gloss);
  if (!parts.length) return null;
  // The rows already break the word down: the line under them says only what they cannot, a sound change (owner,
  // 29 Nov: "がく + じゅつ → がくじゅつ" was redundant). 学会 keeps "がく + かい → がっかい: く → っ before か".
  const rule = readingRule(text, reading, base);
  return {parts, literal: rule?.change ? rule.literal : ""};
}

// ---- The pool ----
// examples: the deck sentences by target (examplesFromDecks). sets: authored
// N2 sets; only those in `sat` give exam questions, never HELD_OUT.
//
// level: the JLPT level the inventory is (jlpt-levels.js). N2, the default,
// is the pool as it has always been, ids and all. Any other level gives its
// word cards only (reading, meaning, which word, listen; a sentence is
// optional for them), each id carrying the level ("r:N3:就任") so no two
// levels can collide and no N2 progress is touched. Until a level's cards
// have been reviewed (REVIEWED_LEVELS) they are practice, not scored, and
// have no recall target: a miss there never enters N2's recall evidence.
// They still keep the item record (`record`: tries, misses, item level, wins,
// the miss coming back), so what is known at a level is tracked from the
// first card; only points, the day and the boss count wait for the review.
// Grammar, connective and exam cards for other levels wait for their decks
// and sets.
//
// Every word card names the kanji it exercises (`kanji`): each kanji with its
// base reading where the word splits cleanly (就しゅう, 任にん), the bare kanji
// otherwise. The readings are an inventory row's fourth field, or `parts`
// for N2 (n2-kanji-parts.json: "就任/しゅうにん" → "しゅう|にん").
// Every card of a round pays when it is right and costs when it is wrong
// (owner, 27 Nov: SCORE_ALL). The REVIEWED_ flags still say what a reviewer
// has read; with SCORE_ALL off, unread content goes back to practice: no
// points, the answer recorded and counted.
const unscored = reviewed => reviewed || SCORE_ALL ? {} : {practice: true, record: true};
export function gamePool({inventory, examples = new Map(), sets = [], sat = new Set(), level = "N2", parts = null, grammarBlocks = null, excerpts = false, extras = null, review = null, sentences = null, kanjiReadings = KANJI_READINGS}) {
  const other = level !== "N2", tag = other ? level + ":" : "";
  const split = new Map(inventory.words.map(([w, r, , p]) => [w + "/" + r, p || parts?.[w + "/" + r] || ""]));
  const kanjiOf = w => { const ks = (w.text.match(KANJI) || []).filter(k => k !== "々"), bases = (split.get(w.target[1] + "/" + w.target[2]) || "").split("|");
    return [...new Set(ks.map((k, i) => bases.length === (w.text.match(KANJI) || []).length && bases[i] ? k + bases[i] : k))]; };
  const items = recallItems(inventory), pool = [];
  // Affixes such as ～発 are left out: they are not words to pick or read alone.
  // READING_KEY and GLOSS_FIX correct the N2 list; they are not applied elsewhere.
  const allWords = items.meaning.map(it => (!other && LIST_LABEL[it.target[1]]) ? {target: it.target, ...LIST_LABEL[it.target[1]]} : (() => { const text = it.target[1], reading = (!other && READING_KEY[text]) || (other && LEVEL_READING[level + ":" + text]) || it.reading || it.target[2], rk = level + ":" + text + "/" + (it.reading || it.target[2]);
    return {target: it.target, text, reading, answer: (!other && (GLOSS_FIX[text + "/" + reading] || GLOSS_FIX[text])) || (other && (review?.gloss?.[rk] || LEVEL_GLOSS[level + ":" + text + "/" + reading] || LEVEL_GLOSS[level + ":" + text])) || it.answer, also: other ? review?.also?.[rk] || [] : [], dropped: !!(other && review?.drop?.[rk])}; })())
    // `review` (level-review.json): every word of the other levels read by a reviewer: the meaning a learner knows,
    // the other readings a learner would give (never a wrong choice), and the entries no card can ask fairly.
    .filter(w => !w.dropped && !(other && (LEVEL_DROP.includes(level + ":" + w.text) || LEVEL_DROP.includes(level + ":" + w.text + "/" + w.reading))));
  // The prefixes and suffixes of the list (前～, ～気味): not words, but word parts with a card of their own (affixCards).
  const affixes = allWords.filter(w => /[〜～]/.test(w.text)), words = allWords.filter(w => !/[〜～]/.test(w.text));
  // Stable ids: a word written the same way twice (紅葉 こうよう / もみじ) carries its reading.
  const spellings = new Map(); for (const w of words) spellings.set(w.text, (spellings.get(w.text) || 0) + 1);
  const idOf = w => tag + (spellings.get(w.text) > 1 ? w.text + "/" + w.reading : w.text);
  const apartWords = new Map();
  for (const [a, b] of NOT_WRONG) { apartWords.set(a, new Set([...(apartWords.get(a) || []), b])); apartWords.set(b, new Set([...(apartWords.get(b) || []), a])); }
  const byKanji = new Map();
  for (const w of words) for (const k of new Set(w.text.match(KANJI) || [])) byKanji.set(k, [...(byKanji.get(k) || []), w]);
  const byReading = new Map();
  for (const w of words) byReading.set(w.reading, [...(byReading.get(w.reading) || []), w]);
  // `sentences` (n5-sentences.json: {"word/reading": [ja, en]}): a level's own example sentences, where no deck has one.
  const sentenceOf = target => (examples.get(keyOf(target)) || [])[0] || (own => own ? {ja: own[0], en: own[1]} : null)(sentences?.[target[1] + "/" + target[2]]);
  // A wrong choice must be wrong: no shared meaning with the answer, and for
  // listening, no word that sounds the same (the ear cannot tell them apart).
  const distinct = (answer, others) => others.filter(o => o && !sameSense(o, answer));

  for (const [i, w] of words.entries()) {
    const ex = sentenceOf(w.target), kanji = w.text.match(KANJI), own = gloss(w.answer), id = idOf(w);
    if (kanji && w.reading && w.reading !== w.text) {
      const accepted = new Set([w.reading, ...(ACCEPTED_READINGS[w.text] || []), ...(w.also || [])]);
      const base = split.get(w.target[1] + "/" + w.target[2]) || "", kanjiChars = (w.text.match(KANJI) || []).filter(k => k !== "々");
      const misses = fairMisses(w.reading, {base, kanji: kanjiChars, readings: kanjiReadings, text: w.text}).filter(m => !accepted.has(m) && !voicedFirst(w.reading, m));
      // A reading with no trap of its own (委員 いいん) would have no card, and its
      // kanji could never be asked. In the levels played kanji first, the
      // readings of words that share a kanji stand in (会員 かいいん, 委任 いにん).
      if (other && misses.length < 3) for (const o of new Set((kanji || []).flatMap(k => byKanji.get(k) || []))) if (o.text !== w.text && o.text.match(KANJI)?.length && !accepted.has(o.reading) && !misses.includes(o.reading)) misses.push(o.reading);
      // A kanji found in no other word of the level: readings of the same length from anywhere in it.
      if (other && misses.length < 3) for (let step = 1; step < words.length && misses.length < 5; step++) { const o = words[(i + step * 37) % words.length];
        if (o.text.match(KANJI) && Math.abs(o.reading.length - w.reading.length) <= 1 && !accepted.has(o.reading) && !misses.includes(o.reading)) misses.push(o.reading); }
      if (misses.length < 3) misses.push(...nearMisses(w.reading).filter(m => !accepted.has(m) && voicedFirst(w.reading, m)));
      if (misses.length >= 3) pool.push({id: "r:" + id, kind: "reading", target: w.target, dimension: "reading", prompt: w.text,
        sentence: ex && plain(ex.ja).includes(w.text) ? plain(ex.ja) : "", needle: w.text, answer: w.reading, wrong: misses, seconds: readingSeconds(w.reading), rule: readingRule(w.text, w.reading, base),
        solution: {word: w.text, reading: w.reading, meaning: w.answer, ja: ex?.ja || "", en: ex?.en || ""}});
    }
    // Meaning: confusable words share a kanji; the rest come from anywhere.
    // Never a word written the same way (紅葉: autumn leaves / maple) or sharing the meaning.
    // A word never stands against one that means the same (NOT_WRONG), and a word sharing a kanji never against one whose
    // full meaning overlaps (review, 27 Nov: 助ける against 救助, 遅刻 against 遅れ).
    const fair = o => o !== w && o.text !== w.text && !sameSense(gloss(o.answer), own) && !apartWords.get(w.text)?.has(o.text);
    const near = [...new Set((kanji || []).flatMap(k => byKanji.get(k) || []))].filter(o => fair(o) && !sameSense(o.answer, w.answer));
    const far = [7, 11, 17, 23, 29, 31].map((m, k) => words[(i * m + [13, 101, 307, 503, 709, 911][k]) % words.length]).filter(o => fair(o) && !sameSense(o.answer, w.answer));
    const wrongMeanings = distinct(own, [...new Set([...near, ...far].map(o => gloss(o.answer)))]);
    // A word spelled like another (紅葉 こうよう / もみじ) shows its sentence: the cue to its sense.
    const cue = spellings.get(w.text) > 1 && ex && plain(ex.ja).includes(w.text) ? plain(ex.ja) : "";
    // The word is met in its sentence, underlined, not bare (owner, 27 Nov: 限り alone says little): where the
    // deck sentence writes the word, in this form or another (崩す, 崩して), the card shows it.
    const written = ex ? heardGap(ex.ja, w.text) : "";
    if (own && wrongMeanings.length >= 3) pool.push({id: "m:" + id, kind: "meaning", target: w.target, dimension: "meaning", prompt: w.text,
      sentence: written ? plain(ex.ja) : cue, needle: written || w.text, answer: own, wrong: wrongMeanings, near: wrongMeanings.filter(m => near.some(o => gloss(o.answer) === m)), seconds: written ? SECONDS.meaningInSentence : SECONDS.meaning,
      solution: {word: w.text, reading: w.reading, meaning: w.answer, ja: ex?.ja || "", en: ex?.en || ""}});
    // Definition: the meaning shown, the word to find; no wrong word may share the meaning.
    const nearWords = [...new Set(near.map(o => o.text))].filter(t => t !== w.text), farWords = [...new Set(far.map(o => o.text))].filter(t => t !== w.text && !nearWords.includes(t));
    if (own && kanji && nearWords.length + farWords.length >= 3) pool.push({id: "d:" + id, kind: "definition", target: w.target, dimension: "meaning", prompt: own,
      sentence: "", answer: w.text, wrong: [...nearWords, ...farWords], near: nearWords, seconds: SECONDS.definition,
      solution: {word: w.text, reading: w.reading, meaning: w.answer, ja: ex?.ja || "", en: ex?.en || ""}});
    // Listen: the word heard, its meaning to pick; never the meaning of a word that sounds the same.
    const soundAlike = new Set((byReading.get(w.reading) || []).filter(o => o !== w).map(o => gloss(o.answer)));
    const heardWrong = wrongMeanings.filter(m => !soundAlike.has(m) && ![...soundAlike].some(a => sameSense(a, m)));
    if (own && heardWrong.length >= 3) pool.push({id: "l:" + id, kind: "listen", target: w.target, dimension: "meaning", prompt: w.text, say: w.reading,
      sentence: "", answer: own, wrong: heardWrong, near: heardWrong.filter(m => near.some(o => gloss(o.answer) === m)), seconds: SECONDS.listen,
      solution: {word: w.text, reading: w.reading, meaning: w.answer, ja: ex?.ja || "", en: ex?.en || ""}});
    // Homophones: the same reading, different words (問題2 表記). Spellings
    // that share the meaning are not wrong choices.
    const same = (byReading.get(w.reading) || []).filter(o => o.text !== w.text && !sameSense(gloss(o.answer), own) && !apartWords.get(w.text)?.has(o.text) && !EXCLUDED["h:" + idOf(o)]);
    if (same.length && ex && plain(ex.ja).includes(w.text)) {
      const shared = [...new Set((kanji || []).flatMap(k => byKanji.get(k) || []))].filter(o => o.text !== w.text && !same.includes(o) && o.reading !== w.reading && !sameSense(gloss(o.answer), own));
      pool.push({id: "h:" + id, kind: "homophone", target: w.target, dimension: "meaning", prompt: w.reading,
        sentence: plain(ex.ja).replace(w.text, w.reading), needle: w.reading, answer: w.text,
        wrong: [...new Set([...same.map(o => o.text), ...shared.map(o => o.text)])], seconds: SECONDS.homophone,
        solution: {word: w.text, reading: w.reading, meaning: w.answer, ja: ex.ja, en: ex.en || "", others: same.map(o => o.text + " · " + gloss(o.answer))}});
    }
  }
  const grammar = other ? [] : items.grammar;
  const confusablePair = new Set(GRAMMAR_CONFUSABLE.flatMap(([a, b]) => [a + "\n" + b, b + "\n" + a]));
  for (const [i, g] of grammar.entries()) {
    const ex = sentenceOf(g.target);
    if (!ex) continue;
    // Patterns a reviewer could not tell apart by meaning are never each other's wrong choice (GRAMMAR_CONFUSABLE).
    const answerOf = o => GLOSS_FIX["g:" + o.target[1]] || o.answer;
    const wrong = distinct(answerOf(g), [1, 2, 3, 5, 8, 13, 21, 34].map(d => grammar[(i + d * 17) % grammar.length]).filter(o => o !== g && !confusablePair.has(g.target[1] + "\n" + o.target[1])).map(answerOf));
    const gAnswer = GLOSS_FIX["g:" + g.target[1]] || g.answer;
    pool.push({id: "g:" + g.target[1], kind: "grammar", target: g.target, dimension: "grammar", prompt: g.prompt,
      sentence: plain(ex.ja), needle: GRAMMAR_SPANS["g:" + g.target[1]] || piecesNeedle(plain(ex.ja), g.prompt) || surfaceNeedle(plain(ex.ja), g.prompt) || g.prompt.replace(/[〜～]/g, ""), answer: gAnswer, wrong: [...new Set(wrong)], seconds: SECONDS.grammar,
      solution: {word: g.prompt, meaning: gAnswer, ja: ex.ja, en: ex.en || ""}});
  }
  if (!other) pool.push(...gapCards(pool.filter(q => q.kind === "grammar"), confusablePair, extras?.gapWrong || {}));
  if (!other) { const parts = affixCards(affixes, sentenceOf); pool.push(...parts, ...partGapCards(parts)); }
  if (!other && grammarBlocks) addGrammarBlocks(pool, grammarBlocks);
  // Connectives (問題9): from reading passages of sets already sat. The
  // excerpt is up to two sentences before the blank and the blank's sentence.
  // Practice only, not scored, until the excerpts are reviewed (audit P2).
  if (other) sets = [];
  // The connective on its own (linkCards) is what a round asks. The passage excerpts are no longer in rounds
  // (owner, 27 Nov: long enough to be fair was too long to be fun, and shorter was unfair); `excerpts` still
  // builds them, for the audit and the reviewer.
  if (!other) pool.push(...linkCards());
  if (!other && extras) pool.push(...extraCards(extras));
  for (const set of excerpts ? sets : []) {
    if (!set?.id || HELD_OUT.includes(set.id) || !sat.has(set.id)) continue;
    const seen = new Set();
    for (const [i, q] of (set.questions || []).entries()) {
      const text = q.context || "";
      if (q.skill !== "Reading" || !text || seen.has(text) || /（[０-９\d]+）/.test(text)) continue;
      seen.add(text);
      for (const site of connectiveSites(text)) pool.push(...connectiveQuestion(set.id + "#" + i, text, site));
    }
  }
  // Authored exam questions: written sections only (言語知識), never a
  // listening item whose audio the game cannot give.
  for (const set of sets) {
    if (!set?.id || HELD_OUT.includes(set.id) || !sat.has(set.id)) continue;
    for (const [i, q] of (set.questions || []).entries()) {
      if (!WRITTEN.has(q.skill) || !EXAM_MONDAI.has(q.mondai) || !Array.isArray(q.choices) || q.choices.length !== 4 || !q.key) continue;
      const answer = q.choices[q.key - 1];
      pool.push({id: "e:" + set.id + "#" + i, kind: "exam", mondai: q.mondai, target: q.target || null,
        dimension: q.target?.[0] === "grammar" ? "grammar" : q.dimension || "meaning", prompt: q.prompt, sentence: "",
        answer, wrong: q.choices.filter((_, j) => j !== q.key - 1), fixed: q.choices, seconds: SECONDS.exam[q.mondai] || 12,
        solution: {why: q.why || "", source: set.id + "#" + i}});
    }
  }
  // A word or pattern asked whole that is made of plain pieces carries them (WORD_PIECES): said together after the
  // answer and listed in the review of a miss. Cards that already show parts (build, infer, a built connective) keep theirs.
  if (!other) for (const q of pool) {
    if (q.parts || !["grammar", "gap", "block", "meaning", "definition", "listen", "reading", "homophone"].includes(q.kind)) continue;
    // extras.pieces: the audited dissections of the word list (n2-word-pieces.json), kept apart from the code.
    const key = pieceKey(q.solution?.word), built = WORD_PIECES[key] || extras?.pieces?.[key];
    if (built) q.pieces = {parts: built.parts.map(([text, g]) => ({text, gloss: g})), literal: built.literal};
    // A grammar pattern built of glossed blocks (n2-grammar-blocks.json: ざる + を + 得ない) carries them too.
    const pattern = !q.pieces && (q.kind === "grammar" || q.kind === "gap") ? grammarBlocks?.patterns?.[q.target?.[1]] : null;
    const glossed = pattern?.parts?.map(p => ({text: p.text, gloss: p.gloss || grammarBlocks.blocks?.[p.block]?.gloss || ""}));
    if (glossed?.length > 1 && glossed.every(p => p.gloss)) q.pieces = {parts: glossed, literal: pattern.literal || ""};
  }
  // The bar for every item: not excluded, and four distinct choices.
  // The kanji a word card exercises; grammar, connective and exam cards have none.
  const byTarget = new Map(words.map(w => [w.target, kanjiOf(w)]));
  for (const q of pool) { const ks = byTarget.get(q.target); if (ks?.length) q.kanji = ks; }
  // Every card of a word with kanji, at every level: its kanji taken apart for the review (owner, 28 Nov: "check all
  // the cards and add explanation of the compounds"): each kanji with its reading in the word and its meaning, and
  // the reading put back together with its sound change. Audited pieces (引き + 出す) say more and stay first.
  const wordOf = new Map(words.map(w => [w.target, w]));
  for (const q of pool) {
    if (q.pieces || q.parts || !["meaning", "definition", "listen", "reading", "homophone", "affix", "partgap"].includes(q.kind)) continue;
    const w = wordOf.get(q.target) || allWords.find(x => x.target === q.target);
    const compound = w && compoundOf(w.text, w.reading, split.get(w.target[1] + "/" + w.target[2]) || "", kanjiReadings);
    if (compound) q.compound = compound;
  }
  // A choice is a word: the N2 list's × (ばつ, "cross") stood among 洋品店's choices (owner's flag, 1 Dec).
  for (const q of pool) if (q.wrong?.some(w => !/[\p{L}\p{N}]/u.test(String(w)))) { q.wrong = q.wrong.filter(w => /[\p{L}\p{N}]/u.test(String(w))); if (q.near) q.near = q.near.filter(w => q.wrong.includes(w)); }
  const fit = pool.filter(q => !EXCLUDED[q.id] && (q.fixed ? new Set(q.fixed).size === 4 : new Set(q.wrong.filter(w => w !== q.answer)).size >= 3));
  if (!other) return fit;
  // item: what a round counts as one thing, where N2 cards use their target.
  return fit.map(q => ({...q, level, item: level + ":" + q.target[1] + "/" + q.target[2], target: null, ...unscored(REVIEWED_LEVELS.has(level))}));
}
// ---- The exam's direction ----
// The paper does not show a pattern and ask its meaning: it shows a sentence
// with a gap and asks what goes in it (問題7; 問題3 for word parts). These
// two kinds ask that way, from the sentences the pattern and part cards
// already have. The sentence's English sits under it: a rule-built card
// cannot know that no other pattern could stand in the gap, but only one
// gives the sentence that meaning. The choices are forms as sentences write
// them, never a near-twin of the answer (GRAMMAR_CONFUSABLE, AFFIX_CONFUSABLE).
const GAP = "（　）";
// authored: pattern key → three wrong choices written for that sentence (n2-gap-wrong.json, blind-tested): forms that
// attach in the gap and are wrong by meaning, as the exam writes them. Where there are none, other sentences' forms.
// A needle that stops inside a word (ずに済 of 使わずに済んだ, 活か of 活かして) is taken on to the end of its kana, so the
// gap and every choice are a form as written, never a cut stem (owner's flag, 1 Dec: ずに済 among ならともかく's choices).
export function wholeNeedle(sentence = "", needle = "", prompt = "") {
  const forms = String(prompt).replace(/[～〜]/g, "").split("・");
  if (!needle || !forms.some(f => f.startsWith(needle) && f.length > needle.length) || !/[一-龯ぁ-ゖ]$/.test(needle)) return needle;
  const at = sentence.indexOf(needle), tail = at < 0 ? "" : sentence.slice(at + needle.length).match(/^[ぁ-ゖ]+/)?.[0] || "";
  return needle + tail;
}
function gapCards(grammar, confusablePair, authored = {}) {
  const usable = grammar.filter(q => typeof q.needle === "string" && q.needle.length >= 2 && q.sentence.split(q.needle).length === 2 && q.solution?.en && !EXCLUDED[q.id])
    .map(q => { const needle = wholeNeedle(q.sentence, q.needle, q.prompt); return needle === q.needle || q.sentence.split(needle).length !== 2 ? q : {...q, needle}; });
  return usable.flatMap(q => {
    const key = q.id.slice(2);
    const wrong = [...new Set(usable.filter(o => o !== q && !confusablePair.has(key + "\n" + o.id.slice(2)) && !sameSense(o.answer, q.answer) && !o.needle.includes(q.needle) && !q.needle.includes(o.needle)).map(o => o.needle))];
    // Authored choices were written for the needle as it stood; they take the same ending it was taken on with.
    const tail = q.needle.slice(grammar.find(g => g.id === q.id)?.needle.length ?? q.needle.length);
    const own = Array.isArray(authored[key]) && authored[key].length === 3 ? authored[key].map(w => tail && !w.endsWith(tail) ? w + tail : w) : null;
    if (!own && wrong.length < 3) return [];
    return [{id: "f:" + key, kind: "gap", ...(own ? {fixedWrong: true} : {}), target: q.target, dimension: "grammar", prompt: q.prompt, sentence: q.sentence.replace(q.needle, GAP), en: q.solution.en,
      answer: q.needle, wrong: own || wrong, near: own ? [] : wrong.filter(w => Math.abs(w.length - q.needle.length) <= 1), seconds: SECONDS.gap, solution: q.solution, needle: q.needle}];
  });
}
// Bunpro's practice sentences (owner, 8 Dec: "use the example sentences from Bunpro"; private, from the owner's gist:
// official-papers.js bunproPoints): grammar at every rank, which had none below N2. One gap card per sentence, up to
// BUNPRO_PER_POINT a point, all one item (`item`), so a point climbs and rests as one and its sentences take turns.
// Wrong choices: Bunpro's own wrong answers for that sentence first (forms a learner picks), then other points'
// answers; never an answer Bunpro accepts (`also`) or one inside the answer (わたしだ for だ). No recall target: the
// N2 record moves only by N2's own cards.
export const BUNPRO_PER_POINT = 4;
// Bunpro's notes to its own reviewers ("(Correct example)", "(An example of past)") are not the sentence's English.
const cleanEn = en => String(en || "").replace(/\s*\((?:correct|incorrect|an? example|example)[^)]*\)\s*$/i, "").trim();
export function bunproCards(points = [], level = "N5") {
  const answers = [...new Set(points.flatMap(p => (p.sentences || []).map(s => s.answer)))];
  return points.flatMap((p, pi) => (p.sentences || []).filter(s => s.en && s.gap?.split(GAP).length === 2).slice(0, BUNPRO_PER_POINT).flatMap((s, i) => {
    const accepted = new Set([s.answer, ...(s.also || []).map(a => a.text)]);
    const fits = w => w && !accepted.has(w) && !w.includes(s.answer) && !s.answer.includes(w);
    const own = [...new Set((s.wrong || []).map(w => w.text).filter(fits))];
    // Filler looks like the answer (owner's check, 8 Dec: 安い / 楽しい / 食べる for 綺麗（　）。's です gave it away):
    // kana with kana, kanji with kanji, about the same length, nearest in Bunpro's order first.
    const kana = a => /^[ぁ-ゖァ-ヺー]+$/.test(a), alike = w => kana(w) === kana(s.answer) && Math.abs(w.length - s.answer.length) <= 1;
    // Echo's own points (p.own) were written with their three wrong answers: another point's answer might be right too.
    const others = p.own ? [] : answers.filter(w => fits(w) && alike(w)).sort((a, b) => Math.abs(answers.indexOf(a) - pi * 4) - Math.abs(answers.indexOf(b) - pi * 4));
    const wrong = [...new Set([...own, ...others])].slice(0, 6);
    if (wrong.length < 3) return [];
    return [{id: (p.own ? "eg:" : "bp:") + level + ":" + p.order + "#" + i, kind: "gap", item: (p.own ? "eg:" : "bp:") + level + ":" + p.title, level, target: null, dimension: "grammar", ...(p.own ? {fixedWrong: true} : {}),
      prompt: p.title, sentence: s.gap, en: cleanEn(s.en), answer: s.answer, wrong, near: own.slice(0, 3), seconds: SECONDS.gap, needle: s.answer,
      why: (s.wrong || []).filter(w => w.why && wrong.includes(w.text)).map(w => ({text: w.text, why: w.why})),
      solution: {word: p.title, meaning: p.meaning || "", ja: s.ja, en: cleanEn(s.en)}}];
  }));
}
// A word card with no sentence of its own takes Tatoeba's (official-papers.js tatoebaWords: {word: [ja, en]}), so the
// word is met in a sentence and its review has an example, at every level.
export function withTatoeba(pool = [], words = {}) {
  return pool.map(q => { const w = q.solution?.word, pair = w && !q.solution?.ja && words[w]; return pair ? {...q, solution: {...q.solution, ja: pair[0], en: pair[1], source: "Tatoeba"}} : q; });
}
function partGapCards(parts) {
  const apart = new Map();
  for (const group of AFFIX_CONFUSABLE) for (const t of group) apart.set(t, new Set([...(apart.get(t) || []), ...group]));
  const usable = parts.filter(q => q.solution?.en);
  return usable.flatMap(q => {
    // A near-twin is kept out by what is written, not by its entry: 室～ would put ～室 back among ～所's choices.
    const twins = new Set(usable.filter(o => apart.get(q.prompt)?.has(o.prompt)).map(o => o.needle));
    const others = usable.filter(o => o.needle !== q.needle && !twins.has(o.needle) && !sameSense(o.answer, q.answer) && !o.needle.includes(q.needle) && !q.needle.includes(o.needle));
    const near = [...new Set(others.filter(o => o.side === q.side).map(o => o.needle))], wrong = [...new Set([...near, ...others.map(o => o.needle)])];
    if (wrong.length < 3) return [];
    return [{id: "p:" + q.id.slice(2), kind: "partgap", target: q.target, dimension: "meaning", prompt: q.prompt, sentence: q.sentence.replace(q.needle, GAP), en: q.solution.en,
      answer: q.needle, wrong, near, side: q.side, seconds: SECONDS.partgap, solution: q.solution, needle: q.needle, ...(q.practice ? {practice: true, record: true} : {})}];
  });
}

// ---- Word parts ----
// A prefix or a suffix (前～ former, ～気味 slightly) is a building block: it
// is never met alone, it changes the word it joins, and the paper asks it in
// 問題3 (owner, 27 Nov). Its card is a grammar card in shape: the deck
// sentence with the part underlined, its meaning to pick among the meanings
// of other parts, those on the same side first. Only a part written once in
// its sentence has a card: where it shows twice the underline could not say
// which one is meant. Practice until the list's glosses and the sentences
// are reviewed (REVIEWED_AFFIXES): no points, but every answer counts.
// A word or pattern as WORD_PIECES names it: without ～, the ①② of a second sense, spaces or a bracketed note.
export const pieceKey = word => String(word || "").replace(/[〜～①-⑨\s]/g, "").replace(/（[^）]*）|\([^)]*\)/g, "");
export const affixSide = text => /^[〜～]/.test(text) ? "suffix" : "prefix";
function affixCards(affixes, sentenceOf) {
  const reviewed = w => AFFIX_GLOSS[w.text + "/" + w.reading] || AFFIX_GLOSS[w.text];
  const meaningOf = w => reviewed(w) || gloss(w.answer);
  const apart = new Map(); // part → the parts it must never stand against
  for (const group of AFFIX_CONFUSABLE) for (const t of group) apart.set(t, new Set([...(apart.get(t) || []), ...group]));
  const clean = affixes.filter(w => /^[〜～]?[^〜～\s(（)）]+[〜～]?$/.test(w.text) && /^[〜～]/.test(w.text) !== /[〜～]$/.test(w.text) && meaningOf(w));
  const spellings = new Map(); for (const w of clean) spellings.set(w.text, (spellings.get(w.text) || 0) + 1);
  const practice = unscored(REVIEWED_AFFIXES);
  return clean.flatMap(w => {
    const ex = sentenceOf(w.target), sentence = ex ? plain(ex.ja) : "", bare = w.text.replace(/[〜～]/g, ""), part = AFFIX_SHOWN[w.text] || bare, own = meaningOf(w);
    if (!sentence || sentence.split(part).length !== 2) return [];
    const others = clean.filter(o => o.text.replace(/[〜～]/g, "") !== bare && !apart.get(w.text)?.has(o.text) && !sameSense(meaningOf(o), own));
    const near = [...new Set(others.filter(o => affixSide(o.text) === affixSide(w.text)).map(o => meaningOf(o)))];
    const wrong = [...new Set([...near, ...others.map(o => meaningOf(o))])];
    if (wrong.length < 3) return [];
    return [{...practice, id: "a:" + (spellings.get(w.text) > 1 ? w.text + "/" + w.reading : w.text), kind: "affix", target: w.target, dimension: "meaning", prompt: w.text,
      sentence, needle: part, answer: own, wrong, near, side: affixSide(w.text), seconds: SECONDS.affix,
      solution: {word: w.text, reading: AFFIX_READING[w.text] || w.reading, meaning: reviewed(w) || w.answer, ja: ex.ja, en: ex.en || ""}}];
  });
}

function addGrammarBlocks(pool, {blocks = {}, patterns = {}}) {
  const entries = Object.entries(blocks);
  const practice = unscored(REVIEWED_GRAMMAR_BLOCKS);
  const fair = (answer, options) => [...new Set(options)].filter(o => o && !sameSense(answer, o));
  const base = {target: null, dimension: null, seconds: SECONDS.grammar, ...practice};

  const grammar = pool.filter(q => q.kind === "grammar" && !EXCLUDED[q.id]);
  const confusable = new Set(GRAMMAR_CONFUSABLE.flatMap(([a, b]) => [a + "\n" + b, b + "\n" + a]));
  const keysOf = parts => [...new Set(parts.flatMap(p => Object.hasOwn(blocks, p.block) ? [p.block] : []))];
  const byKey = new Map(grammar.map(q => [q.id.slice(2), keysOf(patterns[q.id.slice(2)]?.parts || [])]));

  // The particles and endings of N5 and N4 (に, は, を, て, だ…) are taken as
  // known: an N2 learner's first grammar cards were two dozen of these, with
  // glosses too abstract to tell apart (audit, 27 Nov). They have no card of
  // their own, count as met in every pattern, and are left out of the count.
  const basic = new Set(entries.filter(([, b]) => BASIC_BLOCK.levels.includes(b.level) && BASIC_BLOCK.types.includes(b.type)).map(([id]) => id));
  for (const [id, block] of entries) {
    if (basic.has(id)) continue;
    const sentence = plain(block.ja);
    const needle = [...block.forms].sort((a, b) => b.length - a.length).find(form => sentence.includes(form));
    if (!needle) continue;
    // Wrong choices: blocks of the same type first; a small type (the negatives) is topped up from the others.
    const others = entries.filter(([other, b]) => id !== other && !basic.has(other) && !b.forms.some(form => block.forms.includes(form)));
    const wrong = fair(block.gloss, [...others.filter(([, b]) => b.type === block.type), ...others.filter(([, b]) => b.type !== block.type)].map(([, b]) => b.gloss));
    pool.push({...base, id: "b:" + id, kind: "block", item: "block:" + id, blockLevel: block.level, blocks: [id],
      prompt: block.form, sentence, needle, answer: block.gloss, wrong,
      solution: {word: block.form, meaning: block.gloss, ja: block.ja, en: block.en}});
  }

  for (const q of grammar) {
    const key = q.id.slice(2), pattern = patterns[key], ids = byKey.get(key);
    if (!ids.length) continue;
    q.blocks = ids;
    // A pattern that is one block is learned by its block card: nothing to build or infer.
    if (pattern.parts.length === 1) continue;
    // Use the deck's reviewed span when available, including split spans.
    // Otherwise require the actual ordered pieces, never a guessed stem.
    const variants = pattern.parts.map(({text, block}) => {
      const b = blocks[block];
      const alternatives = b?.type === "verb" || (b?.type === "ending" && pattern.parts.length === 1) ? b.forms : [];
      const escape = form => form.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      return "(" + [...new Set([text, ...alternatives])].map(escape).join("|") + ")";
    });
    const surface = q.sentence.match(new RegExp(variants.join("")));
    const needle = GRAMMAR_SPANS[q.id] || piecesNeedle(q.sentence, q.prompt) || surface?.[0];
    if (!needle || !exampleSegments(q.sentence, [needle]).some(part => part.mark)) continue;
    // Patterns the blind solvers could not tell apart by meaning are never each other's wrong choice.
    const others = grammar.filter(other => other !== q && !confusable.has(key + "\n" + other.id.slice(2)));
    const wrong = fair(q.answer, others.map(other => other.answer));
    const near = fair(q.answer, others.filter(other => byKey.get(other.id.slice(2)).some(id => ids.includes(id))).map(other => other.answer));
    const basics = ids.filter(id => basic.has(id));
    if (basics.length) q.basics = basics;
    const card = {...base, item: keyOf(q.target), patternKey: key, blocks: ids, ...(basics.length ? {basics} : {}), prompt: q.prompt,
      sentence: q.sentence, needle, answer: q.answer, wrong, near, solution: pattern.transparency === "opaque"
        ? {...q.solution, why: "Learn this pattern as a whole."} : q.solution};
    // The parts as the sentence writes them. A part may carry its own gloss
    // where the block's would mislead beside this form (得ない under 得る).
    // Both cards carry them: the build card shows the list, the infer card
    // only in the review of a miss. `literal`: the parts read together.
    const parts = pattern.parts.map((p, i) => ({text: surface?.[i + 1] || p.text, gloss: p.gloss || blocks[p.block]?.gloss || ""}));
    const whole = {...card, parts, ...(pattern.literal ? {literal: pattern.literal} : {})};
    // A build card's parts are read before the choices: a second more for each past two, up to ten (owner, 30 Nov).
    pool.push({...whole, id: "gb:" + key, kind: "build", seconds: Math.min(10, SECONDS.grammar + Math.max(0, partRows(parts).length - 2))});
    if (["clear", "partial"].includes(pattern.transparency) && pattern.solved?.right) {
      pool.push({...whole, id: "gi:" + key, kind: "infer"});
    }
  }
}

// The level a card belongs to: cards without one are N2's.
export const levelOfCard = q => q?.level || "N2";

// ---- Authored cards: paraphrase, clause pairs, sentence order ----
// Three kinds whose content is written for them, not built by rule (owner's
// list, 27 Nov), each in a file of its own:
//   para   n2-paraphrase.json  one sentence, four to pick the one that says
//                              the same: the heart of N2 reading (言い換え);
//   pair   n2-pairs.json       two short clauses and a gap: the connective
//                              that links them; wrong choices from jobs that
//                              cannot stand in (OVERLAP), as for the excerpts;
//   order  n2-ordering.json    問題8: four tiles, the one that lands on ★
//                              (on any of the four blanks: orderStar).
// Each item reaches the pool only if a blind solver settled it (the files
// hold what passed). No English on the card: it would give the answer away.
// ★ sits on any of the four blanks, as on the real paper (owner, 5 Dec: the advice that ★ is never on the first or
// second blank "is wrong"; the 19 papers put it third 78 times, first 10, second 5, fourth 2). Each item keeps one
// position, spread evenly by its id, so the cards never teach a habit about where ★ is.
export const orderStar = (id = "") => [...String(id)].reduce((h, c) => (h * 31 + c.codePointAt(0)) >>> 0, 7) % 4;
// The trick (owner, 1 Dec: "is there a hack to figure out fast the answer?"): fix the two ends first, the tile that
// can follow the lead and the one that can come before the tail, then the middle two; then count to ★. Said with the
// card's tiles.
export function orderTrick({lead = "", tiles = [], tail = "", star = 2} = {}) {
  if (tiles.length !== 4) return "";
  const q = t => "「" + String(t).replace(/[。、]+$/, "") + "」", nth = ["first", "second", "third", "fourth"][star];
  const ends = [lead ? "only " + q(tiles[0]) + " can follow " + q(lead) : "", tail ? "only " + q(tiles[3]) + " can come before " + q(tail) : ""].filter(Boolean);
  return "Trick: build the whole line, then count to ★. " + (ends.length ? ends.join("; ").replace(/^o/, "O") + "; the middle follows. " : "") +
    "Order: " + tiles.map(q).join(" ") + ". ★ is the " + nth + " blank: " + q(tiles[star]) + ".";
}
// A long card's clock follows what there is to read (owner, 30 Nov: "the reading time is too short": a Same meaning
// card gave eight seconds for five sentences): `READ_RATE` characters a second, never under the kind's own clock,
// never over `READ_MAX`.
export const READ_RATE = 7, READ_MAX = 30;
export const readSeconds = (texts = [], min = 0) => Math.min(READ_MAX, Math.max(min, Math.ceil(texts.join("").replace(/\s/g, "").length / READ_RATE)));
function extraCards({paraphrase = [], pairs = [], ordering = []}) {
  const out = [];
  for (const x of paraphrase) {
    const choices = x.choices.map(plain);
    out.push({id: "pp:" + x.id, kind: "para", target: null, dimension: null, prompt: plain(x.ja), sentence: plain(x.ja), needle: "",
      answer: choices[x.key - 1], wrong: choices.filter((_, i) => i !== x.key - 1), seconds: readSeconds([plain(x.ja), ...choices], SECONDS.para), say: x.ja,
      solution: {word: choices[x.key - 1], meaning: x.en, ja: x.ja, en: "", why: x.why || ""}});
  }
  for (const x of pairs) {
    const job = jobOf(x.answer); if (!job) continue;
    const blocked = new Set(OVERLAP[job] || [job]);
    const wrong = [...new Set(CONNECTIVES.filter(([w, j]) => w !== x.answer && !blocked.has(j)).map(([w]) => w))];
    if (wrong.length < 3) continue;
    const built = LINK_PARTS[x.answer];
    out.push({id: "cp:" + x.id, kind: "pair", target: null, dimension: null, prompt: "（　）に入るのは？", sentence: plain(x.a) + "（　）、" + plain(x.b), needle: "（　）",
      answer: x.answer, wrong, job, seconds: readSeconds([plain(x.a), plain(x.b)], SECONDS.pair), say: x.a + x.answer + "、" + x.b, ...(built ? {pieces: {parts: built.parts.map(([text, g]) => ({text, gloss: g})), literal: built.literal}} : {}),
      solution: {word: x.answer, meaning: glossOf(x.answer), why: LINK_WHY[x.answer] || JOBS[job], ja: x.a + x.answer + "、" + x.b, en: x.en}});
  }
  for (const x of ordering) {
    const tiles = x.tiles.map(plain), whole = (x.lead || "") + x.tiles.join("") + (x.tail || ""), star = orderStar(x.id);
    out.push({id: "or:" + x.id, kind: "order", target: null, dimension: null, prompt: plain(x.lead || "") + [0, 1, 2, 3].map(i => i === star ? "★" : "＿＿").join(" ") + plain(x.tail || ""), sentence: plain(whole),
      lead: plain(x.lead || ""), tail: plain(x.tail || ""), tiles, star, needle: tiles[star],
      answer: tiles[star], wrong: tiles.filter((_, i) => i !== star), seconds: readSeconds([plain(whole), ...tiles], SECONDS.order), say: whole,
      solution: {word: tiles[star], meaning: x.en, ja: whole, en: "", why: orderTrick({lead: plain(x.lead || ""), tiles, tail: plain(x.tail || ""), star})}});
  }
  return out;
}

// ---- The reading sprint ----
// One short passage, its question, 90 seconds (owner's backlog): the game's one long card, started from Home as a round
// of SPRINT.size, from 問題10 (short passages) of papers not yet sat and never HELD_OUT. The review shows the deciding
// lines (n2-sets/keys.json) where they exist.
export const SPRINT = Object.freeze({size: 3, seconds: 90, mondai: [10], long: 5, perKind: 2, listen: 2});
// Listening in the mini-boss (owner, 29 Nov: "make it a mini-boss then, add those in there"): conversations and talks
// of a paper not sat (問題1, 2, 3, 5; the short replies of 問題4 are heard as choices, which a card cannot show), the
// script read by the voice, a voice per speaker, the clock starting when it ends. Only questions with deciding lines
// (n2-sets/keys.json), which the review shows. `seconds` is the answer time after the talk.
export const DIALOG = Object.freeze({mondai: [1, 2, 3, 5], seconds: {1: 15, 2: 15, 3: 15, 5: 20}});
export function dialogCards({sets = [], sat = new Set(), keys = {}, seen = {}, random = Math.random, avoid = null, flags = {}} = {}) {
  const out = [];
  for (const set of sets) {
    if (!set?.id || sat.has(set.id) || HELD_OUT.includes(set.id) || set.id === avoid) continue;
    for (const [i, q] of (set.questions || []).entries()) {
      if (q.skill !== "Listening" || !DIALOG.mondai.includes(q.mondai) || !q.context || !Array.isArray(q.choices) || q.choices.length !== 4 || !q.key) continue;
      const source = set.id + "#" + i, key = keys[source];
      if (!key?.lines?.length || flags["hr:" + source]) continue;
      out.push({id: "hr:" + source, kind: "dialog", label: "Listening · 問題" + q.mondai, target: null, dimension: null, prompt: q.prompt, sentence: "", needle: "",
        paper: {mondai: q.mondai, context: q.context, prompt: q.prompt, choices: q.choices}, answer: q.choices[q.key - 1], wrong: q.choices.filter((_, j) => j !== q.key - 1), fixed: q.choices,
        seconds: DIALOG.seconds[q.mondai], say: key.lines.join(""), solution: {word: q.choices[q.key - 1], meaning: "", ja: key.lines.join(""), en: key.en || "", why: q.why || "", source}});
    }
  }
  const rank = practiceRank(sets, {seen, avoid}), paper = q => q.id.slice(3).split("#")[0];
  return shuffle(out, random).sort((a, b) => (seen[a.id] || 0) - (seen[b.id] || 0) || rank(paper(a)) - rank(paper(b)));
}
// A paper whose passages practice has shown (a seen sp: or rd: card) is exposed: no longer a fresh boss.
export const exposedPapers = (seen = {}) => new Set(Object.keys(seen).filter(id => /^(sp|rd|hr|mx):/.test(id)).map(id => id.slice(3).split("#")[0]));
// Practice takes its passages from papers already exposed first, then from the far end of the boss order, never the
// next boss (outside audit, 29 Nov: Today's reading showed the next boss's own questions).
export function practiceRank(sets = [], {seen = {}, avoid = null} = {}) {
  const exposed = exposedPapers(seen), ids = sets.map(s => s?.id).filter(Boolean), rank = new Map();
  ids.forEach((id, i) => rank.set(id, (exposed.has(id) ? 0 : 1000) + (ids.length - i)));
  if (avoid) rank.set(avoid, Infinity);
  return id => rank.get(id) ?? 2000;
}
export function sprintCards({sets = [], sat = new Set(), keys = {}, seen = {}, random = Math.random, avoid = null, flags = {}} = {}) {
  const out = [];
  for (const set of sets) {
    if (!set?.id || sat.has(set.id) || HELD_OUT.includes(set.id)) continue;
    for (const [i, q] of (set.questions || []).entries()) {
      if (q.skill !== "Reading" || !SPRINT.mondai.includes(q.mondai) || !q.context || !Array.isArray(q.choices) || q.choices.length !== 4 || !q.key) continue;
      const source = set.id + "#" + i, key = keys[source];
      out.push({id: "sp:" + source, kind: "sprint", target: null, dimension: null, prompt: q.prompt, sentence: plain(q.context), needle: "",
        answer: q.choices[q.key - 1], wrong: q.choices.filter((_, j) => j !== q.key - 1), fixed: q.choices, seconds: SPRINT.seconds,
        solution: {word: q.choices[q.key - 1], meaning: "", ja: key ? key.lines.join("") : "", en: key?.en || "", why: q.why || "", source}});
    }
  }
  // Least recently seen first (never seen: first), across papers; among equals, exposed papers first, then the far end
  // of the boss order. Never the next boss, never a flagged question. (Owner, 1 Dec: "the texts in the mini-boss are
  // always the same": the paper used to come first, so one paper's five passages came back until it was sat.)
  const rank = practiceRank(sets, {seen, avoid}), paper = q => q.id.slice(3).split("#")[0];
  return shuffle(out.filter(q => paper(q) !== avoid && !flags[q.id]), random).sort((a, b) => (seen[a.id] || 0) - (seen[b.id] || 0) || rank(paper(a)) - rank(paper(b)));
}

// The Sprint (owner, 28 Nov): its passages spread among the long cards a round no longer asks, ten in all. The long
// cards are picked like a round's (least recently seen, the kinds in turn, resting); a long card missed comes back
// first in the next Sprint.
export function sprintRound({passages = [], dialogs = [], pool = [], state = {}, recall = [], random = Math.random, now = Date.now()}) {
  // Flagged cards rest here too (audit, 29 Nov: the most flagged kinds came back after four hours).
  const longs = pool.filter(q => LONG_KINDS.has(q.kind) && !flagRests(state, q.id, now));
  const ids = new Set(longs.map(q => q.id)), comeback = [...(state.sprintBack || []), ...(state.comeback || [])].filter(id => ids.has(id));
  // At most SPRINT.perKind of a kind, so the many exam questions never crowd out the order, pair and meaning cards.
  const many = pickRound({pool: longs, recall, seen: state.seen || {}, wins: state.wins || {}, lv: state.lv || {}, size: SPRINT.long * 3, comeback, random, now});
  const count = {}, cards = [];
  for (const q of many) { if (cards.length >= SPRINT.long) break; if (!q.comeback && (count[q.kind] || 0) >= SPRINT.perKind) continue; count[q.kind] = (count[q.kind] || 0) + 1; cards.push(q); }
  // The cap holds: with too few kinds the Sprint is shorter (outside audit, 29 Nov: seven of one kind).
  // Passages and conversations alternate, spread through the long cards.
  const pas = passages.slice(0, SPRINT.size), dia = dialogs.slice(0, SPRINT.listen), extra = [];
  for (let n = 0; n < Math.max(pas.length, dia.length); n++) { if (pas[n]) extra.push(pas[n]); if (dia[n]) extra.push(dia[n]); }
  const out = [...cards], step = Math.max(1, Math.floor((cards.length + extra.length) / Math.max(1, extra.length)));
  extra.forEach((p, n) => out.splice(Math.min(out.length, n * step + 1 + n), 0, p));
  return out;
}

// The mini-boss is a mini full exam (owner, 6 Dec: "I want the mini boss to be a mini full exam. With at least 1
// question in each exercise type", "the star questions, plus extra listening and reading"). One question of every
// 問題 of the paper, in the paper's order (BLUEPRINT: 漢字読み … 情報検索, then 聴解 1–5 where the device can speak),
// from papers not sat, never HELD_OUT nor the next boss; then the grammar the rounds no longer ask (★ sentence order,
// clause pairs, Same meaning) and one more passage and one more talk. Listening is as on the paper (listeningShape):
// a talk is heard once, and where the paper prints no choices the card shows only their numbers until the answer.
// Each card keeps the exam's own pace (MINI_EXAM.seconds; a talk's after it ends).
export const MINI_EXAM = Object.freeze({
  extra: Object.freeze({order: 2, pair: 1, para: 1, reading: 1, listening: 1}),
  seconds: Object.freeze({written: Object.freeze({1: 8, 2: 8, 3: 10, 4: 12, 5: 12, 6: 25, 7: 15, 8: 30, 9: 120, 10: 90, 11: 120, 12: 150, 13: 180, 14: 150}),
    listening: Object.freeze({1: 15, 2: 15, 3: 12, 4: 8, 5: 20})}),
  clear: .7,
});
export function miniExam({sets = [], sat = new Set(), keys = {}, seen = {}, flags = {}, avoid = null, hears = true, pool = [], state = {}, recall = [], random = Math.random, now = Date.now()} = {}) {
  const papers = sets.filter(s => s?.id && !sat.has(s.id) && !HELD_OUT.includes(s.id) && s.id !== avoid);
  const rank = practiceRank(papers, {seen, avoid}), order = [...papers].sort((a, b) => rank(a.id) - rank(b.id));
  const used = new Set(), cards = [];
  // Exposed papers first, so practice spends as few fresh bosses as it can; within them a question never shown first.
  const pick = (skill, mondai, n = 1) => {
    const found = [];
    for (const set of order) (set.questions || []).forEach((q, i) => {
      if (q.skill !== skill || q.mondai !== mondai || !q.context && !q.prompt || !Array.isArray(q.choices) || !q.key) return;
      const source = set.id + "#" + i, id = cardId(skill, mondai) + source;
      if (flags[id] || used.has(q.context && skill !== "Vocabulary" ? set.id + "|" + q.context : source)) return;
      found.push({set, q, i, source, id, last: seen[id] || 0});
    });
    return found.map((f, n2) => [f, n2]).sort((a, b) => (a[0].last > 0) - (b[0].last > 0) || a[0].last - b[0].last || a[1] - b[1]).slice(0, n).map(([f]) => {
      used.add(f.q.context && skill !== "Vocabulary" ? f.set.id + "|" + f.q.context : f.source); return f;
    });
  };
  const written = (skill, mondai) => pick(skill, mondai).map(({set, q, source, id}) => {
    const answer = q.choices[q.key - 1], key = keys[source], secs = MINI_EXAM.seconds.written[mondai];
    if (q.context && (skill === "Reading" || mondai === 9)) return {id, kind: "sprint", mondai, label: (skill === "Reading" ? "Reading" : "Grammar") + " · 問題" + mondai, target: null, dimension: null,
      prompt: q.prompt, sentence: plain(q.context), needle: "", answer, wrong: q.choices.filter((_, j) => j !== q.key - 1), fixed: q.choices, seconds: secs,
      solution: {word: answer, meaning: "", ja: key ? key.lines.join("") : "", en: key?.en || "", why: q.why || "", source}};
    return {id, kind: "exam", mondai, label: skill + " · 問題" + mondai, target: q.target || null, dimension: q.target?.[0] === "grammar" ? "grammar" : q.dimension || "meaning",
      prompt: q.prompt, sentence: "", answer, wrong: q.choices.filter((_, j) => j !== q.key - 1), fixed: q.choices, seconds: secs, solution: {why: q.why || "", source}};
  });
  const heard = mondai => pick("Listening", mondai).map(({set, q, source, id}) => {
    const shape = listeningShape(q, set.questions), key = keys[source], answer = q.choices[q.key - 1];
    return {id, kind: "dialog", mondai, label: "Listening · 問題" + mondai, target: null, dimension: null, prompt: q.prompt, shown: shape.printed ? (shape.label || q.prompt) : BLUEPRINT.find(b => b.skill === "Listening" && b.mondai === mondai).instruction,
      sentence: "", needle: "", paper: {mondai, context: q.context, prompt: q.prompt, choices: q.choices, lines: listeningScript(q, set.questions), printed: shape.printed},
      answer, wrong: q.choices.filter((_, j) => j !== q.key - 1), fixed: q.choices, seconds: MINI_EXAM.seconds.listening[mondai], say: key?.lines?.join("") || answer,
      solution: {word: answer, meaning: "", ja: key?.lines?.join("") || "", en: key?.en || "", why: q.why || "", source}};
  });
  // The grammar the rounds no longer ask, picked like the Sprint's long cards (least recently seen, resting, misses first).
  const longs = pool.filter(q => ["order", "pair", "para"].includes(q.kind) && !flagRests(state, q.id, now));
  const comeback = [...(state.sprintBack || []), ...(state.comeback || [])].filter(id => longs.some(q => q.id === id));
  const ranked = pickRound({pool: longs, recall, seen, wins: state.wins || {}, lv: state.lv || {}, size: longs.length, comeback, random, now});
  const grammarExtra = ["order", "pair", "para"].flatMap(kind => ranked.filter(q => q.kind === kind).slice(0, MINI_EXAM.extra[kind]));
  for (const b of BLUEPRINT) {
    if (b.skill === "Listening") continue;
    cards.push(...written(b.skill, b.mondai));
    if (b.skill === "Grammar" && b.mondai === 8) cards.push(...grammarExtra);
  }
  const readingMore = [11, 10, 13].flatMap(m => written("Reading", m)).slice(0, MINI_EXAM.extra.reading);
  cards.push(...readingMore);
  if (hears) {
    for (const b of BLUEPRINT) if (b.skill === "Listening") cards.push(...heard(b.mondai));
    cards.push(...[2, 1, 4].flatMap(heard).slice(0, MINI_EXAM.extra.listening));
  }
  return cards;
}
const cardId = (skill, mondai) => skill === "Listening" ? "hr:" : skill === "Reading" ? "rd:" : mondai === 9 ? "rd:" : "mx:";
export const miniCleared = (right = 0, of = 0) => of > 0 && right / of >= MINI_EXAM.clear;

// Today's reading (owner's audit, 28 Nov: reading 7 of 21 on the boss, "I ran out of time"): once a day, one mid or
// long passage (問題11–13) of a paper not sat, all its questions, at the exam's own pace (READING.seconds a question,
// scaled by the difficulty). The least recently read passage first; the review shows each deciding line.
export const READING = Object.freeze({mondai: [11, 12, 13], seconds: {11: 150, 12: 180, 13: 180}});
export function readingBlock({sets = [], sat = new Set(), keys = {}, seen = {}, avoid = null, flags = {}} = {}) {
  const groups = [];
  for (const set of sets) {
    if (!set?.id || sat.has(set.id) || HELD_OUT.includes(set.id)) continue;
    const byPassage = new Map();
    for (const [i, q] of (set.questions || []).entries()) {
      if (q.skill !== "Reading" || !READING.mondai.includes(q.mondai) || !q.context || !Array.isArray(q.choices) || q.choices.length !== 4 || !q.key) continue;
      const source = set.id + "#" + i, key = keys[source], k = q.mondai + "|" + q.context;
      if (!byPassage.has(k)) byPassage.set(k, []);
      byPassage.get(k).push({id: "rd:" + source, kind: "sprint", label: "Reading · 問題" + q.mondai, target: null, dimension: null, prompt: q.prompt, sentence: plain(q.context), needle: "",
        answer: q.choices[q.key - 1], wrong: q.choices.filter((_, j) => j !== q.key - 1), fixed: q.choices, seconds: READING.seconds[q.mondai],
        solution: {word: q.choices[q.key - 1], meaning: "", ja: key ? key.lines.join("") : "", en: key?.en || "", why: q.why || "", source}});
    }
    groups.push(...byPassage.values());
  }
  // The passage read least recently (never read: first), from exposed papers first, then the far end of the boss
  // order; never the next boss, never a passage with a flagged question.
  const last = g => Math.max(...g.map(q => seen[q.id] || 0)), rank = practiceRank(sets, {seen, avoid}), paper = g => g[0].id.slice(3).split("#")[0];
  return groups.filter(g => paper(g) !== avoid && !g.some(q => flags[q.id])).map((g, i) => [g, i])
    .sort((a, b) => last(a[0]) - last(b[0]) || rank(paper(a[0])) - rank(paper(b[0])) || a[1] - b[1])[0]?.[0] || [];
}
export const readingDue = (state = {}, day = "") => !!day && state.readDay !== day;
export const readingDone = (state = {}, day = "") => ({...state, readDay: day});

// The mini-boss (owner, 28 Nov: "I never want it … I need to be forced into doing it"): every MINI.every rounds the
// Sprint is due. The round end leads with it; it can be skipped, but it stays due until played. It pays MINI.points
// times the points, and its answers count toward the day and the 1,000 before the boss like any round's.
// More rewarding (owner, 28 Nov): ×2 points, and a clear (MINI.clear of ten right) pays MINI.bonus more.
// A finished mini-boss moves the boss closer through its points (×2, and its bonus when cleared), like any round.
export const MINI = Object.freeze({every: 10, points: 2, clear: 7, bonus: 1000});
export const miniDue = (state = {}) => (state.rounds || 0) - (state.miniAt || 0) >= MINI.every;
export const miniDone = (state = {}) => ({...state, miniAt: state.rounds || 0});
// Played or skipped: its count restarts; its points fill the bar at the round end.
export const miniPlayed = (state = {}) => miniDone(state);
// A cleared mini-boss: its bonus joins the total and the day's points.
// Cleared: MINI.clear of ten, or since the mini full exam (6 Dec) MINI_EXAM.clear of the cards scored.
export function miniBonus(state = {}, {right = 0, of = 10, now = Date.now()} = {}) {
  if (of === 10 ? right < MINI.clear : !miniCleared(right, of)) return {state, bonus: 0};
  const day = localDay(new Date(now)), days = {...(state.days || {})}, d = days[day] || {answered: 0, right: 0, points: 0, rounds: 0, best: 0};
  days[day] = {...d, points: (d.points || 0) + MINI.bonus};
  return {state: {...state, total: (state.total || 0) + MINI.bonus, days, miniCleared: (state.miniCleared || 0) + 1}, bonus: MINI.bonus};
}

// ---- The connective on its own ----
// One word, large, nothing to read: とはいえ → "that said, even so". At N2 a
// connective says where the writer's point is, and it has to be known on
// sight. The words, their meanings and their jobs are n2-connectives.js; a
// wrong choice is never the meaning of a connective whose job overlaps the
// answer's (OVERLAP), so しかし is not offered against だが. After the answer
// the card says the word's job in a line.
function linkCards() {
  return CONNECTIVES.flatMap(([word, job, meaning]) => {
    const blocked = new Set(OVERLAP[job] || [job]);
    const wrong = [...new Set(CONNECTIVES.filter(([w, j, m]) => w !== word && !blocked.has(j) && !sameSense(m, meaning)).map(([, , m]) => m))].filter(m => !(LINK_NOT_WRONG[word] || []).includes(m));
    const shown = LINK_SHOWN[word] || word; // the form the word is met in (それにもかかわらず); the id keeps the table's
    // Where a connective is built of plain pieces (それ + な + のに), the card shows them, as a grammar card shows its
    // parts, and says them together after the answer: one more word worked out, not memorised (owner, 27 Nov).
    const built = LINK_PARTS[word];
    if (wrong.length < 3 || !JOBS[job]) return [];
    return [{...(SCORE_ALL ? {} : {practice: true, record: true}), id: "k:" + word, kind: "link", target: null, dimension: null, prompt: shown,
      sentence: "", answer: meaning, wrong, job, seconds: built ? SECONDS.linkBuilt : SECONDS.link, ...(built ? {parts: built.parts.map(([text, g]) => ({text, gloss: g})), literal: built.literal} : {}),
      solution: {word: shown, meaning, why: LINK_WHY[word] || JOBS[job], ja: "", en: ""}}];
  });
}

function connectiveQuestion(source, text, site) {
  const job = jobOf(site.word);
  if (!job) return [];
  const before = text.slice(0, site.at).replace(/\n/g, ""), after = text.slice(site.at + site.word.length);
  // Up to two sentences before the gap. One sentence was tried (27 Nov) and taken back the same day: with less
  // before it, a second connective often fits too, and the card stops being fair (owner: "the wrong direction").
  // What keeps a long excerpt from being known by its shape is its rest (restFor), not its length.
  const prev = (before.match(/(?:[^。」]*[。」]){1,2}\s*$/) || [""])[0].trim();
  const rest = (after.match(/^、[^。\n]*[。」]?/) || [""])[0];
  if (!prev || rest.length < 6) return [];
  const blocked = new Set(OVERLAP[job] || [job]);
  const wrong = Object.entries(CHOICE_FOR_JOB).filter(([j]) => !blocked.has(j)).map(([, w]) => w);
  return [{id: "c:" + source + "@" + site.at, kind: "connective", ...(SCORE_ALL ? {} : {practice: true}), target: null, dimension: null, prompt: "（　）に入るのは？",
    sentence: prev + "（　）" + rest, needle: "（　）", answer: site.word, wrong, seconds: SECONDS.connective,
    // The review of a miss is the word and its meaning at a glance, like any word: the connective, its short
    // meaning large, its job as the why, and the gap's own sentence.
    solution: {word: site.word, meaning: glossOf(site.word), why: JOBS[job], ja: site.word + rest, source, job}}];
}

// A pattern written in pieces (にしろ～にしろ, ことは〜が, ないことには～ない) is
// underlined in every piece: each is found in order after the one before
// (owner's report, 27 Nov: only the first にしろ was underlined). null when
// the name is one piece, or a piece is not in the sentence as written.
export function piecesNeedle(sentence = "", name = "") {
  const pieces = String(name).replace(/[①-⑨]|（[^）]*）|\([^)]*\)/g, "").split(/[〜～…]+/).map(x => x.trim()).filter(Boolean);
  if (pieces.length < 2) return null;
  let from = 0;
  for (const piece of pieces) { const at = sentence.indexOf(piece, from); if (at < 0) return null; from = at + piece.length; }
  return pieces;
}
// The form to underline, as it appears in the sentence (design fix 6): a
// grammar name like 得る（える・うる） or ～ないことには, and a word in a conjugated
// form (生ずる written 生じた), are found by their stem. "" when not found.
export function surfaceNeedle(sentence = "", name = "") {
  const forms = String(name).replace(/[〜～]/g, "").replace(/（[^）]*）|\([^)]*\)/g, "").split(/[・／\s]+/).map(x => x.trim()).filter(Boolean);
  for (const f of forms) if (sentence.includes(f)) return f;
  for (const f of forms) for (let cut = 1; cut <= 3 && f.length - cut >= 1; cut++) {
    const stem = f.slice(0, f.length - cut);
    if (/^[ぁ-ん]$/.test(stem) || !stem) break;
    if (sentence.includes(stem)) return stem;
  }
  return "";
}

// What a listen card leaves out of its sentence: the heard word as written,
// or, when the sentence has it in another form (涼む heard, 涼んでいた written),
// the part of it that is there (涼). "" when the sentence does not hold it:
// the card is then the sound alone. (Owner's report, 27 Nov: a card gave the
// audio and no sentence; 219 of N2's 1,581 listen cards did.)
export function heardGap(ja = "", word = "") {
  const sentence = plain(ja);
  return !word ? "" : sentence.includes(word) ? word : surfaceNeedle(sentence, word);
}

// The four choices, in a fixed order per question for exam items (as
// authored), shuffled otherwise. Near misses come first when there are any.
// level (0 easy … 1 hard, see flowLevel) decides how many of the confusable
// wrong choices (sharing a kanji) are used: none when easy, all three when hard.
export function choicesFor(q, random = Math.random, level = .5) {
  if (q.fixed) return {choices: q.fixed, key: q.fixed.indexOf(q.answer)};
  // q.near: the confusable wrong choices (sharing a kanji). Easy forces none
  // in and takes the others first; hard forces up to three.
  const near = (q.near || []).filter(w => w !== q.answer), far = q.wrong.filter(w => w !== q.answer && !near.includes(w));
  const forced = shuffle(near, random).slice(0, Math.round(level * 3));
  const rest = level < .5 ? [...shuffle(far, random), ...shuffle(near.filter(w => !forced.includes(w)), random)] : shuffle([...far, ...near.filter(w => !forced.includes(w))], random);
  const picked = [...new Set([...forced, ...rest])].slice(0, 3);
  const choices = shuffle([q.answer, ...picked], random);
  return {choices, key: choices.indexOf(q.answer)};
}

// ---- The round ----
// Weak first (missed or slow last time), then new, then a few known for
// pace and confidence. The least recently seen win within each group, so
// a large pool almost never repeats. No two of a kind in a row.
// comeback: ids missed last round, asked again first (the chance to prove
// them), in a new order and with the choices shuffled again.
// wins: question id → times answered right and fast in the game; a question
// won before counts as known even if no recall record says so.
// calm: the recovery round after a hard one. What the player has won is
// taken even if it was seen minutes ago (in a session everything won is
// recent, and the four-hour rest used to leave the round to new cards: owner's
// report, 27 Nov), and the places left go to the familiar before the new.
export const cardItem = q => q.target ? keyOf(q.target) : q.item || q.id;
// The rest of a won card in a recovery round (pickRound's calm).
export const CALM_REST = 60 * 60_000;
// The least time between two cards of the same word or pattern (one rung, then the next).
export const STEP_REST = 10 * 60_000;
// Cards shown this recently belong to the round just played.
export const JUST_PLAYED = 3 * 60_000;
// How many items under way are due for their next rung now (an unseen card of theirs is on their rung).
export function climbDue(pool, state = {}, now = Date.now()) {
  const seen = state.seen || {}, step = state.step || {}, lastOf = wordSeen(pool, seen), gate = ladderGate(pool, step, {history: {tried: state.tried || {}, missed: state.missed || {}, wins: state.wins || {}}});
  const due = new Set();
  for (const q of pool) { const k = cardItem(q), at = lastOf.get(k); if (!at || seen[q.id] || !gate(q) || due.has(k)) continue;
    if (now - at >= CLIMB_DUE[Math.min(CLIMB_DUE.length - 1, Math.max(0, step[k] || 0))]) due.add(k); }
  return due.size;
}
// Kanji places bring a new word only while fewer than this many words under way are due (29 Nov: measured on the
// owner's state, the two places brought in two new words a round whatever was waiting; 280 of 603 were never shown
// again).
export const CLIMB_BACKLOG = ROUND_SIZE;
// When an item under way is due for its next rung, by the rungs it has won (its step, 1–5): ten minutes after it is
// first met, then an hour, eight hours, a day, three days (expanding retrieval). Measured on the owner's state, 29 Nov:
// asked oldest first, 281 of 603 words met in 300 rounds were never shown again.
export const CLIMB_DUE = Object.freeze([10 * 60_000, 10 * 60_000, 3600_000, 8 * 3600_000, 24 * 3600_000, 72 * 3600_000]);
// What the next rung asks, said after a right answer that climbed (owner, 28 Nov: "propose me the next level").
export const STEP_LABEL = Object.freeze({meaning: "its meaning", reading: "its reading", listen: "hearing it", definition: "which word", homophone: "which kanji", grammar: "its meaning", gap: "the gap", affix: "its meaning", partgap: "the gap"});
export function nextRung(state = {}, q) {
  const ladder = ladderOf(q.kind); if (!ladder) return null;
  const at = state.step?.[stepKey(q)];
  return at === undefined || at >= ladder.length ? null : ladder[at];
}
const itemLevelOf = level => Math.min(5, Math.max(0, Math.floor(Number(level) || 0)));
// When each word was last shown, by any of its cards.
export function wordSeen(pool, seen) {
  const last = new Map();
  for (const q of pool) { const t = seen[q.id]; if (!t) continue; const w = cardItem(q); if (t > (last.get(w) || 0)) last.set(w, t); }
  return last;
}
// The ladder (owner, 28 Nov: "progress back and forth on what kind of question we ask for that particular word"):
// each word or grammar point climbs its own steps, one kind of question at a time. A word is met in its sentence
// (meaning), then read (reading), heard (listen), told from look-alikes (which word, which kanji). A grammar point is
// met in its sentence, then put in a gap; a word part likewise. A right answer moves the item up a step, a miss back
// one (`stepAfter`); the picker asks only an item's current step (the first kind it has at or after that step).
export const LADDERS = Object.freeze({
  word: ["meaning", "reading", "listen", "definition", "homophone"],
  grammar: ["grammar", "gap"],
  affix: ["affix", "partgap"]});
const LADDER_OF = new Map(Object.values(LADDERS).flatMap(l => l.map(k => [k, l])));
export const ladderOf = kind => LADDER_OF.get(kind) || null;
export const stepKey = q => cardItem(q);
// The step an answer leaves: up from the card's own rung when right, down one when not.
export function stepAfter(state = {}, q, right) {
  const ladder = ladderOf(q.kind); if (!ladder) return state.step || {};
  const at = ladder.indexOf(q.kind), key = stepKey(q), cur = state.step?.[key];
  // Audit, 29 Nov: a right answer on a lower rung (a recovery round, a comeback) never takes the item back down; a
  // miss takes it to the rung below the one missed, or keeps a lower step.
  return {...(state.step || {}), [key]: right ? Math.max(cur ?? 0, at + 1) : Math.min(cur ?? at, Math.max(0, at - 1))};
}
// The ladder's gate over a pool: true for a card whose kind is its item's current rung.
// calm: a recovery round asks each item at the rung it last won (one below its step): things the player knows.
// history: {tried, missed, wins} of the game state. An item with no step yet (answered before the ladder, 28 Nov)
// starts one rung past the highest kind it was ever answered right on, so what the player knows is not asked again.
export function ladderGate(pool, step = {}, {calm = false, history = null} = {}) {
  const kinds = new Map(), known = new Map(), owed = new Set();
  for (const q of pool) if (ladderOf(q.kind)) {
    const k = stepKey(q); if (!kinds.has(k)) kinds.set(k, new Set()); kinds.get(k).add(q.kind);
    // A listen card never answered is owed (outside audit, 29 Nov): with the sound off the item climbed past its
    // listen rung, and the rung was never asked once the sound came back.
    if (q.kind === "listen" && history && !(history.tried?.[q.id] || 0) && !(history.wins?.[q.id] || 0)) owed.add(k);
    const right = history && ((history.wins?.[q.id] || 0) > 0 || (history.tried?.[q.id] || 0) > (history.missed?.[q.id] || 0));
    if (right) known.set(k, Math.max(known.get(k) || 0, ladderOf(q.kind).indexOf(q.kind) + 1));
  }
  step = {...Object.fromEntries(known), ...step};
  return q => {
    const ladder = ladderOf(q.kind); if (!ladder) return true;
    const have = kinds.get(stepKey(q)) || new Set(), at = Math.min(Math.max(0, (step[stepKey(q)] || 0) - (calm ? 1 : 0)), ladder.length - 1);
    // A recovery round looks down from its rung (the rungs won), never up to one not yet won (outside audit, 29 Nov).
    const passed = ladder.indexOf("listen") >= 0 && ladder.indexOf("listen") < at && owed.has(stepKey(q));
    const rung = calm ? ([...ladder.slice(0, at + 1)].reverse().find(k => have.has(k)) || ladder.slice(at + 1).find(k => have.has(k)))
      : passed ? "listen" : ladder.slice(at).find(k => have.has(k)) || [...ladder.slice(0, at)].reverse().find(k => have.has(k));
    return q.kind === rung;
  };
}
// The reading-first rule (v325, kept for kinds outside the ladders): a card whose word has a reading never answered.
const ASKED_AFTER_READING = new Set(["meaning", "definition", "listen"]);
export function readFirst(pool, seen = {}) {
  const reading = new Map();
  for (const q of pool) if (q.kind === "reading") reading.set(cardItem(q), q.id);
  return q => ASKED_AFTER_READING.has(q.kind) && reading.has(cardItem(q)) && !seen[reading.get(cardItem(q))];
}
export function pickRound({pool, also = [], recall = [], seen = {}, wins = {}, lv = {}, lvAt = {}, step = {}, tried = {}, missed = {}, size = ROUND_SIZE, random = Math.random, mix = {weak: 4, fresh: 4, known: 2}, comeback = [], now = Date.now(), calm = false, first = [], places = 0, weights = null}) {

  const last = new Map(), lastAt = new Map();
  for (const r of recall) { last.set(r.dimension + keyOf(r.target), r.last); lastAt.set(r.dimension + keyOf(r.target), Date.parse(r.updatedAt || r.day || 0) || 0); }
  // A missed recall makes a card weak only until it is answered right and fast again (a level won after the miss):
  // the record itself changes only with a next-day check, so weak cards used to hold four places a round long after
  // they were won (owner, 29 Nov: "the ojisan card is still stuck": started words waited behind them).
  const state = q => { const k = q.target && q.dimension + keyOf(q.target), g = k && last.get(k);
    const healed = g && g !== "instant" && (lvAt[q.id] || 0) > (lastAt.get(k) || 0);
    return g && g !== "instant" && !healed ? "weak" : g === "instant" || wins[q.id] ? "known" : "fresh"; };
  // Seen in the last four hours: only if nothing else is left (a small kind
  // such as the homophones would otherwise come round several times a day).
  // climb: a card never shown of an item already under way (its word was asked before). It goes before brand-new
  // items in the new places (owner, 29 Nov: "the ojisan card is still stuck": a word's next rung waited behind a
  // thousand unseen cards, picked by lottery).
  const groups = {weak: [], climb: [], fresh: [], known: []}, recent = [];
  // A mastered item (極) rests three days between visits: it comes up less.
  // The rest doubles with each level (4 h, 8 h, 16 h, 32 h, 64 h, then three days): a card known better comes
  // back later. Without it a small kind looped: eleven connective excerpts came round every four hours until the
  // answer was known by the look of the card, not by reading it (owner's flags, 27 Nov).
  // The rest is the word's, not the card's (owner, 28 Nov: 小学生 came back round after round as its meaning,
  // definition, listen and reading cards in turn, each resting on its own clock).
  const lastOf = wordSeen(pool, seen);
  // Each card rests by its level; the word as a whole only STEP_REST, now that the ladder offers one kind of it at a
  // time (owner, 28 Nov: 未～'s meaning, shown in every recovery round, kept its gap card resting for ever).
  const resting = q => now - (seen[q.id] || 0) < restFor(lv[q.id]) || now - (lastOf.get(cardItem(q)) || 0) < STEP_REST;
  // Each item is asked at its own rung of its ladder (ladderGate), never another kind of it.
  const onRung = ladderGate(pool, step, {calm, history: {tried, missed, wins}});
  // A recovery round takes won cards after a short rest only (owner, 28 Nov: 結果, それなら, 一旦 came back in nearly
  // every recovery round, a kind with few won cards taking its turn each time); a mastered card (極) keeps its days.
  const calmResting = q => now - (seen[q.id] || 0) < (itemLevelOf(lv[q.id]) >= ITEM_LEVEL.max ? restFor(lv[q.id]) : CALM_REST) || now - (lastOf.get(cardItem(q)) || 0) < STEP_REST;
  const underWay = q => !seen[q.id] && (lastOf.get(cardItem(q)) || 0) > 0;
  for (const q of shuffle(pool, random)) { const s0 = state(q); if (!onRung(q)) continue; const s = s0 === "fresh" && underWay(q) ? "climb" : s0;
    (calm && s === "known" ? (calmResting(q) ? recent : groups.known) : resting(q) ? recent : groups[s]).push(q); }
  // Least recently seen first, then the kinds taken in turn, so grammar,
  // readings and exam questions are not drowned by the many word questions.
  // Under way: the item asked longest ago first. Otherwise least recently seen first.
  // Under way: due items first, the most overdue (by its interval) first; an item not yet due waits behind new items.
  const overdue = q => (now - (lastOf.get(cardItem(q)) || 0)) / CLIMB_DUE[Math.min(CLIMB_DUE.length - 1, Math.max(0, step[cardItem(q)] || 0))];
  groups.later = groups.climb.filter(q => overdue(q) < 1); groups.climb = groups.climb.filter(q => overdue(q) >= 1);
  const order = (name, a, b) => name === "climb" ? overdue(a) - overdue(b) : name === "later" ? overdue(b) - overdue(a) : (seen[a.id] || 0) - (seen[b.id] || 0);
  for (const [name, g] of Object.entries(groups)) groups[name] = byKindInTurn(g.sort((a, b) => order(name, a, b)), random, weights);
  const out = [], used = new Set(), targets = new Set();
  const take = (list, n) => { for (const q of list) { if (n <= 0) break; const t = cardItem(q); if (used.has(q.id) || targets.has(t)) continue; used.add(q.id); targets.add(t); out.push(q); n--; } };
  // also: cards asked only as comebacks (a missed kanji card), never picked here.
  const byId = new Map([...pool, ...also].map(q => [q.id, q]));
  // A boss miss coming back keeps its boss key, so answering it right clears it (audit, 29 Nov).
  const bossKey = new Map(first.map(q => [q.id, q.boss]));
  const once = new Set(), back = shuffle(comeback.map(id => byId.get(id)).filter(Boolean), random).filter(q => !once.has(cardItem(q)) && once.add(cardItem(q))).slice(0, size).map(q => bossKey.has(q.id) ? {...q, boss: bossKey.get(q.id)} : q);
  take(back, back.length);
  const backCount = out.length;
  // first: cards that go ahead of the mix whatever their rest (the boss's misses), `places` of them.
  take(first, places);
  // The mix shares the places left after comebacks and boss places, so fresh and known cards are not cut off the end.
  const room = Math.max(0, size - out.length), total = (mix.weak + mix.fresh + mix.known) || 1, scale = Math.min(1, room / total);
  const n = {weak: Math.round(mix.weak * scale), fresh: Math.round(mix.fresh * scale), known: Math.round(mix.known * scale)};
  // The new places go first to items under way (climb), then to brand-new items.
  take(groups.weak, n.weak); const climbing = out.length; take(groups.climb, n.fresh); take(groups.fresh, n.fresh - (out.length - climbing)); take(groups.known, n.known);
  // Cards actually seen, least recently first; then cards never shown whose word rests (they are new, not familiar).
  // A mastered card (極) inside its three days comes last of all: only when nothing else is left.
  const mastered = q => itemLevelOf(lv[q.id]) >= ITEM_LEVEL.max && now - (seen[q.id] || 0) < restFor(lv[q.id]);
  // Nor an item from the round just played (audit, 29 Nov: a struggling player's recovery round re-asked the cards
  // of the round before, a minute old). Older familiar cards stay: a recovery round is made of what the player knows.
  const settled = q => now - Math.max(seen[q.id] || 0, lastOf.get(cardItem(q)) || 0) >= JUST_PLAYED;
  const seenFirst = [...recent.filter(q => seen[q.id] && !mastered(q) && settled(q)).sort((a, b) => seen[a.id] - seen[b.id]), ...recent.filter(q => !seen[q.id] && !mastered(q) && settled(q))];
  if (calm) {
    // A recovery round (outside audit, 29 Nov): what is known, then the familiar, never the round just played, and new
    // items only within the warm-up's budget. It may be shorter than ten.
    take([...groups.known, ...seenFirst, ...groups.weak], size - out.length);
    const isNew = q => !seen[q.id] && !(lastOf.get(cardItem(q)) || 0), already = out.filter(isNew).length;
    take([...groups.climb, ...groups.later, ...groups.fresh], Math.min(size - out.length, Math.max(0, (mix.fresh || 0) - already)));
  } else {
    // When the groups run dry a card inside its own rest may fill the round, never one whose word was asked within
    // STEP_REST nor one just played (outside audit, 29 Nov: a reading came a minute after its meaning). A round may
    // be shorter.
    const itemRested = q => now - (lastOf.get(cardItem(q)) || 0) >= STEP_REST;
    take([...groups.climb, ...groups.fresh, ...groups.weak, ...groups.known, ...groups.later, ...seenFirst.filter(itemRested), ...recent.filter(mastered).filter(itemRested)], size - out.length);
  }
  const rest = interleave(shuffle(out.slice(backCount, size), random));
  return [...out.slice(0, backCount).map(q => ({...q, comeback: true})), ...rest].slice(0, Math.max(size, backCount));
}
// The kinds with few items take half a turn (audit, 29 Nov): with a turn each, the 35 connectives and the word parts
// came round far more often per item than the 1,776 words.
export const KIND_SHARE = Object.freeze({link: .5, affix: .5, partgap: .5});
export const GRAMMAR_BLOCK_PLACES = 1;
export const LADDER_PLACES = 3;
// weights: kind → how many turns it takes each time round (1 where unsaid). With none the kinds take one turn
// each, as they always did. A kind at 0.5 is taken every other time round, a kind at 2 twice.
function byKindInTurn(list, random, weights = null) {
  const queues = new Map();
  for (const q of list) queues.set(q.kind, [...(queues.get(q.kind) || []), q]);
  // A kind on less than a full turn starts with a random credit (second audit, 29 Nov): starting at 0 every round, a
  // half-turn kind was never reached within a group's few places.
  const kinds = shuffle([...queues.keys()], random), out = [], credit = new Map(kinds.map(k => [k, (weights?.[k] ?? 1) * (KIND_SHARE[k] ?? 1) < 1 ? random() : 0]));
  while (out.length < list.length) for (const k of kinds) {
    const queue = queues.get(k); if (!queue.length) continue;
    credit.set(k, (credit.get(k) || 0) + (weights?.[k] ?? 1) * (KIND_SHARE[k] ?? 1));
    while (credit.get(k) >= 1 && queue.length) { out.push(queue.shift()); credit.set(k, credit.get(k) - 1); }
  }
  return out;
}
// The kind with the most left goes next, never the one just asked.
function interleave(rows) {
  const out = [], rest = [...rows];
  while (rest.length) {
    const count = new Map(); for (const r of rest) count.set(r.kind, (count.get(r.kind) || 0) + 1);
    let best = -1;
    rest.forEach((r, i) => { if (r.kind !== out.at(-1)?.kind && (best < 0 || count.get(r.kind) > count.get(rest[best].kind))) best = i; });
    out.push(...rest.splice(best < 0 ? 0 : best, 1));
  }
  return out;
}

// ---- Points ----
// Speed is rewarded and mistakes are punished hard (owner, 26 Nov). Right:
// 50, plus up to 250 for speed, times the combo (×1.1 a step, up to ×2).
// Wrong: −200, times the same step for the streak it breaks (up to −400). "I don't know" and a timeout: 0. Wrong, I don't know and a
// timeout all break the combo, so a blind guess always loses points.
export const POINTS = Object.freeze({base: 50, speed: 250, wrong: -200, fastShare: .5});
export function scoreAnswer({outcome, ms = 0, seconds = 10, streak = 0}) {
  if (outcome === "right") {
    const share = Math.max(0, 1 - ms / (seconds * 1000));
    const points = Math.round((POINTS.base + POINTS.speed * share) * (1 + Math.min(streak, 10) / 10));
    return {points, streak: streak + 1, fast: share >= POINTS.fastShare};
  }
  // A wrong answer costs more on a streak (owner, 26 Nov): ×1.1 per answer of
  // the streak it breaks, like the combo itself, so −200 at no streak and −400
  // at ten. Gambling a long streak on a guess is the risky move, not the safe one.
  return {points: outcome === "wrong" ? Math.round(POINTS.wrong * (1 + Math.min(streak, 10) / 10)) : 0, streak: 0, fast: false};
}

// What a miss saves: a missed recall check of the question's own dimension.
// An unreviewed card (practice) writes no recall evidence.
// A timeout is speed evidence, not evidence that the learner did not know
// the answer. It still counts in the game and comes back next round.
export const recallsMiss = (q, outcome) => ["wrong", "dontknow"].includes(outcome) && !!q.target && !q.practice;

// The device's game memory: best score, rounds, when each question was last
// seen. Kept small: the most recent 20 000 questions.
// ---- Item strength (board 9) ----
// Every question carries a level from 0 to 5. A fast right answer (under half
// the clock) adds one, at most once every four hours, so a level means spaced
// wins; a miss, a timeout or "I don't know" takes one away; a slow right
// answer leaves it. Level 5 is 極, mastered: it rests for three days between
// visits. Felt on the card, never browsed.
export const ITEM_LEVEL = Object.freeze({max: 5, gapMs: 4 * 3600_000, restMs: 3 * 86400_000});
export const restFor = (level = 0) => Math.min(ITEM_LEVEL.restMs, RECENT_MS * 2 ** Math.min(ITEM_LEVEL.max, Math.max(0, Math.floor(Number(level) || 0))));
export const itemLevel = (state = {}, id) => Math.min(ITEM_LEVEL.max, Math.max(0, Math.floor(Number(state.lv?.[id]) || 0)));
export function levelAfter(state = {}, {id, outcome, fast = false, now = Date.now()}) {
  const before = itemLevel(state, id);
  if (outcome !== "right") return Math.max(0, before - 1);
  return fast && before < ITEM_LEVEL.max && now - (state.lvAt?.[id] || 0) >= ITEM_LEVEL.gapMs ? before + 1 : before;
}
// What the game knows about one card: its level, how often it was tried and
// missed (the fail rate), when it was last seen and last levelled up.
export function itemRecord(state = {}, id) {
  const tried = state.tried?.[id] || 0, missed = Math.min(tried, state.missed?.[id] || 0);
  return {level: itemLevel(state, id), tried, missed, failRate: tried ? missed / tried : null, seenAt: state.seen?.[id] || 0, levelAt: state.lvAt?.[id] || 0};
}
// A level's coverage: its words (a word is one thing, whatever card asks it),
// how many have been met, and how many are known: some card of the word at
// KNOWN_LEVEL or more, i.e. won fast on three separate occasions.
export const KNOWN_LEVEL = 3;
export function levelCoverage(pool = [], state = {}) {
  const words = new Map();
  for (const q of pool) {
    const key = q.item || (q.target?.[0] === "word" ? keyOf(q.target) : null);
    if (!key || q.kind === "exam") continue;
    const w = words.get(key) || {seen: false, level: 0};
    words.set(key, {seen: w.seen || !!state.seen?.[q.id], level: Math.max(w.level, itemLevel(state, q.id))});
  }
  const all = [...words.values()];
  return {items: all.length, seen: all.filter(w => w.seen).length, known: all.filter(w => w.level >= KNOWN_LEVEL).length};
}
// After each answer: the question is seen; a miss waits for the next round.
export function rememberAnswer(state = {}, {q, outcome, points = 0, fast = false, difficulty = "normal", now = Date.now()}) {
  const seen = {...(state.seen || {}), [q.id]: now};
  // Practice (connectives until reviewed) is exposure only: it never moves
  // accuracy, the level, the day or boss counts, the run clock, wins or repeats.
  if (q.practice && !q.record) return {...state, seen, practiced: (state.practiced || 0) + 1};
  // A new player's first scored answer writes down the level they started at: without it rankOf reads "answered, no
  // rank" as a save from before ranks (N2). No rankAt: a rank nobody chose gives way in a sync (mergeGame).
  if (!state.answered && !RANKS.includes(state.rank)) state = {...state, rank: START_RANK};
  const kj = kanjiAfter(state, {q, outcome, now});
  const gb = grammarAfter(state, {q, outcome, now});
  // The item record (owner, 26 Nov): how often each card was tried and missed.
  const tried = {...(state.tried || {}), [q.id]: (state.tried?.[q.id] || 0) + 1};
  const missed = outcome === "right" ? state.missed || {} : {...(state.missed || {}), [q.id]: (state.missed?.[q.id] || 0) + 1};
  // An unreviewed level's card (record) is an answer like any other: the item
  // record moves, the miss comes back, and it counts toward the day and the
  // 1,000 that open the boss (owner, 27 Nov: the levels must be playable
  // now). Only its points wait for the review (the screen pays it nothing),
  // and it leaves the hidden level alone.
  if (q.practice) points = 0;
  const wins = {...(state.wins || {})};
  if (fast) wins[q.id] = (wins[q.id] || 0) + 1;
  const was = itemLevel(state, q.id), now_ = levelAfter(state, {id: q.id, outcome, fast, now});
  const lv = {...(state.lv || {})}, lvAt = {...(state.lvAt || {})};
  if (now_ !== was) { lv[q.id] = now_; if (now_ > was) lvAt[q.id] = now; }
  // A Sprint card's miss waits for the next Sprint (sprintBack), never a round that cannot ask it (audit, 29 Nov:
  // they filled the round's ten comeback places and a recovery round's last two).
  const sprintCard = LONG_KINDS.has(q.kind) || q.kind === "sprint", asked = !String(q.id).match(/^(sp|rd|hr|mx):/);
  const comeback = (state.comeback || []).filter(id => id !== q.id), sprintBack = (state.sprintBack || []).filter(id => id !== q.id);
  // A passage of the Sprint or Today's reading, and a mini-boss's question, is never asked twice, so its miss is not
  // kept: it would only push cards that can come back out of the pile.
  if (outcome !== "right" && asked) (sprintCard ? sprintBack : comeback).push(q.id); // missed again: it comes back again
  // A boss's miss is done once its card is answered right (bossCards).
  const miniBack = outcome === "right" && state.miniBack?.includes(q.id) ? state.miniBack.filter(id => id !== q.id) : state.miniBack;
  const bossDone = q.boss && outcome === "right" ? {key: q.boss, ids: {...(state.bossDone?.key === q.boss ? state.bossDone.ids : {}), [q.id]: 1}} : state.bossDone;
  const level = q.practice ? state.level : flowStep(state.level, outcome === "right", difficulty);
  const runStart = state.runStart || new Date(now).toISOString(); // the run clock starts on its first answer
  const total = (state.total || 0) + points, day = localDay(new Date(now));
  const days = {...(state.days || {})}, d = days[day] || {answered: 0, right: 0, points: 0, rounds: 0, best: 0};
  days[day] = {...d, answered: d.answered + 1, right: d.right + (outcome === "right" ? 1 : 0), points: d.points + points};
  // The ladder: up a rung when right, down one when not (practice cards move it too: they are answers).
  const step = stepAfter(state, q, outcome === "right");
  const study = q.mine ? studyAfter(state, q.mine, outcome === "right", now) : null;
  return {...state, ...(study ? {study} : {}), seen, tried, missed, kj, ...(gb ? {gb} : {}), wins, lv, lvAt, ...(Object.keys(step).length ? {step} : {}), ...(level === undefined ? {} : {level}), ...(q.practice ? {practiced: (state.practiced || 0) + 1} : {}), runStart, comeback: comeback.slice(-ROUND_SIZE), ...(sprintBack.length || state.sprintBack ? {sprintBack: sprintBack.slice(-ROUND_SIZE)} : {}), ...(bossDone ? {bossDone} : {}), ...(miniBack ? {miniBack} : {}), total, answered: (state.answered || 0) + 1, days};
}
// special: a mini-boss or Today's reading. It is kept in the history but never makes the next round a recovery round.
export function rememberRound(state = {}, {score, questions = [], misses, scored, now = Date.now(), special = false, recovery = false}) {
  const seen = {...(state.seen || {})};
  for (const q of questions) seen[q.id] = now;
  const ids = Object.keys(seen);
  if (ids.length > 20000) ids.sort((a, b) => seen[a] - seen[b]).slice(0, ids.length - 20000).forEach(id => delete seen[id]);
  const day = localDay(new Date(now)), days = {...(state.days || {})}, d = days[day] || {answered: 0, right: 0, points: 0, rounds: 0, best: 0};
  days[day] = {...d, rounds: d.rounds + 1, best: Math.max(d.best, score)};
  const n = scored ?? questions.length, right = Math.max(0, n - (misses ?? 0));
  const history = [...(state.history || []), {at: new Date(now).toISOString(), score, right, n, ...(special ? {special: true} : {}), ...(recovery ? {recovery: true} : {})}].slice(-500);
  return {...state, best: Math.max(state.best || 0, score), rounds: (state.rounds || 0) + 1, seen, last: score, days, history};
}

// Today's count against the daily goal, and the last `n` days for the chart.
export function today(state = {}, now = new Date()) {
  const d = state.days?.[localDay(now)] || {answered: 0, right: 0, points: 0, rounds: 0, best: 0};
  return {...d, goal: DAILY_ROUNDS, left: Math.max(0, DAILY_ROUNDS - (d.rounds || 0))};
}
export function lastDays(state = {}, n = 14, now = new Date()) {
  return Array.from({length: n}, (_, i) => {
    // By the calendar, not by 24 hours: a clock change repeated or skipped a day.
    const day = localDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() - (n - 1 - i), 12));
    return {day, answered: state.days?.[day]?.answered || 0, rounds: state.days?.[day]?.rounds || 0};
  });
}
// The ranking: your best rounds, with where the latest one stands.
export function ranking(state = {}, top = 5) {
  const list = (state.history || []).map((r, i) => ({...r, i})).sort((a, b) => b.score - a.score || a.at.localeCompare(b.at));
  const latest = (state.history || []).length - 1;
  return {top: list.slice(0, top), place: list.findIndex(r => r.i === latest) + 1, of: list.length};
}

// The day's boss: the first authored set not sat yet (sets 19–20, kept for
// unseen-passage mocks, come last), else the one sat longest ago.
// held: the level's held-out sets (N2's by default); prefix: what its set ids start with.
export function bossSet({sets = [], attempts = [], now = new Date(), held = HELD_OUT, prefix = "n2-set-", exposed = new Set()}) {
  const lastAt = new Map();
  for (const a of attempts) { const at = a.completedAt || a.startedAt || ""; if (a.book && at > (lastAt.get(a.book) || "")) lastAt.set(a.book, at); }
  const order = [...sets.filter(id => !held.includes(id)), ...sets.filter(id => held.includes(id))];
  if (!order.length) return null;
  // A paper practice has exposed is a fresh boss only when no unexposed one is left.
  const fresh = order.find(id => !lastAt.has(id) && !exposed.has(id)) || order.find(id => !lastAt.has(id));
  const id = fresh || [...order].sort((a, b) => lastAt.get(a).localeCompare(lastAt.get(b)))[0];
  const day = localDay(now), beatenToday = attempts.some(a => a.phase === "results" && a.completedAt && localDay(new Date(a.completedAt)) === day && (a.book || "").startsWith(prefix));
  return {id, fresh: !!fresh, beatenToday};
}

// ---- The boss's misses ----
// A boss shows what is not known yet. Asking the same question again would
// only teach its answer (owner, 27 Nov), so the rounds take what transfers:
// the word or pattern a missed question tested, on its own card, in another
// sentence; and from a reading or listening miss, the N2 words and patterns
// of the passage, those of its deciding lines (n2-sets/keys.json) first.
// A few places of each round, with no word about where they come from, until
// each card has been answered right once. The question itself is only ever
// shown again in the boss review (bossReview), which asks nothing.
export const BOSS_PLACES = 4, BOSS_WORDS = 3;
export function bossCards({set, missed = [], keys = {}, pool = []}) {
  if (!set?.id) return [];
  const byTarget = new Map();
  for (const q of pool) if (q.target && q.kind !== "exam") byTarget.set(keyOf(q.target), [...(byTarget.get(keyOf(q.target)) || []), q]);
  const words = pool.filter(q => q.kind === "meaning" && q.target?.[0] === "word" && q.prompt.length >= 2 && q.prompt.match(KANJI));
  // A pattern counts as in the text only when it is written there whole.
  const patterns = pool.filter(q => q.kind === "grammar").map(q => [q, q.prompt.replace(/[〜～]/g, "")]).filter(([, name]) => name.length >= 3 && !/[・（(]/.test(name));
  const out = [], seen = new Set();
  const add = q => { if (q && !seen.has(q.id)) { seen.add(q.id); out.push(q); } };
  for (const i of [...new Set(missed)].sort((a, b) => a - b)) {
    const q = set.questions?.[i], source = set.id + "#" + i;
    if (!q) continue;
    if (WRITTEN.has(q.skill)) {
      const cards = q.target ? byTarget.get(keyOf(q.target)) || [] : [];
      const kind = q.target?.[0] === "grammar" ? "grammar" : q.dimension === "reading" ? "reading" : "meaning";
      add(cards.find(c => c.kind === kind) || cards[0]);
      continue;
    }
    const lines = (keys[source]?.lines || []).join(""), passage = (q.context || "") + (q.choices || []).join("");
    for (const text of [lines, passage]) {
      if (!text) continue;
      for (const [g, name] of patterns) if (text.includes(name)) add({...g, passage: source});
      for (const w of words) if (text.includes(w.prompt)) add({...w, passage: source});
    }
  }
  return out;
}
// What is left of them: the cards not yet answered right since this boss.
// Of a passage's words and patterns only those not known yet are kept, BOSS_WORDS a passage.
export function bossQueue({cards = [], state = {}, key = ""}) {
  const done = state.bossDone?.key === key ? state.bossDone.ids || {} : {}, perPassage = new Map();
  return cards.filter(q => {
    if (done[q.id]) return false;
    if (!q.passage) return true;
    if (itemLevel(state, q.id) >= KNOWN_LEVEL || state.wins?.[q.id]) return false;
    const n = perPassage.get(q.passage) || 0; perPassage.set(q.passage, n + 1);
    return n < BOSS_WORDS;
  }).map(q => ({...q, boss: key}));
}

// ---- The mini-boss's misses (owner, 6 Dec: "when errors on boss and mini-boss add the missed to the normal rounds") ----
// A missed question of the mini-boss (or of Today's reading) is never asked again, but what it tested comes into the
// rounds as a boss miss does (bossCards): the word or pattern of a vocabulary or grammar question, the words and
// patterns not yet known of a passage or a conversation (BOSS_WORDS of them). Kept as pool card ids in `miniBack`
// (MINI_BACK at most, the latest kept), each until it is answered right; they share the boss's places in a round.
export const MINI_BACK = 24;
export function miniTransfers({q, sets = [], keys = {}, pool = [], state = {}}) {
  const [setId, at] = String(q?.solution?.source || "").split("#"), set = sets.find(s => s.id === setId);
  if (!set || at === undefined) return [];
  return bossQueue({cards: bossCards({set, missed: [Number(at)], keys, pool}), state}).map(c => c.id);
}
export function addMiniBack(state, ids = []) {
  const back = [...(state.miniBack || []).filter(id => !ids.includes(id)), ...ids].slice(-MINI_BACK);
  return back.length ? {...state, miniBack: back} : state;
}
// The rounds' share of them: the cards still waiting, looked up in the pool.
export function miniQueue({state = {}, pool = []}) {
  const back = new Set(state.miniBack || []);
  return back.size ? pool.filter(q => back.has(q.id)).map(q => ({...q, mini: true})) : [];
}

// ---- To fix (v371) ----
// One visible pile for what a miss leaves behind. A round's misses (comeback), the Sprint's (sprintBack), the
// mini-boss's and Today's reading's (miniBack) and the last boss's (bossQueue) were four hidden queues: a miss just
// disappeared. The pile is them together, one card an item, each until it is answered right; Home shows it.
// boss: bossQueue's cards for the latest boss (they live outside the state). Returns the cards, round misses first.
export function toFix({state = {}, pool = [], boss = []} = {}) {
  const byId = new Map(pool.map(q => [q.id, q])), once = new Set(), out = [];
  const add = (q, from) => { if (!q || once.has(cardItem(q))) return; once.add(cardItem(q)); out.push({...q, from}); };
  for (const id of [...(state.comeback || [])].reverse()) add(byId.get(id), "round");
  for (const id of [...(state.sprintBack || [])].reverse()) add(byId.get(id), "sprint");
  for (const id of [...(state.miniBack || [])].reverse()) add(byId.get(id), "mini");
  for (const q of boss) add(q, "boss");
  return out;
}
// Long cards (LONG_KINDS) never enter a round: a missed one waits for the mini-boss.
export const fixWaits = q => LONG_KINDS.has(q.kind);
// The word a pile row shows: the card's word or pattern, never a whole sentence.
export const fixWord = q => String(q.solution?.word || (q.kind === "kanji" || q.kind === "kana" || q.kind === "link" ? q.prompt : q.answer) || q.prompt || "").slice(0, 24);

// ---- Your words (owner, 4 Dec: "tap any word and have a little ? appear next to it, to add it to the list of words
// to study … all the words that prevent my progression in texts and sentences") ----
// `study` in the game state, keyed "word/reading": {w, r, g (meaning), ctx (the sentence it was tapped in), at (added),
// t (last change), right (right answers since added), removed (a tombstone, so another device does not bring it back)}.
// A word takes one of MINE_PLACES first places in every round until it is answered right MINE_DONE times.
export const MINE_PLACES = 3, MINE_DONE = 3;
export const studyKey = (w = "", r = "") => w + "/" + (r || "");
export function addStudy(state = {}, {word, reading = "", gloss = "", context = "", now = Date.now()}) {
  if (!word) return state;
  const key = studyKey(word, reading), was = state.study?.[key];
  if (was && !was.removed) return state;
  return {...state, study: {...(state.study || {}), [key]: {w: word, r: reading, g: gloss, ctx: String(context).slice(0, 200), at: now, t: now, right: 0}}};
}
export function removeStudy(state = {}, key, now = Date.now()) {
  const was = state.study?.[key];
  return was ? {...state, study: {...state.study, [key]: {...was, removed: now, t: now}}} : state;
}
// Newest first; done: answered right MINE_DONE times.
export const studyList = (state = {}) => Object.entries(state.study || {}).filter(([, e]) => e && !e.removed)
  .map(([key, e]) => ({key, ...e, done: (e.right || 0) >= MINE_DONE})).sort((a, b) => b.at - a.at);
export function studyAfter(state = {}, key, right, now = Date.now()) {
  const was = state.study?.[key];
  if (!was || was.removed) return state.study || {};
  return {...state.study, [key]: {...was, right: right ? (was.right || 0) + 1 : was.right || 0, t: now}};
}
// One card a word a round, oldest word first. A word the pool knows is asked by its own cards, kind after kind up its
// ladder as it is won; any other word by a meaning card (its sentence, its dictionary meaning against other meanings)
// and, when it is written with kanji, a reading card. Never a long card. Glosses: meanings to stand against it.
export function mineCards({state = {}, pool = [], glosses = [], random = Math.random} = {}) {
  const byWord = new Map();
  for (const q of pool) if (q.target?.[0] === "word" && !LONG_KINDS.has(q.kind) && (LADDERS.word.includes(q.kind))) {
    const k = q.target[1]; byWord.set(k, [...(byWord.get(k) || []), q]); }
  const order = kind => LADDERS.word.indexOf(kind);
  return studyList(state).filter(e => !e.done).reverse().flatMap(e => {
    const own = (byWord.get(e.w) || []).filter(q => !e.r || !q.target[2] || q.target[2] === e.r).sort((a, b) => order(a.kind) - order(b.kind));
    const cards = own.length ? own : made(e, pool, glosses, random);
    const q = cards[(e.right || 0) % (cards.length || 1)];
    return q ? [{...q, mine: e.key}] : [];
  });
}
function made(e, pool, glosses, random) {
  const out = [], item = "mine:" + e.key, sentence = e.ctx && e.ctx.includes(e.w) ? e.ctx : "";
  const solution = {word: e.w, reading: e.r, meaning: e.g, ja: "", en: ""};
  const meanings = shuffle([...new Set(glosses)].filter(g => g && g !== e.g && !sameSense(g, e.g)), random).slice(0, 8);
  if (e.g && meanings.length >= 3) out.push({id: "mw:" + e.key, kind: "meaning", item, target: null, dimension: "meaning", prompt: e.w, sentence, needle: e.w, answer: e.g, wrong: meanings, near: [], seconds: sentence ? SECONDS.meaningInSentence : SECONDS.meaning, solution});
  if (e.r && e.r !== e.w && /[一-鿿]/.test(e.w)) {
    const misses = nearMisses(e.r).slice(0, 6);
    if (misses.length < 3) for (const q of pool) if (q.kind === "reading" && Math.abs(q.answer.length - e.r.length) <= 1 && q.answer !== e.r && !misses.includes(q.answer) && misses.length < 5) misses.push(q.answer);
    if (misses.length >= 3) out.push({id: "mr:" + e.key, kind: "reading", item, target: null, dimension: "reading", prompt: e.w, sentence, needle: e.w, answer: e.r, wrong: misses, near: [], seconds: readingSeconds(e.r), solution});
  }
  return out;
}

// ---- The grammar deck (owner, 5 Dec: "a grammar deck with all the grammars in N2 … it only speedruns through all the
// grammar with example sentence and English translation and explanation") ----
// Every N2 pattern in the list's order, never asked, never scored: its name, its meaning (reviewed where GLOSS_FIX
// has one), the deck's sentence and its English, the pattern piece by piece with the literal reading
// (n2-grammar-blocks.json), and the look-alikes not to confuse it with (GRAMMAR_CONFUSABLE).
// Most likely met first (owner, 6 Dec). Grammar: the newspaper frequency where a long unit of NINJAL's BCCWJ is the
// pattern (n2-grammar-frequency.json, per million words; tools/build-grammar-frequency.mjs), else an estimate from
// the 19 N2 papers: how often they test the pattern (a grammar question's target, weighted GRAMMAR_TESTED) and how
// often its text appears in them, scaled by the median ratio of the two where both are known. A one-character
// pattern (上, 気, げ, 強) counts in the papers only when tested: its character is in every other word.
export const GRAMMAR_TESTED = 10;
export function grammarFrequency({inventory, papers = [], newspaper = {}} = {}) {
  const texts = new Set(), tested = new Map();
  for (const paper of papers) for (const q of paper?.questions || []) {
    if (q.target?.[0] === "grammar") tested.set(q.target[1], (tested.get(q.target[1]) || 0) + 1);
    for (const t of [q.context, q.prompt, q.script, ...(q.choices || [])].flat()) if (typeof t === "string") texts.add(t.replace(/[【】]/g, ""));
  }
  const corpus = [...texts].join("\n");
  const count = needle => { let c = 0; for (let at = corpus.indexOf(needle); at >= 0; at = corpus.indexOf(needle, at + needle.length)) c++; return c; };
  const keys = (inventory?.grammar || []).map(([key]) => key);
  const paper = new Map((inventory?.grammar || []).map(([key, name]) => [key, (tested.get(key) || 0) * GRAMMAR_TESTED + patternNeedles(name).filter(n => [...n].length > 1).reduce((s, n) => s + count(n), 0)]));
  const ratios = keys.filter(k => newspaper[k] > 0 && paper.get(k) > 0).map(k => newspaper[k] / paper.get(k)).sort((a, b) => a - b);
  const ratio = ratios.length ? ratios[Math.floor(ratios.length / 2)] : 1;
  return new Map(keys.map(k => [k, newspaper[k] > 0 ? newspaper[k] : paper.get(k) * ratio]));
}
// Kanji: KANJIDIC's frequency rank (the 2,500 most used in newspapers, 1 the most); a kanji without one comes after,
// in the order given.
export function byKanjiFrequency(order = "", readings = KANJI_READINGS) {
  const list = [...new Set(order)];
  return list.map((k, i) => [k, readings[k]?.freq || 9999 + i]).sort((a, b) => a[1] - b[1]).map(([k]) => k).join("");
}
export function grammarDeck({inventory, examples = new Map(), blocks = null, frequency = null} = {}) {
  const names = new Map((inventory?.grammar || []).map(([key, name, meaning]) => [key, {name: String(name).replace(/[〜～]/g, "〜"), meaning: GLOSS_FIX["g:" + key] || meaning}]));
  const rows = (inventory?.grammar || []).map((row, i) => [row, i]);
  if (frequency) rows.sort((a, b) => (frequency.get(b[0][0]) || 0) - (frequency.get(a[0][0]) || 0) || a[1] - b[1]);
  return rows.map(([[key]]) => {
    const {name, meaning} = names.get(key), ex = (examples.get(JSON.stringify(["grammar", key])) || [])[0] || null;
    const pattern = blocks?.patterns?.[key];
    const pieces = (pattern?.parts || []).map(p => ({text: p.text, gloss: p.gloss || blocks?.blocks?.[p.block]?.gloss || ""}));
    const apart = [...new Set(GRAMMAR_CONFUSABLE.filter(g => g.includes(key)).flat().filter(k => k !== key && names.has(k)))].map(k => names.get(k));
    return {key, name, meaning, ja: ex?.ja || "", en: ex?.en || "", pieces: pieces.length > 1 && pieces.every(p => p.gloss) ? pieces : [], literal: pieces.length > 1 ? pattern?.literal || "" : "", apart};
  });
}

// ---- The mix follows the last boss ----
// A learner's weak section gets more of the round, the strong one less
// (owner, 27 Nov: for every learner, from the relative result of the last
// boss). Each section's miss rate is set against the mean of the four: a
// section missed twice as often as the mean takes twice the turns, one
// missed half as often takes half, never outside SKILL_WEIGHT's bounds, so
// no skill disappears and none floods the round. Before a first boss, or
// after a perfect one, every kind takes one turn as before.
export const SKILL_WEIGHT = Object.freeze({min: .5, max: 2});
export const SKILLS_OF_PAPER = Object.freeze(["vocabulary", "grammar", "reading", "listening"]);
const SKILL_NAMES = {Vocabulary: 0, Grammar: 1, Reading: 2, Listening: 3};
// What each kind of card trains. A connective is a reading tool: it says where the writer's point is.
export const KIND_SKILL = Object.freeze({kana: "vocabulary", kanji: "vocabulary", reading: "vocabulary", meaning: "vocabulary", definition: "vocabulary", homophone: "vocabulary", affix: "vocabulary", partgap: "vocabulary",
  grammar: "grammar", gap: "grammar", block: "grammar", build: "grammar", infer: "grammar", order: "grammar",
  link: "reading", connective: "reading", para: "reading", sprint: "reading", pair: "reading", listen: "listening"});
export function skillWeights({paper, attempt} = {}) {
  const tally = SKILLS_OF_PAPER.map(() => [0, 0]);
  (paper?.questions || []).forEach((q, i) => { const s = typeof q.skill === "number" ? q.skill : SKILL_NAMES[q.skill]; if (!(s in tally) || !q.key) return; tally[s][1]++; if (attempt?.answers?.[i] !== q.key) tally[s][0]++; });
  const rates = tally.map(([missed, n]) => n ? missed / n : null), known = rates.filter(r => r !== null);
  const mean = known.length ? known.reduce((a, b) => a + b, 0) / known.length : 0;
  if (!mean) return null;
  return Object.fromEntries(SKILLS_OF_PAPER.map((name, i) => [name, rates[i] === null ? 1 : Math.min(SKILL_WEIGHT.max, Math.max(SKILL_WEIGHT.min, Math.round(rates[i] / mean * 100) / 100))]));
}
export const kindWeights = skills => skills ? Object.fromEntries(Object.entries(KIND_SKILL).map(([kind, skill]) => [kind, skills[skill] ?? 1])) : null;

// ---- A flag ----
// A flag says the card itself looks wrong. It is not an answer, and the card
// must not come straight back: flagged while it was waiting as a miss, it
// used to return every round (崩す, flagged sixteen times in 25 minutes:
// reports of 26 Nov). A flag takes the card out of the misses and rests it
// FLAG_REST_MS, time for the report to be read; then it may be asked again.
export const FLAG_REST_MS = 7 * 86400_000;
export const flagRests = (state = {}, id, now = Date.now()) => now - (state.flags?.[id] || 0) < FLAG_REST_MS;
export function flagCard(state = {}, id, now = Date.now()) {
  const flags = Object.fromEntries(Object.entries({...(state.flags || {}), [id]: now}).filter(([, at]) => now - at < FLAG_REST_MS));
  return {...state, seen: {...(state.seen || {}), [id]: now}, comeback: (state.comeback || []).filter(x => x !== id), ...(state.sprintBack ? {sprintBack: state.sprintBack.filter(x => x !== id)} : {}), flags};
}

// The boss review: every wrong or unsure answer of one sitting as a card that
// is read, not answered: the question, the right choice, the one picked, the
// why, and for a reading or listening question its deciding lines. It runs
// at the game's pace (BOSS_REVIEW seconds a card, with the hold button) and
// counts toward nothing: it is a look at the answers, not an exercise.
// `paper` is the sitting's own paper (its questions as they were shown);
// `keys` apply only when `source` names the set they were written for.
export const BOSS_REVIEW = Object.freeze({short: 5, long: 8});
export function bossReview({paper, attempt, keys = {}, source = ""}) {
  return (paper?.questions || []).flatMap((q, i) => {
    const given = attempt?.answers?.[i], unsure = !!attempt?.guesses?.[i];
    if (!q?.key || !Array.isArray(q.choices) || (given === q.key && !unsure)) return [];
    // A stored paper numbers its skills (0 vocabulary … 3 listening); a set file names them.
    const long = [2, 3, "Reading", "Listening"].includes(q.skill);
    const key = source ? keys[source + "#" + i] : null, heard = q.skill === "Listening" || q.skill === 3;
    return [{index: i, mondai: q.mondai, long, heard, target: q.target || null, ask: q.prompt || "", answer: q.choices[q.key - 1],
      picked: given === q.key ? "" : given ? q.choices[given - 1] || "" : null, unsure: given === q.key,
      lines: key?.lines || (heard && (q.choices.length === 3) ? [String(q.context || "").replace(/^[男女][０-９0-9１２]?[：:]/, "")] : []), en: key?.en || "", why: q.why || "",
      seconds: long ? BOSS_REVIEW.long : BOSS_REVIEW.short}];
  });
}

// A slump: the last round went badly (under half right, or points below
// zero). The next round is a warm-up of things the player already wins at,
// with at most two of the misses, to bring the motivation back (owner,
// 26 Nov). One good round (seven or more right) ends it.
export const WARM_UP = Object.freeze({mix: {weak: 1, fresh: 1, known: 8}, comeback: 2});
export function inSlump(state = {}) {
  // One recovery round, then a regular one (outside audit, 29 Nov: a struggling player spent 129 of 200 rounds in them).
  const last = (state.history || []).filter(h => !h.special).at(-1);
  if (last?.recovery) return false;
  // Accuracy alone (owner, 26 Nov): a score below zero used to count too, and
  // since a wrong answer on a streak costs up to 400 it fired nearly every round.
  return !!last && last.n > 0 && last.right / last.n < .5;
}
// review: the cards of the levels under the player's rank (rankLevels). When
// there are any, REVIEW_SHARE of the round's places go to them, least recently
// seen first, so a level passed keeps coming back. With none, the round is
// picked exactly as it always was.
// kanji: {order, examples} picks the rank's places by kanji (kanjiPick)
// instead of by card: the way of every level whose cards are word cards only.
// N2 kanji (owner's backlog, 27 Nov): N2 rounds stay picked by card, but KANJI_PLACES of each go to kanji-first picking
// over the same pool (kanjiPick): a missed reading first, then new kanji in the order of how many N2 words carry them,
// then proving them in words not seen yet. `kanjiOrder` is that order; without it the round is picked as before.
export const KANJI_PLACES = 2;
// One place a round for a kanji met as itself (kanjiCards), whatever the backlog of words (owner, 29 Nov: "I still
// didn't see any single kanji cards": missed kanji took both kanji places, and since v348 the places waited while
// words were due). A kanji card adds no word to climb.
export const GLYPH_PLACES = 1;
export function glyphPick({glyphs = [], order = "", state = {}, skip = [], now = Date.now()}) {
  const seen = state.seen || {}, used = new Set(skip.map(q => q.id)), states = kanjiStates(state), byKanji = new Map(glyphs.map(q => [q.prompt, q]));
  const rank = new Map([...order].map((k, i) => [k, i]));
  // In the order the rank learns its kanji, then the rest of the levels' kanji; a kanji met in words comes after
  // the ones still new, so the card is a first meeting where it can be.
  const list = glyphs.filter(q => !seen[q.id] && !used.has(q.id) && !flagRests(state, q.id, now))
    .sort((a, b) => Number(!!states.get(a.prompt)?.met) - Number(!!states.get(b.prompt)?.met) || (rank.get(a.prompt) ?? 1e6) - (rank.get(b.prompt) ?? 1e6));
  return list.slice(0, GLYPH_PLACES).map(q => ({...q, focus: q.prompt, why: "glyph"}));
}
// A level's kanji that some card can ask (a reading card in any of the pools given). A kanji whose only words were
// dropped by the word-list review (咖哩, 其れから, 吝嗇: rare spellings) leaves the level's order and its count, so a
// level can be fully known.
export function askableKanji(order = "", pools = []) {
  const has = new Set();
  for (const pool of pools) for (const q of pool || []) if (q.kind === "reading") for (const key of q.kanji || []) has.add([...key][0]);
  return [...order].filter(k => has.has(k)).join("");
}
export function kanjiOrderOf(pool = []) {
  const count = new Map();
  for (const q of pool) if (q.kind === "reading") for (const key of q.kanji || []) { const k = [...key][0]; count.set(k, (count.get(k) || 0) + 1); }
  return [...count.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([k]) => k).join("");
}
// Kinds whose card is a block of text or a puzzle: Same meaning (a sentence and four sentence-long choices), sentence
// order (★), clause pairs and the paper's own questions. They break a round's flow (owner, 28 Nov: "it just breaks
// the flow of the round"), so they live in the Sprint (sprintRound) and never in a round.
export const LONG_KINDS = new Set(["para", "order", "pair", "exam", "dialog"]);
export function nextRound({pool, review = [], kanji = null, grammarCards = null, boss = [], mine = [], recall = [], state = {}, difficulty = "normal", random = Math.random, now = Date.now(), exams = true, long = false, weights = null, kanjiOrder = "", glyphs = [], kana = []}) {
  // exams: false leaves a paper's own questions (the `e:` cards) out of the round.
  if (!exams) pool = pool.filter(q => q.kind !== "exam");
  // Long cards stay out of a round (owner, 28 Nov: "long text blocks in the fast rounds slow down and only invite
  // me to memorize"): the pool still builds them for the audit and the reviewer; long: true lets them in.
  if (!long) { pool = pool.filter(q => !LONG_KINDS.has(q.kind)); boss = boss.filter(q => !LONG_KINDS.has(q.kind)); }
  // A flagged card rests (flagCard): it is in no round until the rest is over.
  if (Object.keys(state.flags || {}).length) { const live = list => list && list.filter(q => !flagRests(state, q.id, now));
    pool = live(pool); review = live(review); boss = live(boss); grammarCards = live(grammarCards); glyphs = live(glyphs); kana = live(kana); if (kanji?.examples) kanji = {...kanji, examples: live(kanji.examples)}; }
  let slump = inSlump(state);
  const beat = pace(state, now);
  const level = Math.min(1, Math.max(0, levelOf(state) + beat.offset));
  const share = review.length && pool.length ? REVIEW_SHARE : 0, memory = {recall, seen: state.seen || {}, wins: state.wins || {}, lv: state.lv || {}, lvAt: state.lvAt || {}, step: state.step || {}, tried: state.tried || {}, missed: state.missed || {}, random, now};
  // Every card a comeback may name, wherever it came from (a review place, a kanji place's example from another
  // level, a kana or grammar piece), so a recovery round finds them too (outside audit, 29 Nov).
  const extra = [...review, ...(kanji?.examples || []), ...glyphs, ...kana, ...(grammarCards || [])];
  const byId = new Map([...pool, ...extra].map(q => [q.id, q]));
  // One comeback per item, then a recovery round keeps the last two (a dead id or a second card of one item used to
  // take a place).
  const once = new Set(), live = [...(state.comeback || [])].reverse().filter(id => { const q = byId.get(id); return q && !once.has(cardItem(q)) && once.add(cardItem(q)); }).reverse();
  const comebackFor = calm => calm ? live.slice(-WARM_UP.comeback) : live;
  // Kana places are given first (outside audit, 29 Nov: put in after, they took the ladder's protected places).
  const kanaFor = calm => {
    if (!kana.length) return [];
    const back = comebackFor(calm).map(id => byId.get(id));
    return kanaPick({cards: kana, state, skip: back, now, calm}).slice(0, Math.max(0, ROUND_SIZE - share - back.length));
  };
  const main = (calm, kanaTake) => {
    const places = ROUND_SIZE - share - kanaTake.length, comeback = comebackFor(calm), skip = new Set(kanaTake.map(q => q.id));
    const without = list => list.filter(q => !skip.has(q.id));
    // After a hard round the recovery round comes first, at every rank: kanji-first picking waits a round.
    if (kanji?.order && !calm) {
      const back = shuffle(comeback.map(id => byId.get(id)).filter(q => !skip.has(q.id)), random).slice(0, places).map(q => ({...q, comeback: true}));
      // LADDER_PLACES are left to picking by card (second audit, 29 Nov): kanji places alone never asked a word's upper
      // rungs once its kanji was known, nor a word with no kanji.
      // While words under way are due, kanji places wait and the round serves them (29 Nov: an N3 player met four
      // new items a round, and 245 of 1,270 words were never shown again).
      // Example words from other levels already met climb here too; ones never met stay the kanji places' to bring.
      const metItems = new Set(wordSeen(kanji.examples || [], state.seen || {}).keys()), metExamples = (kanji.examples || []).filter(q => metItems.has(cardItem(q)));
      const climbPool = [...pool, ...metExamples], held = climbDue(climbPool, state, now) >= CLIMB_BACKLOG;
      const own = without(mine).filter(q => !back.some(b => cardItem(b) === cardItem(q))).slice(0, Math.max(0, Math.min(MINE_PLACES, places - back.length)));
      const out = [...back, ...own, ...(held ? [] : kanjiPick({pool, examples: kanji.examples || [], order: kanji.order, state, size: Math.max(0, places - back.length - own.length - LADDER_PLACES), skip: [...back, ...own, ...kanaTake], random, now, glyphs}))];
      // Kanji with nothing left to ask: the places left are picked by card, so a round is always full.
      if (out.length < places) { const words = new Set(out.map(cardItem)); out.push(...pickRound({...memory, pool: (held ? climbPool : pool).filter(q => !words.has(cardItem(q))), size: places - out.length, mix: flowMix(level)})); }
      return out;
    }
    return pickRound({...memory, pool, also: without(extra), size: places, comeback: comeback.filter(id => !skip.has(id)), mix: calm ? WARM_UP.mix : flowMix(level), calm, weights,
      // The last boss's misses take the first places after the comebacks; a recovery round leaves them out.
      // The player's own words (Your words) go first of all, MINE_PLACES of them; then the boss's misses.
      ...(calm ? {} : {first: [...without(mine).slice(0, MINE_PLACES), ...boss], places: Math.min(without(mine).length, MINE_PLACES) + BOSS_PLACES})});
  };
  let kanaTake = kanaFor(slump), picked = main(slump, kanaTake);
  // A recovery round needs things the player has won: with too few for half a round it is a normal round (a new
  // player's hard first round).
  if (slump && picked.length + kanaTake.length < ROUND_SIZE / 2) { slump = false; kanaTake = kanaFor(false); picked = main(false, kanaTake); }

  // Kanji places in an N2 round: the last places picked by card give way to kanji-first picks over the same pool.
  if (kanjiOrder && !kanji?.order && !slump && climbDue(pool, state, now) < CLIMB_BACKLOG) {
    const byKanji = kanjiPick({pool, order: kanjiOrder, state, size: KANJI_PLACES, skip: [...picked, ...kanaTake], random, now, glyphs});
    if (byKanji.length) { const keep = picked.filter(q => q.comeback || q.boss || q.mine), rest = picked.filter(q => !q.comeback && !q.boss && !q.mine);
      // Audit, 29 Nov: never past the round's size; with comebacks and boss places filling it, kanji places wait.
      const room = Math.max(0, ROUND_SIZE - share - kanaTake.length - keep.length), kanjiTake = byKanji.slice(0, room);
      picked = [...keep, ...rest.slice(0, Math.max(0, room - kanjiTake.length)), ...kanjiTake]; }
  }
  // Kana open the round after the comebacks: the easier step first.
  if (kanaTake.length) { const keep = picked.filter(q => q.comeback || q.boss || q.mine); picked = [...keep, ...kanaTake, ...picked.filter(q => !keep.includes(q))]; }
  // The kanji card place: one a round outside a recovery round, unless the round already has one.
  if (glyphs.length && !slump && !picked.some(q => q.kind === "kanji")) {
    const glyph = glyphPick({glyphs, order: kanji?.order || kanjiOrder, state, skip: picked, now});
    if (glyph.length) { const last = picked.map((q, i) => i).reverse().find(i => !picked[i].comeback && !picked[i].boss && !picked[i].mine && picked[i].kind !== "kana");
      if (last !== undefined && picked.length >= ROUND_SIZE - share) picked = picked.map((q, i) => i === last ? glyph[0] : q); else picked = [...picked, glyph[0]]; }
  }
  if (grammarCards && !slump) {
    // At most GRAMMAR_BLOCK_PLACES slots go to the pieces (audit, 29 Nov: replacing every grammar card left the
    // patterns' own ladder, sentence then gap, at its first rung for ever).
    const slots = picked.filter(q => q.kind === "grammar" && !q.comeback && !q.boss && !q.mine).slice(0, GRAMMAR_BLOCK_PLACES);
    const replacements = grammarPick({pool: grammarCards, state, slots, skip: picked.filter(q => !slots.includes(q)), comeback: live, now, itemSeen: wordSeen([...pool, ...grammarCards], state.seen || {})});
    let n = 0;
    picked = picked.map(q => slots.includes(q) ? replacements[n++] : q);
  }

  if (share) {
    // The comeback cards stay first; the review cards are spread among the rest.
    const words = new Set(picked.map(q => q.item).filter(Boolean));
    const back = picked.filter(q => q.comeback), old = pickRound({...memory, pool: review.filter(q => !words.has(q.item)), size: Math.max(0, ROUND_SIZE - picked.length), mix: slump ? {weak: 0, fresh: 0, known: share} : {weak: share, fresh: share, known: share}, calm: slump}).map(q => ({...q, review: true}));
    picked = [...back, ...interleave(shuffle([...picked.filter(q => !q.comeback), ...old], random))];
  }
  if (picked.length > ROUND_SIZE) picked = [...picked.filter(q => q.comeback || q.boss || q.mine), ...picked.filter(q => !q.comeback && !q.boss && !q.mine)].slice(0, ROUND_SIZE);
  const round = picked.map(q => ({...q, seconds: speedSeconds(flowSeconds(q.seconds || SECONDS.meaning, level), difficulty), bonus: !q.comeback && !q.practice && random() < BONUS.chance * beat.bonus}));
  // The round is only called a recovery round when it is one: at least half of
  // it is things already won or seen. A new player has nothing to recover with.
  const familiar = round.filter(q => !q.comeback && (state.wins?.[q.id] || state.seen?.[q.id])).length;
  return {round, warmUp: slump && familiar >= ROUND_SIZE / 2, recovery: slump, level, beat};
}

// ---- Kanji first ----
// What is learned is the kanji with its reading, not the word (owner, 26 Nov):
// N3 is 638 kanji, not 2,055 words. A word is the example that carries them.
// `kj` in the game state keeps, per kanji-and-reading (the keys of a card's
// `kanji`): [met, right, missed, transfer, last seen, weak].
//   met       cards answered that hold it, of any kind;
//   right /   reading cards only: the one card that asks how it is read;
//   missed
//   transfer  read right in a word the game had never shown, the kanji met
//             before: the reading was rebuilt, not remembered. One is enough
//             to call the kanji known; so are three right readings, for a
//             kanji with no second word to prove it in (KANJI_KNOWN);
//   weak      1 after a missed reading, until one is right.
export const KANJI_KNOWN = Object.freeze({transfer: 1, right: 3});
const knows = e => !!e && (e.transfer >= KANJI_KNOWN.transfer || e.right >= KANJI_KNOWN.right);
const WORD_KINDS = ["r:", "m:", "d:", "l:", "h:"];
// No card of this word has ever been shown.
export const newWord = (state = {}, q) => !WORD_KINDS.some(p => state.seen?.[p + String(q.id).slice(2)]);
export function kanjiAfter(state = {}, {q, outcome, now = Date.now()}) {
  if (!q.kanji?.length) return state.kj || {};
  const kj = {...(state.kj || {})}, reads = q.kind === "reading", fresh = reads && outcome === "right" && newWord(state, q);
  for (const key of q.kanji) {
    const [met = 0, right = 0, missed = 0, transfer = 0, , weak = 0] = kj[key] || [];
    kj[key] = [met + 1, right + (reads && outcome === "right" ? 1 : 0), missed + (reads && outcome !== "right" ? 1 : 0),
      transfer + (fresh && met > 0 ? 1 : 0), now, reads ? (outcome === "right" ? 0 : 1) : weak];
  }
  return kj;
}
// One kanji, over all its readings: met, known (some reading transferred), weak.
export function kanjiStates(state = {}) {
  const out = new Map();
  for (const [key, [met = 0, right = 0, , transfer = 0, at = 0, weak = 0]] of Object.entries(state.kj || {})) {
    const k = [...key][0], e = out.get(k) || {met: 0, right: 0, transfer: 0, at: 0, weak: false};
    out.set(k, {met: e.met + met, right: e.right + right, transfer: e.transfer + transfer, at: Math.max(e.at, at), weak: e.weak || !!weak});
  }
  return out;
}
// ---- What you know, by kanji (v371) ----
// The answer to "what have I learned?" (UX review of the card-collection design, 6 Dec): the rank's kanji met so far,
// in the level's order, each with the words that carry it and how far each word has climbed its ladder (LADDERS.word:
// meaning, reading, listen, which word, which kanji). Known: the kanji (KANJI_KNOWN) or the word (KNOWN_LEVEL).
// pool: the rank's cards (and any others whose words should count as examples). Returns met kanji only.
export function kanjiFamilies({order = "", pool = [], state = {}} = {}) {
  const states = kanjiStates(state), words = new Map(), top = topRungs(pool);
  for (const q of pool) {
    if (!LADDERS.word.includes(q.kind) || !q.kanji?.length) continue;
    const item = cardItem(q), w = words.get(item) || {word: q.solution?.word || q.prompt, reading: q.solution?.reading || "", kanji: new Set(q.kanji.map(k => [...k][0])), seen: false, level: 0};
    w.seen = w.seen || !!state.seen?.[q.id]; w.level = Math.max(w.level, itemLevel(state, q.id));
    words.set(item, w);
  }
  const byKanji = new Map();
  for (const [item, w] of words) if (w.seen) for (const k of w.kanji) byKanji.set(k, [...(byKanji.get(k) || []), {word: w.word, reading: w.reading, step: Math.min(top.get(item), state.step?.[item] || 0), of: top.get(item), known: w.level >= KNOWN_LEVEL}]);
  // The level's order first, then any other kanji its words carry (N2's words use N4's 森 too), in the order met.
  const rest = [...byKanji.keys()].filter(k => !order.includes(k)).sort((a, b) => (states.get(a)?.at || 0) - (states.get(b)?.at || 0));
  return [...new Set([...order, ...rest])].filter(k => states.get(k)?.met).map(k => ({kanji: k, known: knows(states.get(k)), weak: !!states.get(k).weak,
    words: (byKanji.get(k) || []).sort((a, b) => b.step - a.step || a.word.localeCompare(b.word))}));
}
// ---- The album: the level's kanji as a grid, and its words with no kanji ----
// How far each word can climb with the cards this pool has: a word written in kana has no reading card, and only N2
// words have which-kanji cards, so "of 5" could never fill.
export function topRungs(pool = []) {
  const top = new Map();
  for (const q of pool) { const at = LADDERS.word.indexOf(q.kind); if (at >= 0) top.set(cardItem(q), Math.max(top.get(cardItem(q)) || 0, at + 1)); }
  return top;
}
// kanji: every kanji of the level in its order, unmet ones too; fill (0 to 1) is its best word's climb.
// kana: the level's words with no kanji, met ones first. pool: the rank's cards (kana comes from these alone);
// examples: other levels' cards whose words also count under a kanji.
export function albumGrid({order = "", pool = [], examples = [], state = {}} = {}) {
  const all = [...pool, ...examples], families = new Map(kanjiFamilies({order, pool: all, state}).map(f => [f.kanji, f])), top = topRungs(all), kana = new Map();
  const kanji = [...new Set(order)].map(k => {
    const f = families.get(k);
    return f ? {...f, met: true, fill: Math.max(0, ...f.words.map(w => w.step / w.of))} : {kanji: k, met: false, known: false, weak: false, words: [], fill: 0};
  });
  for (const q of pool) {
    if (!LADDERS.word.includes(q.kind) || q.kanji?.length) continue;
    const item = cardItem(q), of = top.get(item), w = kana.get(item) || {word: q.solution?.word || q.prompt, met: false, step: Math.min(of, state.step?.[item] || 0), of, level: 0};
    w.met = w.met || !!state.seen?.[q.id]; w.level = Math.max(w.level, itemLevel(state, q.id)); kana.set(item, w);
  }
  return {kanji, kana: [...kana.values()].map(({level, ...w}) => ({...w, known: level >= KNOWN_LEVEL})).sort((a, b) => b.met - a.met)};
}
// order: a level's kanji (levels/manifest.json `kanji`), as a string.
export function kanjiCoverage(order = "", state = {}) {
  const states = kanjiStates(state), all = [...order];
  return {items: all.length, met: all.filter(k => states.get(k)?.met).length, known: all.filter(k => knows(states.get(k))).length};
}
// A round picked by kanji. Each place is a kanji of the level, then a word
// for it:
//   weak   a reading missed last time: asked again, in another word if there is one;
//   new    never met, in the level's order: in a word whose other kanji are
//          already met when there is one, so one new thing at a time;
//   prove  met but not yet transferred: its reading in a word never shown;
//   known  a known kanji in a word never shown, for pace.
// pool: the rank's cards. examples: cards of other levels, used when the
// rank's own list has no fitting word (half of a level's kanji sit in a
// single word of that level). No word twice; nothing shown in the last four
// hours unless nothing else is left.
export const KANJI_MIX = Object.freeze({weak: 3, fresh: 3, prove: 2});
export function kanjiPick({pool = [], examples = [], order = "", state = {}, size = ROUND_SIZE, skip = [], random = Math.random, now = Date.now(), glyphs = []}) {
  // Audit, 29 Nov: kanji places follow the same rules as every place: each word at its ladder rung (ladderGate),
  // each card resting by its level and the word STEP_REST. They used to take a word's reading card whatever its rung,
  // with a flat four-hour rest.
  const lv = state.lv || {}, gate = ladderGate([...pool, ...examples], state.step || {}, {history: {tried: state.tried, missed: state.missed, wins: state.wins}});
  const states = kanjiStates(state), seen = state.seen || {}, cards = new Map();
  for (const q of [...pool, ...examples]) for (const key of q.kanji || []) { const k = [...key][0]; if (!cards.has(k)) cards.set(k, []); cards.get(k).push(q); }
  const wordOf = q => q.item || (q.target ? keyOf(q.target) : q.id), used = new Set(skip.map(wordOf)), out = [];
  const lastOf = wordSeen(pool.concat(examples), seen);
  const recent = q => now - (seen[q.id] || 0) < restFor(lv[q.id]) || now - (lastOf.get(cardItem(q)) || 0) < STEP_REST, metAll = (q, k) => q.kanji.every(key => [...key][0] === k || states.get([...key][0])?.met);
  // The first card that fits, by the tests in turn: a reading card where the word stands on its reading rung, else the
  // word's card at the rung it stands on (a new word is met in its sentence first).
  const choose = (k, tests, kinds = ["reading"]) => {
    const eligible = (cards.get(k) || []).filter(q => !used.has(wordOf(q)) && gate(q));
    const list = [...eligible.filter(q => kinds.includes(q.kind)), ...eligible.filter(q => !kinds.includes(q.kind))];
    for (const test of tests) { const hit = list.find(q => !recent(q) && test(q)) ; if (hit) return hit; }
    // Nothing rested: the kanji waits (owner, 28 Nov: a kanji with one or two words brought the same card back
    // round after round, 訴訟 five times in a session). The places left go to other kanji or to cards.
    return null;
  };
  // A new kanji is met first as itself, with its meaning (kanjiCards; owner, 28 Nov: "to help pattern recognition
  // when encountering a new word"); once met, its reading is proved in words.
  const glyphOf = new Map(glyphs.map(q => [q.prompt, q]));
  const place = (k, group) => {
    const glyph = group === "fresh" && glyphOf.get(k);
    if (glyph && !seen[glyph.id] && !used.has(glyph.id)) { used.add(glyph.id); out.push({...glyph, focus: k, why: group}); return true; }
    const unseen = q => newWord(state, q);
    // A new kanji comes in with its reading (owner, 28 Nov: 軍隊 came as meaning and listen cards, never read).
    const q = group === "fresh" ? choose(k, [q => metAll(q, k), () => true]) || choose(k, [() => true], ["meaning", "definition", "listen"])
      : group === "weak" ? choose(k, [q => unseen(q) && metAll(q, k), unseen, () => true])
      : choose(k, [q => unseen(q) && metAll(q, k), unseen, () => true]);
    if (!q || (group === "known" && !unseen(q))) return false;
    used.add(wordOf(q)); out.push({...q, focus: k, why: group}); return true;
  };
  const groups = {weak: [], fresh: [], prove: [], known: []};
  for (const k of order) { const e = states.get(k); if (!cards.has(k)) continue; groups[e?.weak ? "weak" : !e?.met ? "fresh" : knows(e) ? "known" : "prove"].push(k); }
  groups.weak.sort((a, b) => states.get(a).at - states.get(b).at); groups.prove.sort((a, b) => states.get(a).at - states.get(b).at); groups.known = shuffle(groups.known, random);
  const fill = (group, n) => { const list = groups[group]; while (n > 0 && list.length && out.length < size) if (place(list.shift(), group)) n--; };
  // Missed kanji take at most half the places (29 Nov: nine missed kanji took both N2 kanji places every round).
  fill("weak", Math.min(KANJI_MIX.weak, Math.ceil(size / 2))); fill("fresh", KANJI_MIX.fresh); fill("prove", KANJI_MIX.prove);
  // Places left over go to proving before anything new: consolidate, then move on.
  for (const group of ["prove", "fresh", "weak", "known"]) fill(group, size - out.length);
  return shuffle(out, random);
}

// ---- Kanji by meaning ----
// One card a kanji (owner, 28 Nov): the kanji large, its meaning to pick among other kanji's meanings. KANJIDIC's
// English (kanji-readings.js: up to four), the first three shown. No wrong choice shares a word with the answer's
// meanings, so 恐 "fear, dread" never stands against 畏 "fear". Its review lists words that carry it.
// readings: {kanji: {on, kun, en, freq}}; order: the kanji wanted; words: [{word, reading, level}] to quote.
export const KANJI_MEANINGS = 3, KANJI_WRONG = 8, KANJI_WORDS = 3;
const meaningWords = en => new Set(en.flatMap(m => m.toLowerCase().replace(/\([^)]*\)/g, "").split(/[^a-z]+/).filter(w => w.length > 2 && !["the", "and", "for", "one"].includes(w))));
// KANJIDIC names a kanji's radical among its meanings ("one radical (no.1)", "door radical (no. 63)"): not a meaning.
const plainMeanings = en => { const kept = (en || []).filter(m => !/radical \(no\.\s*\d+\)/i.test(m)); return kept.length ? kept : en || []; };
export function kanjiCards(readings = {}, order = "", words = []) {
  // Only the kanji asked for are read (boot audit, 3 Dec: copying all of KANJIDIC, an indexOf and a scan of every
  // quoted word per kanji made this a sixth of the game's start).
  const table = {}; for (const k of new Set(order)) if (readings[k]) table[k] = {...readings[k], en: plainMeanings(readings[k].en)};
  readings = table;
  const all = [...new Set(order)].filter(k => readings[k]?.en?.length);
  const byFreq = [...all].sort((a, b) => (readings[a].freq || 3000) - (readings[b].freq || 3000));
  const place = new Map(byFreq.map((k, i) => [k, i])), wordsOf = new Map(all.map(k => [k, meaningWords(readings[k].en)]));
  const carries = new Map();
  for (const w of words) for (const k of new Set(String(w.word))) { if (!place.has(k)) continue; const list = carries.get(k) || []; if (list.length < KANJI_WORDS) { list.push(w); carries.set(k, list); } }
  return all.map(k => {
    const r = readings[k], answer = r.en.slice(0, KANJI_MEANINGS).join(", "), mine = wordsOf.get(k);
    // Wrong choices from kanji of about the same frequency, none sharing a meaning word.
    const at = place.get(k), wrong = [], taken = new Set(mine);
    for (let d = 1; wrong.length < KANJI_WRONG && d < byFreq.length; d++) for (const j of [at - d, at + d]) {
      const o = byFreq[j]; if (!o || wrong.length >= KANJI_WRONG) continue;
      const theirs = readings[o].en, text = theirs.slice(0, KANJI_MEANINGS).join(", ");
      // Nor with one another: two "fear" choices would point at each other.
      const words_ = wordsOf.get(o);
      if ([...words_].some(w => taken.has(w)) || wrong.includes(text) || text === answer) continue;
      wrong.push(text); for (const w of words_) taken.add(w);
    }
    const carry = carries.get(k) || [];
    const reading = [...(r.on || []), ...(r.kun || []).map(x => x.replace(/\..*$/, "").replace(/-/g, ""))].filter((x, i, a) => x && a.indexOf(x) === i).slice(0, 4).join("・");
    return {id: "kj:" + k, kind: "kanji", item: "kj:" + k, prompt: k, answer, wrong, kanji: [k], target: null, seconds: SECONDS.kanji,
      solution: {word: k, reading, meaning: r.en.join(", "), why: carry.length ? "In " + carry.map(w => w.word + (w.reading ? "（" + w.reading + "）" : "")).join(" · ") : ""}};
  });
}

// The kanji deck (owner, 5 Dec): the kanji cards as a deck to read through: the kanji, its meanings, its readings
// and the words that carry it, each with its reading. The same cards the rounds ask, in the same order.
export function kanjiDeck(cards = []) {
  return cards.map(q => {
    const words = String(q.solution?.why || "").replace(/^In /, "").split(" · ").filter(Boolean).map(w => { const m = w.match(/^(.+?)（(.+)）$/); return m ? {word: m[1], reading: m[2]} : {word: w, reading: ""}; });
    const first = words.find(w => w.reading);
    return {key: q.prompt, name: q.prompt, meaning: q.solution?.meaning || q.answer, en: q.solution?.reading || "", words, ja: "",
      voice: first ? first.word + "【" + first.reading + "】" : q.prompt, pieces: [], literal: "", apart: []};
  });
}

// ---- Kana ----
// Hiragana, then katakana (owner, 28 Nov: "so that the user gets to learn too"): the base sounds row by row, then
// ゛ and ゜, then the small-kana sounds (きゃ, ひょ). The kana large, its romaji (Hepburn) to pick; wrong choices are
// look-alikes first (さ/ち, シ/ツ, ソ/ン), then other sounds, never one written the same in romaji (じ/ぢ).
const KANA_ROWS = ["あいうえお", "かきくけこ", "さしすせそ", "たちつてと", "なにぬねの", "はひふへほ", "まみむめも", "やゆよ", "らりるれろ", "わをん",
  "がぎぐげご", "ざじずぜぞ", "だぢづでど", "ばびぶべぼ", "ぱぴぷぺぽ"];
const KANA_ROMAJI = Object.freeze({あ: "a", い: "i", う: "u", え: "e", お: "o", か: "ka", き: "ki", く: "ku", け: "ke", こ: "ko", さ: "sa", し: "shi", す: "su", せ: "se", そ: "so",
  た: "ta", ち: "chi", つ: "tsu", て: "te", と: "to", な: "na", に: "ni", ぬ: "nu", ね: "ne", の: "no", は: "ha", ひ: "hi", ふ: "fu", へ: "he", ほ: "ho",
  ま: "ma", み: "mi", む: "mu", め: "me", も: "mo", や: "ya", ゆ: "yu", よ: "yo", ら: "ra", り: "ri", る: "ru", れ: "re", ろ: "ro", わ: "wa", を: "wo", ん: "n",
  が: "ga", ぎ: "gi", ぐ: "gu", げ: "ge", ご: "go", ざ: "za", じ: "ji", ず: "zu", ぜ: "ze", ぞ: "zo", だ: "da", ぢ: "ji", づ: "zu", で: "de", ど: "do",
  ば: "ba", び: "bi", ぶ: "bu", べ: "be", ぼ: "bo", ぱ: "pa", ぴ: "pi", ぷ: "pu", ぺ: "pe", ぽ: "po"});
// The small-kana sounds: an い-column kana and a small ゃ, ゅ or ょ.
const YOON = ["き", "し", "ち", "に", "ひ", "み", "り", "ぎ", "じ", "び", "ぴ"];
const yoonRomaji = (k, y) => { const base = KANA_ROMAJI[k], v = {ゃ: "a", ゅ: "u", ょ: "o"}[y]; return /^(shi|chi|ji)$/.test(base) ? base.slice(0, -1) + v : base.slice(0, -1) + "y" + v; };
// Pairs that are told apart by a stroke: each is a wrong choice for the other.
export const KANA_LOOKALIKE = Object.freeze(["あお", "いり", "さち", "きさ", "ぬめ", "ねれわ", "はほ", "るろ", "まも", "こに", "うら", "くへ", "しつ", "ソン", "シツ", "クケタ", "ウワフ", "ヌス", "チテ", "コユ", "アマ", "ノメ", "ナメ", "ラヲ", "セヤ", "ルレ"]);
const toKatakana = text => text.replace(/[ぁ-ゖ]/g, c => String.fromCharCode(c.charCodeAt(0) + 0x60));
export const KANA_WRONG = 8;
// words: [{word, reading}] whose reading begins with the kana, quoted in its review.
export function kanaCards(words = []) {
  const hira = [...KANA_ROWS.flatMap(row => [...row].map(k => [k, KANA_ROMAJI[k]])), ...YOON.flatMap(k => ["ゃ", "ゅ", "ょ"].map(y => [k + y, yoonRomaji(k, y)]))];
  const all = [...hira, ...hira.map(([k, r]) => [toKatakana(k), r])];
  const romajiOf = new Map(all), look = new Map();
  for (const group of KANA_LOOKALIKE) for (const k of group) look.set(k, [...(look.get(k) || []), ...[...group].filter(o => o !== k)]);
  return all.map(([k, r], i) => {
    const katakana = i >= hira.length, near = [...new Set((look.get(k) || []).map(o => romajiOf.get(o)).filter(x => x && x !== r))];
    // Other sounds of the same script and size, nearest in the teaching order first.
    const same = all.map((e, j) => [e, j]).filter(([[o], j]) => (j >= hira.length) === katakana && o.length === k.length && o !== k).sort((a, b) => Math.abs(a[1] - i) - Math.abs(b[1] - i)).map(([[, x]]) => x);
    const wrong = [...new Set([...near, ...same.filter(x => x !== r)])].slice(0, KANA_WRONG);
    const reading = katakana ? k : k, carry = words.filter(w => w.reading && (katakana ? toKatakana(w.reading) : w.reading).startsWith(k) && w.word !== w.reading).slice(0, 2);
    return {id: "kn:" + k, kind: "kana", item: "kn:" + k, prompt: k, answer: r, wrong, near, target: null, seconds: SECONDS.kana, say: k, order: i, script: katakana ? "katakana" : "hiragana",
      solution: {word: k, reading: "", meaning: r, why: carry.length ? "In " + carry.map(w => w.word + "（" + w.reading + "）").join(" · ") : ""}};
  });
}
// A kana is learned after KANA_LEARNED right answers. While some are not, a round at rank N5 gives KANA_PLACES to
// them: a kana seen but not learned again (after KANA_REST), then new ones in the teaching order.
export const KANA_LEARNED = 2, KANA_PLACES = Object.freeze({learning: 6, last: 3}), KANA_REST = 10 * 60_000;
const kanaRight = (state, id) => (state.tried?.[id] || 0) - (state.missed?.[id] || 0);
// calm: a recovery round at N5 keeps the kana already met (a beginner's basics), never new ones (second audit, 29 Nov).
export function kanaPick({cards = [], state = {}, skip = [], now = Date.now(), calm = false}) {
  const learning = cards.filter(q => kanaRight(state, q.id) < KANA_LEARNED);
  if (!learning.length) return [];
  const places = learning.length > cards.length / 2 ? KANA_PLACES.learning : KANA_PLACES.last, used = new Set(skip.map(q => q.id)), seen = state.seen || {};
  const again = learning.filter(q => seen[q.id] && now - seen[q.id] >= KANA_REST && !used.has(q.id)).sort((a, b) => seen[a.id] - seen[b.id]);
  const fresh = calm ? [] : learning.filter(q => !seen[q.id] && !used.has(q.id));
  const out = [...again.slice(0, Math.ceil(places / 2))];
  out.push(...fresh.slice(0, places - out.length), ...again.slice(out.length));
  return out.slice(0, places);
}

// ---- Grammar from its parts on the screen (board 13) ----
// The list under a build card: one row a piece, in sentence order; a piece
// that repeats is one row with its count (にしても～にしても is three rows, not
// six); a piece with no gloss gets no row.
export function partRows(parts = []) {
  const rows = [];
  for (const {text, gloss} of parts) {
    if (!gloss) continue;
    const same = rows.find(r => r.text === text && r.gloss === gloss);
    if (same) same.times++; else rows.push({text, gloss, times: 1});
  }
  return rows;
}
// The underline cut into one segment per part, so the eye matches the list to
// the sentence. needle: what the card underlines (a string, or the pieces of a
// split pattern). null when the parts do not fill the underline exactly: the
// card then keeps its one underline.
export function cutUnderline(sentence = "", needle = "", parts = []) {
  const ranges = []; let from = 0;
  for (const piece of [].concat(needle)) { const at = piece ? sentence.indexOf(piece, from) : -1; if (at < 0) return null; ranges.push([at, at + piece.length]); from = at + piece.length; }
  const out = [], queue = parts.map(p => p.text); let at = 0;
  for (const [a, b] of ranges) {
    if (a > at) out.push({text: sentence.slice(at, a)});
    let i = a;
    while (i < b) { const text = queue.shift(); if (!text || !sentence.startsWith(text, i) || i + text.length > b) return null; out.push({text, part: true, cut: i > a}); i += text.length; }
    at = b;
  }
  if (queue.length) return null;
  if (at < sentence.length) out.push({text: sentence.slice(at)});
  return out;
}
// The blocks an answer has just proved: those whose transfer count rose.
// The proved beat holds the card a little longer (board 13 · H).
export const PROVED_MS = 600;
export const provedBy = (before = {}, after = {}, q = {}) => (q.blocks || []).filter(id => (after.gb?.[id]?.[3] || 0) > (before.gb?.[id]?.[3] || 0));

// ---- Grammar blocks ----
export const GRAMMAR_BLOCK_KNOWN = Object.freeze({transfer: 1, right: 3});
const blockKnown = ([, right = 0, , transfer = 0] = []) => transfer >= GRAMMAR_BLOCK_KNOWN.transfer || right >= GRAMMAR_BLOCK_KNOWN.right;
const patternPrefixes = ["g:", "gb:", "gi:"];
const newPattern = (state, key) => key && patternPrefixes.every(prefix => !Object.hasOwn(state.seen || {}, prefix + key));
export const BASIC_BLOCK = Object.freeze({levels: ["N5", "N4"], types: ["particle", "ending", "negative"]});
const allMet = (state, q, except) => q.blocks.every(id => id === except || q.basics?.includes(id) || state.gb?.[id]?.[0]);
export const grammarBlockCard = q => q.kind === "block" || q.kind === "build" || q.kind === "infer";

export function grammarAfter(state, {q, outcome, now}) {
  if (!q.blocks?.length) return state.gb;
  const gb = {...state.gb};
  const test = q.kind === "block" || q.kind === "infer", right = outcome === "right";
  const transfer = q.kind === "infer" && right && newPattern(state, q.patternKey) && allMet(state, q);
  for (const id of q.blocks) {
    const [met = 0, got = 0, missed = 0, proved = 0, , weak = 0] = gb[id] || [];
    gb[id] = [met + 1, got + Number(test && right), missed + Number(test && !right),
      proved + Number(!!transfer), now, test ? Number(!right) : weak];
  }
  return gb;
}

export function grammarCoverage(cards, state = {}) {
  const basic = new Set(cards.flatMap(q => q.basics || []));
  const ids = new Set(cards.flatMap(q => q.blocks || []).filter(id => !basic.has(id)));
  return {items: ids.size, known: [...ids].filter(id => blockKnown(state.gb?.[id])).length};
}

// Replace only ordinary grammar slots. Reserve the other original targets so
// an exam/comeback or a later fallback cannot repeat the same pattern.
export function grammarPick({pool, state, slots, skip, comeback = [], now, itemSeen = null}) {
  const used = new Set(skip.map(cardItem)), focused = new Set(), usage = new Map();
  const byBlock = new Map();
  for (const q of pool) for (const id of q.blocks) {
    if (q.kind === "build") usage.set(id, (usage.get(id) || 0) + 1);
    if (!byBlock.has(id)) byBlock.set(id, []);
    byBlock.get(id).push(q);
  }
  const basic = new Set(pool.flatMap(q => q.basics || []));
  const ids = [...byBlock.keys()].filter(id => !basic.has(id));
  const record = id => state.gb?.[id] || [];
  const order = (a, b) => (record(a)[4] || 0) - (record(b)[4] || 0);
  // A block is assembled once it has been shown inside a pattern with its
  // parts (a build card). Audit, 27 Nov: without this stage a build card was
  // never picked (0 in 600 simulated rounds): the block card always won the
  // "new" place and nothing asked for a build afterwards.
  const assembled = id => byBlock.get(id).some(q => q.kind === "build" && Object.hasOwn(state.seen || {}, q.id));
  const groups = {
    weak: ids.filter(id => record(id)[5]).sort(order),
    assemble: ids.filter(id => record(id)[0] && !blockKnown(record(id)) && !assembled(id)).sort(order),
    fresh: ids.filter(id => !record(id)[0]).sort((a, b) => {
      const level = id => byBlock.get(id).find(q => q.kind === "block")?.blockLevel || "N2";
      return LEVELS.indexOf(level(a)) - LEVELS.indexOf(level(b)) || (usage.get(b) || 0) - (usage.get(a) || 0);
    }),
    prove: ids.filter(id => record(id)[0] && !blockKnown(record(id))).sort(order),
  };
  const last = q => state.seen?.[q.id] || 0;
  const byId = new Map(pool.map(q => [q.id, q])), inferable = new Set(pool.filter(q => q.kind === "infer").map(q => q.patternKey));
  const returning = comeback.map(id => byId.get(id)).filter(Boolean);
  return slots.map((fallback, index) => {
    const reserved = new Set(slots.slice(index + 1).map(cardItem));
    // A block card rests by its level like any card (second audit, 29 Nov: only the last fallback checked it).
    // Nor a card of a pattern asked within STEP_REST by another card (outside audit, 29 Nov: a build came minutes
    // after the same pattern's grammar card).
    const available = q => !used.has(cardItem(q)) && !reserved.has(cardItem(q)) && (!last(q) || now - last(q) >= restFor(state.lv?.[q.id]))
      && (!itemSeen || now - (itemSeen.get(cardItem(q)) || 0) >= STEP_REST || itemSeen.get(cardItem(q)) === last(q));
    const find = (group, test, sort) => {
      for (const id of groups[group]) {
        if (focused.has(id)) continue;
        const q = byBlock.get(id).filter(q => available(q) && test(q, id)).sort(sort)[0];
        if (q) return {q, id};
      }
      return null;
    };
    const weak = q => q.kind === "block" || (q.kind === "infer" && allMet(state, q));
    const prove = q => q.kind === "infer" && newPattern(state, q.patternKey) && allMet(state, q);
    const leastRecent = (a, b) => last(a) - last(b);
    const weakOrder = (a, b) => Number(!newPattern(state, a.patternKey)) - Number(!newPattern(state, b.patternKey)) || leastRecent(a, b);
    const fresh = (q, id) => q.kind === "block" || (q.kind === "build" && allMet(state, q, id));
    // Build with a pattern already shown when there is one: the unseen ones are kept for the proof.
    // A pattern shown with its parts can no longer prove anything (transfer
    // needs a pattern never shown), and most blocks sit in one pattern only.
    // So a pattern is built when it could not be a proof anyway (no infer
    // card, or already shown), or when each of its blocks keeps another
    // unseen pattern to be proved on.
    const spare = id => byBlock.get(id).filter(c => c.kind === "infer" && newPattern(state, c.patternKey)).length;
    const assemble = q => q.kind === "build" && allMet(state, q)
      && (!inferable.has(q.patternKey) || !newPattern(state, q.patternKey) || q.blocks.every(id => spare(id) >= 2));
    // A block with nothing left to prove it on is asked again by its own card, until it is known.
    const rehearse = q => q.kind === "block" && (!last(q) || now - last(q) >= RECENT_MS);
    const keepUnseen = (a, b) => Number(newPattern(state, a.patternKey)) - Number(newPattern(state, b.patternKey)) || leastRecent(a, b);
    const blockFirst = (a, b) => Number(a.kind !== "block") - Number(b.kind !== "block") || leastRecent(a, b);
    const back = returning.find(available);
    const chosen = back ? {q: {...back, comeback: true}, id: back.blocks[0]} : find("weak", q => weak(q) && (!last(q) || now - last(q) >= RECENT_MS), weakOrder)
      || find("assemble", assemble, keepUnseen)
      || find("prove", prove, leastRecent)
      // A block met and not yet known is rehearsed before a new one is opened (29 Nov: with 162 blocks, a new block
      // always won the slot, and blocks met once were rarely asked again).
      || find("prove", rehearse, leastRecent)
      || find("fresh", fresh, blockFirst)
      // Last of all a weak block, but only once its rest by level is over (audit, 29 Nov: it came back minutes later).
      || find("weak", q => weak(q) && now - last(q) >= restFor(state.lv?.[q.id]), weakOrder);
    if (chosen) focused.add(chosen.id);
    const q = chosen?.q || fallback;
    used.add(cardItem(q));
    return q;
  });
}

// ---- The rank ----
// The player's rank is a JLPT level, N5 to N1 (docs/JLPT-LEVELS-PLAN.md,
// phase 4). It sets the level of the questions; the levels under it come back
// as review. It is kept in the game state (`rank`, with `rankAt`, the moment
// it was set, so a sync keeps the latest choice: mergeGame, sync.js).
// A state with no rank is N2: every player before ranks existed played N2,
// and their progress stays exactly where it was.
// How the rank moves up and down is the owner's to decide (promotion is meant
// to be the level's boss); until then it only changes by setRank.
export const RANKS = LEVELS, DEFAULT_RANK = "N2";
// Where a player starts (JLPT plan, phase 4; owner, 27 Nov: "do it all now"): a new player, with no rank and no
// answer yet, starts at START_RANK and moves up by passing each level's boss. A state that has answered without a rank
// (from before ranks existed) is N2, as it always was, so earlier progress is untouched.
export const START_RANK = "N5";
export const rankOf = (state = {}) => RANKS.includes(state?.rank) ? state.rank : state?.answered ? DEFAULT_RANK : START_RANK;
export function setRank(state = {}, rank, now = Date.now()) {
  return RANKS.includes(rank) ? {...state, rank, rankAt: new Date(now).toISOString()} : state;
}
// Start over (owner, 8 Dec: "I want to start the game fresh from N5"): a new game at START_RANK, in Auto. Kept: the
// Sound switch, flagged cards (they rest for a reason), the player's own words and the texts read (reading.js). `freshAt` marks the new game: a
// sync keeps the save with the later freshAt whole (mergeGame, sync.js), so another device's old progress cannot
// come back, and the boss sittings from before it are no longer the game's (sinceFresh).
export const FRESH_KEEP = Object.freeze(["sound", "flags", "study", "read"]);
export function freshStart(state = {}, now = Date.now()) {
  const at = new Date(now).toISOString();
  const kept = Object.fromEntries(FRESH_KEEP.filter(k => state[k] !== undefined).map(k => [k, state[k]]));
  return {...kept, freshAt: at, rank: START_RANK, rankAt: at};
}
// A boss sitting belongs to the game unless it began before the last start-over.
export const sinceFresh = (state = {}) => a => !state.freshAt || (a.startedAt || a.completedAt || "") >= state.freshAt;
// Places in a round kept for the levels under the rank.
export const REVIEW_SHARE = 2;
// Which levels a round draws on: the rank's own, and those under it as review.
// At N2 nothing is mixed in yet: the lower levels' cards are still practice
// (REVIEWED_LEVELS), and an N2 round is all scored; unscored cards would only
// slow its run to the boss. A lower level joins N2's rounds once it is reviewed.
export function rankLevels(rank = DEFAULT_RANK, reviewed = REVIEWED_LEVELS) {
  const at = RANKS.indexOf(RANKS.includes(rank) ? rank : DEFAULT_RANK), under = RANKS.slice(0, at);
  return {level: RANKS[at], review: RANKS[at] === "N2" ? under.filter(l => reviewed.has(l)) : under};
}
// The boss of a rank is a mock of its level: N2's ship with the app, the
// others are sets/<level>/ (jlpt-sets.js), fetched and kept. Every level
// counts as having one (owner, 27 Nov: "do as if the N1 files were already
// there"), so the rank moves freely; whether a boss can be opened today is
// the screen's to check (the sets may not be on the device, or not written).
export const BOSS_LEVELS = RANKS;
export const hasBoss = rank => BOSS_LEVELS.includes(rank);
// The level above the rank: once the rank's own words have nearly all been
// met (COVERED of them), its cards join the review places as a preview, so a
// player who has run out of new questions at their level meets the next one.
export const COVERED = .95;
export const aheadLevel = rank => RANKS[RANKS.indexOf(rank) + 1] || null;
export const isCovered = c => c.items > 0 && c.seen / c.items >= COVERED;

// ---- The gate ----
// Questions build the item record; only the boss moves the rank (owner,
// 26 Nov). A finished boss of the player's rank gives one verdict:
//   skip   total ≥ RANK_RULES.skip, every section at its minimum: up one
//          level, and that level's boss opens at once;
//   up     total ≥ the level's pass total + RANK_RULES.margin, every section
//          at its minimum: up one level;
//   fail   under the pass total, or a section under its minimum; the second
//          fail in a row at a rank moves it down one level;
//   hold   passed, without the margin: the rank stays.
// The boss is judged as it is sat, written part at half time (owner, 26 Nov).
// A ladder, not Elo: bosses are too rare (one per league bar) for a
// rating to mean anything. A rank only moves to a level that has a boss
// (hasBoss): otherwise there would be no gate back, so the verdict is kept
// (`waits`) and the rank stays until that level's exams exist.
// Pass totals of 180 (jlpt.jp; docs/JLPT-LEVELS-PLAN.md).
export const EXAM_PASS = Object.freeze({N5: 80, N4: 90, N3: 95, N2: 90, N1: 100});
export const RANK_RULES = Object.freeze({margin: 10, skip: 150, fails: 2});
export function bossVerdict({rank, total, sectionsOk = true}) {
  const pass = EXAM_PASS[rank];
  if (!pass || typeof total !== "number") return null;
  if (total < pass || !sectionsOk) return "fail";
  return total >= RANK_RULES.skip ? "skip" : total >= pass + RANK_RULES.margin ? "up" : "hold";
}
// key: the boss sitting (its run's `at`), so a result is applied once.
// A boss of a rank the player no longer holds is logged and moves nothing.
// levels: the levels whose boss can be sat on this device today. The rank
// only moves to one of them; otherwise the verdict is kept (`waits`) and the
// rank stays, so nobody lands on a level with no paper to climb back from or
// forward on (N1 until its papers ship: owner, 27 Nov, N2 comes first).
export function applyBoss(state = {}, {key, rank = rankOf(state), total, sectionsOk = true, now = Date.now(), levels = BOSS_LEVELS}) {
  const log = state.bossLog || [];
  const verdict = bossVerdict({rank, total, sectionsOk});
  if (!key || !verdict || log.some(e => e.key === key)) return state;
  const entry = {key, at: new Date(now).toISOString(), rank, total, verdict};
  let next = state;
  // The league decides (owner, 6 Dec, n2-league.js): a pass promotes in auto and marks the level passed in focus; a
  // hold pays LP, a fail costs LP and may drop the tier once its protection is used. The rank follows the league.
  if (rank === rankOf(state)) {
    const before = leagueOf(state, rank), {league, event} = leagueBoss(before, verdict, {open: levels.filter(hasBoss), now, spent: (state.runs || []).some(r => r.at === key)});
    next = {...state, league};
    if (leagueLevel(league) !== rank) { next = setRank(next, leagueLevel(league), now); entry.to = leagueLevel(league); if (verdict === "skip" && event === "promoted") next.bossReady = true; }
    else if ((verdict === "up" || verdict === "skip") && before.mode === "auto" && aheadLevel(rank)) entry.waits = aheadLevel(rank);
    if (event) entry.league = event;
  }
  return {...next, bossLog: [...log, entry].slice(-200)};
}
// The last verdict, in words, for Home.
export function verdictLine(entry) {
  if (!entry) return "";
  const score = entry.total + " of 180", moved = entry.to ? ": now " + entry.to : entry.waits ? ": " + entry.waits + " opens when its exams exist" : "";
  // Since v371 a fail costs the bar (n2-league.js: LEAGUE.boss.after), not the rank.
  return entry.verdict === "fail" ? "Last boss " + score + ", under the " + entry.rank + " line (" + EXAM_PASS[entry.rank] + ")" + (entry.to ? ": now " + entry.to : ": the bar starts again")
    : entry.verdict === "hold" ? "Last boss " + score + ": passed, " + (EXAM_PASS[entry.rank] + RANK_RULES.margin) + " moves the rank up"
    : "Last boss " + score + ": " + entry.rank + " passed" + moved;
}

// ---- Pacing ----
// Games pace in waves of tension and release, not a flat line: Valve's
// AI Director in Left 4 Dead cycles build-up, peak and relax; level curves in
// puzzle games run as a sawtooth, a hard level followed by easier ones; and
// Jesse Schell's interest curve opens on a hook, climbs through peaks to a
// climax, then resolves. Quick round does the same on top of the zone:
//   hook      the first round after 30 minutes away is easy, to pull you in;
//   waves     rounds run in fives: breather, easy, steady, hard, peak (the
//             peak doubles the bonus chance), then a breather again;
//   stretch   the last 50 questions before the boss run at peak;
//   climax    the boss; then rest.
// The offset is added to the hidden level for that round only; the staircase
// keeps learning from every answer.
export const WAVE = Object.freeze([
  {name: "breather", offset: -.25, bonus: 1, line: "Breather round"},
  {name: "easy", offset: -.1, bonus: 1, line: ""},
  {name: "steady", offset: 0, bonus: 1, line: ""},
  {name: "hard", offset: .1, bonus: 1, line: ""},
  {name: "peak", offset: .2, bonus: 2, line: "Peak round: bonuses doubled"},
]);
export const HOOK = Object.freeze({awayMs: 30 * 60_000, offset: -.3, line: "Warm-up: an easy start"});
// The stretch is the last STRETCH.left points of the bar (half a division, three or four rounds).
export const STRETCH = Object.freeze({left: 6250, offset: .25, bonus: 2, line: "Final stretch to the boss"});
export function pace(state = {}, now = Date.now()) {
  const last = Math.max(0, ...Object.values(state.seen || {}));
  if (!last || now - last > HOOK.awayMs) return {name: "hook", offset: HOOK.offset, bonus: 1, line: HOOK.line};
  const b = bossProgress(state);
  if (!b.open && b.left <= STRETCH.left) return {name: "stretch", offset: STRETCH.offset, bonus: STRETCH.bonus, line: STRETCH.line};
  return WAVE[(state.rounds || 0) % WAVE.length];
}

// ---- The zone ----
// A staircase keeps the player right about 80% of the time: up a little for
// each right answer, down four times as much for each miss, so it settles
// where right × 0.02 = miss × 0.08, i.e. 80% right. Learning is fastest near
// that rate (Wilson et al. 2019, "the eighty-five percent rule"), and it is
// where a game feels hard but winnable. The level is never shown.
export const FLOW = Object.freeze({start: .5, up: .02, down: .08});
export const levelOf = state => typeof state?.level === "number" ? state.level : FLOW.start;
// The hidden level is the same for every setting (owner, 28 Nov): about 80% right. The setting changes the clock only.
export const FLOW_STEP = Object.freeze({up: .02, down: .08});
export function flowStep(level = FLOW.start, right, difficulty = "normal") {
  const l = typeof level === "number" ? level : FLOW.start, d = FLOW_STEP;
  return Math.round(Math.min(1, Math.max(0, l + (right ? d.up : -d.down))) * 1000) / 1000;
}
// The learner's difficulty (Settings) changes only the speed (owner, 28 Nov: "it could just change the speed of the
// questions and exams"): every question's clock (speed, never under 2 s) and the boss's written clock (boss, a share
// of the paper's own minutes). The cards, their mix and their wrong choices are the same for all. Points follow, so a
// faster setting pays more and runs rank fairly: Easy ×0.75, Hard ×1.25.
export const DIFFICULTY = Object.freeze({
  easy: {label: "Easy", speed: 1.5, boss: 1, points: .75},
  normal: {label: "Normal", speed: 1, boss: .5, points: 1},
  hard: {label: "Hard", speed: .7, boss: 1 / 3, points: 1.25},
});
export const speedSeconds = (seconds, difficulty = "normal") => Math.max(2, Math.round(seconds * (DIFFICULTY[difficulty] || DIFFICULTY.normal).speed * 2) / 2);
// The boss's written clock: the paper's own written minutes × the setting's share (Normal: half, as it always was).
export const bossWritten = (paperMinutes, difficulty = "normal") => Math.ceil(paperMinutes * (DIFFICULTY[difficulty] || DIFFICULTY.normal).boss);
export const difficultyOf = name => DIFFICULTY[name] ? name : "normal";
// What the level changes: the mix (easy: mostly known; hard: weak and new)…
export function flowMix(level = FLOW.start) {
  const weak = Math.round(1 + 4 * level), fresh = Math.round(2 + 3 * level);
  return {weak, fresh, known: Math.max(0, ROUND_SIZE - weak - fresh)};
}
// …and the clock (easy: 30% more time; hard: 20% less), never under 2 s.
export function flowSeconds(seconds, level = FLOW.start) {
  return Math.max(2, Math.round(seconds * (1.3 - .5 * level) * 2) / 2);
}

// ---- Surprise ----
// About one question in eight is a bonus worth three times the points, never
// more of a penalty. A combo of 5 and of 10 pays a jackpot on top.
export const BONUS = Object.freeze({chance: .12, times: 3, jackpots: {5: 500, 10: 1500}}); // jackpots: celebrated, not paid
// Blind guessing must never beat "I don't know" in expected points (audit P0).
// With n choices a guess is right 1 time in n and costs 200 the other n − 1
// times, so the whole positive payout of any answer (speed, combo, bonus,
// difficulty) is capped at 200 × (n − 1): 600 for four choices. Jackpots are
// a celebration (sound and line), not points, so they can't tip the sum.
// The cap keeps a 50-point margin below the break-even 200 × (n − 1), so a
// lucky guess that keeps a young streak alive still doesn't pay over two cards.
export const payoutCap = (choices = 4) => -POINTS.wrong * (choices - 1) - 50;
export function bonusPoints({points, bonus = false, streak = 0, factor = 1, choices = 4}) {
  const jackpot = BONUS.jackpots[streak] || 0;
  if (points <= 0) return {points, jackpot: 0, capped: false};
  const raw = Math.round(points * (bonus ? BONUS.times : 1) * factor), cap = payoutCap(choices);
  return {points: Math.min(raw, cap), jackpot, capped: raw > cap};
}

// ---- Bedtime ----
// From the learner's bedtime until 5 am, a round's end points to Evening
// recall and the Night Radio instead of another round: the night is when the
// day's questions are kept, so sleep wins. "One more round" stays one tap away.
export const BEDTIME = "23:30";
export function atBedtime(now = new Date(), bedtime = BEDTIME) {
  const [h, m] = (/^\d{1,2}:\d{2}$/.test(bedtime || "") ? bedtime : BEDTIME).split(":").map(Number);
  const minutes = now.getHours() * 60 + now.getMinutes(), bed = h * 60 + m, end = 5 * 60;
  // A bedtime after midnight (02:30) is the stretch from then until 5 am, not the whole day after it (owner's
  // report, 28 Nov: at 02:30 every round end of the day pointed to sleep). One before (23:30) runs over midnight.
  return bed < end ? minutes >= bed && minutes < end : minutes >= bed || minutes < end;
}

// ---- The boss, at the top of the league bar ----
// One meter (owner, 6 Dec: "do all recommendations"; v371): the boss opens when the league bar is full, LEAGUE_SPAN
// LP (n2-league.js). It used to open every 1,000 questions while Home also showed LP "to the boss": two meters, and
// the LP one did not open anything. `done`/`of`/`left` are LP; a boss passed far above the line opens the next one
// at once (bossReady). The run (takeBoss, runTable) is still everything played between two bosses.
export const BOSS_AT = LEAGUE_SPAN;
// The boss sitting: the written section at half time (105 → 53 min), the
// listening at its own length, since its audio cannot be shortened.
export const BOSS_MINUTES = Object.freeze({written: 53, listening: 50});
export function bossProgress(state = {}) {
  const done = Math.min(BOSS_AT, leagueProgress(leagueOf(state, rankOf(state))));
  return state.bossReady ? {done: BOSS_AT, of: BOSS_AT, left: 0, open: true} : {done, of: BOSS_AT, left: BOSS_AT - done, open: done >= BOSS_AT};
}
export function takeBoss(state = {}, {set, attemptId = null, now = Date.now()}) {
  const at = new Date(now).toISOString();
  // A run: the points played since the last boss, closed when the boss is taken; its
  // exam score joins it once the boss is finished (runTable).
  const run = {set, at, attemptId, rank: rankOf(state), start: state.runStart || at, gamePoints: (state.total || 0) - (state.runFrom || 0), questions: (state.answered || 0) - (state.bossFrom || 0)};
  // Taking it spends the league bar (leagueSpend), so the boss does not open again before its verdict.
  return {...state, bossFrom: state.answered || 0, runFrom: state.total || 0, runStart: null, bossReady: false, bossTaken: {set, at}, league: leagueSpend(leagueOf(state, rankOf(state)), now), runs: [...(state.runs || []), run].slice(-200)};
}
// A boss begun and then skipped from Home (owner, 29 Nov: "resume an ongoing boss or skip it and start a new run"):
// its run is marked, never judged; the new run has been counting since the boss was taken.
export function skipBoss(state = {}, {attemptId, now = Date.now()}) {
  const runs = (state.runs || []).map(r => r.attemptId && r.attemptId === attemptId ? {...r, skipped: new Date(now).toISOString()} : r);
  // Taking the boss spent the bar (leagueSpend); skipping it takes nothing more, so the rounds played since still count.
  return {...state, runs, runStart: state.runStart || null, bossReady: false};
}
// Runs, ranked by the merged score, each keeping its two parts for the
// in-depth view. examOf(run) gives the finished boss sitting's estimate
// ({total 0–180, sections}) or null while it is not done. The exam counts
// 1,000 points per scaled point, so a full exam (180) weighs about as much as
// 1,000 questions played well.
export const EXAM_POINT = 1000;
export function runTable(state = {}, examOf = () => null) {
  return (state.runs || []).map(r => {
    const exam = examOf(r), examPoints = exam ? exam.total * EXAM_POINT : 0;
    const clock = exam ? runClock(r.start || r.at, exam.completedAt || r.at) : null, times = clock?.times || 1;
    return {...r, exam, examPoints, times, total: Math.round((r.gamePoints + examPoints) * times)};
  }).sort((a, b) => b.total - a.total || a.at.localeCompare(b.at));
}

// ---- The run clock ----
// A run's clock starts on its first answer. Beat the boss (finish the 1,000
// questions and the boss) within 24 hours and the whole run counts ×1.5;
// within 48 hours, ×1.2; after that, ×1. The home shows the live multiplier
// and the time left on it, so there is always a reason to finish.
export const RUN_CLOCK = Object.freeze([{hours: 24, times: 1.5}, {hours: 48, times: 1.2}]);
export function runClock(start, now = Date.now()) {
  if (!start) return {times: RUN_CLOCK[0].times, leftMs: RUN_CLOCK[0].hours * 3600_000, started: false};
  const elapsed = (typeof now === "number" ? now : Date.parse(now)) - Date.parse(start);
  for (const tier of RUN_CLOCK) if (elapsed < tier.hours * 3600_000) return {times: tier.times, leftMs: tier.hours * 3600_000 - elapsed, started: true};
  return {times: 1, leftMs: 0, started: true};
}
// Rest is decided by when the boss was finished (that night), matched to the exact
// sitting when the run knows it, so a boss finished after midnight still rests.
export function resting(state = {}, attempts = [], now = new Date()) {
  const t = state.bossTaken, run = (state.runs || []).at(-1);
  if (!t?.at) return false;
  const done = attempts.find(a => a.phase === "results" && a.completedAt && (run?.attemptId ? a.id === run.attemptId : a.book === t.set && a.completedAt >= t.at));
  // Rest is for the evening of the boss, not the day after (owner, 27 Nov): it
  // ends once the Night Radio has been started (restOver), and at REST_ENDS in
  // the morning, so a boss finished at 1 am does not rest through the next day.
  if (!done || state.restOver === t.at) return false;
  const night = d => localDay(new Date(new Date(d).getTime() - REST_ENDS * 3600_000));
  return night(done.completedAt) === night(now);
}
export const REST_ENDS = 5;
export const endRest = (state = {}) => state.bossTaken?.at ? {...state, restOver: state.bossTaken.at} : state;

// ---- The answer, spoken ----
// After each answer the right word or pattern is spoken once (the device's
// default Japanese voice), never a whole sentence: the sound, the reading and
// the situation together. Words carry their reading (【】), so the voice
// never guesses (重役 → おもやく).
// A grammar pattern, for the voice and the review's reading line: each kanji
// of the pattern takes the reading its example sentence gives it (segments
// from exampleSegments); failing that, the underlined part of the sentence is
// what is read; with neither, the bare pattern and no reading line.
export function patternVoice(text = "", segments = []) {
  const KANJI_RUN = /[一-鿿々]+/g, runs = text.match(KANJI_RUN) || [];
  if (!runs.length) return {speak: text, reading: ""};
  const known = new Map(segments.filter(s => s.reading).map(s => [s.text, s.reading]));
  if (runs.every(run => known.has(run))) return {speak: text.replace(KANJI_RUN, run => run + "【" + known.get(run) + "】"), reading: text.replace(KANJI_RUN, run => known.get(run))};
  const marked = segments.filter(s => s.mark);
  return marked.some(s => s.reading) ? {speak: marked.map(s => s.reading ? s.text + "【" + s.reading + "】" : s.text).join(""), reading: marked.map(s => s.reading || s.text).join("")} : {speak: text, reading: ""};
}
export function answerSpeech(q) {
  const word = (text, reading) => text && reading && text !== reading ? text + "【" + reading + "】" : text || reading || "";
  const pattern = text => String(text || "").replace(/[〜～]/g, "").replace(/（[^）]*）|\([^)]*\)/g, "").trim();
  if (["reading", "meaning", "definition", "listen", "homophone"].includes(q.kind)) return word(q.solution?.word, q.solution?.reading) || null;
  if (q.kind === "grammar" || q.kind === "gap" || grammarBlockCard(q)) return pattern(q.solution?.word || q.prompt) || null;
  if (q.kind === "affix" || q.kind === "partgap") return word(pattern(q.solution?.word), pattern(q.solution?.reading)) || null;
  if (q.kind === "connective") return q.answer;
  if (q.kind === "link") return q.prompt;
  if (q.kind === "pair") return q.answer;
  if (q.kind === "exam" && q.target) return q.target[0] === "grammar" ? pattern(q.target[1]) || null : word(q.target[1], q.target[2]).replace(/[〜～]/g, "") || null;
  return null;
}
