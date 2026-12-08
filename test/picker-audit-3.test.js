// The outside picker audit of 29 Nov (picker-audit-findings.md): each of its seven bugs, held here.
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {gamePool, nextRound, pickRound, rememberAnswer, rememberRound, inSlump, ladderGate, stepAfter, stepKey, bossSet, exposedPapers, sprintCards, sprintRound,
  readingBlock, kanaCards, grammarPick, ROUND_SIZE, WARM_UP, LADDER_PLACES, JUST_PLAYED, STEP_REST, SPRINT, flagCard} from "../n2-game.js";
import {levelFile} from "../jlpt-levels.js";
import {examplesFromDecks} from "../day-radio.js";

const read = p => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const inventory = read("../n2-inventory.json");
const examples = examplesFromDecks(inventory, [read("../decks/n2-words.json"), read("../decks/n2-grammar.json")]);
const ids = Object.keys(read("../n2-sets/index.json"));
const sets = ids.map(id => read("../n2-sets/" + id + ".json"));
const keys = read("../n2-sets/keys.json");
const seeded = (n = 1) => () => { n = (n * 16807) % 2147483647; return n / 2147483647; };
const pool = gamePool({inventory, examples});
const t0 = 1.8e12, sk = stepKey;

test("1. practice never shows the next boss's paper, and a paper practice has shown is not a fresh boss", () => {
  const boss = bossSet({sets: ids, attempts: []});
  const block = readingBlock({sets, keys, avoid: boss.id});
  assert.ok(block.length && block.every(q => !q.id.includes(boss.id + "#")), "Today's reading avoids the boss");
  const sprint = sprintCards({sets, keys, random: seeded(1), avoid: boss.id});
  assert.ok(sprint.length && sprint.every(q => !q.id.includes(boss.id + "#")), "the Sprint avoids the boss");
  // Once a paper's passage has been read, the boss moves on to a paper no practice has shown.
  const exposed = exposedPapers({["rd:" + boss.id + "#57"]: 1});
  assert.deepEqual([...exposed], [boss.id]);
  assert.notEqual(bossSet({sets: ids, attempts: [], exposed}).id, boss.id);
  // Practice takes papers already exposed first.
  const seen = {[sprint.at(-1).id]: 1}, paper = sprint.at(-1).id.slice(3).split("#")[0];
  assert.ok(sprintCards({sets, keys, seen, random: seeded(2)})[0].id.startsWith("sp:" + paper + "#"));
});

const won = n => { const cards = pool.filter(q => q.kind === "meaning").slice(0, n); return {wins: Object.fromEntries(cards.map(q => [q.id, 1])), seen: Object.fromEntries(cards.map(q => [q.id, t0 - 86400_000]))}; };

test("2. a recovery round never re-asks the round just played, keeps to its new-item budget, and comes once", () => {
  let st = won(60);
  const first = nextRound({pool, state: st, random: seeded(1), now: t0}).round;
  for (const q of first) st = rememberAnswer(st, {q, outcome: "wrong", now: t0});
  st = rememberRound({...st, comeback: []}, {score: 0, questions: first, misses: 10, scored: 10, now: t0});
  assert.ok(inSlump(st));
  const next = nextRound({pool, state: st, random: seeded(2), now: t0 + 60_000});
  assert.equal(next.recovery, true);
  const played = new Set(first.map(sk));
  assert.ok(next.round.every(q => !played.has(sk(q))), "nothing from the round just played");
  const lastOf = q => Math.max(0, ...pool.filter(c => sk(c) === sk(q)).map(c => st.seen?.[c.id] || 0));
  assert.ok(next.round.filter(q => !lastOf(q)).length <= WARM_UP.mix.fresh, "at most the warm-up's new items");
  // One recovery round, then back to a normal round even after another bad one.
  const after = rememberRound(st, {score: 0, questions: next.round, misses: 8, scored: 10, now: t0 + 120_000, recovery: true});
  assert.equal(inSlump(after), false);
  // A player with almost nothing won gets a normal round, not a one-card recovery.
  const fresh = nextRound({pool, state: {history: [{n: 10, right: 1}]}, random: seeded(3), now: t0});
  assert.equal(fresh.recovery, false); assert.equal(fresh.round.length, ROUND_SIZE);
  // The recovery rung looks down, never up: a won meaning and a missed definition give the meaning.
  const item = pool.find(q => q.kind === "definition"), mean = pool.find(q => q.kind === "meaning" && sk(q) === sk(item));
  const gate = ladderGate([mean, item], {[sk(item)]: 2}, {calm: true, history: {wins: {[mean.id]: 1}, tried: {[item.id]: 1}, missed: {[item.id]: 1}}});
  assert.ok(gate(mean) && !gate(item));
});

