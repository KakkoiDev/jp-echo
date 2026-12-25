// Where the player stands at their level (Menu → Progress, owner 25 Dec: "world class"): what they know of it, what
// they miss most, and what their last whole paper says against the pass line. Counts only what was answered: no
// forecast and never a chance of passing. Kanji are kanjiCoverage's count and words levelCoverage's, never a second one.
import {itemLevel, KNOWN_LEVEL, levelCoverage, kanjiCoverage} from "./n2-game.js";
import {estimate, examOf} from "./n2-study.js";

// What a card asks of the player, in words a learner uses.
export const ASKS = Object.freeze({reading: "Kanji readings", homophone: "Kanji readings", kana: "Word meanings", meaning: "Word meanings", definition: "Word meanings", para: "Word meanings", affix: "Word meanings",
  partgap: "Word meanings", kanji: "Kanji meanings", grammar: "Grammar", connective: "Grammar", build: "Grammar", order: "Grammar", gap: "Grammar", listen: "Listening", dialog: "Listening"});
// Under this many answers a share says little, so nothing is said.
export const ENOUGH = 20;

export function grammarStanding(pool = [], state = {}) {
  const points = new Map();
  for (const q of pool) {
    // A level's own grammar cards have no recall target: their item is the point.
    const id = q.target?.[0] === "grammar" ? q.target[1] : q.kind === "gap" && !q.target ? q.item : null;
    if (!id || q.kind === "exam") continue;
    const p = points.get(id) || {met: false, level: 0};
    points.set(id, {met: p.met || !!state.seen?.[q.id], level: Math.max(p.level, itemLevel(state, q.id))});
  }
  const all = [...points.values()];
  return {items: all.length, met: all.filter(p => p.met).length, known: all.filter(p => p.level >= KNOWN_LEVEL).length};
}
// Right answers by what was asked, weakest first; only asks with ENOUGH answers at this level.
export function asksStanding(pool = [], state = {}) {
  const by = new Map(), done = new Set();
  for (const q of pool) {
    const ask = ASKS[q.kind], tried = state.tried?.[q.id] || 0;
    if (!ask || !tried || done.has(q.id)) continue;
    done.add(q.id);
    const a = by.get(ask) || {ask, tried: 0, right: 0};
    a.tried += tried; a.right += tried - Math.min(tried, state.missed?.[q.id] || 0); by.set(ask, a);
  }
  return [...by.values()].filter(a => a.tried >= ENOUGH).map(a => ({...a, share: a.right / a.tried})).sort((a, b) => a.share - b.share || b.tried - a.tried);
}
// The last whole paper of the level, boss or not, against its pass line. A paper counts only with every section sat.
export function paperStanding(rank, attempts = [], papers = new Map()) {
  const sat = attempts.filter(a => a.phase === "results").sort((a, b) => (b.completedAt || "").localeCompare(a.completedAt || ""));
  for (const a of sat) {
    const paper = papers.get(a.paper || a.book);
    if (!paper || (paper.level || "N2") !== rank) continue;
    const e = estimate(paper, a);
    if (!e.complete) continue;
    const pass = examOf(paper).pass, under = e.sections.filter(s => s.ok === false);
    return {total: e.total, pass, passed: e.pass, at: a.completedAt || "", boss: !!a.boss, title: paper.title || "", under,
      weakest: [...e.sections].sort((x, y) => x.correct / x.total - y.correct / y.total)[0], sections: e.sections};
  }
  return null;
}
export function standing({rank = "N2", pool = [], kanjiOrder = "", state = {}, attempts = [], papers = new Map()} = {}) {
  const words = levelCoverage(pool, state), kanji = kanjiOrder ? kanjiCoverage(kanjiOrder, state) : null, grammar = grammarStanding(pool, state);
  return {rank, rows: [{name: "Words", items: words.items, met: words.seen, known: words.known}, ...(kanji ? [{name: "Kanji", ...kanji}] : []), {name: "Grammar", ...grammar}].filter(r => r.items),
    asks: asksStanding(pool, state), paper: paperStanding(rank, attempts, papers)};
}
// The paper in one sentence.
export function paperSentence(p, rank) {
  if (!p) return "No full " + rank + " paper yet. One sitting shows where you stand against the pass line.";
  const head = "Last full paper: " + p.total + " of 180. " + rank + " passes at " + p.pass;
  if (p.under.length) return head + (p.total >= p.pass ? ", but " : ", and ") + p.under.map(s => s.ja).join(" and ") + (p.under.length > 1 ? " were" : " was") + " under the section minimum.";
  return head + (p.total >= p.pass ? ": over the line." : ": " + (p.pass - p.total) + " short.") + (p.weakest ? " Weakest: " + p.weakest.ja + "." : "");
}
