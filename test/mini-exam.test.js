// The mini-boss is a mini full exam (owner, 6 Dec: "I want the mini boss to be a mini full exam. With at least 1
// question in each exercise type", "the star questions, plus extra listening and reading").
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {miniExam, miniBonus, miniCleared, MINI_EXAM, exposedPapers, gamePool} from "../n2-game.js";
import {BLUEPRINT} from "../n2-forms.js";
import {examplesFromDecks} from "../day-radio.js";

const read = p => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const src = p => readFileSync(new URL(p, import.meta.url), "utf8");
const sets = Array.from({length: 19}, (_, i) => read(`../n2-sets/n2-set-${i + 2}.json`));
const inventory = read("../n2-inventory.json");
const examples = examplesFromDecks(inventory, [read("../decks/n2-words.json"), read("../decks/n2-grammar.json")]);
const extras = {ordering: read("../n2-ordering.json").items || read("../n2-ordering.json"), pairs: read("../n2-pairs.json").items || read("../n2-pairs.json"), paraphrase: read("../n2-paraphrase.json").items || read("../n2-paraphrase.json")};
let n = 5; const random = () => (n = n * 16807 % 2147483647) / 2147483647;

test("one question of every 問題 in the paper's order, then the ★ order and the other grammar, one more passage and one more talk", () => {
  const pool = gamePool({inventory, examples, sets: [], sat: new Set(), extras});
  const cards = miniExam({sets, sat: new Set(["n2-set-2"]), avoid: "n2-set-6", pool, random, now: 1e12});
  for (const b of BLUEPRINT) assert.ok(cards.some(q => q.label === b.skill + " · 問題" + b.mondai || (b.mondai === 9 && q.label === "Grammar · 問題9")), b.skill + " 問題" + b.mondai);
  assert.ok(cards.filter(q => q.kind === "order").length >= 1, "★ sentence order");
  assert.equal(cards.filter(q => q.kind === "dialog").length, 5 + MINI_EXAM.extra.listening);
  assert.equal(cards.filter(q => q.label?.startsWith("Reading")).length, 5 + MINI_EXAM.extra.reading);
  assert.ok(!cards.some(q => /n2-set-(2|6|19|20)#/.test(q.solution?.source || "")), "never a sat paper, the next boss, or HELD_OUT");
  assert.equal(new Set(cards.map(q => q.id)).size, cards.length);
  for (const q of cards) assert.ok((q.fixed || [q.answer]).includes(q.answer) && q.seconds > 0, q.id);
  // Listening as on the paper: 問題3 and 4 print no choices; 問題1 prints them.
  const talk = m => cards.find(q => q.kind === "dialog" && q.mondai === m);
  assert.equal(talk(3).paper.printed, false); assert.equal(talk(4).paper.printed, false); assert.equal(talk(1).paper.printed, true);
  assert.equal(talk(4).fixed.length, 3); assert.equal(talk(1).paper.lines[0], talk(1).prompt, "問題1: the question first");
  // Where the device cannot speak, no listening.
  assert.ok(!miniExam({sets, pool, hears: false, random}).some(q => q.kind === "dialog"));
  assert.ok(exposedPapers({[cards[0].id]: 1}).size === 1, "a paper shown in the mini exam is exposed");
});

test("cleared at 70% of the cards scored; the round end passes the count", () => {
  assert.equal(miniCleared(17, 25), false); assert.equal(miniCleared(18, 25), true);
  assert.equal(miniBonus({total: 0}, {right: 18, of: 25, now: 1}).bonus, 1000);
  assert.equal(miniBonus({total: 0}, {right: 7, now: 1}).bonus, 1000, "ten cards: seven right, as before");
  const js = src("../n2-mock.js");
  assert.match(js, /miniBonus\(miniPlayed\(state\), \{right: rights, of: scoredN\}\)/);
  assert.match(js, /const cards = miniExam\(\{sets: loaded/);
  assert.match(js, /const heardOnly = q => q\.kind === "dialog" && q\.paper\?\.printed === false;/);
});
