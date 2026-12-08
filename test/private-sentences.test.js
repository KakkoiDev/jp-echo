// Bunpro's and Tatoeba's sentences in Quick round (owner, 8 Dec: "now do the Bunpro and Tatoeba sentences"; "I'm back
// in N5, but grammar and kanji are N5 too?"). The sentences are the owner's, private (the secret gist); the cards here.
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {bunproCards, withTatoeba, BUNPRO_PER_POINT} from "../n2-game.js";
import {bunproSentence, hasBunproSentences} from "../tools/example-sentences.mjs";
import {pickSentences} from "../tools/example-sentences.mjs";

const src = p => readFileSync(new URL(p, import.meta.url), "utf8");
const point = (order, title, answer, extra = {}) => ({order, title, meaning: title + " meaning", sentences: [{ja: "本" + answer + "。", gap: "本（　）。", answer, en: "en " + title, also: [], wrong: [], ...extra}]});

test("a Bunpro sentence keeps its gap, its answer, the answers Bunpro accepts and the wrong ones with Bunpro's reason", () => {
  const s = bunproSentence({content: "私（わたし）____。", answer: "だ", kanji_answer: "だ", translation: "It <strong>is</strong> me.",
    alternate_answers: {"です": {en: "polite"}}, wrong_answers: {"ます": {en: "a verb ending"}}});
  assert.deepEqual(s, {ja: "私だ。", gap: "私（　）。", answer: "だ", also: [{text: "です", why: "polite"}], wrong: [{text: "ます", why: "a verb ending"}], en: "It is me."});
  assert.equal(bunproSentence({content: "no gap", answer: "x"}), null);
});

test("Bunpro's points are gap cards of the rank: never an accepted answer or a piece of the answer among the choices, no recall target", () => {
  const pts = [point(0, "だ", "だ", {also: [{text: "です"}], wrong: [{text: "ます", why: "verb"}, {text: "わたしだ"}]}), point(1, "です", "です"), point(2, "か", "か"), point(3, "は", "は"), point(4, "の", "の")];
  const cards = bunproCards(pts, "N5"), da = cards.find(c => c.prompt === "だ");
  assert.equal(da.kind, "gap"); assert.equal(da.target, null); assert.equal(da.item, "bp:N5:だ"); assert.equal(da.level, "N5");
  assert.ok(!da.wrong.includes("です") && !da.wrong.includes("わたしだ"));
  assert.equal(da.wrong[0], "ます", "Bunpro's own wrong answer first"); assert.deepEqual(da.why, [{text: "ます", why: "verb"}]);
  assert.equal(da.solution.ja, "本だ。");
  const many = bunproCards([{...pts[0], sentences: Array.from({length: 9}, () => pts[1].sentences[0])}, ...pts.slice(1)], "N5");
  assert.equal(many.filter(c => c.item === "bp:N5:だ").length, BUNPRO_PER_POINT);
});

test("a word card with no sentence takes Tatoeba's; one with its own keeps it", () => {
  const out = withTatoeba([{kind: "meaning", solution: {word: "本"}}, {kind: "meaning", solution: {word: "犬", ja: "犬がいる。"}}], {本: ["本を読む。", "I read."], 犬: ["x", "y"]});
  assert.deepEqual(out[0].solution, {word: "本", ja: "本を読む。", en: "I read.", source: "Tatoeba"});
  assert.equal(out[1].solution.ja, "犬がいる。");
  const pairs = [{id: 1, ja: "本を読みました。", en: "a", words: ["本"]}, {id: 2, ja: "本があります。", en: "b", words: ["本"]}, {id: 3, ja: "経済の本です。", en: "c", words: ["経済", "本"]}, {id: 4, ja: "経済はむずかしい。", en: "d", words: ["経済"]}];
  assert.deepEqual(pickSentences(pairs, [{word: "本", level: "N5"}, {word: "経済", level: "N5"}], p => p.id === 3 ? "N3" : "N5"), {本: ["本があります。", "b"], 経済: ["経済はむずかしい。", "d"]}, "the shortest at the word's level or under");
});

test("the game takes them at every rank, and the Menu's decks follow the rank", () => {
  const js = src("../n2-mock.js");
  assert.ok(js.includes("withTatoeba([...cards, ...bunproCards(await bunproPoints(level), level)], await tatoebaWords(level))"));
  assert.ok(js.includes("levelPools.set(l, await privateCards(gamePool("));
  assert.ok(js.indexOf("syncOfficial({token: settings.gistToken})") < js.indexOf("let n2Cards = await readPool"), "the gist is looked at before any pool is built");
  assert.ok(js.includes('if (level !== "N2") return (await bunproPoints(level))'), "grammar deck: the rank's Bunpro points");
  assert.ok(js.includes(': levelKanji[level] || ""'), "kanji deck: the rank's kanji");
  assert.ok(js.includes('$("game-title").textContent = d.title + " · " + level'));
});

test("Settings → Sync now: the new version, the progress and the private gist at once, no hourly wait", () => {
  const js = src("../n2-mock.js"), html = src("../n2-mock.html");
  assert.ok(html.includes('id="game-set-sync"') && html.includes('id="game-sync-line"'));
  const handler = js.slice(js.indexOf('$("game-set-sync").onclick'), js.indexOf('$("game-set-sync").onclick') + 2600);
  assert.ok(handler.includes("checkUpdate(true)") && handler.includes("autoSync.syncNow()") && handler.includes("syncOfficial({token, home: gistSettings().gist, force: true})") && handler.includes("gistSettings().token"));
  assert.ok(handler.includes("syncState().lastError"), "a joined sync's error is shown, never \"progress synced\"");
  assert.ok(handler.indexOf("applyUpdate()") > 0, "a waiting version is applied: the person asked for it");
});

test("empty or corrupt Bunpro entries are retried rather than considered cached", () => {
  assert.equal(hasBunproSentences(null), false);
  assert.equal(hasBunproSentences({sentences: []}), false);
  assert.equal(hasBunproSentences({sentences: [{}]}), false);
  assert.equal(hasBunproSentences({sentences: [{ja: "これは本です。", gap: "これは（　）。", answer: "本です"}]}), true);
});
