import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {lintUnits, handouts, scoreUnits, leaveOut} from "../tools/question-bank.mjs";
import {gamePool} from "../n2-game.js";
const read = f => JSON.parse(fs.readFileSync(new URL(f, import.meta.url), "utf8"));

test("the bank passes its own lint, and the lint sees each fault", () => {
  const {units} = read("../n2-bank.json");
  assert.deepEqual(lintUnits(units).filter(b => b.id), []);
  const u = units[0], faults = x => lintUnits([{...u, ...x}]).filter(b => b.id).map(b => b.text).join("; ");
  assert.match(faults({keyLine: "ない"}), /keyLine/); assert.match(faults({choices: [...u.choices.slice(0, 3), u.choices[0]]}), /four different/);
  assert.match(faults({traps: {}}), /traps/); assert.match(faults({text: "短い。"}), /characters/);
});

test("solvers never see the key; a unit misread with the text, or guessed by all without it, is named", () => {
  const {units} = read("../n2-bank.json"), h = handouts(units.slice(0, 3)), ids = Object.keys(h.key);
  assert.ok(!h.closed.includes(units[0].text) && h.open.includes(units[0].text));
  const wrong = n => n % 4 + 1, k = h.key, s = scoreUnits(k, [{[ids[0]]: k[ids[0]], [ids[1]]: k[ids[1]], [ids[2]]: wrong(k[ids[2]])}, {[ids[0]]: k[ids[0]], [ids[1]]: wrong(k[ids[1]]), [ids[2]]: wrong(k[ids[2]])}], {...k, [ids[2]]: wrong(k[ids[2]])});
  assert.deepEqual(s.guessed, [ids[0]]); assert.deepEqual(s.misread, [ids[2]]); assert.deepEqual(s.missing, []);
  assert.deepEqual(scoreUnits(k, [{}], k).missing, ids, "an unanswered unit is never counted as passed");
  const four = Object.fromEntries(["a", "b", "c", "d"].map(id => [id, 1])), solver = {a: 1, b: 1, c: 2, d: 2};
  assert.deepEqual([...leaveOut(four, [solver, solver], four, .35)], ["a"], "guessed units go only until the rate is at the limit");
  assert.deepEqual([...leaveOut(four, [solver, solver], {...four, d: 3}, 1)], ["d"], "a unit misread with its text always goes");
});

test("cards (v386): every N5 word is met in a sentence, no reading trap starts with a voiced sound it lacks, N1 meanings are short", () => {
  const v = read("../levels/manifest.json").version, review = read("../level-review.json"), sentences = read("../n5-sentences.json").words;
  const pool = l => gamePool({inventory: read(`../levels/${v}/${l.toLowerCase()}.json`), level: l, review, sentences: l === "N5" ? sentences : null});
  const n5 = pool("N5"), meaning = n5.filter(q => q.kind === "meaning");
  assert.ok(meaning.every(q => q.solution.ja && q.solution.en)); assert.ok(meaning.filter(q => q.sentence).length >= meaning.length - 2);
  for (const q of meaning) if (q.sentence) assert.equal(q.sentence.split(q.needle).length, 2, q.prompt + ": written once");
  const hitori = n5.find(q => q.kind === "reading" && q.answer === "ひとり"); assert.ok(hitori && !hitori.wrong.includes("びとり"));
  const long = pool("N1").filter(q => q.kind === "meaning" && q.answer.length > 40);
  assert.ok(long.length < 25, long.length + " long N1 meanings");
  assert.ok(fs.readFileSync(new URL("../sw.js", import.meta.url), "utf8").includes('"./n5-sentences.json"'));
});
