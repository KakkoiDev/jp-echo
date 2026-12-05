// The grammar deck (owner, 5 Dec: "a grammar deck with all the grammars in N2 … in the menu, it only speedruns through
// all the grammar with example sentence and English translation and explanation").
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {grammarDeck, kanjiDeck, kanjiCards, kanjiOrderOf, gamePool, grammarFrequency, byKanjiFrequency, GRAMMAR_TESTED} from "../n2-game.js";
import {READINGS} from "../kanji-readings.js";
import {examplesFromDecks} from "../day-radio.js";

const read = p => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const src = p => readFileSync(new URL(p, import.meta.url), "utf8");
const inventory = read("../n2-inventory.json");
const examples = examplesFromDecks(inventory, [read("../decks/n2-words.json"), read("../decks/n2-grammar.json")]);

test("every N2 grammar point is one card with its meaning, its example sentence and the sentence's English", () => {
  const deck = grammarDeck({inventory, examples, blocks: read("../n2-grammar-blocks.json")});
  assert.equal(deck.length, inventory.grammar.length);
  for (const g of deck) { assert.ok(g.name && g.meaning && g.ja && g.en, g.key); assert.ok(Array.isArray(g.apart)); }
  assert.ok(deck.filter(g => g.pieces.length).length > 100, "most patterns are taken apart");
  for (const g of deck) for (const p of g.pieces) assert.ok(p.text && p.gloss, g.key);
});

test("the deck opens from the Menu, keeps its place, and is only read: it writes no game state", () => {
  const html = src("../n2-mock.html"), js = src("../n2-mock.js");
  assert.match(html, /id="game-deck-open"/); assert.match(html, /<div id="game-deck" class="qr-panel" hidden>/);
  assert.match(js, /\["game-deck", "deck"\]/); assert.match(js, /DECK_KEY = "echo-n2-grammar-deck"/);
  const body = js.slice(js.indexOf("async function deckPanel"), js.indexOf("const deckMove") + 400);
  assert.ok(!/writeGame/.test(body), "a speedrun is reading, not recall evidence");
});

test("the kanji deck is the training's kanji cards, in the order N2's rounds teach them, each with readings and words", () => {
  const pool = gamePool({inventory, examples, sets: [], sat: new Set(), parts: read("../n2-kanji-parts.json"), kanjiReadings: READINGS});
  const order = kanjiOrderOf(pool), words = pool.filter(q => q.kind === "reading").map(q => ({word: q.solution.word, reading: q.solution.reading}));
  const cards = kanjiCards(READINGS, order, words), deck = kanjiDeck(cards);
  assert.ok(deck.length > 800); assert.deepEqual(deck.map(k => k.name), cards.map(q => q.prompt), "the same kanji, the same order");
  assert.equal(deck[0].name, [...order][0]);
  for (const k of deck) { assert.ok(k.meaning && k.en, k.name); for (const w of k.words) assert.ok(w.word.includes(k.name), k.name); }
  assert.ok(deck.filter(k => k.words.length).length > deck.length * .9, "nearly every kanji quotes words that carry it");
  assert.match(deck[0].voice, /【.+】/, "the voice gets the reading");
  const html = src("../n2-mock.html"), js = src("../n2-mock.js");
  assert.match(html, /id="game-kanji-open"/); assert.match(js, /KANJI_DECK_KEY = "echo-n2-kanji-deck"/);
  assert.match(js, /kanjiDeck\(kanjiCards\(kanjiTable, byKanjiFrequency\(order, kanjiTable\)/, "built from the rounds' own kanji cards");
});

test("both decks put what is most likely met first (owner, 6 Dec)", () => {
  // Kanji: KANJIDIC's newspaper frequency; a kanji without a rank comes last.
  const order = byKanjiFrequency("曖人日鬱", READINGS);
  assert.equal(order.slice(0, 2), "日人"); assert.equal(order.length, 4);
  // Grammar: tested in the papers weighs GRAMMAR_TESTED, then each time its text appears; one character counts only tested.
  const inv = {grammar: [["a", "ものの", "although"], ["b", "には", "for"], ["c", "上", "standpoint"]]};
  const papers = [{questions: [{prompt: "上には上がある。上の話。", target: ["grammar", "a"], choices: ["ものの"]}]}];
  const f = grammarFrequency({inventory: inv, papers});
  assert.equal(f.get("a"), GRAMMAR_TESTED + 1); assert.equal(f.get("b"), 1); assert.equal(f.get("c"), 0);
  assert.deepEqual(grammarDeck({inventory: inv, frequency: f}).map(g => g.key), ["a", "b", "c"]);
  assert.deepEqual(grammarDeck({inventory: inv}).map(g => g.key), ["a", "b", "c"], "without counts, the list's order");
  const real = grammarDeck({inventory, examples, frequency: grammarFrequency({inventory, papers: Array.from({length: 19}, (_, i) => read(`../n2-sets/n2-set-${i + 2}.json`))})});
  assert.equal(real.length, inventory.grammar.length);
  assert.ok(src("../n2-mock.js").includes("frequency: grammarFrequency({inventory, papers, newspaper})"));
  // The newspaper's count where BCCWJ has the pattern; the others scaled from the papers by the median ratio.
  const g = grammarFrequency({inventory: inv, papers, newspaper: {a: 55}});
  assert.equal(g.get("a"), 55); assert.equal(g.get("b"), 55 / (GRAMMAR_TESTED + 1));
  const file = read("../n2-grammar-frequency.json");
  assert.match(file.source, /BCCWJ/); assert.ok(Object.keys(file.pn).length > 60);
  for (const key of Object.keys(file.pn)) assert.ok(inventory.grammar.some(([k, name]) => k === key && [...name].length > 1), key);
  assert.ok(src("../sw.js").includes('"./n2-grammar-frequency.json"'), "precached");
});
