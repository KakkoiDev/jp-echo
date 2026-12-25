import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync, readdirSync} from "node:fs";
import {gate, frames, closedBook, closedScore} from "../tools/paper-gate.mjs";
const load = dir => { const at = new URL("../" + dir + "/", import.meta.url); return readdirSync(at).filter(f => /-set-\d+\.json$/.test(f)).map(f => JSON.parse(readFileSync(new URL(f, at), "utf8"))); };
const q = (n, choices, key, extra = {}) => ({skill: "Reading", mondai: 2, context: "文章" + n, prompt: "問い" + n, choices, key, ...extra});
const rules = r => r.problems.map(p => p.rule);

test("choices shared by the questions on one text are caught; two on a notice are allowed", () => {
  const four = ["問題が起きた", "方法を変えた", "結果が出た", "以前の方法"], same = n => q("一", four, n);
  assert.ok(rules(gate({id: "a", questions: [same(1), same(2), same(3)]})).includes("recycled choices"));
  assert.ok(!rules(gate({id: "a", questions: [same(1), same(2)]})).includes("recycled choices"));
});
test("a template shows as one stretch in many texts; the closing of a letter does not", () => {
  const talk = (n, line) => q(n, ["あ", "い", "う", "え"], 1, {context: `男：${n}の話です。\n女：${line}`});
  const set = line => ({id: "a", questions: ["春", "夏", "秋"].map(n => talk(n, line))});
  assert.equal(frames(set("今の段階で結論を出すのは早いと思います。"))[0].texts, 3);
  assert.deepEqual(frames(set("ご参加いただき、ありがとうございます。")), []);
});
test("the shipped sets: the templated N1 papers fail on structure, the others do not", () => {
  const structure = ["recycled choices", "template", "copied sentences", "same questions", "announced answer", "broken text"];
  const failing = dir => { const sets = load(dir); return sets.filter(s => rules(gate(s, sets.filter(o => o !== s))).some(r => structure.includes(r))).map(s => s.id); };
  assert.deepEqual(failing("sets/n1/2026-12-practice-r1").sort(), ["n1-set-10", "n1-set-4", "n1-set-5", "n1-set-6", "n1-set-7", "n1-set-8", "n1-set-9"]);
  for (const dir of ["sets/n5/2026-11-r2", "sets/n4/2026-12-r3", "sets/n3/2026-12-r3"]) assert.deepEqual(failing(dir), []);
});
test("closed book: the texts are left out and the score counts only questions that have one", () => {
  const set = {id: "a", questions: [q("一", ["あ", "い", "う", "え"], 2), {skill: "Vocabulary", context: "", prompt: "語", choices: ["1", "2", "3", "4"], key: 1}]};
  assert.ok(!closedBook(set).includes("文章一"));
  assert.deepEqual(closedScore(set, {1: 2}), {asked: 1, right: [1], missing: [], rate: 1});
  assert.deepEqual(closedScore(set, [{n: 1, answer: 3}]).right, []);
});
