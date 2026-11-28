// Spacing of the ladder (29 Nov): measured on the owner's state, 280 of 603 words met in 300 rounds were never shown
// again. Words under way are due on expanding intervals, the just-due first; kanji places wait while words are due.
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {gamePool, pickRound, nextRound, climbDue, CLIMB_DUE, CLIMB_BACKLOG, stepKey, kanjiOrderOf, ROUND_SIZE} from "../n2-game.js";
import {examplesFromDecks} from "../day-radio.js";

const read = p => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const inventory = read("../n2-inventory.json");
const examples = examplesFromDecks(inventory, [read("../decks/n2-words.json"), read("../decks/n2-grammar.json")]);
const pool = gamePool({inventory, examples});
const seeded = (n = 1) => () => { n = (n * 16807) % 2147483647; return n / 2147483647; };
const t0 = 1.8e12, sk = stepKey;

test("the intervals expand: ten minutes after a word is met, then an hour, eight hours, a day, three days", () => {
  assert.deepEqual(CLIMB_DUE.map(ms => ms / 60_000), [10, 10, 60, 480, 1440, 4320]);
  assert.equal(CLIMB_BACKLOG, ROUND_SIZE);
});

test("a word just due comes before one long overdue, and a word not yet due waits behind new words", () => {
  const meanings = pool.filter(q => q.kind === "meaning" && pool.some(c => c.kind === "reading" && sk(c) === sk(q))).slice(0, 3), [justDue, longAgo, notYet] = meanings;
  const readingOf = m => pool.find(q => q.kind === "reading" && sk(q) === sk(m));
  const seen = {[justDue.id]: t0 - 11 * 60_000, [longAgo.id]: t0 - 30 * 86400_000, [notYet.id]: t0 - 2 * 60_000};
  const step = Object.fromEntries(meanings.map(m => [sk(m), 1])), wins = Object.fromEntries(meanings.map(m => [m.id, 1]));
  const small = [...meanings, ...meanings.map(readingOf), ...pool.filter(q => q.kind === "meaning").slice(10, 30)];
  const out = pickRound({pool: small, seen, wins, step, now: t0, random: seeded(1), size: 1, mix: {weak: 0, fresh: 1, known: 0}});
  assert.equal(out[0].id, readingOf(justDue).id);
  const two = pickRound({pool: small, seen, wins, step, now: t0, random: seeded(1), size: 4, mix: {weak: 0, fresh: 4, known: 0}});
  assert.ok(two.some(q => q.id === readingOf(longAgo).id), "the overdue word still comes");
  assert.ok(!two.some(q => sk(q) === sk(notYet)), "the word met two minutes ago waits");
});

test("kanji places bring no new word while ten or more words are due; they come back once the backlog is cleared", () => {
  const meanings = pool.filter(q => q.kind === "meaning" && pool.some(c => c.kind === "reading" && sk(c) === sk(q))).slice(0, 12);
  const backlog = {seen: Object.fromEntries(meanings.map(m => [m.id, t0 - 86400_000])), step: Object.fromEntries(meanings.map(m => [sk(m), 1])), wins: Object.fromEntries(meanings.map(m => [m.id, 1]))};
  assert.ok(climbDue(pool, backlog, t0) >= CLIMB_BACKLOG);
  const order = kanjiOrderOf(pool);
  for (let n = 1; n <= 5; n++) assert.equal(nextRound({pool, state: backlog, kanjiOrder: order, random: seeded(n), now: t0}).round.filter(q => q.focus).length, 0);
  const clear = {seen: {[meanings[0].id]: t0 - 86400_000}, step: {[sk(meanings[0])]: 1}, wins: {[meanings[0].id]: 1}};
  assert.ok(climbDue(pool, clear, t0) < CLIMB_BACKLOG);
  assert.ok(nextRound({pool, state: clear, kanjiOrder: order, random: seeded(1), now: t0}).round.some(q => q.focus));
});

