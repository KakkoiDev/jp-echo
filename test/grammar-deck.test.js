// The grammar deck (owner, 5 Dec: "a grammar deck with all the grammars in N2 … in the menu, it only speedruns through
// all the grammar with example sentence and English translation and explanation").
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {grammarDeck} from "../n2-game.js";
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
  const body = js.slice(js.indexOf("function paintDeck"), js.indexOf("const deckMove") + 400);
  assert.ok(!/writeGame/.test(body), "a speedrun is reading, not recall evidence");
});
