// Your words (owner, 4 Dec: "tap any word and have a little ? appear next to it, to add it to the list of words to
// study … all the words that prevent my progression in texts and sentences").
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {gamePool, addStudy, removeStudy, studyList, mineCards, nextRound, rememberAnswer, MINE_PLACES, MINE_DONE} from "../n2-game.js";
import {examplesFromDecks} from "../day-radio.js";
import {mergeGame} from "../sync.js";

const read = p => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const src = p => readFileSync(new URL(p, import.meta.url), "utf8");
const inventory = read("../n2-inventory.json");
const examples = examplesFromDecks(inventory, [read("../decks/n2-words.json"), read("../decks/n2-grammar.json")]);
const pool = gamePool({inventory, examples, sets: [], sat: new Set()});
const glosses = pool.filter(q => q.kind === "meaning").map(q => q.answer);
const seeded = (n = 3) => () => (n = n * 16807 % 2147483647) / 2147483647;
const add = (state, word, reading, gloss, context = "", now = 1000) => addStudy(state, {word, reading, gloss, context, now});

test("a tapped word is kept once, can be removed, and is listed newest first", () => {
  let s = add({}, "先生", "せんせい", "teacher", "先生と学生の問答を通して授業が進む。", 1);
  s = add(s, "相違", "そうい", "difference", "", 2);
  assert.equal(add(s, "先生", "せんせい", "teacher", "", 3), s, "added twice is added once");
  assert.deepEqual(studyList(s).map(e => e.w), ["相違", "先生"]);
  s = removeStudy(s, "先生/せんせい", 4);
  assert.deepEqual(studyList(s).map(e => e.w), ["相違"]);
  assert.equal(s.study["先生/せんせい"].removed, 4, "a removal is a dated tombstone");
  assert.deepEqual(studyList(add(s, "先生", "せんせい", "teacher", "", 5)).map(e => e.w), ["先生", "相違"], "and can come back");
});

test("a word the pool knows is asked by its own cards; any other word gets a meaning card in its sentence and a reading card", () => {
  let s = add({}, "洋品店", "ようひんてん", "clothes store");
  s = add(s, "先生", "せんせい", "teacher; instructor", "先生と学生の問答を通して授業が進む。", 2000);
  const [own, made] = mineCards({state: s, pool, glosses, random: seeded()});
  assert.equal(own.id, "m:洋品店"); assert.equal(own.mine, "洋品店/ようひんてん");
  assert.equal(made.id, "mw:先生/せんせい"); assert.equal(made.kind, "meaning");
  assert.equal(made.sentence, "先生と学生の問答を通して授業が進む。"); assert.equal(made.answer, "teacher; instructor");
  assert.equal(made.target, null, "a dictionary word is no N2 recall item: no recall record");
  assert.ok(made.wrong.length >= 3 && !made.wrong.includes(made.answer));
  // One right answer later the next kind is asked: the reading.
  const next = mineCards({state: rememberAnswer(s, {q: made, outcome: "right"}), pool, glosses, random: seeded()}).find(q => q.mine === "先生/せんせい");
  assert.equal(next.kind, "reading"); assert.equal(next.answer, "せんせい");
});

test("your words take the first places of every round, at most MINE_PLACES, until each is answered right MINE_DONE times", () => {
  let s = {};
  for (const [w, r, g] of [["洋品店", "ようひんてん", "clothes store"], ["相違", "そうい", "difference"], ["先生", "せんせい", "teacher"], ["弛緩", "しかん", "relaxation"]]) s = add(s, w, r, g);
  const mine = mineCards({state: s, pool, glosses, random: seeded()});
  for (const kanjiOrder of ["", "一二三四五六七八九十人日本"]) {
    const {round} = nextRound({pool, state: s, mine, kanjiOrder, random: seeded(9)});
    assert.equal(round.length, 10); assert.equal(round.filter(q => q.mine).length, MINE_PLACES, "kanji places never push them out");
  }
  let card = mine[0];
  for (let i = 0; i < MINE_DONE; i++) { s = rememberAnswer(s, {q: card, outcome: "right"}); card = mineCards({state: s, pool, glosses}).find(q => q.mine === mine[0].mine) || card; }
  assert.ok(studyList(s).find(e => e.key === mine[0].mine).done);
  assert.ok(!mineCards({state: s, pool, glosses}).some(q => q.mine === mine[0].mine), "a known word leaves the rounds and stays on the list");
  assert.equal(rememberAnswer(s, {q: mine[1], outcome: "wrong"}).study[mine[1].mine].right, 0, "a miss is not a right answer");
});

