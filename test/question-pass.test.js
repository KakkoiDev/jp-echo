// The question pass of 3 Dec (owner: "do a pass to fix bugs and issues with questions and exams"), from the open flags
// in the gist and a scan of every card's choices.
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {gamePool, fairMisses, wholeNeedle, choicesFor} from "../n2-game.js";
import {examplesFromDecks} from "../day-radio.js";
import {READINGS} from "../kanji-readings.js";

const read = p => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const inventory = read("../n2-inventory.json");
const examples = examplesFromDecks(inventory, [read("../decks/n2-words.json"), read("../decks/n2-grammar.json")]);
const extras = {pieces: read("../n2-word-pieces.json").pieces, gapWrong: read("../n2-gap-wrong.json").wrong};
const pool = gamePool({inventory, examples, sets: [], sat: new Set(), parts: read("../n2-kanji-parts.json"), grammarBlocks: read("../n2-grammar-blocks.json"), extras, kanjiReadings: READINGS});
const card = id => pool.find(q => q.id === id);

test("a reading's wrong choices keep the word's kana: とうてはめる, never とう alone", () => {
  const misses = fairMisses("あてはめる", {base: "あ", kanji: ["当"], text: "当てはめる", readings: {当: {on: ["トウ"]}}});
  assert.ok(misses.includes("とうてはめる"));
  assert.ok(!misses.includes("とう") && !misses.includes("あ"));
  assert.ok(!fairMisses("たちどまる", {base: "た|ど", kanji: ["立", "止"], text: "立ち止まる", readings: {立: {on: ["リツ", "リットル"]}}}).includes("りっとるちどまる"), "a unit's spelling is not a reading");
  for (const q of pool.filter(q => q.kind === "reading" && /[ぁ-ゖ]/.test(q.prompt)))
    for (const w of q.wrong) assert.ok([...w].length > (q.prompt.match(/[ぁ-ゖ]/g) || []).length, q.id + ": " + w);
  assert.deepEqual(card("r:当てはめる").wrong.filter(w => w === "とう"), []);
});

test("no choice is a bare symbol: the list's × never stands among a definition's choices", () => {
  for (const q of pool) for (const w of q.wrong || []) assert.match(String(w), /[\p{L}\p{N}]/u, q.id);
  assert.ok(!card("d:洋品店").wrong.includes("×"));
});

test("a gap and its choices are whole forms, never a cut stem such as ずに済", () => {
  assert.equal(wholeNeedle("タクシーを使わずに済んだ。", "ずに済", "ずに済む"), "ずに済んだ");
  assert.equal(wholeNeedle("一度家に帰る。", "一旦", "一旦"), "一旦", "a whole word stays");
  for (const q of pool.filter(q => q.kind === "gap")) assert.ok(!q.wrong.includes("ずに済") && q.answer !== "ずに済", q.id);
  assert.equal(card("f:ずに済む").answer, "ずに済んだ");
  assert.deepEqual(card("f:ずに済む").wrong, ["ずに悩んだ", "ないで悔やんだ", "ずに苦しんだ"], "authored choices take the same ending");
});

test("a transitive verb and its intransitive twin say which does what", () => {
  assert.match(card("l:崩す").answer, /\(something\)/);
  assert.match(card("m:当てはめる").answer, /to something/);
});

test("every card draws four distinct choices with its answer among them", () => {
  let n = 7; const random = () => (n = n * 16807 % 2147483647) / 2147483647;
  for (const q of pool) for (const level of [0, .5, 1]) {
    const {choices, key} = choicesFor(q, random, level);
    assert.equal(new Set(choices).size, 4, q.id); assert.equal(choices[key], q.answer, q.id);
  }
});
