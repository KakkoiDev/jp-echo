// The owner's ten screenshots of 29–30 Nov (sent through the DropBox room): each fix held here.
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {rubySegments} from "../core.js";
import {gamePool, readSeconds, READ_RATE, READ_MAX, SECONDS} from "../n2-game.js";
import {examplesFromDecks} from "../day-radio.js";

const read = p => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const src = p => readFileSync(new URL(p, import.meta.url), "utf8");
const inventory = read("../n2-inventory.json"), deck = read("../decks/n2-words.json");

test("1, 6: the last row of a parts list has no rule under it", () => {
  assert.ok(src("../styles.css").includes(".qr-grammar-parts>:nth-last-child(-n+2){border-bottom:0}"));
});

test("2: a word's reading is never joined into a longer compound in its deck sentence (学級 in 学級閉鎖)", () => {
  const joined = [];
  for (const c of deck.sentences) {
    const m = /^n2-word-(\d+)$/.exec(c.id); if (!m) continue;
    const [word, reading] = inventory.words[+m[1]];
    for (const seg of rubySegments(c.target)) if (seg.reading && seg.text !== word && seg.text.includes(word) && (seg.reading.startsWith(reading) || seg.reading.endsWith(reading))) joined.push(c.id + " " + seg.text);
  }
  assert.deepEqual(joined, []);
  assert.ok(deck.sentences.find(c => c.id === "n2-word-430").target.includes("学級【がっきゅう】閉鎖【へいさ】"));
});

test("3: a passage shows its question first, held at the top, and each passage starts from its top", () => {
  const mock = src("../n2-mock.js");
  assert.ok(mock.includes('$("game-sentence").replaceChildren(el("span", {class: "qr-ask top", text: q.prompt}), q.sentence); $("game-sentence").scrollTop = 0; root.scrollTop = 0;'));
  assert.match(src("../styles.css"), /\.qr-sent \.qr-ask\.top\{position:sticky;top:0/);
});

test("4: a conversation asks its question first, whatever the 問題", () => {
  const mock = src("../n2-mock.js");
  assert.ok(mock.includes("return [...ask, ...script, ...ask];") && mock.includes("playScript(q.paper.lines || dialogLines(q.paper))"));
});

test("5, 7: the review of a passage, a conversation or a Same meaning card shows what was asked", () => {
  assert.ok(src("../n2-mock.js").includes('const question = q.ask || (["sprint", "dialog"].includes(q.kind) ? q.prompt : q.kind === "para" ? q.sentence : "");'));
});

test("8, 9, 10: long cards and build cards have time to read", () => {
  assert.equal(READ_RATE, 7); assert.equal(READ_MAX, 30);
  assert.equal(readSeconds(["あ".repeat(70)], 8), 10); assert.equal(readSeconds(["あ"], 8), 8); assert.equal(readSeconds(["あ".repeat(500)], 8), 30);
  const examples = examplesFromDecks(inventory, [deck, read("../decks/n2-grammar.json")]);
  const pool = gamePool({inventory, examples, grammarBlocks: read("../n2-grammar-blocks.json"), extras: {paraphrase: read("../n2-paraphrase.json").items}});
  const para = pool.filter(q => q.kind === "para");
  assert.ok(para.every(q => q.seconds >= readSeconds([q.sentence, q.answer, ...q.wrong], SECONDS.para)));
  assert.ok(para.some(q => q.seconds > SECONDS.para), "a five-sentence card gets more than the old eight seconds");
  const build = pool.find(q => q.kind === "build" && q.id.includes("越した"));
  assert.ok(build.seconds > SECONDS.grammar && build.seconds <= 10, String(build.seconds));
});
