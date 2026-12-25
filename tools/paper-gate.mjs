// The paper gate: finds papers that pass the layout checks but do not test Japanese. It measures what
// validate-level-set.mjs and compare-level-sets.mjs cannot see: text that came out of a template, and
// questions a test-taker can answer from the choices alone.
//
// Usage, from the repo root:
//   node tools/paper-gate.mjs <file or folder> [more …]            exit 1 when a paper fails
//   node tools/paper-gate.mjs --closed-out <paper.json> <out.txt>  the paper without its texts, for a closed-book solver
//   node tools/paper-gate.mjs <paper.json> --closed <answers.json> [--closed-limit 0.6]
//        answers: {"50": 2, …} or [{"n": 50, "answer": 2}, …]
// The closed-book limit is what the real papers score with the same kind of solver (CLOSED_REAL, docs/OFFICIAL-LEVELS.md):
// a new paper may not be easier to guess than the exam itself.
import {readFileSync, readdirSync, statSync, writeFileSync} from "node:fs";
import {pathToFileURL} from "node:url";

export const LIMITS = Object.freeze({
  recycled: 2,      // questions on a shared text whose choices reappear (3+ of 4) in a sibling question
  longest: .4,      // share of 4-choice reading and listening answers that are the single longest choice (chance: .25)
  announced: .4,    // share of 4-choice listening answers spoken word for word in the script; short nouns (N5, N4) are not counted
  frame: 2,         // times one stretch of 12+ characters may recur across different texts of one paper
  sentences: 5,     // sentences of 14+ characters also found in another paper of the level
  stems: 3,         // reading questions with the same wording at the same place as in another paper (good N2 pairs reach 3)
});
// Reading questions of the 2018 official workbook answered right without their texts, two AI solvers, 25 Dec 2026: 82% of 78.
export const CLOSED_REAL = .82;
const size = s => [...String(s)].length, plain = s => String(s || "").replace(/[\s、。，．,.!?！？「」『』（）()・…〜~：:＿★ー―-]/g, "");
const four = q => q.context && q.choices?.length === 4 && (q.skill === "Reading" || q.skill === "Listening");
const lines = text => String(text || "").split(/[。\n]/).map(s => s.replace(/^[男女][１２３]?：/, "").trim()).filter(Boolean);
// Letters, notices and greetings open and close the same way in real life too.
const FORMULA = /^件名|お世話になって|ありがとうござ|よろしくお願い|申し訳|お問い合わせ|の皆様へ|お知らせ/;
const texts = set => [...new Set(set.questions.filter(q => q.skill === "Reading" || q.skill === "Listening").map(q => q.context).filter(Boolean))];
const at = list => list.map(n => "#" + n).join(" ");

