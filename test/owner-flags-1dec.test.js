// The owner's flags of 1 Dec: お～願う underlined the verb 書き as if it were the pattern; glossed parts showed on the card
// before answering; および ("isn't it 'to call'?") had no breakdown.
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {gamePool} from "../n2-game.js";
import {examplesFromDecks} from "../day-radio.js";
import {exampleSegments} from "../n2-delayed.js";

const read = p => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const src = p => readFileSync(new URL(p, import.meta.url), "utf8");
const inventory = read("../n2-inventory.json");
const examples = examplesFromDecks(inventory, [read("../decks/n2-words.json"), read("../decks/n2-grammar.json")]);
const pool = gamePool({inventory, examples, grammarBlocks: read("../n2-grammar-blocks.json")});

test("お～願う underlines お and 願います, never the verb in its slot", () => {
  const q = pool.find(c => c.id === "g:お-願う");
  const marked = exampleSegments(q.sentence, [q.needle]).filter(s => s.mark).map(s => s.text).join("|");
  assert.ok(!/書/.test(marked), marked);
  assert.ok(/お/.test(marked) && /願/.test(marked), marked);
  assert.match(q.pieces.parts[0].gloss, /verb stem/);
});

test("および is taken apart as 及ぶ's stem, not 呼び", () => {
  const q = pool.find(c => c.id === "g:および");
  assert.deepEqual(q.pieces.parts.map(p => p.text), ["およ", "び"]);
  assert.match(q.pieces.literal, /not yobi/);
});

test("no glossed parts on a card before the answer; pieces are taught after a miss only", () => {
  const js = src("../n2-mock.js");
  assert.ok(js.includes("parts.hidden = true;"));
  assert.ok(js.includes('const teach = outcome !== "right";'));
  for (const line of js.split("\n").filter(l => l.includes('text: "piece by piece"}), q.') && l.includes("line.className"))) assert.match(line, /if \(teach && /, line.trim().slice(0, 80));
});

test("a passage is plain while asked; the review of a miss coaches with the signpost that led to the answer", () => {
  const js = src("../n2-mock.js"), css = src("../styles.css");
  assert.ok(!js.includes("signNodes"), "no connective marks in play");
  assert.ok(js.includes('el("span", {class: "qr-ask top", text: q.prompt}), q.sentence)'));
  assert.ok(js.includes("signCoach(q.sentence, sol.ja, q.prompt) || MAP_HINT"));
  // The marked word never takes the 40 px sign square's class (the なお box on the owner's screen).
  assert.ok(css.includes(".qr-signword{") && !js.includes('class: "qr-sign"'));
});

// Owner, 5 Dec: ★ is not always third, so the trick builds the whole line from both ends and counts to ★.
test("a missed ★ card teaches the trick with its own tiles: both ends, the whole line, then count to ★", async () => {
  const {orderTrick} = await import("../n2-game.js");
  const line = orderTrick({lead: "雨が強くなってきたので、", tiles: ["今日の", "試合は", "中止せ", "ざるを得ない"], tail: "だろう。", star: 0});
  assert.equal(line, "Trick: build the whole line, then count to ★. Only 「今日の」 can follow 「雨が強くなってきたので」; only 「ざるを得ない」 can come before 「だろう」; the middle follows. Order: 「今日の」 「試合は」 「中止せ」 「ざるを得ない」. ★ is the first blank: 「今日の」.");
  const cards = gamePool({inventory, examples, extras: {ordering: read("../n2-ordering.json").items}}).filter(q => q.kind === "order");
  assert.ok(cards.length > 100 && cards.every(q => q.solution.why.startsWith("Trick:") && q.solution.why.includes("「" + q.answer.replace(/[。、]+$/, "") + "」")));
});

test("a long review keeps Hold and Next pinned to the bottom", () => {
  assert.match(src("../styles.css"), /#game-review>\.qr-acts\{position:sticky;bottom:0;/);
});
