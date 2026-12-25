import test from "node:test";
import assert from "node:assert/strict";
import {rememberAnswer, rankOf} from "../n2-game.js";
import {mergeGame} from "../sync.js";
const q = {id: "m:x", kind: "meaning", target: ["word", "x", "x"], dimension: "meaning"};
const answer = state => rememberAnswer(state, {q, outcome: "right", points: 100});

test("a new player stays at N5 after answering; a save from before ranks stays N2", () => {
  assert.equal(rankOf(answer({})), "N5");
  assert.equal(rankOf(answer(answer({}))), "N5");
  assert.equal(rankOf(answer({answered: 500})), "N2");
  assert.equal(rankOf(answer({rank: "N3", answered: 0})), "N3");
});
test("a second device's starting level never takes over an older save, in either order", () => {
  const league = (tier, t) => ({tier, div: 0, lp: 0, t, u: 2});
  const fresh = {...answer({}), league: league("N5", 200), updatedAt: "2026-12-24T10:00:00Z"};
  const legacy = {answered: 5000, league: league("N2", 100), updatedAt: "2026-12-09T10:00:00Z"};
  const chosen = {answered: 50, rank: "N3", rankAt: "2026-12-01T00:00:00Z", updatedAt: "2026-12-09T10:00:00Z"};
  for (const m of [mergeGame(fresh, legacy), mergeGame(legacy, fresh)]) { assert.equal(rankOf(m), "N2"); assert.equal(m.league.tier, "N2"); }
  for (const m of [mergeGame(fresh, chosen), mergeGame(chosen, fresh)]) assert.equal(rankOf(m), "N3");
  assert.equal(rankOf(mergeGame(fresh, fresh)), "N5");
});
