// Cross-level mechanical difficulty diagnostics calibrated against the owner's
// local official 2012 and 2018 transcriptions. No official text is written or logged.
import {readFileSync} from "node:fs";
import {pathToFileURL} from "node:url";
const chars = text => [...String(text || "").replace(/\s|（[　 ]*）|＿＿|★/g, "")].length;
const mean = a => a.length ? a.reduce((s, x) => s + x, 0) / a.length : null;
const grams = s => { const a = [...String(s || "").replace(/[\s、。「」『』（）・：]/g, "")], g = new Set(); for (let i = 0; i + 3 <= a.length; i++) g.add(a.slice(i, i+3).join("")); return g; };
const overlap = (a, b) => { const g = grams(a), h = grams(b); return g.size ? [...g].filter(x => h.has(x)).length / g.size : 0; };
export function measureLevel(set) {
  const groups = {}, tells = [];
  for (const q of set.questions || []) {
    const group = q.skill + "/" + q.mondai, row = groups[group] ||= {stems: [], contexts: new Set()};
    if (chars(q.prompt)) row.stems.push(chars(q.prompt));
    if (chars(q.context)) row.contexts.add(q.context);
    if (!["Reading", "Listening"].includes(q.skill) || q.choices?.length !== 4 || !Number.isInteger(q.key) || q.key < 1 || q.key > 4 || !q.choices.every(c => /[ぁ-ゖァ-ヺ一-龯]/.test(c))) continue;
    const lens = q.choices.map(chars), k = q.key - 1;
    const sims = q.choices.map(c => overlap(c, q.context));
    tells.push({longest: lens.every((n,i) => i === k || n < lens[k]), rank: lens.filter(n => n > lens[k]).length,
      copy: chars(q.context) > 0 ? sims.every((v,i) => i === k || v < sims[k]) : null});
  }
  const ranks = [0,0,0,0]; for (const t of tells) ranks[t.rank]++;
  const copied = tells.filter(t => t.copy !== null);
  return {groups: Object.fromEntries(Object.entries(groups).map(([k,v]) => [k,{stem:mean(v.stems),context:v.contexts.size ? Math.min(...[...v.contexts].map(chars)) : null}])),
    sample: tells.length, copySample: copied.length, longest: mean(tells.map(t=>Number(t.longest))), rank: tells.length ? Math.max(...ranks)/tells.length : null, copy: mean(copied.map(t=>Number(t.copy)))};
}
export function calibratedProblems(set, references) {
  const level = set.level || /^n([1-5])-/.exec(set.id || "")?.[1] && "N" + /^n([1-5])-/.exec(set.id)[1];
  if (!/^N[1-5]$/.test(level || "")) throw new Error("Unknown level");
  if (references.length !== 2 || ![2012,2018].every(year => references.some(r => r.level === level && r.id === level.toLowerCase() + "-official-" + year && r.questions?.length))) throw new Error("Both same-level official transcriptions (2012, 2018) are required");
  const draft = measureLevel(set), refs = references.map(measureLevel), problems = [];
  for (const kind of Object.keys(draft.groups)) {
    for (const field of ["stem","context"]) {
      const vals = refs.map(r => r.groups[kind]?.[field]);
      if (!vals.every(v => Number.isFinite(v))) continue; // only comparable question kinds
      const floor = Math.min(...vals), actual = draft.groups[kind][field];
      if (!Number.isFinite(actual) || actual < floor) problems.push(kind + " " + field + ": " + (actual?.toFixed(1) ?? "missing") + " < official floor " + floor.toFixed(1));
    }
  }
  for (const [field, n] of [["longest","sample"],["rank","sample"],["copy","copySample"]]) {
    if (draft[n] < 8 || refs.some(r=>r[n]<8)) continue;
    const cap = Math.max(...refs.map(r=>r[field]));
    if (draft[field] > cap) problems.push(field + " key tell: " + Math.round(draft[field]*100) + "% > official cap " + Math.round(cap*100) + "%");
  }
  return problems;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [file, a, b] = process.argv.slice(2);
  if (!file || !a || !b) throw new Error("Usage: node tools/level-hardness.mjs <draft> <private/official/2012/nX.json> <private/official/2018/nX.json>");
  const read = p => JSON.parse(readFileSync(p, "utf8"));
  const problems = calibratedProblems(read(file), [read(a),read(b)]);
  console.log(problems.length ? problems.join("\n") : "Mechanical floors met; blind solve and native review still required.");
  process.exitCode = problems.length ? 1 : 0;
}