test("a kanji-first rank holds its kanji places while words are due (an N3 player met four new items a round)", async () => {
  const {levelFile} = await import("../jlpt-levels.js");
  const man = read("../levels/manifest.json"), n3 = gamePool({inventory: read("../levels/" + man.version + "/" + levelFile("N3")), level: "N3"});
  const meanings = n3.filter(q => q.kind === "meaning" && n3.some(c => c.kind === "reading" && sk(c) === sk(q))).slice(0, 12);
  const backlog = {rank: "N3", seen: Object.fromEntries(meanings.map(m => [m.id, t0 - 86400_000])), step: Object.fromEntries(meanings.map(m => [sk(m), 1])), wins: Object.fromEntries(meanings.map(m => [m.id, 1]))};
  const kanji = {order: man.kanji.N3, examples: []};
  for (let n = 1; n <= 4; n++) {
    const {round} = nextRound({pool: n3, kanji, state: backlog, random: seeded(n), now: t0});
    assert.equal(round.filter(q => q.focus).length, 0, "no kanji place");
    assert.ok(round.filter(q => meanings.some(m => sk(m) === sk(q))).length >= 5, "the due words fill the round");
  }
  assert.ok(nextRound({pool: n3, kanji, state: {rank: "N3"}, random: seeded(1), now: t0}).round.some(q => q.focus), "a new player still gets kanji places");
});

test("a grammar piece met and not yet known is rehearsed before a new one is opened", async () => {
  const {grammarPick, grammarBlockCard} = await import("../n2-game.js");
  const cards = gamePool({inventory, examples, grammarBlocks: read("../n2-grammar-blocks.json")}).filter(grammarBlockCard);
  const block = cards.find(q => q.kind === "block"), id = block.blocks[0];
  const related = cards.filter(q => q.blocks.includes(id) && q.kind !== "block");
  const seen = {[block.id]: t0 - 5 * 3600_000, ...Object.fromEntries(related.map(q => [q.id, t0 - 5 * 3600_000]))};
  const state = {gb: {[id]: [1, 1, 0, 0, t0 - 5 * 3600_000]}, seen};
  const slot = pool.find(q => q.kind === "grammar");
  assert.equal(grammarPick({pool: cards, state, slots: [slot], skip: [], now: t0})[0].id, block.id);
});

test("a kanji card comes every round, even with words due and missed kanji waiting (owner, 29 Nov: never saw one)", async () => {
  const {kanjiCards, kanjiPick, glyphPick, GLYPH_PLACES} = await import("../n2-game.js");
  const {READINGS} = await import("../kanji-readings.js");
  const man = read("../levels/manifest.json"), glyphs = kanjiCards(READINGS, man.kanji.N3 + man.kanji.N2 + man.kanji.N1, []), order = kanjiOrderOf(pool);
  assert.equal(GLYPH_PLACES, 1);
  // A backlog of due words (kanji places held) and nine missed kanji.
  const meanings = pool.filter(q => q.kind === "meaning" && pool.some(c => c.kind === "reading" && sk(c) === sk(q))).slice(0, 12);
  const kj = Object.fromEntries([...order].slice(0, 9).map(k => [k, [1, 0, 2, 0, t0 - 86400_000, 1]]));
  const state = {kj, seen: Object.fromEntries(meanings.map(m => [m.id, t0 - 86400_000])), step: Object.fromEntries(meanings.map(m => [sk(m), 1])), wins: Object.fromEntries(meanings.map(m => [m.id, 1]))};
  for (let n = 1; n <= 5; n++) {
    const {round} = nextRound({pool, glyphs, kanjiOrder: order, state, random: seeded(n), now: t0});
    assert.equal(round.filter(q => q.kind === "kanji").length, 1, round.map(q => q.kind).join(" "));
    assert.ok(round.length <= ROUND_SIZE);
  }
  // A kanji card already seen is not shown again by this place; a recovery round has none.
  const first = glyphPick({glyphs, order, state, now: t0})[0];
  assert.notEqual(glyphPick({glyphs, order, state: {...state, seen: {...state.seen, [first.id]: t0 - 1}}, now: t0})[0].id, first.id);
  // Missed kanji take at most half the kanji places: with two places one is left to a new kanji.
  const weakState = {kj};
  const picks = kanjiPick({pool, order, state: weakState, size: 2, now: t0, glyphs, random: seeded(1)});
  assert.ok(picks.filter(q => q.why === "weak").length <= 1, picks.map(q => q.why).join(" "));
});
