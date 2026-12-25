// The gap cards of the grammar points of N5, N4, N3 and N1 (examples/<edition>/n5.json …; jlpt-levels.js grammarPoints).
//   node tools/grammar-cards.mjs check                               every shipped file against its level's points
//   node tools/grammar-cards.mjs build <N5|N4|N3|N1> <batch.json> …  {id: [[gap, answer, English, [[wrong, why] ×3]] ×2]}
// An edition never changes: other sentences mean another GRAMMAR_CARDS_EDITION.
import {readFileSync, writeFileSync, mkdirSync, existsSync} from "node:fs";
import {pathToFileURL} from "node:url";
import {FETCHED_LEVELS, GRAMMAR_CARDS_EDITION, levelFile} from "../jlpt-levels.js";
const root = new URL("../", import.meta.url), read = p => JSON.parse(readFileSync(new URL(p, root), "utf8"));
const JP = /[ぁ-んァ-ヶ一-龯]/, GAP = "（　）";
export const CARD = Object.freeze({per: 2, min: 8, max: 44, why: 110});
// The JLPT never tests Kansai dialect: those points of the N1 list stay to look up and get no card.
export const notAsked = id => /-kansai$/.test(id);

// Faults of a level's cards: a point without two, a sentence without its one gap, an answer among the wrong ones or
// inside one, a repeat, English with no English in it.
export function cardProblems(grammar, points) {
  const out = [], seen = new Map(), ids = new Set(grammar.map(g => g[0]));
  for (const id of Object.keys(points)) if (!ids.has(id)) out.push(id + ": not a point of this level");
  for (const [id] of grammar) {
    if (notAsked(id)) { if (points[id]) out.push(id + ": dialect, not asked"); continue; }
    const cards = points[id];
    if (!Array.isArray(cards) || !cards.length || cards.length > CARD.per) { out.push(id + ": needs one or two cards"); continue; }
    cards.forEach(([gap, answer, en, wrong] = [], i) => {
      const at = id + " " + (i + 1) + ": ", full = String(gap).replace(GAP, answer), n = [...full].length;
      if (String(gap).split(GAP).length !== 2) out.push(at + "one （　） needed");
      if (n < CARD.min || n > CARD.max) out.push(at + n + " characters");
      if (/[ \u3000]/.test(String(gap).replace(GAP, ""))) out.push(at + "a space");
      if (!answer || !JP.test(answer)) out.push(at + "no answer");
      if (!/[a-z]/i.test(en || "") || JP.test(en)) out.push(at + "English");
      const w = (wrong || []).map(x => x?.[0]);
      if (w.length !== 3 || new Set([answer, ...w]).size !== 4) out.push(at + "three different wrong choices needed");
      else if (w.some(x => x.includes(answer) || answer.includes(x))) out.push(at + "a choice inside another: " + answer + " / " + w.join(" / "));
      if ((wrong || []).some(x => !x?.[1] || x[1].length > CARD.why)) out.push(at + "a reason is missing or too long");
      if (seen.has(full)) out.push(at + "same sentence as " + seen.get(full)); seen.set(full, id);
    });
  }
  return out;
}
export const grammarOf = level => read("levels/" + read("levels/manifest.json").version + "/" + levelFile(level)).grammar;
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [cmd, level, ...files] = process.argv.slice(2);
  if (cmd === "build" && FETCHED_LEVELS.includes(level) && files.length) {
    const given = Object.assign({}, ...files.map(f => JSON.parse(readFileSync(f, "utf8")))), grammar = grammarOf(level), bad = cardProblems(grammar, given);
    if (bad.length) { console.error("nothing written: " + bad.length + "\n" + bad.join("\n")); process.exit(1); }
    const to = new URL("examples/" + GRAMMAR_CARDS_EDITION + "/" + levelFile(level), root), text = JSON.stringify({edition: GRAMMAR_CARDS_EDITION, level, points: Object.fromEntries(grammar.filter(([id]) => !notAsked(id)).map(([id]) => [id, given[id]]))}) + "\n";
    if (existsSync(to) && readFileSync(to, "utf8") !== text) { console.error(GRAMMAR_CARDS_EDITION + " already has other cards for " + level); process.exit(1); }
    mkdirSync(new URL("./", to), {recursive: true}); writeFileSync(to, text); console.log(level + ": " + grammar.filter(([id]) => !notAsked(id)).length + " points");
  } else if (cmd === "check") {
    let n = 0;
    for (const l of FETCHED_LEVELS) { const bad = cardProblems(grammarOf(l), read("examples/" + GRAMMAR_CARDS_EDITION + "/" + levelFile(l)).points); n += bad.length; console.log(l + ": " + (bad.length ? bad.join("\n  ") : "ok")); }
    process.exit(n ? 1 : 0);
  } else { console.error("usage: node tools/grammar-cards.mjs check | build <level> <batch.json> …"); process.exit(1); }
}
