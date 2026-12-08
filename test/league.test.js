// The league (owner, 6 Dec: "a gamification of the progression from N5 to N1 … go up a league, like League of
// Legends … an auto mode … and a mode where we focus on just one").
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {leagueOf, leagueLevel, leagueName, leagueLine, leagueNext, addLp, leagueBoss, setLeagueMode, LEAGUE, leagueProgress, bossOpen, leagueSpend} from "../n2-league.js";
import {mergeGame} from "../sync.js";
import {LEAGUE_SPAN} from "../n2-league.js";
import {freshStart, sinceFresh, rankOf} from "../n2-game.js";

const src = p => readFileSync(new URL(p, import.meta.url), "utf8");
const at = (tier, div = 0, lp = 0, extra = {}) => ({...leagueOf({}, tier), div, lp, ...extra});

const D = LEAGUE.lp;
test("one point system (owner, 8 Dec): a division is a quarter of the bar, the bar 50,000 of the round's own points", () => {
  assert.equal(D, 12500); assert.equal(LEAGUE_SPAN, 50000);
  // A league saved in LP (100 a division) reads as points.
  const old = leagueOf({league: {tier: "N3", div: 2, lp: 40, shield: 0, mode: "auto", passed: {}}});
  assert.deepEqual([old.div, old.lp, leagueProgress(old), old.u], [2, 5000, 30000, LEAGUE.unit]);
  assert.equal(leagueOf({league: {...old}}).lp, 5000, "a league saved in points is not scaled again");
});

test("a quarter of the bar climbs a division, under its floor drops one; at the bottom three rounds below zero, then the level drops", () => {
  let r = addLp(at("N3", 0, D - 500), 1700, 1);
  assert.deepEqual([r.league.div, r.league.lp, r.event], [1, 1200, "division-up"]);
  r = addLp(at("N3", 1, 500), -900, 1); assert.deepEqual([r.league.div, r.league.lp, r.event], [0, LEAGUE.dropTo, "division-down"]);
  r = addLp(at("N3", 3, D - 100), 2500, 1); assert.deepEqual([r.league.div, r.league.lp, r.event], [3, D, "top"], "the boss is the way up");
  let l = at("N3");
  for (let n = 1; n <= 3; n++) { r = addLp(l, -300, 1); l = r.league; assert.equal(r.event, "shield"); assert.equal(l.shield, n); }
  r = addLp(l, -300, 1); assert.deepEqual([r.league.tier, r.league.div, r.league.lp, r.event], ["N4", 3, LEAGUE.landing, "demoted"]);
  assert.equal(addLp(at("N3", 0, 0, {shield: 2}), 400, 1).league.shield, 0, "a won round resets the protection");
  assert.equal(addLp(at("N5"), -400, 1).league.lp, 0, "nothing under N5");
  assert.equal(addLp(at("N2", 0, 0, {mode: "focus", focus: "N2"}), -400, 1).league.tier, "N2", "focus never drops the level");
});

test("the boss: a pass promotes in auto (onto a level with papers), marks the level passed in focus", () => {
  let r = leagueBoss(at("N3", 1, 40), "up", {now: 5});
  assert.deepEqual([r.league.tier, r.league.div, r.league.lp, r.event], ["N2", 0, 0, "promoted"]); assert.ok(r.league.passed.N3);
  assert.equal(leagueBoss(at("N3"), "skip", {now: 5}).league.lp, LEAGUE.boss.skip);
  r = leagueBoss(at("N2"), "up", {open: ["N3", "N2"], now: 5}); assert.deepEqual([r.league.tier, r.event], ["N2", "passed"], "no N1 papers: stays");
  r = leagueBoss(setLeagueMode(at("N3"), "focus", "N1", 1), "up", {now: 5}); assert.deepEqual([leagueLevel(r.league), r.event], ["N1", "passed"]);
  // v371: the boss opens at the top of the bar and sitting it spends the bar: a hold or a pass in focus leaves half, a
  // fail the whole of it.
  const sat = (verdict, l = at("N3", 3, D)) => { const x = leagueBoss(l, verdict, {now: 5}); return [leagueProgress(x.league), x.event]; };
  assert.deepEqual(sat("fail"), [0, "fail"]); assert.deepEqual(sat("hold"), [25000, "hold"]);
  assert.deepEqual(sat("up", setLeagueMode(at("N3", 3, D), "focus", "N3", 1)), [25000, "passed"]);
  assert.ok(bossOpen(at("N3", 3, D)) && !bossOpen(at("N3", 3, D - 1)));
  assert.equal(leagueProgress(leagueSpend(at("N3", 3, D), 5)), 25000, "taking the boss spends the bar");
});

