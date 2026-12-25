// Echo's own gap cards for the grammar of N5, N4, N3 and N1 (tools/grammar-cards.mjs, 25 Dec 2026).
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {FETCHED_LEVELS, GRAMMAR_CARDS_EDITION, createLevels, levelFile, pointsOf} from "../jlpt-levels.js";
import {bunproCards} from "../n2-game.js";
import {cardProblems, grammarOf, notAsked} from "../tools/grammar-cards.mjs";
const shipped = level => JSON.parse(readFileSync(new URL("../examples/" + GRAMMAR_CARDS_EDITION + "/" + levelFile(level), import.meta.url), "utf8"));

test("every grammar point of N5, N4, N3 and N1 has two gap cards; Kansai dialect has none", () => {
  for (const level of FETCHED_LEVELS) {
    const grammar = grammarOf(level), {points} = shipped(level);
    assert.deepEqual(cardProblems(grammar, points), [], level);
    assert.deepEqual(Object.keys(points), grammar.map(([id]) => id).filter(id => !notAsked(id)), level + ": in the level's order");
  }
});

test("the check refuses an answer among or inside the wrong choices, a sentence without its gap and a point of another level", () => {
  const ok = ["雨が降った（　）、行きます。", "ら", "I will go if it rains.", [["て", "a"], ["に", "b"], ["を", "c"]]], g = [["a", "A", ""]];
  assert.deepEqual(cardProblems(g, {a: [ok]}), []);
  const bad = (i, v) => cardProblems(g, {a: [ok.map((x, j) => j === i ? v : x)]}).length;
  assert.ok(bad(0, "雨が降ったら行きます。") && bad(3, [["ら", "a"], ["に", "b"], ["を", "c"]]) && bad(3, [["らば", "a"], ["に", "b"], ["を", "c"]]) && bad(2, "雨"));
  assert.ok(cardProblems(g, {a: [ok], z: [ok]}).length && cardProblems(g, {}).length);
});

test("a card of Echo's own points keeps its three wrong choices, for another point's answer might be right too", () => {
  const level = "N3", cards = bunproCards(pointsOf(grammarOf(level), shipped(level).points), level);
  assert.equal(cards.length, 440); assert.equal(new Set(cards.map(c => c.id)).size, 440);
  assert.ok(cards.every(c => c.fixedWrong && c.wrong.length === 3 && c.item.startsWith("eg:N3:") && c.kind === "gap" && c.dimension === "grammar" && !c.wrong.includes(c.answer)));
});

test("the points load with the level's inventory; offline there are none, and the round goes on", async () => {
  const read = url => { const f = url.replace(/^\.\//, "../"); return {ok: true, json: async () => JSON.parse(readFileSync(new URL(f, import.meta.url), "utf8"))}; };
  assert.equal((await createLevels({fetchImpl: async url => read(url)}).grammarPoints("N5")).length, 132);
  assert.deepEqual(await createLevels({fetchImpl: async url => { if (url.includes("examples/")) throw new Error("offline"); return read(url); }}).grammarPoints("N5"), []);
  assert.deepEqual(await createLevels({fetchImpl: async url => read(url)}).grammarPoints("N2"), []);
});
