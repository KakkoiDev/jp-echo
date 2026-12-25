// The example sentences of a level's words (examples/<edition>/n4.json, n3.json, n1.json; jlpt-levels.js).
//   node tools/level-examples.mjs check                                 every shipped file against its level's words
//   node tools/level-examples.mjs build <N4|N3|N1> <batch.json> …       {"word/reading": [Japanese, English]} files → the edition
// An edition never changes: other sentences mean another EXAMPLES_EDITION.
import {readFileSync, writeFileSync, mkdirSync, existsSync} from "node:fs";
import {pathToFileURL} from "node:url";
import {heardGap, gamePool} from "../n2-game.js";
import {EXAMPLES_EDITION, EXAMPLE_LEVELS, levelFile} from "../jlpt-levels.js";
const root = new URL("../", import.meta.url), read = p => JSON.parse(readFileSync(new URL(p, root), "utf8"));
export const LENGTH = Object.freeze({N5: [5, 26], N4: [8, 30], N3: [10, 38], N1: [12, 48]});

// Faults of a level's sentences: a word without one, the word absent or written twice, a length, an ending, Japanese in
// the English, one sentence for two words. `asked` (askedOf) is what the level's meaning cards ask: a word no card asks
// may go without.
export function exampleProblems(level, inventory, words, asked = null) {
  const out = [], seen = new Map(), [min, max] = LENGTH[level], known = new Set();
  for (const [text, reading] of inventory.words) {
    const key = text + "/" + reading, row = words[key]; known.add(key);
    if (!Array.isArray(row) || row.length !== 2 || !row[0] || !row[1]) { if (row || !asked || asked.has(key)) out.push(key + ": no sentence"); continue; }
    const [ja, en] = row, needle = heardGap(ja, text), n = [...ja].length;
    if (!needle || ja.split(needle).length !== 2) out.push(key + ": the word must be written once in 「" + ja + "」");
    if (n < min || n > max) out.push(key + ": " + n + " characters, wants " + min + " to " + max);
    if (!/[。？！]$/.test(ja)) out.push(key + ": ends without 。");
    if (/[ぁ-んァ-ン一-龯]/.test(en)) out.push(key + ": Japanese in the English");
    if (/[【】（）()<>]/.test(ja)) out.push(key + ": brackets");
    if (seen.has(ja)) out.push(key + ": the sentence of " + seen.get(ja));
    seen.set(ja, key);
  }
  for (const key of Object.keys(words)) if (!known.has(key)) out.push(key + ": not a word of " + level);
  return out;
}
export const askedOf = (level, inventory, review) => new Set(gamePool({inventory, level, review}).filter(q => q.kind === "meaning" && q.dimension === "meaning").map(q => q.solution.word + "/" + q.solution.reading));
const inventoryOf = level => read("levels/" + read("levels/manifest.json").version + "/" + levelFile(level));
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [cmd = "check", level, ...files] = process.argv.slice(2);
  if (cmd === "build") {
    const words = Object.assign({}, ...files.map(f => JSON.parse(readFileSync(f, "utf8")))), inv = inventoryOf(level), bad = exampleProblems(level, inv, words, askedOf(level, inv, read("level-review.json")));
    if (bad.length) { console.error(bad.length + " problems, nothing written\n" + bad.slice(0, 30).join("\n")); process.exit(1); }
    const sorted = Object.fromEntries(inv.words.map(w => w[0] + "/" + w[1]).filter(k => words[k]).map(k => [k, words[k]])), to = new URL("examples/" + EXAMPLES_EDITION + "/" + levelFile(level), root);
    const text = JSON.stringify({level, edition: EXAMPLES_EDITION, source: "Written for Echo with AI, checked by script; not read by a native speaker.", words: sorted}) + "\n";
    if (existsSync(to) && readFileSync(to, "utf8") !== text) { console.error("the edition " + EXAMPLES_EDITION + " already holds other sentences for " + level); process.exit(1); }
    mkdirSync(new URL("./", to), {recursive: true}); writeFileSync(to, text); console.log(level, Object.keys(sorted).length, "sentences");
  } else {
    let n = 0;
    for (const l of EXAMPLE_LEVELS) { const inv = inventoryOf(l), bad = exampleProblems(l, inv, read("examples/" + EXAMPLES_EDITION + "/" + levelFile(l)).words, askedOf(l, inv, read("level-review.json"))); n += bad.length; console.log(l, bad.length ? bad.length + " problems\n" + bad.slice(0, 20).join("\n") : "ok"); }
    process.exit(n ? 1 : 0);
  }
}
