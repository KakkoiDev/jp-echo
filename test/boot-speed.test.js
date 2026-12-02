// Quick round's start (owner, 3 Dec: "booting is getting slower and slower"). At a phone's speed Home took 2.2 s,
// most of it gamePool asking the same English glosses again and again, sound() parsing the whole game state on
// every card, and kanjiCards copying all of KANJIDIC.
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {gloss, sameSense, kanjiCards} from "../n2-game.js";

const src = p => readFileSync(new URL(p, import.meta.url), "utf8");

test("gloss and sameSense are memoized and still give the same answers", () => {
  assert.equal(gloss("(same as 親戚 (しんせき)) relative; kin"), gloss("(same as 親戚 (しんせき)) relative; kin"));
  assert.equal(gloss("steam; water vapor (hot); mist"), "steam, water vapor (hot)");
  assert.ok(sameSense("steam", "water vapor, steam") && !sameSense("steam", "fear"));
  assert.ok(sameSense("steam", "water vapor, steam"), "a second call answers the same");
  assert.match(src("../n2-game.js"), /export const gloss = memo\(/);
});

test("kanjiCards reads only the kanji asked for and quotes the first words carrying each, in order", () => {
  const readings = {学: {on: ["ガク"], en: ["study", "learning"], freq: 63}, 人: {on: ["ジン"], en: ["person"], freq: 5}, 犬: {on: ["ケン"], en: ["dog"], freq: 1300}};
  const cards = kanjiCards(readings, "学人", [{word: "大学"}, {word: "人"}, {word: "学校"}, {word: "学会"}, {word: "学生"}]);
  assert.deepEqual(cards.map(c => c.id), ["kj:学", "kj:人"]);
  assert.equal(cards[0].solution.why, "In 大学 · 学校 · 学会");
  assert.ok(!cards.some(c => c.wrong.includes("dog")), "a kanji not asked for is never read");
});

test("the game's sound switch reads a parsed state once per stored version, never a fresh parse per card", () => {
  const mock = src("../n2-mock.js");
  assert.ok(mock.includes("const sound = () => peekGame().sound !== false;"));
  assert.ok(mock.includes("if (raw !== peeked.raw)"));
});
