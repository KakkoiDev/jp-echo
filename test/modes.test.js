// The practice screens, the album and the quieter Home (v385, 25 Dec).
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {FIRST_STEPS, firstSteps, gentleRound, cushioned, sayCards, heardRight, mixAfter, mixPairs, mixRound, mixDone, ruleUnits, unitLines, rulesOut, onePlayCards} from "../n2-modes.js";
import {kanaCards} from "../n2-game.js";
import {mergeGame} from "../sync.js";
import {HELD_OUT} from "../n2-comprehension.js";
const src = f => fs.readFileSync(new URL(f, import.meta.url), "utf8");
const word = (w, r, en, extra = {}) => ({id: "m:" + w, kind: "meaning", dimension: "meaning", item: w, prompt: w, answer: en, seconds: 3, choices: [en, "x", "y", "z"], solution: {word: w, reading: r, en: ""}, ...extra});
const rain = word("雨", "あめ", "rain", {sentence: "明日【あした】は雨だ。", needle: "雨"}), snow = word("雪", "ゆき", "snow"), pool = [rain, {...rain, id: "r:雨", kind: "reading", dimension: "reading"}, snow];

test("a new player meets five kana, then is asked each twice with three times the clock and nothing to lose", () => {
  const items = firstSteps({kana: kanaCards(), pool, state: {}});
  assert.equal(items.length, FIRST_STEPS.items); assert.ok(items.every(q => q.kind === "kana"));
  const round = gentleRound(items, {pool});
  assert.equal(round.length, 10); assert.equal(new Set(round.slice(0, 5).map(q => q.id)).size, 5); assert.equal(new Set(round.slice(5).map(q => q.id)).size, 5);
  assert.equal(round[0].seconds, items[0].seconds * FIRST_STEPS.clock);
  assert.notEqual(round[4].id, round[5].id, "never the same card twice in a row");
  assert.deepEqual(firstSteps({kana: [], pool, state: {seen: {"r:雨": 1}}}).map(q => q.id), ["m:雪"], "a word met by any of its cards is not new");
  assert.equal(cushioned({points: -200, score: 90, gentle: true}), 0);
  assert.equal(cushioned({points: -200, score: 90, rounds: 1}), -90, "a first round never goes under zero");
  assert.equal(cushioned({points: -200, score: 90, rounds: 9}), -200, "later rounds cost what they cost");
});

test("Say it asks words already met, the sentence with a gap and no reading left in it", () => {
  assert.deepEqual(sayCards({pool, state: {}}), []);
  const [card] = sayCards({pool, state: {seen: {"m:雨": 5}}});
  assert.equal(card.gap, "明日は（　）だ。");
  assert.ok(heardRight("アメ", card) && heardRight("雨。", card)); assert.ok(!heardRight("", card) && !heardRight("ゆき", card));
  assert.deepEqual(sayCards({pool, state: {seen: {"m:雨": 5, "m:雪": 5}}, said: {[card.item]: 9}}).map(c => c.word), ["雪", "雨"], "said longest ago first");
});

test("a wrong pick keeps the pair; four of five closes it, and a sync does not open it again", () => {
  const st = mixAfter({}, rain, "snow", {pool, now: 1});
  assert.equal(mixPairs(st, pool).length, 1);
  assert.equal(mixAfter({}, rain, "no such meaning", {pool}).mix, undefined);
  const pair = mixPairs(st, pool)[0], round = mixRound(pair);
  assert.equal(round.length, 5); for (const q of round) { assert.equal(q.choices.length, 2); assert.ok(q.choices.includes(q.answer)); }
  assert.equal(mixDone(st, pair.key, 3), st);
  const done = mixDone(st, pair.key, 4, 2); assert.equal(mixPairs(done, pool).length, 0);
  assert.equal(mergeGame(st, done).mix[pair.key].n, 0); assert.equal(mergeGame(done, st).mix[pair.key].n, 0);
  assert.equal("mix" in mergeGame({}, {}), false);
});

