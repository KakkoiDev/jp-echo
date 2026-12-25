// Builds a level's paper out of checked bank units (docs/QUESTION-BANK.md).
//   node tools/bank-paper.mjs <units.json> <base-paper.json> <out folder> [--theme "…"]
// units.json: {id: "n1-set-1", units: [{id, type, theme, context, questions: [{prompt, choices, key, cue, why, tags, traps}]}]}
// The units give every question asked on a text or a talk. The base paper gives the rest: vocabulary, grammar and the
// quick replies, which are asked without a text. The result is a level set (validate-level-set.mjs, paper-gate.mjs),
// brought in with build-level-sets.mjs. Nothing here writes Japanese.
import {readFileSync, writeFileSync, mkdirSync} from "node:fs";
import {join} from "node:path";
import {pathToFileURL} from "node:url";
import {SET_LEVELS, groupsOf, setLevel} from "../jlpt-sets.js";

export const UNIT_OF = Object.freeze({"Reading 内容理解（短文）": "short", "Reading 内容理解（中文）": "mid", "Reading 内容理解（長文）": "long", "Reading 統合理解": "compare", "Reading 主張理解（長文）": "opinion",
  "Reading 情報検索": "info", "Listening 課題理解": "task", "Listening ポイント理解": "point", "Listening 概要理解": "gist", "Listening 統合理解": "joint"});
export function assemble({id, theme, units, base}) {
  const level = setLevel(id), problems = [], questions = [], used = new Set(), mine = (base?.questions || []);
  if (!SET_LEVELS[level]) return {set: null, problems: ["unknown level of " + id]};
  for (const row of SET_LEVELS[level].blueprint) {
    const type = UNIT_OF[row.skill + " " + row.kind];
    if (!type) {
      const kept = mine.filter(q => q.skill === row.skill && q.mondai === row.mondai);
      if (kept.length !== row.count) problems.push(`the base paper has ${kept.length} of ${row.count} for ${row.skill} 問題${row.mondai}`);
      questions.push(...kept); continue;
    }
    for (const size of groupsOf(row)) {
      const unit = units.find(u => !used.has(u.id) && u.type === type && u.questions.length === size);
      if (!unit) { problems.push(`no ${type} unit with ${size} question${size > 1 ? "s" : ""} left for ${row.skill} 問題${row.mondai}`); continue; }
      used.add(unit.id);
      for (const q of unit.questions) questions.push({skill: row.skill, mondai: row.mondai, context: unit.context, prompt: q.prompt, choices: q.choices, key: q.key, why: q.why, cue: Array.isArray(q.cue) && q.cue.length === 1 ? q.cue[0] : q.cue, tags: q.tags});
    }
  }
  return {set: {id, level, theme, questions, reviewStatus: "ai-checked"}, problems};
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2), at = args.indexOf("--theme"), theme = at < 0 ? "" : args.splice(at, 2)[1], [from, baseFile, out] = args;
  if (!out) { console.error('usage: node tools/bank-paper.mjs <units.json> <base-paper.json> <out folder> [--theme "…"]'); process.exit(1); }
  const read = f => JSON.parse(readFileSync(f, "utf8")), doc = read(from), base = read(baseFile), {set, problems} = assemble({id: doc.id, theme: theme || doc.theme || base.theme, units: doc.units, base});
  if (problems.length) { console.error("nothing written:\n" + problems.join("\n")); process.exit(1); }
  mkdirSync(out, {recursive: true}); writeFileSync(join(out, set.id + ".json"), JSON.stringify(set) + "\n"); console.log(set.id, set.questions.length, "questions");
}
