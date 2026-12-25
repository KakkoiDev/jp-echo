// The practice screens around Quick round's rounds (audit of 25 Dec): First steps, Say it, Mix-ups, Rule it out and
// One play only. No DOM here. They pay nothing and never move the rank, the bar or a word's ladder: only a scored
// round does. What they leave behind is said beside each.
import {HELD_OUT} from "./n2-comprehension.js";
import {practiceRank, wordSeen, cardItem, itemLevel} from "./n2-game.js";

const plain = text => String(text || "").replace(/【[^】]*】/g, "");
const gapOf = q => q.needle && q.sentence && plain(q.sentence).includes(q.needle) ? plain(q.sentence).replace(q.needle, "（　）") : "";

// ---- First steps: meet five new things with no clock, then a gentle round on those five ----
export const FIRST_STEPS = Object.freeze({items: 5, clock: 3, cushion: 3});
// Kana first while a beginner has new ones, else the rank's next words, one card each in its order.
export function firstSteps({kana = [], pool = [], state = {}, size = FIRST_STEPS.items} = {}) {
  const seen = state.seen || {}, fresh = kana.filter(q => !seen[q.id]).slice(0, size);
  if (fresh.length === size) return fresh;
  const last = wordSeen(pool, seen), used = new Set(), words = [];
  for (const q of pool) {
    const item = cardItem(q);
    if (words.length === size) break;
    if (q.kind !== "meaning" || q.dimension !== "meaning" || last.get(item) || used.has(item)) continue;
    used.add(item); words.push(q);
  }
  return words;
}
// The round after it: each item twice, a word the second time by its reading (or heard) where it has such a card.
export function gentleRound(items = [], {pool = [], hears = true} = {}) {
  const second = q => {
    if (q.kind === "kana") return q;
    const own = pool.filter(o => o !== q && cardItem(o) === cardItem(q));
    return own.find(o => o.kind === "reading") || (hears && own.find(o => o.kind === "listen")) || q;
  };
  const gentle = q => ({...q, bonus: false, seconds: q.seconds * FIRST_STEPS.clock});
  // The second pass in another order, so the place in the round is no hint.
  const turned = items.map((_, i) => items[(i * 2 + 1) % items.length]), again = items.length % 2 ? turned : [...items].reverse();
  return [...items.map(gentle), ...again.map(q => gentle(second(q)))];
}
// A miss takes nothing in a gentle round; in a new player's first rounds it never takes the round below zero.
export const cushioned = ({points = 0, score = 0, gentle = false, rounds = 0}) =>
  gentle ? Math.max(0, points) : rounds < FIRST_STEPS.cushion ? Math.max(points, -Math.max(0, score)) : points;

// ---- Say it: the meaning and a sentence with a gap; the word is said before the clock ends, then heard ----
export const SAY_IT = Object.freeze({size: 10, seconds: 8});
// Words already met, the ones said longest ago (or never) first, then the weakest. said: {item: time}, on the device.
export function sayCards({pool = [], state = {}, said = {}, size = SAY_IT.size} = {}) {
  const last = wordSeen(pool, state.seen || {}), out = new Map();
  for (const q of pool) {
    if (q.kind !== "meaning" || q.dimension !== "meaning") continue;
    const item = cardItem(q);
    if (last.get(item) && !out.has(item)) out.set(item, {id: q.id, item, word: q.solution?.word || q.prompt, reading: q.solution?.reading || "", form: q.needle || q.prompt, meaning: q.answer, gap: gapOf(q), sentence: plain(q.sentence), en: q.solution?.en || "", lv: itemLevel(state, q.id)});
  }
  return [...out.values()].sort((a, b) => (said[a.item] || 0) - (said[b.item] || 0) || a.lv - b.lv || last.get(b.item) - last.get(a.item)).slice(0, size);
}
// What a speech recogniser heard, against the word: as written, as read, or in the sentence's form.
const kana = s => String(s || "").replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60)).replace(/[\s。、．，・？！]/g, "");
export const heardRight = (heard, card) => { const h = kana(heard); return !!h && [card.word, card.reading, card.form].some(w => w && h.includes(kana(w))); };