test("every bank text can be played: each wrong choice falls to a line that is on the screen, the key to none", () => {
  const {units} = JSON.parse(src("../n2-bank.json"));
  assert.equal(new Set(units.map(u => u.id)).size, units.length);
  for (const lv of ["N5", "N4", "N3", "N2", "N1"]) assert.ok(ruleUnits({units, level: lv}).length >= 10, lv);
  for (const u of units) {
    const lines = unitLines(u.text); assert.equal(u.choices.length, 4); assert.equal(new Set(u.choices).size, 4, u.id);
    assert.ok(lines.some(l => l.includes(u.keyLine.trim()) || u.keyLine.includes(l.trim())), u.id + " key line");
    assert.deepEqual(Object.keys(u.traps).map(Number).sort(), [1, 2, 3, 4].filter(n => n !== u.key), u.id);
    for (const n of Object.keys(u.traps)) { assert.ok(lines.some(l => rulesOut(u, n, l)), u.id + " " + n); assert.ok(u.traps[n].why); }
    assert.ok(!lines.some(l => rulesOut(u, u.key, l)), u.id + ": no line is said to rule out the key");
  }
});

test("Rule it out plays talks as well as texts, in turn, and a talk is heard before its script is read", () => {
  const {units} = JSON.parse(src("../n2-bank.json"));
  for (const lv of ["N5", "N4", "N3", "N2", "N1"]) assert.ok(units.filter(u => u.level === lv && u.kind === "listen").length >= 5, lv);
  for (const u of units.filter(u => u.kind === "listen")) assert.ok(u.text.split("\n").every(l => /^[男女][１２３]?：/.test(l)), u.id + ": every line says who speaks");
  const three = [{id: "a", level: "N5"}, {id: "b", level: "N5"}, {id: "c", level: "N5", kind: "listen"}, {id: "d", level: "N5", kind: "listen"}];
  assert.deepEqual(ruleUnits({units: three, level: "N5"}).map(u => u.id), ["a", "b", "c", "d"]);
  assert.equal(ruleUnits({units: three, level: "N5", read: {a: 5}})[0].id, "c", "a talk after a text");
  assert.equal(ruleUnits({units: three, level: "N5", read: {a: 5, c: 6}})[0].id, "b", "a text after a talk");
  const js = src("../n2-mock.js"), rule = js.slice(js.indexOf("function ruleOut()"), js.indexOf("$(\"game-rule-open\").onclick"));
  assert.ok(rule.includes('unit.kind !== "listen" || !japaneseVoices("ja").length'), "no voice: the script is there from the start");
});

test("One play only: quick replies of papers, never the next boss's nor a held-out one", () => {
  const paper = id => ({id, questions: [{skill: "Listening", choices: ["a", "b", "c"], context: "男：もう行く？", key: 2}, {skill: "Listening", choices: ["a", "b", "c", "d"], context: "x", key: 1}, {skill: "Reading", choices: ["a", "b", "c"], context: "x", key: 1}]});
  const cards = onePlayCards({sets: [paper("n2-set-2"), paper("n2-set-3"), paper(HELD_OUT[0])], avoid: "n2-set-3"});
  assert.deepEqual(cards.map(c => [c.id, c.key]), [["hr:n2-set-2#0", 1]]);
});

test("Home shows the run, To fix, the album and Play; the rest is one tap away and nothing was lost", () => {
  const html = src("../n2-mock.html"), js = src("../n2-mock.js"), css = src("../styles.css");
  const home = html.slice(html.indexOf('id="game-home"'), html.indexOf('id="game-menu"')), progress = html.slice(html.indexOf('id="game-progress"'), html.indexOf('id="game-meet"'));
  for (const id of ["game-fix", "game-album-open", "game-home-play", "game-menu-open"]) assert.ok(home.includes(`id="${id}"`), id);
  for (const id of ["game-days-wrap", "game-home-sections", "game-verdict", "game-runs"]) { assert.ok(!home.includes(`id="${id}"`), id + " left Home"); assert.ok(progress.includes(`id="${id}"`), id + " is on Progress"); }
  for (const id of ["game-kanji", "game-progress", "game-meet", "game-drill"]) assert.match(js, new RegExp(`\\["${id}", "${id.slice(5)}"\\]`));
  assert.match(css, /\.qr-tile\[data-known=true\]\{border:2px solid var\(--gold\)/);
  // A practice screen never pays: the drill code calls no scoring.
  const drills = js.slice(js.indexOf("// ---- The practice screens"), js.indexOf('$("game-oneplay-open").onclick'));
  assert.ok(!/rememberAnswer|rememberRound|addLp|itemRecord/.test(drills));
  assert.match(js, /mini = !late && !reading && miniDue\(state\) && papersFit/, "a beginner is never led to an N2 paper");
});
