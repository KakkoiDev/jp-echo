// Sets 21 on (6 Dec): a paper carries each reading and listening question's comprehension `tags` and deciding line
// (`cue`) on the question itself, written by its writer and checked by its blind solves, not by a separate reviewer.
// This adds them to n2-sets/tags.json and n2-sets/cues.json, leaving sets 2–20's entries as they are.
// Usage: node tools/n2-merge-paper-extras.mjs n2-set-21 [n2-set-22 …]
import {readFileSync, writeFileSync} from "node:fs";
import {TAGS} from "../n2-comprehension.js";
const repo = new URL("../", import.meta.url), read = p => JSON.parse(readFileSync(new URL(p, repo), "utf8"));
const known = new Set(TAGS.map(t => t.id)), tagFile = read("n2-sets/tags.json"), cueFile = read("n2-sets/cues.json"), problems = [];
// A writer may give several deciding lines: the first that fits (4–80 characters) is the cue. A 問題4 opener with none
// takes its own words, as sets 2–20 do (the spoken line without its speaker, cut at its first sentence end).
const fits = c => typeof c === "string" && c.length >= 4 && c.length <= 80;
function cueOf(q) {
  const given = [q.cue].flat().filter(c => fits(c) && q.context.includes(c));
  if (given.length) return given[0];
  if (q.mondai === 4) { const line = q.context.split("\n")[0].replace(/^[^：]{1,6}：/, ""), first = line.split(/(?<=[。？])/)[0].replace(/[。？]$/, ""); return fits(first) ? first : line.slice(0, 80); }
  return q.cue;
}
for (const id of process.argv.slice(2)) {
  read("n2-sets/" + id + ".json").questions.forEach((q, i) => {
    const at = id + "#" + i;
    if (q.skill !== "Reading" && q.skill !== "Listening") return;
    const t = q.tags, c = cueOf(q);
    if (!Array.isArray(t) || !t.length || t.length > 2 || !t.every(x => known.has(x)) || new Set(t).size !== t.length) problems.push(at + " tags " + JSON.stringify(t));
    if (!fits(c) || !q.context.includes(c)) problems.push(at + " cue " + JSON.stringify(c));
    tagFile.tags[at] = t; cueFile.cues[at] = c;
  });
}
if (problems.length) { console.error(problems.length + " problems\n" + problems.slice(0, 30).join("\n")); process.exit(1); }
writeFileSync(new URL("n2-sets/tags.json", repo), JSON.stringify(tagFile) + "\n");
writeFileSync(new URL("n2-sets/cues.json", repo), JSON.stringify(cueFile) + "\n");
console.log(Object.keys(tagFile.tags).length + " tags, " + Object.keys(cueFile.cues).length + " cues");
