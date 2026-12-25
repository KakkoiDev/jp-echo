import test from "node:test";
import assert from "node:assert/strict";
import {albumGrid, topRungs} from "../n2-game.js";
const card = (id, kind, word, kanji = []) => ({id, kind, item: word, solution: {word}, kanji, prompt: word});
const pool = [card("m:変化", "meaning", "変化", ["変へん", "化か"]), card("r:変化", "reading", "変化", ["変へん", "化か"]), card("l:変化", "listen", "変化", ["変へん", "化か"]), card("d:変化", "definition", "変化", ["変へん", "化か"]),
  card("m:ゆっくり", "meaning", "ゆっくり"), card("l:ゆっくり", "listen", "ゆっくり"), card("m:しっかり", "meaning", "しっかり")];

test("a word's rungs are the ones its cards can ask", () => {
  assert.deepEqual([...topRungs(pool)], [["変化", 4], ["ゆっくり", 3], ["しっかり", 1]]);
});
test("the album holds every kanji of the level in order, met or not, and fills with its best word", () => {
  const state = {seen: {"m:変化": 1, "m:ゆっくり": 1}, step: {"変化": 2, "ゆっくり": 3}, kj: {"変へん": [3, 3, 0, 0, 2]}};
  const {kanji, kana} = albumGrid({order: "化変更", pool, state});
  assert.deepEqual(kanji.map(k => [k.kanji, k.met, k.known, k.fill]), [["化", false, false, 0], ["変", true, true, .5], ["更", false, false, 0]]);
  assert.deepEqual(kana.map(w => [w.word, w.met, w.step, w.of]), [["ゆっくり", true, 3, 3], ["しっかり", false, 0, 1]]);
});
test("a new game is all blanks", () => {
  const {kanji, kana} = albumGrid({order: "化変", pool});
  assert.ok(kanji.every(k => !k.met && !k.fill)); assert.ok(kana.every(w => !w.met));
});
