// The league (owner, 6 Dec: "a gamification of the progression from N5 to N1 … go up a league, like League of
// Legends … an auto mode … and a mode where we focus on just one").
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {leagueOf, leagueLevel, leagueName, leagueLine, leagueNext, roundLp, addLp, leagueBoss, setLeagueMode, LEAGUE, leagueProgress, bossOpen, leagueSpend} from "../n2-league.js";
import {mergeGame} from "../sync.js";

const src = p => readFileSync(new URL(p, import.meta.url), "utf8");
const at = (tier, div = 0, lp = 0, extra = {}) => ({...leagueOf({}, tier), div, lp, ...extra});

test("a round pays above 80% right and costs under it; a recovery round counts half", () => {
  assert.deepEqual([10, 9, 8, 7, 5, 0].map(right => roundLp({right, scored: 10})), [25, 13, 0, -5, -15, -20]);
  assert.equal(roundLp({right: 10, scored: 10, recovery: true}), 13); assert.equal(roundLp({}), 0);
});

test("100 LP climbs a division, under 0 drops one; Division IV at 0 is protected three times, then the level drops", () => {
  let r = addLp(at("N3", 0, 90), 20, 1);
  assert.deepEqual([r.league.div, r.league.lp, r.event], [1, 10, "division-up"]);
  r = addLp(at("N3", 1, 5), -10, 1); assert.deepEqual([r.league.div, r.league.lp, r.event], [0, LEAGUE.dropTo, "division-down"]);
  r = addLp(at("N3", 3, 95), 25, 1); assert.deepEqual([r.league.div, r.league.lp, r.event], [3, 100, "top"], "the boss is the way up");
  let l = at("N3");
  for (let n = 1; n <= 3; n++) { r = addLp(l, -10, 1); l = r.league; assert.equal(r.event, "shield"); assert.equal(l.shield, n); }
  r = addLp(l, -10, 1); assert.deepEqual([r.league.tier, r.league.div, r.league.lp, r.event], ["N4", 3, LEAGUE.landing, "demoted"]);
  assert.equal(addLp(at("N3", 0, 0, {shield: 2}), 5, 1).league.shield, 0, "a won round resets the protection");
  assert.equal(addLp(at("N5"), -20, 1).league.lp, 0, "nothing under N5");
  assert.equal(addLp(at("N2", 0, 0, {mode: "focus", focus: "N2"}), -20, 1).league.tier, "N2", "focus never drops the level");
});

test("the boss: a pass promotes in auto (onto a level with papers), marks the level passed in focus", () => {
  let r = leagueBoss(at("N3", 1, 40), "up", {now: 5});
  assert.deepEqual([r.league.tier, r.league.div, r.league.lp, r.event], ["N2", 0, 0, "promoted"]); assert.ok(r.league.passed.N3);
  assert.equal(leagueBoss(at("N3"), "skip", {now: 5}).league.lp, LEAGUE.boss.skip);
  r = leagueBoss(at("N2"), "up", {open: ["N3", "N2"], now: 5}); assert.deepEqual([r.league.tier, r.event], ["N2", "passed"], "no N1 papers: stays");
  r = leagueBoss(setLeagueMode(at("N3"), "focus", "N1", 1), "up", {now: 5}); assert.deepEqual([leagueLevel(r.league), r.event], ["N1", "passed"]);
  // v371: the boss opens at the top of the bar and sitting it spends the bar: a hold or a pass in focus leaves half, a
  // fail the whole of it.
  const sat = (verdict, l = at("N3", 3, 100)) => { const x = leagueBoss(l, verdict, {now: 5}); return [leagueProgress(x.league), x.event]; };
  assert.deepEqual(sat("fail"), [0, "fail"]); assert.deepEqual(sat("hold"), [200, "hold"]);
  assert.deepEqual(sat("up", setLeagueMode(at("N3", 3, 100), "focus", "N3", 1)), [200, "passed"]);
  assert.ok(bossOpen(at("N3", 3, 100)) && !bossOpen(at("N3", 3, 99)));
  assert.equal(leagueProgress(leagueSpend(at("N3", 3, 100), 5)), 200, "taking the boss spends the bar");
});

test("focus keeps the climb aside and auto resumes it: focusing on N1 never lifts the climb", () => {
  const climbing = at("N3", 2, 40);
  const focused = setLeagueMode(climbing, "focus", "N1", 1);
  assert.deepEqual([focused.mode, leagueLevel(focused), focused.div, focused.lp], ["focus", "N1", 0, 0]);
  assert.deepEqual([setLeagueMode(climbing, "focus", "N3", 1).div, setLeagueMode(climbing, "focus", "N3", 1).lp], [2, 40], "the climb's own level keeps its place");
  const back = setLeagueMode(addLp(focused, 25, 2).league, "auto", undefined, 3);
  assert.deepEqual([back.mode, back.tier, back.div, back.lp, back.climb], ["auto", "N3", 2, 40, undefined]);
  // Owner, 6 Dec: the player sees the N level only; the divisions are one bar of 400 LP toward the boss.
  assert.equal(leagueName(at("N2", 1, 0)), "N2");
  assert.equal(leagueLine(at("N2", 1, 45), "", 12), "+12 LP · N2 · 145 of 400 LP");
  assert.match(leagueNext(at("N2", 1, 45)), /^255 LP to the N2 boss · Pass it with a margin to reach N1$/);
  assert.equal(leagueLine(at("N2", 2, 0), "division-up", 20), "+20 LP · N2 · 200 of 400 LP", "no division named");
  for (const f of ["../n2-league.js", "../n2-mock.js"]) assert.ok(!/"Division "|DIVISIONS\[l(g)?\.div\]/.test(readFileSync(new URL(f, import.meta.url), "utf8").replace(/^\/\/.*$/gm, "")), f + " shows no division");
});

test("two devices: the league moved last wins, whole", () => {
  const a = {updatedAt: "2026-12-06T10:00:00Z", league: {...at("N2", 1, 20), t: 5}}, b = {updatedAt: "2026-12-06T11:00:00Z", league: {...at("N2", 0, 90), t: 3}};
  assert.equal(mergeGame(a, b).league.div, 1, "the newer save does not win the league; the later league move does");
});

test("the screens: the rank chip names the division, Home shows LP and the levels, the round end the LP won, Settings the mode", () => {
  const js = src("../n2-mock.js"), html = src("../n2-mock.html");
  assert.match(html, /id="game-league"/); assert.match(html, /id="game-ladder"/); assert.match(html, /id="game-league-strip" hidden/);
  assert.match(html, /id="game-set-league" role="radiogroup"/); assert.match(html, /id="game-set-focus" role="radiogroup" aria-label="Focus level" hidden/);
  assert.match(js, /const lpDelta = wasMini \? \(cleared \? LEAGUE\.mini\.won : LEAGUE\.mini\.lost\) : roundLp\(\{right: rights, scored: scoredN, recovery: recoveryRound\}\);/);
  assert.match(js, /if \(leagueMoved\) state = setRank\(state, leagueLevel\(league\.league\)\);/, "the rank follows the league");
  assert.match(js, /segClick\("game-set-focus", v => changeLeague\("focus", v\)\);/);
  assert.ok(src("../sw.js").includes('"./n2-league.js"'), "precached");
});
