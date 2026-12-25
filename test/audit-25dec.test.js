// The audit of 25 Dec 2026: what each fix keeps true. Logic first; the page's wiring by its source, as elsewhere.
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync, readdirSync} from "node:fs";
import {gate} from "../tools/paper-gate.mjs";
import {applyBoss, rankOf, lastDays, fixWaits} from "../n2-game.js";
import {addLp, leagueOf} from "../n2-league.js";
import {mergeGame} from "../sync.js";
import {listedPapers} from "../jlpt-sets.js";
import {syncOfficial, officialIndex, OFFICIAL_GIST} from "../official-papers.js";
const src = p => readFileSync(new URL(p, import.meta.url), "utf8"), js = src("../n2-mock.js");

test("a promotion on one device survives a round played at the old level on another", () => {
  const T = Date.parse("2026-12-01T10:00:00Z"), iso = h => new Date(T + h * 3600e3).toISOString();
  const base = {rank: "N5", rankAt: iso(0), answered: 500, updatedAt: iso(0), league: {mode: "auto", focus: "N5", tier: "N5", div: 2, lp: 0, shield: 0, passed: {}, t: T, u: 2}};
  const phone = {...applyBoss(base, {key: "run", rank: "N5", total: 130, now: T + 3600e3}), updatedAt: iso(1)};
  const laptop = {...base, league: addLp(leagueOf(base, "N5"), 900, T + 2 * 3600e3).league, updatedAt: iso(2)};
  for (const m of [mergeGame(phone, laptop), mergeGame(laptop, phone)]) { assert.equal(rankOf(m), "N4"); assert.equal(m.league.tier, "N4", "the bar is the new level's"); }
  // At the same level the league moved last still wins.
  const later = {...phone, league: addLp(phone.league, 700, T + 5 * 3600e3).league};
  assert.equal(mergeGame(phone, later).league.lp, later.league.lp);
});
test("the 14 days are calendar days, across a clock change too", () => {
  const days = lastDays({}, 14, new Date(2026, 10, 5, 0, 30)).map(d => d.day);
  assert.equal(new Set(days).size, 14); assert.equal(days.at(-1), "2026-11-05"); assert.equal(days[0], "2026-10-23");
});
test("the N1 papers that can be answered without their texts are off the list, their files kept", () => {
  const index = JSON.parse(src("../sets/n1/index.json"));
  assert.deepEqual(listedPapers(index).map(([id]) => id), ["n1-set-1", "n1-set-2", "n1-set-3"]);
  for (let n = 4; n <= 10; n++) assert.ok(JSON.parse(src("../sets/n1/2026-12-practice-r1/n1-set-" + n + ".json")).questions.length, "a sitting begun on it still opens");
  assert.deepEqual(listedPapers({sets: {a: "x", b: "y"}, hidden: ["b"]}), [["a", "x"]]);
  assert.equal(listedPapers({sets: {a: "x"}}).length, 1);
});
test("a device with no private gist looks for one once an hour, not at every start", async () => {
  const kept = new Map(), store = {getItem: k => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v)}; let calls = 0;
  const fetchImpl = async () => { calls++; return new Response("[]"); };
  await syncOfficial({token: "t", fetchImpl, store, now: 1e12}); const once = calls;
  await syncOfficial({token: "t", fetchImpl, store, now: 1e12 + 60_000});
  assert.equal(calls, once); assert.ok(officialIndex(store).checked); assert.ok(OFFICIAL_GIST);
});
test("Home is up before the private gist is asked, and only a first look is waited for", () => {
  const body = js.slice(js.indexOf("async function game()"));
  assert.ok(body.indexOf('show("game")') < body.indexOf("syncOfficial("));
  assert.ok(body.includes("if (!looked) await Promise.race([privateFiles"));
});
test("a round is recorded on its last answer, once, before its misses are reviewed", () => {
  assert.ok(js.includes("const keepPlace = () => { if (index + 1 >= round.length) { settle(); return; }"));
  const settle = js.slice(js.indexOf("function settle()"), js.indexOf("function done()"));
  assert.ok(settle.includes("if (ended) return ended;") && settle.includes("rememberRound(readGame()") && settle.includes("clearRound();"));
  assert.ok(!js.slice(js.indexOf("function done()")).slice(0, 4000).includes("rememberRound("));
});
test("a refused save is said, and the game goes on from it", () => {
  assert.ok(src("../n2-mock.html").includes('id="game-unsaved" role="alert" hidden'));
  assert.ok(js.includes("if (unsaved) return structuredClone(unsaved);") && js.includes("catch { unsaved = state; $(\"game-unsaved\").hidden = false;"));
});
test("no card starts on a hidden page; a damaged attempt does not close the page", () => {
  assert.ok(js.includes('if (document.visibilityState === "hidden") { hiddenResume = ask; return; }'));
  assert.match(src("../n2-progress.js"), /try\{data=JSON\.parse\(localStorage\.getItem\(prefix\+id\)\|\|"null"\)\}catch\{continue\}/);
});
test("To fix says which misses wait for the mini-boss", () => {
  assert.equal(fixWaits({kind: "order"}), true); assert.equal(fixWaits({kind: "meaning"}), false);
  assert.ok(js.includes('"waits for the mini-boss"'));
});
test("no shipped paper gives its answers away by their length", () => {
  const papers = ["n2-sets", ...["n1", "n3", "n4", "n5"].map(l => "sets/" + l + "/" + JSON.parse(src("../sets/" + l + "/index.json")).edition)];
  for (const dir of papers) for (const f of readdirSync(new URL("../" + dir, import.meta.url)).filter(f => /-set-\d+\.json$/.test(f)))
    assert.deepEqual(gate(JSON.parse(src("../" + dir + "/" + f))).problems.map(p => p.text), [], f);
});