// Stretches that recur in different texts of one paper: the fixed wording of a template with the facts taken out.
export function frames(set, length = 12) {
  const homes = new Map();
  texts(set).forEach((text, t) => { for (const line of lines(text).filter(l => !FORMULA.test(l))) { const c = [...line]; for (let i = 0; i + length <= c.length; i++) { const g = c.slice(i, i + length).join(""); if (!homes.has(g)) homes.set(g, new Set()); homes.get(g).add(t); } } });
  const out = [];
  for (const [text, where] of [...homes].sort((a, b) => b[1].size - a[1].size)) if (where.size > LIMITS.frame && !out.some(f => [...f.text].some((_, i, a) => i + 6 <= a.length && text.includes(a.slice(i, i + 6).join(""))))) out.push({text, texts: where.size});
  return out;
}
export function gate(set, others = []) {
  const problems = [], qs = set.questions.map((q, i) => ({...q, n: i + 1})), stat = {};
  const fail = (rule, text) => problems.push({rule, text});
  // Broken text.
  const broken = qs.filter(q => /。。|、、|。、|、。|「」|undefined|\bnull\b/.test([q.context, q.prompt, ...q.choices].join("\n"))).map(q => q.n);
  if (broken.length) fail("broken text", "。。 or an empty slot in " + at(broken));
  // 用法: the answer must use the word asked about, not another word of its family (隔たる asked, 隔たり used).
  for (const q of qs) if (Array.isArray(q.target) && q.prompt === q.target[1] && q.choices.every(c => size(c) >= 12)) {
    const word = q.target[1], verb = /[うくぐすつぬぶむる]$/.test(word) && /[一-龯ぁ-ん]/.test(word), right = q.choices[q.key - 1], stem = word.slice(0, -1);
    if (verb && right.includes(stem) && [...right.matchAll(new RegExp(stem + "(り|い|み|き|し)(が|の|は|を)", "g"))].length) fail("wrong word", `#${q.n} asks ${word}, its answer uses the noun: ${right}`);
  }
  // Choices recycled between questions on one text: they can be sorted by role (problem, measure, result).
  const byText = new Map(); for (const q of qs.filter(four)) byText.set(q.context, [...(byText.get(q.context) || []), q]);
  const recycled = [...byText.values()].flatMap(group => group.filter(q => { const rest = new Set(group.filter(o => o !== q).flatMap(o => o.choices)); return q.choices.filter(c => rest.has(c)).length >= 3; }).map(q => q.n));
  stat.recycled = recycled.length; if (recycled.length > LIMITS.recycled) fail("recycled choices", recycled.length + " questions share their choices with a sibling: " + at(recycled));
  // The answer stands out by length.
  const all = qs.filter(four), long = all.filter(q => { const l = q.choices.map(size), m = Math.max(...l); return l[q.key - 1] === m && l.filter(x => x === m).length === 1; });
  stat.longest = all.length ? long.length / all.length : 0; if (stat.longest > LIMITS.longest) fail("longest choice", `the answer is the longest choice in ${long.length} of ${all.length}`);
  // The answer is spoken as printed. Under 8 characters it is a time, a place or a thing, which has to be said.
  const heard = all.filter(q => q.skill === "Listening" && size(plain(q.choices[q.key - 1])) >= 8), said = heard.filter(q => plain(q.context).includes(plain(q.choices[q.key - 1]).slice(0, -1)));
  stat.announced = heard.length >= 5 ? said.length / heard.length : 0; if (stat.announced > LIMITS.announced) fail("announced answer", `spoken word for word in ${said.length} of ${heard.length} scripts: ${at(said.map(q => q.n))}`);
  const f = frames(set); stat.frame = f[0]?.texts || 0;
  if (f.length) fail("template", f.slice(0, 3).map(x => `「${x.text}」 in ${x.texts} texts`).join(", ") + (f.length > 3 ? ` and ${f.length - 3} more` : ""));
  // Against the other papers of the level.
  const mine = new Set(texts(set).flatMap(lines).filter(s => size(s) >= 14 && !FORMULA.test(s))), theirs = new Set(others.flatMap(o => texts(o).flatMap(lines))), shared = [...mine].filter(s => theirs.has(s));
  stat.sentences = shared.length; if (shared.length > LIMITS.sentences) fail("copied sentences", shared.length + " also in another paper, e.g. " + shared[0]);
  let stems = 0, twin = "";
  for (const o of others) { const same = qs.filter(q => q.skill === "Reading" && plain(o.questions[q.n - 1]?.prompt) === plain(q.prompt)).length; if (same > stems) { stems = same; twin = o.id; } }
  stat.stems = stems; if (stems > LIMITS.stems) fail("same questions", `${stems} reading questions worded and placed as in ${twin}`);
  return {id: set.id, problems, stat};
}
// ---- The closed-book test: the questions without their texts ----
export const closedBook = set => { let group = 0, last = null; return set.questions.map((q, i) => { if (!four(q)) return ""; if (q.context !== last) { group++; last = q.context; } return `[${i + 1}] (text ${group}) ${q.prompt}\n` + q.choices.map((c, j) => `  ${j + 1}. ${c}`).join("\n"); }).filter(Boolean).join("\n"); };
export function closedScore(set, answers) {
  const given = new Map(Array.isArray(answers) ? answers.map(a => [Number(a.n), a.answer]) : Object.entries(answers).map(([n, a]) => [Number(n), a]));
  const asked = set.questions.map((q, i) => ({q, n: i + 1})).filter(({q}) => four(q)), missing = asked.filter(({n}) => !given.has(n)).map(({n}) => n);
  const right = asked.filter(({q, n}) => given.get(n) === q.key).map(({n}) => n);
  return {asked: asked.length, right, missing, rate: asked.length ? right.length / asked.length : 0};
}
const read = p => JSON.parse(readFileSync(p, "utf8"));
const open = p => (statSync(p).isDirectory() ? readdirSync(p).filter(f => /^n[1-5]-(set|mini)-\d+\.json$/.test(f)).sort((a, b) => parseInt(a.split("-")[2]) - parseInt(b.split("-")[2])).map(f => read(p + "/" + f)) : [read(p)]);
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2), take = name => { const i = args.indexOf(name); return i < 0 ? "" : args.splice(i, 2)[1]; };
  if (args[0] === "--closed-out") { writeFileSync(args[2], closedBook(read(args[1]))); process.exit(0); }
  const closed = take("--closed"), limit = Number(take("--closed-limit")) || CLOSED_REAL, sets = args.flatMap(open); let failed = 0;
  if (!sets.length || (closed && sets.length !== 1)) { console.error("usage: node tools/paper-gate.mjs <file or folder> … ; --closed takes exactly one paper"); process.exit(2); }
  for (const set of sets) {
    const {problems, stat} = gate(set, sets.filter(o => o !== set && o.id.slice(0, 2) === set.id.slice(0, 2)));
    if (closed) { const c = closedScore(set, read(closed)); if (c.missing.length) { console.error("no answer for " + at(c.missing)); process.exit(2); }
      const text = `${c.right.length} of ${c.asked} right without the text (${Math.round(c.rate * 100)}%, chance 25%)`; if (limit && c.rate > limit) problems.push({rule: "closed book", text}); else console.log(set.id + " closed book: " + text); }
    if (problems.length) failed++;
    console.log(`${problems.length ? "FAIL" : "ok  "} ${set.id.padEnd(10)} longest ${Math.round(stat.longest * 100)}% · recycled ${stat.recycled} · announced ${Math.round(stat.announced * 100)}% · frame ${stat.frame} · copied ${stat.sentences} · stems ${stat.stems}`);
    for (const p of problems) console.log("       " + p.rule + ": " + p.text);
  }
  console.log(`${sets.length - failed} of ${sets.length} papers pass`); process.exit(failed ? 1 : 0);
}