// ---- Mix-ups: two words the player takes for each other, told apart in five questions ----
export const MIX_KEEP = 60, MIX_DONE = 4;
const mixKey = (a, b) => [a, b].sort().join("|");
const wordOf = q => q.solution?.word || q.prompt;
// Which wrong choice was picked, kept as a pair of words: {n: times, t: last}. Only where the choice is itself a word
// or a word's meaning.
export function mixAfter(state = {}, q, picked, {pool = [], now = Date.now()} = {}) {
  if (!picked || !["meaning", "listen", "definition", "homophone"].includes(q?.kind)) return state;
  const byWord = ["definition", "homophone"].includes(q.kind);
  const other = pool.find(o => o.kind === "meaning" && o.dimension === "meaning" && (byWord ? wordOf(o) === picked : o.answer === picked)), mine = wordOf(q);
  if (!other || wordOf(other) === mine) return state;
  const key = mixKey(mine, wordOf(other)), mix = {...(state.mix || {})};
  mix[key] = {n: (mix[key]?.n || 0) + 1, t: now};
  const kept = Object.entries(mix).sort((a, b) => b[1].t - a[1].t).slice(0, MIX_KEEP);
  return {...state, mix: Object.fromEntries(kept)};
}
// The pairs still open whose two words this pool can ask, most confused first.
export function mixPairs(state = {}, pool = []) {
  const cards = new Map(); for (const q of pool) if (q.kind === "meaning" && q.dimension === "meaning" && !cards.has(wordOf(q))) cards.set(wordOf(q), q);
  return Object.entries(state.mix || {}).filter(([, v]) => v?.n > 0).map(([key, v]) => ({key, n: v.n, t: v.t, words: key.split("|").map(w => cards.get(w))}))
    .filter(p => p.words.length === 2 && p.words.every(Boolean)).sort((a, b) => b.n - a.n || b.t - a.t);
}
// Five questions: each word from its meaning, each in its sentence, and one word's meaning. Two choices each.
export function mixRound(pair, random = Math.random) {
  const [a, b] = pair.words, words = [a, b].map(wordOf), both = random() < .5 ? words : [...words].reverse();
  const ask = q => { const gap = gapOf(q);
    return gap ? {prompt: gap, en: q.solution?.en || "", choices: both, answer: wordOf(q), word: q} : {prompt: q.answer, en: "", choices: both, answer: wordOf(q), word: q}; };
  const mean = q => ({prompt: q.answer, en: "", choices: both, answer: wordOf(q), word: q}), one = random() < .5 ? a : b;
  const out = [mean(a), mean(b), ask(a), ask(b), {prompt: wordOf(one), en: "", choices: [a.answer, b.answer], answer: one.answer, word: one}];
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}
// Told apart: the pair closes (n 0, dated, so a sync does not open it again). Otherwise it waits.
export const mixDone = (state = {}, key, right, now = Date.now()) => right >= MIX_DONE && state.mix?.[key] ? {...state, mix: {...state.mix, [key]: {n: 0, t: now}}} : state;

// ---- Rule it out: a short text, and the line that rules out each wrong choice (n2-bank.json) ----
// Units of the rank, the least recently read first. read: {unit id: time}, on the device.
// A text and a talk (kind "listen") take turns while both are left at the same age.
export const ruleUnits = ({units = [], level = "N5", read = {}} = {}) => {
  const mine = units.filter(u => u.level === level), last = mine.filter(u => read[u.id]).sort((a, b) => read[b.id] - read[a.id])[0], again = u => Number(!!last && (u.kind === "listen") === (last.kind === "listen"));
  return mine.sort((a, b) => (read[a.id] || 0) - (read[b.id] || 0) || again(a) - again(b) || a.id.localeCompare(b.id));
};
export const unitLines = text => String(text || "").split(/(?<=[。！？\n])/).map(s => s.replace(/\n/g, "")).filter(s => s.trim());
// The line tapped rules the choice out when it holds the unit's line for it (or is part of it), or is another line a
// blind reader pointed at (`also`): a player who taps a line that does say otherwise is never told no.
export const rulesOut = (unit, choice, line) => {
  const trap = unit.traps?.[choice], l = String(line || "").trim(); if (!trap || !l) return false;
  return [trap.line, ...(trap.also || [])].some(t => { const own = String(t || "").replace(/\n/g, "").trim(); return !!own && (l.includes(own) || own.includes(l)); });
};

// ---- One play only: a paper's quick replies, heard once, nothing on the screen ----
// One paper's worth: never the next boss, papers already exposed first, the least recently heard first. Hearing one
// marks its paper exposed (`hr:` ids in `seen`), as the mini-boss does.
export const ONE_PLAY = Object.freeze({size: 9});
export function onePlayCards({sets = [], seen = {}, avoid = null, sat = new Set(), flags = {}, size = ONE_PLAY.size} = {}) {
  const open = sets.filter(s => s?.id && s.id !== avoid && !HELD_OUT.includes(s.id)), rank = practiceRank(open, {seen, avoid}), out = [];
  for (const set of open) for (const [i, q] of (set.questions || []).entries()) {
    const id = "hr:" + set.id + "#" + i;
    if (q.skill !== "Listening" || q.choices?.length !== 3 || !q.context || !q.key || flags[id]) continue;
    out.push({id, set: set.id, said: String(q.context).split(/\n+/).filter(Boolean), choices: q.choices, key: q.key - 1, why: q.why || "", last: seen[id] || 0, rank: sat.has(set.id) ? -1 : rank(set.id)});
  }
  return out.sort((a, b) => a.last - b.last || a.rank - b.rank).slice(0, size);
}
