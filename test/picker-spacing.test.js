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