test("3. with the sound off a word climbs past listen, and its listen card is owed once the sound is back", () => {
  const listen = pool.find(q => q.kind === "listen" && pool.some(c => c.kind === "definition" && sk(c) === sk(q))), item = sk(listen), kinds = pool.filter(q => sk(q) === item);
  const muted = kinds.filter(q => q.kind !== "listen"), def = muted.find(q => q.kind === "definition");
  // Step at listen (2), sound off: definition is the rung asked; answered right the step passes listen.
  const st = {step: {[item]: 2}};
  assert.ok(ladderGate(muted, st.step)(def));
  const step = stepAfter(st, def, true);
  assert.ok(step[item] > 3);
  // Sound back on: listen, never answered, is the rung.
  const gate = ladderGate(kinds, step, {history: {tried: {[def.id]: 1}, wins: {[def.id]: 1}, missed: {}}});
  assert.ok(gate(listen) && !gate(def));
  // Once answered it is no longer owed.
  const later = ladderGate(kinds, step, {history: {tried: {[def.id]: 1, [listen.id]: 1}, wins: {[def.id]: 1, [listen.id]: 1}, missed: {}}});
  assert.ok(!later(listen));
});

test("4. a recovery round finds a missed card from a kanji place's examples, one per item", () => {
  const other = gamePool({inventory: read("../levels/" + read("../levels/manifest.json").version + "/" + levelFile("N3")), level: "N3"});
  const missed = other.find(q => q.kind === "meaning"), twin = other.find(q => sk(q) === sk(missed) && q.id !== missed.id);
  const st = {...won(60), history: [{n: 10, right: 2}], comeback: [missed.id, ...(twin ? [twin.id] : [])]};
  // Through kanji.examples (the shape a kanji-first rank passes).
  const withExamples = nextRound({pool, state: st, random: seeded(4), now: t0, kanjiOrder: "", kanji: {examples: other}});
  const back = withExamples.round.filter(q => q.comeback);
  assert.equal(back.filter(q => sk(q) === sk(missed)).length, 1, "the miss comes back, once");
});

test("5. at N5 kana places come first and the ladder keeps its places at a kanji-first rank", () => {
  const manifest = read("../levels/manifest.json"), n5 = gamePool({inventory: read("../levels/" + manifest.version + "/" + levelFile("N5")), level: "N5"});
  const order = manifest.kanji.N5, kana = kanaCards();
  for (let n = 1; n <= 5; n++) {
    const {round} = nextRound({pool: n5, kanji: {order, examples: []}, kana, state: {}, random: seeded(n), now: t0});
    assert.ok(round.length <= ROUND_SIZE);
    const kanaN = round.filter(q => q.kind === "kana").length, ladder = round.filter(q => q.kind !== "kana" && !q.focus && q.kind !== "kanji").length;
    assert.ok(kanaN > 0, "kana places");
    assert.ok(ladder >= Math.min(LADDER_PLACES, ROUND_SIZE - kanaN), "ladder places survive: " + round.map(q => q.kind + (q.focus ? "*" : "")).join(" "));
  }
});

test("6. a flagged passage question stays out of the Sprint and Today's reading", () => {
  const sprint = sprintCards({sets, keys, random: seeded(1)}), flagged = sprint[0].id;
  assert.ok(!sprintCards({sets, keys, random: seeded(1), flags: {[flagged]: t0}}).some(q => q.id === flagged));
  const block = readingBlock({sets, keys});
  const blockFlag = {[block[0].id]: t0};
  const other = readingBlock({sets, keys, flags: blockFlag});
  assert.ok(other.length && !other.some(q => block.some(b => b.id === q.id)), "the whole block gives way to another");
  const st = flagCard({}, flagged, t0);
  assert.ok(st.flags?.[flagged]);
});

