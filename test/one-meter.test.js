// The UX review of the card-collection design (owner, 6 Dec: "do all recommendations", v371): one meter to the boss
// (LP), one visible pile of misses to fix, what you know by kanji, a day goal in rounds, and a failed boss that leaves
// something behind.
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {bossProgress, takeBoss, skipBoss, toFix, fixWord, kanjiFamilies, today, DAILY_ROUNDS, rememberRound, verdictLine} from "../n2-game.js";
import {leagueHint} from "../n2-league.js";

const src = p => readFileSync(new URL(p, import.meta.url), "utf8");
const league = (div, lp) => ({tier: "N2", focus: "N2", mode: "auto", div, lp, shield: 0, passed: {}, t: 1, u: 2});

test("one meter: the boss opens on the bar alone, and Home and the round end show only that bar", () => {
  assert.equal(bossProgress({rank: "N2", answered: 99999, league: league(0, 1000)}).open, false, "questions open nothing");
  assert.equal(bossProgress({rank: "N2", league: league(3, 12500)}).open, true);
  const taken = takeBoss({rank: "N2", league: league(3, 12500), answered: 10}, {set: "n2-set-6", attemptId: "a", now: 1});
  assert.equal(bossProgress(taken).open, false, "never open again before the verdict");
  assert.equal(bossProgress(skipBoss(taken, {attemptId: "a", now: 2})).left, 25000, "a skip leaves half the bar");
  assert.match(leagueHint(league(0, 0)), /at 50,000 the level's boss opens/, "Settings says what the code does");
  const js = src("../n2-mock.js"), html = src("../n2-mock.html");
  assert.ok(!/BOSS_EVERY|1,000 to the boss/.test(js), "no second meter");
  assert.ok(!html.includes('id="game-league-fill"') && !html.includes('id="game-boss-strip"'), "the league card and the round end lost their second bar");
  assert.ok(js.includes('$("game-run-of").textContent = stretch ? "of " + pts(b.of) : "of " + pts(b.of) + " points to the boss";'));
});

test("to fix: one pile of every miss waiting, one card an item, round misses first; Home shows its count", () => {
  const pool = [{id: "m:a", kind: "meaning", target: ["word", "雨", "あめ"], solution: {word: "雨", reading: "あめ"}, answer: "rain"},
    {id: "r:a", kind: "reading", target: ["word", "雨", "あめ"], solution: {word: "雨", reading: "あめ"}},
    {id: "g:x", kind: "grammar", target: ["grammar", "〜ざるを得ない"], prompt: "〜ざるを得ない", answer: "cannot help but"},
    {id: "kj:変", kind: "kanji", item: "kj:変", prompt: "変", answer: "change"}];
  const pile = toFix({state: {comeback: ["m:a", "kj:変"], miniBack: ["r:a", "g:x"], sprintBack: ["gone"]}, pool, boss: [{...pool[2], boss: "k"}]});
  assert.deepEqual(pile.map(q => q.id), ["kj:変", "m:a", "g:x"], "雨 once, the pattern once, unknown ids dropped");
  assert.deepEqual(pile.map(fixWord), ["変", "雨", "cannot help but"]);
  const js = src("../n2-mock.js");
  assert.ok(js.includes('$("game-fix").hidden = !pile.length; $("game-homerows").hidden = open || rest;'));
  assert.ok(!/from (your|the) (last )?boss/i.test(js), "where a card comes from is still never said");
});

test("what you know: the rank's kanji met, in order, each with its words and their rungs", () => {
  const card = (id, kind, word, kanji) => ({id, kind, item: word, solution: {word}, kanji, prompt: word});
  const pool = [card("m:変化", "meaning", "変化", ["変へん", "化か"]), card("r:変化", "reading", "変化", ["変へん", "化か"]), card("m:変更", "meaning", "変更", ["変へん", "更こう"])];
  const state = {seen: {"m:変化": 1, "r:変化": 2}, step: {"変化": 2}, kj: {"変へん": [2, 2, 0, 0, 2], "化か": [1, 1, 0, 0, 2]}};
  const fam = kanjiFamilies({order: "化変更", pool, state});
  assert.deepEqual(fam.map(f => f.kanji), ["化", "変"], "met only, in the level's order");
  assert.deepEqual(fam[1].words, [{word: "変化", reading: "", step: 2, of: 2, known: false}], "words never shown are left out; the rungs are the ones this pool can ask");
  assert.ok(src("../n2-mock.html").includes('id="game-album-open"'));
});

test("the day's goal is rounds, and a failed boss says what it left behind", () => {
  let st = {};
  for (let i = 0; i < 3; i++) st = rememberRound(st, {score: 100, questions: [], now: Date.parse("2026-12-06T10:00:00")});
  assert.deepEqual([today(st, new Date("2026-12-06T12:00:00")).rounds, today(st, new Date("2026-12-06T12:00:00")).left], [3, DAILY_ROUNDS - 3]);
  assert.equal(verdictLine({rank: "N2", total: 70, verdict: "fail"}), "Last boss 70 of 180, under the N2 line (90): the bar starts again");
  const js = src("../n2-mock.js");
  assert.ok(js.includes('closedVerdict?.verdict === "fail" ? "Run " + all.length + " closed: "'), "the rest screen does not say \"the boss is down\" after a fail");
  assert.ok(js.includes('" of its misses are in your rounds"'));
});
