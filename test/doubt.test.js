// The player's results point at bad questions (n2-doubt.js, 25 Dec).
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {DOUBT, accuracyOf, doubtAfter, addDoubt, doubted, doubtCount, paperDoubts, doubtNote, doubtReportId} from "../n2-doubt.js";
import {rememberAnswer} from "../n2-game.js";
import {createReport, mergeReports} from "../reports.js";
import {mergeGame} from "../sync.js";
const src = f => fs.readFileSync(new URL(f, import.meta.url), "utf8");
const q = {id: "m:雨", kind: "meaning", choices: ["rain", "snow", "wind", "cloud"], key: 0};
const good = {days: {"2026-12-01": {answered: 200, right: 150}}};
const play = (state, picks) => picks.reduce((r, p, i) => { const outcome = p === "rain" ? "right" : p === "" ? "dontknow" : "wrong", s = rememberAnswer(r.state, {q, outcome, now: 1000 + i}); return doubtAfter(s, q, {outcome, picked: p, now: 1000 + i}); }, {state, why: ""});

test("the same wrong choice three times running raises a doubt, once", () => {
  assert.equal(play(good, ["snow", "snow"]).why, "");
  const r = play(good, ["snow", "snow", "snow"]);
  assert.equal(r.why, "same"); assert.equal(r.n, 3); assert.ok(doubted(r.state, q.id)); assert.equal(doubtCount(r.state), 1);
  assert.equal(play(r.state, ["snow", "snow", "snow"]).why, "", "already reported");
  assert.equal(play(good, ["snow", "snow", "rain", "snow", "snow"]).why, "", "a right answer starts the count again");
});
test("never right is a doubt only from a player who gets most cards right, and only on picks", () => {
  const five = ["snow", "wind", "cloud", "snow", "wind"];
  assert.equal(play(good, five).why, "never");
  assert.equal(play({}, five).why, "", "too few answers to know the player");
  assert.equal(play({days: {d: {answered: 500, right: 100}}}, five).why, "", "a player who misses most cards says nothing about one");
  assert.equal(play(good, ["", "", "", "", "", ""]).why, "", "I don't know is not a wrong pick");
  assert.equal(play(good, ["rain", ...five]).why, "", "right once before");
  assert.equal(accuracyOf({days: {d: {answered: DOUBT.answers - 1, right: 9}}}), null);
});
test("a paper: the same sure mistake twice, and passages answered before they could be read", () => {
  const text = "あ".repeat(600), questions = [{skill: "Vocabulary", key: 1, choices: ["a", "b", "c", "d"]}, {skill: "Reading", context: text, key: 2, choices: ["a", "b", "c", "d"]}, {skill: "Reading", context: text, key: 3, choices: ["a", "b", "c", "d"]}];
  const at = extra => ({answers: [2, 2, 3], guesses: [], time: [5000, 9000, 9000], ...extra});
  const fast = paperDoubts({book: "n1-set-1", questions, attempt: at()});
  assert.deepEqual(fast.map(d => [d.id, d.why, d.questions]), [["n1-set-1#1", "unread", 2]]);
  assert.deepEqual(paperDoubts({book: "x", questions, attempt: at({time: [0, 20000, 9000]})}), [], "long enough to skim");
  assert.deepEqual(paperDoubts({book: "x", questions, attempt: at({guesses: [false, true]})}), [], "a guess that came off");
  const again = paperDoubts({book: "x", questions, attempt: at(), earlier: [at()]});
  assert.deepEqual(again.map(d => [d.id, d.why, d.picked]), [["x#0", "resat", "b"]], "a second sitting knows the texts, so speed says nothing");
  assert.deepEqual(paperDoubts({book: "x", questions, attempt: at(), earlier: [at({answers: [3, 2, 3]})]}), []);
});
test("one report a question and reason on every device; the later record wins a sync", () => {
  const d = {id: "m:雨", why: "same", picked: "snow", n: 3}, make = () => createReport({id: doubtReportId(d), kind: "card", reasons: ["answer"], note: doubtNote(d)});
  assert.equal(mergeReports([make()], [make()]).length, 1);
  assert.match(make().note, /snow.*3 times/); assert.match(createReport({}).id, /./);
  const a = addDoubt({updatedAt: "2026-12-25T01:00:00Z", answered: 1, qc: {x: {w: "a", n: 1, x: 1, t: 5}}}, "x", "same", 5), b = {updatedAt: "2026-12-25T02:00:00Z", answered: 1, qc: {x: {w: "", n: 0, x: 0, t: 9}}};
  const m = mergeGame(a, b); assert.ok(m.doubt.x); assert.equal(m.qc.x.t, 9);
});
test("the screen files it, the card rests, and an official paper is never written into a report", () => {
  const page = src("../n2-mock.js");
  assert.match(page, /if \(doubt\.why\) \{ state = flagCard\(state, q\.id\); fileDoubt\(/);
  assert.match(page, /if \(!native \|\| adaptive \|\| archivedView \|\| paper\.official \|\| isOfficial\(paper\.book\)\) return;/);
  assert.ok(src("../n2-mock.html").includes('id="game-doubts"')); assert.ok(src("../sw.js").includes('"./n2-doubt.js"'));
});
