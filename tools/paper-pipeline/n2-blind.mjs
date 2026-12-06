// n2-blind.mjs <n> (run from the repo root): the keyless copy of .papers/n2/n2-set-<n>.json for a blind solver, with each 問題's section and instruction.
import {readFileSync, writeFileSync} from "node:fs";
import {blueprintFor} from "../../n2-forms.js";
const n = process.argv[2], set = JSON.parse(readFileSync(`.papers/n2/n2-set-${n}.json`, "utf8"));
writeFileSync(`.papers/n2/blind/n2-set-${n}.json`, JSON.stringify(set.questions.map((q, i) => ({n: i + 1, section: (q.skill === "Listening" ? "聴解 " : "") + "問題" + q.mondai + " " + blueprintFor(q).kind, instruction: blueprintFor(q).instruction, context: q.context, prompt: q.prompt, choices: q.choices})), null, 1));
console.log("blind", n);