test("7. rests hold when a pool runs dry: no card of a word asked within STEP_REST, a pattern's piece waits, the Sprint keeps its cap", () => {
  const word = pool.find(q => q.kind === "reading"), mean = pool.find(q => q.kind === "meaning" && sk(q) === sk(word));
  const tiny = [mean, word];
  const out = pickRound({pool: tiny, seen: {[mean.id]: t0 - 60_000}, wins: {[mean.id]: 1}, step: {[sk(word)]: 1}, now: t0, random: seeded(1)});
  assert.ok(!out.some(q => q.id === word.id), "a reading a minute after its meaning: " + out.map(q => q.id).join(" "));
  assert.ok(!out.some(q => q.id === mean.id), "nor the card just played");
  // grammarPick: a build of a pattern whose grammar card was shown five minutes ago waits.
  const blocks = gamePool({inventory, examples, grammarBlocks: read("../n2-grammar-blocks.json")});
  const build = blocks.find(q => q.kind === "build"), slot = pool.find(q => q.kind === "grammar" && sk(q) !== sk(build));
  if (build && slot) {
    const state = {gb: Object.fromEntries(build.blocks.map(id => [id, [1, 0, 0, 0, 0, 0]])), seen: {}};
    const itemSeen = new Map([[sk(build), t0 - 5 * 60_000]]);
    const got = grammarPick({pool: [build], state, slots: [slot], skip: [], now: t0, itemSeen})[0];
    assert.notEqual(got.id, build.id);
  }
  // The Sprint never takes more than SPRINT.perKind of a kind, even with one kind only.
  const para = gamePool({inventory, extras: {paraphrase: read("../n2-paraphrase.json").items}}).filter(q => q.kind === "para");
  if (para.length) {
    const r = sprintRound({passages: [], pool: para, random: seeded(1), now: t0});
    assert.ok(r.length <= SPRINT.perKind, String(r.length));
  }
  assert.ok(JUST_PLAYED < STEP_REST);
});

test("a skipped boss marks its run and leaves the new run counting (owner, 29 Nov)", async () => {
  const {skipBoss, takeBoss, bossProgress} = await import("../n2-game.js");
  let st = takeBoss({answered: 1000, total: 5000}, {set: "n2-set-4", attemptId: "a1", now: t0});
  st = {...st, answered: 1030};
  const after = skipBoss(st, {attemptId: "a1", now: t0 + 3600_000});
  assert.ok(after.runs.at(-1).skipped);
  assert.equal(after.bossFrom, 1000, "the new run counts from the boss");
  assert.deepEqual([bossProgress(after).done, bossProgress(after).open], [25000, false], "v371: the bar stays spent (half of it), so the boss does not open again at once");
});

test("the mini-boss has conversations to hear: papers not sat, never the next boss, only with deciding lines (owner, 29 Nov)", async () => {
  const {dialogCards, DIALOG, LONG_KINDS} = await import("../n2-game.js");
  const boss = bossSet({sets: ids, attempts: []});
  const cards = dialogCards({sets, keys: keys.keys, random: seeded(1), avoid: boss.id, sat: new Set(["n2-set-5"])});
  assert.ok(cards.length > 100, String(cards.length));
  for (const q of cards) {
    assert.equal(q.kind, "dialog"); assert.ok(DIALOG.mondai.includes(q.paper.mondai));
    assert.ok(!q.id.includes(boss.id + "#") && !q.id.includes("n2-set-5#"), q.id);
    assert.ok(q.solution.ja && q.say === q.solution.ja, "the review shows and says the deciding lines");
    assert.equal(q.fixed.length, 4); assert.ok(q.fixed.includes(q.answer));
  }
  assert.ok(LONG_KINDS.has("dialog"), "never in a round");
  // In the Sprint: three passages, two conversations, five long cards, spread.
  const passages = [1, 2, 3].map(i => ({id: "sp:" + i, kind: "sprint"}));
  const long = gamePool({inventory, extras: {paraphrase: read("../n2-paraphrase.json").items, pairs: read("../n2-pairs.json").items, ordering: read("../n2-ordering.json").items}});
  const r = sprintRound({passages, dialogs: cards.slice(0, 5), pool: long, random: seeded(2), now: t0});
  assert.equal(r.length, 10); assert.equal(r.filter(q => q.kind === "dialog").length, SPRINT.listen); assert.equal(r.filter(q => q.kind === "sprint").length, SPRINT.size);
  assert.notEqual(r[0].kind, "dialog");
  // A conversation heard counts as practice exposure of its paper; its miss is not kept.
  assert.deepEqual([...exposedPapers({[cards[0].id]: 1})], [cards[0].id.slice(3).split("#")[0]]);
  const st = rememberAnswer({}, {q: cards[0], outcome: "wrong", now: t0});
  assert.ok(!(st.comeback || []).includes(cards[0].id) && !(st.sprintBack || []).includes(cards[0].id));
  // The screen plays the script once, with the clock after it, and stops it on every way out.
  const mock = readFileSync(new URL("../n2-mock.js", import.meta.url), "utf8");
  assert.ok(mock.includes("(dialog ? playScript(q.paper.lines || dialogLines(q.paper)).then(() => !!window.speechSynthesis) : speakAndWait("));
  assert.ok(mock.includes("hears: hears(), pool: n2Pool"), "the mini exam hears talks only where the device can speak");
  assert.ok(!/window\.speechSynthesis\?\.cancel\(\); home\(\)/.test(mock), "leaving stops the script, not only the current line");
});
