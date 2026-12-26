// The logic audit of 26 Dec (v391): what two devices, a skipped boss and a mini-boss used to lose.
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {takeBoss, skipBoss, applyBoss, bossProgress, rememberAnswer, toFix, miniDue, readingDue, freshStart, addStudy} from "../n2-game.js";
import {addLp, leagueOf} from "../n2-league.js";
import {mergeGame} from "../sync.js";
import {estimate, paperLeft} from "../n2-study.js";

const T = Date.parse("2026-12-20T10:00:00Z"), iso = t => new Date(t).toISOString();
const base = {rank: "N2", rankAt: iso(T - 9e6), league: {mode: "auto", focus: "N2", tier: "N2", div: 3, lp: 12500, shield: 0, passed: {}, t: T, u: 2}, answered: 500, total: 60000, updatedAt: iso(T)};
const round = (g, points, t) => ({...g, league: addLp(leagueOf(g, "N2"), points, t).league, updatedAt: iso(t)});

test("a boss's verdict holds against a round another device played before it had synced", () => {
  for (const [total, bar] of [[40, 0], [95, 25000]]) {
    const taken = takeBoss(base, {set: "n2-set-2", now: T + 1000});
    const phone = {...applyBoss(taken, {key: taken.runs.at(-1).at, rank: "N2", total, now: T + 2000}), updatedAt: iso(T + 2000)};
    const laptop = round(base, 500, T + 3000);
    for (const m of [mergeGame(phone, laptop), mergeGame(laptop, phone)]) assert.deepEqual([bossProgress(m).done, bossProgress(m).open], [bar, false]);
    const later = round(phone, 500, T + 4000); // rounds after the boss still count
    assert.equal(bossProgress(mergeGame(later, laptop)).done, bossProgress(later).done);
  }
});

test("a skip or a hold keeps the points played since the boss was taken", () => {
  const st = round(takeBoss(base, {set: "n2-set-2", attemptId: "x", now: T}), 15000, T + 1);
  assert.equal(bossProgress(st).done, 40000);
  assert.equal(bossProgress(skipBoss(st, {attemptId: "x", now: T + 2})).done, 40000);
  assert.equal(bossProgress(applyBoss(st, {key: st.runs.at(-1).at, rank: "N2", total: 95, now: T + 2})).done, 40000);
  assert.equal(bossProgress(applyBoss(st, {key: st.runs.at(-1).at, rank: "N2", total: 40, now: T + 2})).done, 0, "a fail still empties it");
});

test("a mini-boss's misses do not push cards that can come back out of To fix", () => {
  let s = rememberAnswer({rank: "N2", answered: 1}, {q: {id: "or:12", kind: "order", target: null}, outcome: "wrong", now: T});
  for (let i = 0; i < 10; i++) s = rememberAnswer(s, {q: {id: "mx:n2-set-2#" + i, kind: "exam", target: null}, outcome: "wrong", now: T + i + 1});
  assert.deepEqual(toFix({state: s, pool: [{id: "or:12", kind: "order"}]}).map(q => q.id), ["or:12"]);
});

test("a mini-boss or a reading done on one device is done on both", () => {
  const a = {rounds: 10, miniAt: 10, readDay: "2026-12-20", updatedAt: iso(T)}, b = {rounds: 3, miniAt: 0, updatedAt: iso(T + 1)};
  for (const m of [mergeGame(a, b), mergeGame(b, a)]) assert.deepEqual([miniDue(m), readingDue(m, "2026-12-20")], [false, false]);
});

test("Start over on one device keeps a word added on the other", () => {
  const a = {...freshStart({answered: 9}, T + 10), updatedAt: iso(T + 10)}, b = addStudy({answered: 9, updatedAt: iso(T + 20)}, {word: "就任", reading: "しゅうにん", now: T});
  for (const m of [mergeGame(a, b), mergeGame(b, a)]) { assert.deepEqual(Object.keys(m.study), ["就任/しゅうにん"]); assert.equal(m.answered, undefined); assert.equal(m.rank, "N5"); }
});

test("a paper without its listening claims no total in History", () => {
  const paper = {level: "N2", written: true, questions: Array.from({length: 75}, (_, index) => ({index, skill: index < 53 ? 1 : 2, key: 1}))};
  assert.equal(estimate(paper, {phase: "results", answers: Array(75).fill(1)}).complete, false);
  assert.match(readFileSync(new URL("../n2-mock.js", import.meta.url), "utf8"), /e = whole\?\.complete \? whole : null/);
});

test("Home leads back to a full paper left half-way, and says what its clock does", () => {
  const now = T, a = {book: "n5-set-1", paper: "n5-set-1@x", phase: "written", startedAt: iso(T - 6e5), deadline: now + 34 * 6e4}, papers = [{id: "n5-set-1@x", level: "N5"}, {id: "drill@1", level: "N2", drill: {tag: "main"}}];
  assert.deepEqual(paperLeft([a], papers, now), {book: "n5-set-1", name: "Resume N5 paper 01", line: "its clock is running · 34 min left"});
  assert.match(paperLeft([{...a, pausedAt: 1}], papers, now).line, /^paused/); assert.match(paperLeft([{...a, phase: "rest"}], papers, now).line, /break/); assert.match(paperLeft([{...a, deadline: now - 1}], papers, now).line, /time is up/);
  for (const other of [{...a, boss: true}, {...a, phase: "results"}, {...a, phase: "ready"}, {...a, book: "adaptive-1"}, {...a, paper: "drill@1"}, {...a, startedAt: iso(T - 15 * 864e5)}]) assert.equal(paperLeft([other], papers, now), null);
  assert.equal(paperLeft([{...a, paper: "drill@1", startedAt: iso(T)}, a], papers, now).book, "n5-set-1", "a newer drill does not hide it");
});