test("focus keeps the climb aside and auto resumes it: focusing on N1 never lifts the climb", () => {
  const climbing = at("N3", 2, 4000);
  const focused = setLeagueMode(climbing, "focus", "N1", 1);
  assert.deepEqual([focused.mode, leagueLevel(focused), focused.div, focused.lp], ["focus", "N1", 0, 0]);
  assert.deepEqual([setLeagueMode(climbing, "focus", "N3", 1).div, setLeagueMode(climbing, "focus", "N3", 1).lp], [2, 4000], "the climb's own level keeps its place");
  const back = setLeagueMode(addLp(focused, 2500, 2).league, "auto", undefined, 3);
  assert.deepEqual([back.mode, back.tier, back.div, back.lp, back.climb], ["auto", "N3", 2, 4000, undefined]);
  // Owner, 6 Dec: the player sees the N level only; the divisions are one bar toward the boss, in points (8 Dec).
  assert.equal(leagueName(at("N2", 1, 0)), "N2");
  assert.equal(leagueLine(at("N2", 1, 4500)), "N2 · 17,000 of 50,000 to the boss");
  assert.match(leagueNext(at("N2", 1, 4500)), /^33,000 points to the N2 boss · Pass it with a margin to reach N1$/);
  assert.equal(leagueLine(at("N2", 2, 0), "division-up"), "N2 · 25,000 of 50,000 to the boss", "no division named");
  for (const f of ["../n2-league.js", "../n2-mock.js"]) assert.ok(!/"Division "|DIVISIONS\[l(g)?\.div\]/.test(readFileSync(new URL(f, import.meta.url), "utf8").replace(/^\/\/.*$/gm, "")), f + " shows no division");
});

test("two devices: the league moved last wins, whole", () => {
  const a = {updatedAt: "2026-12-06T10:00:00Z", league: {...at("N2", 1, 20), t: 5}}, b = {updatedAt: "2026-12-06T11:00:00Z", league: {...at("N2", 0, 90), t: 3}};
  assert.equal(mergeGame(a, b).league.div, 1, "the newer save does not win the league; the later league move does");
});

test("the screens: one point system, no LP anywhere the player looks", () => {
  const js = src("../n2-mock.js"), html = src("../n2-mock.html"), lg = src("../n2-league.js");
  assert.match(html, /id="game-league"/); assert.match(html, /id="game-ladder"/); assert.match(html, /id="game-league-strip" hidden/);
  assert.match(html, /id="game-set-league" role="radiogroup"/); assert.match(html, /id="game-set-focus" role="radiogroup" aria-label="Focus level" hidden/);
  assert.ok(js.includes("const league = addLp(leagueOf(state, rankOf(state)), score);"), "the round's own points fill the bar");
  assert.ok(!html.includes("game-league-delta"), "no second number at the round end");
  const strings = t => t.replace(/^\s*\/\/.*$/gm, "").match(/"[^"\n]*"/g) || [];
  for (const [name, t] of [["n2-mock.js", js], ["n2-league.js", lg]]) assert.deepEqual(strings(t).filter(x => /\bLP\b/.test(x)), [], name + " shows no LP");
  assert.ok(!/>[^<]*\bLP\b[^<]*</.test(html), "the page shows no LP");
  assert.match(js, /if \(leagueMoved\) state = setRank\(state, leagueLevel\(league\.league\)\);/, "the rank follows the league");
  assert.match(js, /segClick\("game-set-focus", v => changeLeague\("focus", v\)\);/);
  assert.ok(src("../sw.js").includes('"./n2-league.js"'), "precached");
});

test("start over at N5 (owner, 8 Dec): a new game that a sync cannot undo, the old boss sittings left behind", () => {
  const old = {rank: "N2", rankAt: "2026-11-01T00:00:00Z", total: 99999, answered: 5000, sound: false, flags: {x: 1}, study: {w: {t: 1}}, league: {tier: "N2", div: 2, lp: 3000, u: 2}, runs: [{at: "a"}], updatedAt: "2026-12-08T09:00:00Z"};
  const fresh = {...freshStart(old, Date.parse("2026-12-08T10:00:00Z")), updatedAt: "2026-12-08T10:00:00Z"};
  assert.deepEqual(Object.keys(fresh).sort(), ["flags", "freshAt", "rank", "rankAt", "sound", "study", "updatedAt"]);
  assert.equal(rankOf(fresh), "N5"); assert.equal(fresh.sound, false);
  // The other device still holds the old game, saved later: the start-over wins whole, both ways round.
  const other = {...old, updatedAt: "2026-12-08T11:00:00Z", total: 100500};
  for (const m of [mergeGame(fresh, other), mergeGame(other, fresh)]) { assert.equal(m.freshAt, fresh.freshAt); assert.equal(m.total, undefined); assert.equal(rankOf(m), "N5"); }
  // After both have the new game, they merge as before.
  const a = {...fresh, total: 100, updatedAt: "2026-12-08T12:00:00Z"}, b = {...fresh, total: 300, updatedAt: "2026-12-08T11:30:00Z"};
  assert.equal(mergeGame(a, b).total, 300);
  const keep = sinceFresh(fresh);
  assert.ok(!keep({startedAt: "2026-12-01T00:00:00Z"}) && keep({startedAt: "2026-12-08T10:05:00Z"}) && sinceFresh({})({startedAt: "x"}));
  const js = src("../n2-mock.js"), html = src("../n2-mock.html");
  assert.ok(html.includes('id="game-set-fresh"') && js.includes("writeGame(freshStart(old));") && js.includes("localStorage.setItem(FRESH_ARCHIVE"), "two taps in Settings, the old game kept on the device");
  assert.ok(js.includes("data.attempts.filter(sinceFresh(readGame())).filter(a => a.boss"), "the mix ignores a boss from before");
  assert.ok(html.includes('href="https://www.jlpt.jp/e/samples/forlearners.html"'), "the official samples are linked, never copied");
});