test("two devices merge their words: the later change wins, a removal included", () => {
  const a = {updatedAt: "2026-12-04T01:00:00Z", study: {"先生/せんせい": {w: "先生", r: "せんせい", at: 1, t: 1, right: 0}}};
  const b = {updatedAt: "2026-12-04T00:00:00Z", study: {"先生/せんせい": {w: "先生", r: "せんせい", at: 1, t: 5, right: 0, removed: 5}, "相違/そうい": {w: "相違", r: "そうい", at: 2, t: 2, right: 1}}};
  const merged = mergeGame(a, b);
  assert.equal(merged.study["先生/せんせい"].removed, 5, "the older save's later removal stands");
  assert.equal(merged.study["相違/そうい"].right, 1);
});

test("the screen: a ? beside the tapped word, the list in Settings, the words in the round", () => {
  const html = src("../n2-mock.html"), js = src("../n2-mock.js"), css = src("../styles.css");
  assert.match(html, /id="game-wordask"[^>]*hidden/); assert.match(html, /id="game-words-list"/);
  assert.match(js, /lib\.wordSpans\(plain\)/, "the dictionary Echo already has finds the word");
  assert.match(js, /closest\("rt, rp"\)/, "furigana is not part of the text tapped");
  assert.match(js, /writeGame\(addStudy\(readGame\(\), tapped\)\)/);
  assert.match(js, /"✓ Added to your learning queue"/, "owner, 4 Dec: the tap says where the word went");
  assert.match(html, />Learning queue</, "and Settings lists it under the same name");
  assert.match(js, /mine: mineCards\(\{state, pool: playable/);
  assert.match(css, /\.qr-wordtap i\{position:fixed/);
  assert.ok(src("../sw.js").includes('"./words.js"') && src("../sw.js").includes('"./words-data.js"'), "the dictionary is precached");
});

test("Home has one Menu: Settings, Radio, Exam day and the Learning queue, the queue its own screen (owner, 4 Dec)", () => {
  const html = src("../n2-mock.html"), js = src("../n2-mock.js");
  assert.match(html, /id="game-menu-open" type="button" aria-haspopup="true" aria-expanded="false" aria-controls="game-menu">/);
  const menu = html.slice(html.indexOf('id="game-menu"'), html.indexOf("</div>", html.indexOf('id="game-menu"')));
  assert.deepEqual([...menu.matchAll(/id="(game-[a-z]+-open)"/g)].map(m => m[1]), ["game-steps-open", "game-deck-open", "game-kanji-open", "game-queue-open", "game-shelf-open", "game-sayit-open", "game-mix-open", "game-rule-open", "game-oneplay-open", "game-papers-open", "game-examday-open", "game-progress-open", "game-radio-open", "game-settings-open"]);
  const dock = html.slice(html.indexOf('class="qr-pair"'), html.indexOf('id="game-menu"'));
  assert.ok(!/game-(settings|radio|examday)-open/.test(dock), "the three buttons left Home's dock");
  assert.match(html, /<div id="game-queue" class="qr-panel" hidden>[\s\S]*?id="game-words-list"/);
  const settings = html.slice(html.indexOf('id="game-settings"'), html.indexOf('id="game-queue"'));
  assert.ok(!settings.includes("game-words-list"), "the queue lives in one place");
  assert.match(js, /\["game-queue", "queue"\]/); assert.match(js, /\$\("game-queue-open"\)\.onclick = learningQueue/);
});
