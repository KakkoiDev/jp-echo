// The question bank (docs/QUESTION-BANK.md): short texts and talks, each checked on its own before anything is made of them.
//   node tools/question-bank.mjs lint <units.json> …             form, lengths, the lines word for word, the key's place
//   node tools/question-bank.mjs out <units.json> <folder>       what the solvers get: closed.txt (no texts), open.txt,
//                                                                lines.txt, and key.json (never give a solver this one)
//   node tools/question-bank.mjs score <folder> [--limit 0.5]    reads closed-*.json, open.json and lines.json back
//   node tools/question-bank.mjs add <folder> <units.json> … [--limit 0.35]   the units that passed, into n2-bank.json
// The solvers are AI readers or people; nothing here calls a model. Choices are shuffled for them.
import {readFileSync, writeFileSync, existsSync, readdirSync, mkdirSync} from "node:fs";
import {join} from "node:path";
import {pathToFileURL} from "node:url";
import {unitLines, rulesOut} from "../n2-modes.js";

export const LENGTH = Object.freeze({N5: [80, 170], N4: [110, 220], N3: [160, 280], N2: [190, 320], N1: [220, 380]});
// A talk or a conversation (kind "listen"): every line starts with who speaks.
export const HEARD = Object.freeze({N5: [80, 200], N4: [120, 280], N3: [190, 380], N2: [260, 480], N1: [310, 580]});
const SPOKEN = /^[男女][１２３]?：\S/;
const len = s => [...String(s || "")].length, ABSOLUTE = /すべて|全て|必ず|一切|全く|禁止|決して/;
const read = f => JSON.parse(readFileSync(f, "utf8")), unitsOf = d => Array.isArray(d) ? d : d.units;
// Problems of single units ({id, text}) and of the batch (id null).
export function lintUnits(units) {
  const out = [], keys = [0, 0, 0, 0]; let longest = 0;
  for (const u of units) {
    const bad = text => out.push({id: u.id, text});
    if (!Array.isArray(u.choices) || u.choices.length !== 4 || new Set(u.choices).size !== 4) { bad("needs four different choices"); continue; }
    if (!(u.key >= 1 && u.key <= 4)) { bad("key is not 1 to 4"); continue; }
    keys[u.key - 1]++;
    const [min, max] = (u.kind === "listen" ? HEARD : LENGTH)[u.level] || [0, 0], size = len(u.text.replace(/\s/g, ""));
    if (size < min || size > max) bad(`text is ${size} characters, wants ${min} to ${max}`);
    if (u.kind === "listen" && u.text.split("\n").some(l => !SPOKEN.test(l))) bad("a script line without its speaker (男： or 女：)");
    if (!u.keyLine || !u.text.includes(u.keyLine)) bad("keyLine is not in the text word for word");
    const wrong = [1, 2, 3, 4].filter(i => i !== u.key), lines = unitLines(u.text);
    if (Object.keys(u.traps || {}).map(Number).sort().join() !== wrong.join()) { bad("traps must be for choices " + wrong.join(", ")); continue; }
    for (const i of wrong) if (!u.traps[i].why || !lines.some(l => rulesOut(u, i, l))) bad(`choice ${i}: no line of the text, or no why`);
    const sizes = u.choices.map(len);
    if (Math.max(...sizes) > Math.min(...sizes) * 1.25 + 2) bad("choice lengths " + sizes.join(", "));
    if (sizes[u.key - 1] > Math.max(...wrong.map(i => sizes[i - 1]))) longest++;
    if (wrong.some(i => ABSOLUTE.test(u.choices[i - 1])) && !ABSOLUTE.test(u.choices[u.key - 1])) bad("an absolute word only in a wrong choice");
    if (u.text.includes(u.choices[u.key - 1].replace(/。$/, ""))) bad("the right choice is copied from the text");
  }
  if (longest > Math.ceil(units.length * .3)) out.push({id: null, text: `the right choice is the longest in ${longest} of ${units.length}`});
  if (Math.max(...keys) - Math.min(...keys) > Math.ceil(units.length / 4)) out.push({id: null, text: "keys uneven: " + keys.join(", ")});
  return out;
}
export function handouts(units, random = Math.random) {
  const key = {}, closed = [], open = [], lines = [];
  for (const u of units) {
    const order = [1, 2, 3, 4]; for (let i = 3; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    key[u.id] = order.indexOf(u.key) + 1;
    const ask = u.question + "\n" + order.map((c, i) => `${i + 1}. ${u.choices[c - 1]}`).join("\n");
    closed.push(`## ${u.id}\n${ask}`); open.push(`## ${u.id}\n${u.text}\n\n${ask}`);
    lines.push(`## ${u.id}\n${unitLines(u.text).map((l, i) => `[${i + 1}] ${l}`).join("\n")}\n${u.question}\n${u.choices.map((c, i) => `${i + 1}. ${c}${i + 1 === u.key ? "  (RIGHT)" : ""}`).join("\n")}`);
  }
  return {key, closed: closed.join("\n\n"), open: open.join("\n\n"), lines: lines.join("\n\n")};
}
// A unit fails when the reader with the text missed it, or when every solver without the text got it.
export function scoreUnits(key, closed, open) {
  const ids = Object.keys(key), gaps = [...closed, open].flatMap(a => ids.filter(id => !(a[id] >= 1 && a[id] <= 4)));
  return {missing: [...new Set(gaps)], rates: closed.map(a => ids.filter(id => a[id] === key[id]).length / (ids.length || 1)),
    misread: ids.filter(id => open[id] !== key[id]), guessed: closed.length ? ids.filter(id => closed.every(a => a[id] === key[id])) : []};
}
// What to leave out: every unit misread or unanswered, then guessed ones only until each solver is at the limit. A few
// guessed units belong in the bank: with none, the sensible-looking choice is never right, and that is a hint too.
export function leaveOut(key, closed, open, limit = LIMIT) {
  const s = scoreUnits(key, closed, open), out = new Set([...s.missing, ...s.misread]), over = () => { const ids = Object.keys(key).filter(id => !out.has(id)); return closed.some(a => ids.filter(id => a[id] === key[id]).length > limit * ids.length); };
  for (const id of s.guessed) { if (!over()) break; out.add(id); }
  return out;
}
export const LIMIT = .35;

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [cmd, ...args] = process.argv.slice(2), pct = x => Math.round(x * 100) + "%";
  const results = dir => { const files = readdirSync(dir), shut = files.filter(f => /^closed-.*\.json$/.test(f)).map(f => read(join(dir, f)));
    return [read(join(dir, "key.json")), shut, existsSync(join(dir, "open.json")) ? read(join(dir, "open.json")) : {}]; };
  const at = args.indexOf("--limit"), limit = at >= 0 ? Number(args.splice(at, 2)[1]) : 0;
  if (cmd === "lint" && args.length) {
    let failed = 0;
    for (const f of args) { const units = unitsOf(read(f)), bad = lintUnits(units); failed += bad.length; console.log(f + ": " + (bad.length ? "\n" + bad.map(b => `  ${b.id || "batch"}: ${b.text}`).join("\n") : units.length + " units, no problem")); }
    process.exit(failed ? 1 : 0);
  } else if (cmd === "out" && args.length === 2) {
    const h = handouts(unitsOf(read(args[0]))); mkdirSync(args[1], {recursive: true});
    for (const k of ["closed", "open", "lines"]) writeFileSync(join(args[1], k + ".txt"), h[k]);
    writeFileSync(join(args[1], "key.json"), JSON.stringify(h.key)); console.log("written to " + args[1]);
  } else if (cmd === "score" && args[0]) {
    const s = scoreUnits(...results(args[0]));
    if (s.missing.length) { console.error("no answer for " + s.missing.join(", ")); process.exit(2); }
    console.log(`without the text: ${s.rates.map(pct).join(", ")} (chance 25%)\nread wrong with the text: ${s.misread.join(", ") || "none"}\nguessed by every solver: ${s.guessed.join(", ") || "none"}`);
    process.exit(s.misread.length || (limit && s.rates.some(r => r > limit)) ? 1 : 0);
  } else if (cmd === "add" && args.length >= 2) {
    const out = leaveOut(...results(args[0]), limit || LIMIT), url = new URL("../n2-bank.json", import.meta.url), bank = read(url), key = read(join(args[0], "key.json"));
    const lines = existsSync(join(args[0], "lines.json")) ? read(join(args[0], "lines.json")) : {}, all = args.slice(1).flatMap(f => unitsOf(read(f)));
    if (lintUnits(all).some(b => b.id)) { console.error("lint the units first"); process.exit(1); }
    const good = all.filter(u => key[u.id] && !out.has(u.id)).map(u => { const rows = unitLines(u.text), traps = Object.fromEntries(Object.entries(u.traps).map(([n, t]) => {
      const also = (lines[u.id]?.[n] || []).map(i => rows[i - 1]).filter(l => l && !rulesOut(u, n, l)); return [n, also.length ? {...t, also} : t]; })); return {...u, traps}; });
    bank.units = [...bank.units.filter(u => !good.some(g => g.id === u.id)), ...good]; writeFileSync(url, JSON.stringify(bank));
    console.log(`${good.length} of ${all.length} units added`);
  } else { console.error("usage: node tools/question-bank.mjs lint|out|score|add … (docs/QUESTION-BANK.md)"); process.exit(2); }
}
