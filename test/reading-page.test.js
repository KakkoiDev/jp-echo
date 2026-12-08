// The Reading page (owner, 8 Dec: "texts matching the current level, a New and a Read section, moved back and forth;
// scrape text online and make a level validator to rank them from N5 to N1"). The texts are private (the owner's gist);
// the logic, the validator and the cleaning are here.
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {readingShelf, setRead, isRead, mergeRead, readMinutes} from "../reading.js";
import {mergeGame} from "../sync.js";
import {freshStart} from "../n2-game.js";
import {syncOfficial, readingTexts, readingCounts, readingFile, OFFICIAL_GIST, officialIndex} from "../official-papers.js";
import {textLevel, kanjiTable} from "../text-level.js";
import {wordSpans, word} from "../words.js";
import {tadokuText, aozoraText, cut, placed, TADOKU_LEVEL, coverage, MIN_COVERAGE} from "../tools/reading-texts.mjs";
import {READINGS} from "../kanji-readings.js";

const src = p => readFileSync(new URL(p, import.meta.url), "utf8");
const texts = [{id: "a", title: "A", chars: 100, level: "N5", text: "x"}, {id: "b", title: "B", chars: 300, level: "N5", text: "y"}, {id: "c", title: "C", chars: 500, level: "N5", text: "z"}];

test("a text moves to Read and back; New keeps the built order, Read the latest first", () => {
  let st = {};
  assert.deepEqual(readingShelf(texts, st).fresh.map(t => t.id), ["a", "b", "c"]);
  st = setRead(st, "c", true, 10); st = setRead(st, "a", true, 20);
  assert.deepEqual(readingShelf(texts, st).fresh.map(t => t.id), ["b"]);
  assert.deepEqual(readingShelf(texts, st).read.map(t => t.id), ["a", "c"]);
  st = setRead(st, "a", false, 30);
  assert.ok(!isRead(st, "a")); assert.deepEqual(readingShelf(texts, st).fresh.map(t => t.id), ["a", "b"]);
  assert.deepEqual(st.read.a, {t: 30, on: false}, "back to New keeps a dated mark, so a sync cannot bring the old one back");
  assert.equal(readMinutes({chars: 1000, level: "N5"}), 4);
});

test("what was read syncs text by text, the later mark winning, and survives Start over", () => {
  assert.deepEqual(mergeRead({a: {t: 1, on: true}, b: {t: 5, on: true}}, {a: {t: 2, on: false}, b: {t: 3, on: false}, c: {t: 1, on: true}}),
    {a: {t: 2, on: false}, b: {t: 5, on: true}, c: {t: 1, on: true}});
  const merged = mergeGame({updatedAt: "2026-12-08T01:00:00Z", read: {a: {t: 9, on: true}}}, {updatedAt: "2026-12-08T02:00:00Z", read: {b: {t: 1, on: true}}});
  assert.deepEqual(Object.keys(merged.read).sort(), ["a", "b"]);
  assert.deepEqual(freshStart({read: {a: {t: 1, on: true}}, rank: "N2"}).read, {a: {t: 1, on: true}});
});

test("the reading files come from the private gist with the papers, one per level", async () => {
  const doc = {level: "N4", texts: [{id: "tadoku-1", title: "T", text: "本を読みます。", chars: 7, level: "N4"}]};
  const fetchImpl = async u => new Response(JSON.stringify(u.includes("/gists?") ? [{id: "g", description: OFFICIAL_GIST, updated_at: "x"}] : {files: {[readingFile("N4")]: {content: JSON.stringify(doc)}, "notes.json": {content: "{}"}}}));
  const m = new Map(), store = {getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v)};
  const all = new Map(), caches = {open: async n => { if (!all.has(n)) all.set(n, new Map()); const c = all.get(n); return {put: async (k, r) => c.set(k, await r.text()), match: async k => c.has(k) ? new Response(c.get(k)) : undefined}; }};
  await syncOfficial({token: "t", fetchImpl, store, caches});
  assert.deepEqual(readingCounts(officialIndex(store)), {N4: 1});
  assert.equal((await readingTexts("N4", caches))[0].id, "tadoku-1");
  assert.deepEqual(await readingTexts("N1", caches), []);
  // A device that synced before the reading files (v373: no `reading` in its index) looks again at once.
  const m2 = new Map([["echo-official", JSON.stringify({papers: {}, updated: "x", checked: Date.now()})]]), store2 = {getItem: k => m2.get(k) ?? null, setItem: (k, v) => m2.set(k, v)};
  await syncOfficial({token: "t", fetchImpl, store: store2, caches});
  assert.deepEqual(readingCounts(officialIndex(store2)), {N4: 1});
});

test("the level validator tells a first reader from a newspaper", () => {
  const kanji = kanjiTable(JSON.parse(src("../levels/manifest.json")).kanji);
  const level = t => textLevel(t, {wordSpans, word, kanji}).level;
  assert.equal(level("これは花です。赤い花です。春の花です。私は花が好きです。"), "N5");
  const hard = level("政府は経済の停滞を受け、財政出動の規模を拡大する方針を固めた。野党は財源の裏付けが乏しいと批判し、審議は紛糾している。");
  assert.ok(["N2", "N1", "N1+"].includes(hard), hard);
  // A place name's jōyō kanji reads at its school grade, not past N1 (大阪, 福岡 put graded readers there).
  const graded = kanjiTable(JSON.parse(src("../levels/manifest.json")).kanji, READINGS);
  assert.equal(graded.get("阪"), "N3"); assert.equal(graded.get("日"), "N5");
  assert.notEqual(textLevel("大阪に行きました。福岡にも行きました。電車で行きました。", {wordSpans, word, kanji: graded}).level, "N1+");
});

test("a graded reader stays within one level of its publisher's grade", () => {
  assert.equal(TADOKU_LEVEL[0], "N5");
  assert.equal(placed("N1", "N5"), "N4"); assert.equal(placed("N5", "N2"), "N3"); assert.equal(placed("N3", "N3"), "N3");
  assert.equal(placed("N1+", undefined), "N1+", "no publisher grade: the validator alone");
});

test("cleaning: Tadoku's furigana lines and credits out, Aozora's ruby and notes out, long texts cut at a sentence", () => {
  const pages = ["はな いろ\n花と色", "《多読の読み方》\nrules", "あか\n赤い！\nちゅーりっぷ\nこれは「チューリップ」です。\n─1─\nとうきょうと ぶんきょう く\n東京都文京区 六義園（上）\nなまえ\n名前は「ふじ」\nです。", "2018年1月16日 発行\nクリエイティブ・コモンズ"];
  assert.equal(tadokuText(pages), "赤い！\nこれは「チューリップ」です。\n名前は「ふじ」です。");
  const aoz = "ごん狐\n新美南吉\n\n-------------------------------------------------------\n【テキスト中に現れる記号について】\n-------------------------------------------------------\n\n　これは、私《わたし》が小さいときに｜村《むら》の茂平［＃「茂平」に傍点］というおじいさんからきいたお話です。\n\n底本：「新美南吉童話集」岩波文庫";
  assert.equal(aozoraText(aoz), "これは、私が小さいときに村の茂平というおじいさんからきいたお話です。");
  assert.equal(cut("あいう。えおか。きくけこさしすせそ", 12), "あいう。えおか。");
  assert.equal(tadokuText(["t", "肉にくを食たべます。\n語彙数 15"], new Map([["肉", "にく"], ["食", "しょく"]])), "肉を食たべます。", "a glued reading out, the colophon out");
  assert.ok(coverage("ある日、キツネがツルに言いました。今日、ぼくの家で、ご飯を食べませんか。", wordSpans) > MIN_COVERAGE);
  assert.ok(coverage("引一越年前、小学私は、校四香東年葉よせこんにちは。京生いでまかうですしらす。", wordSpans) < MIN_COVERAGE, "a scrambled layer is left out");
});

test("the screens: a Menu item, New and Read, a reader with furigana and a way back; nothing private in the repository", () => {
  const html = src("../n2-mock.html"), js = src("../n2-mock.js");
  for (const id of ["game-shelf-open", "game-shelf-level", "game-shelf-tab", "game-shelf-list", "game-reader-text", "game-reader-mark", "game-reader-furigana"]) assert.ok(html.includes('id="' + id + '"'), id);
  assert.ok(js.includes('["game-shelf", "reading"]') && js.includes('["game-reader", "reader"]'));
  assert.ok(js.includes("readingPanel(rankOf(readGame()))"), "opens on the player's level");
  assert.ok(js.includes("#game-reader-text p"), "a word in a text can go to the learning queue");
  assert.ok(src("../sw.js").includes('"./reading.js"'));
  assert.ok(src("../.gitignore").includes("\nprivate/\n"));
});

test("mixed spellings are counted as the listed whole word, not as a harder fragment", () => {
  const entries = {"友": {id: 1, jlpt: "N3"}, "子": {id: 2, jlpt: "N3"}, "友達": {id: 3, jlpt: "N5"}, "子供": {id: 4, jlpt: "N5"}};
  const word = id => Object.values(entries).find(w => w.id === id);
  const wordSpans = text => [...text.matchAll(/友達|子供|友|子/g)].map(m => ({start: m.index, end: m.index + m[0].length, id: entries[m[0]].id}));
  const kanji = new Map([["友", "N5"], ["子", "N5"]]);
  const result = textLevel("友だちと子ども。", {wordSpans, word, kanji});
  assert.equal(result.by.words, "N5");
  assert.equal(result.by.kanji, "N5", "count the printed kanji, not the normalized spelling");
  assert.equal(result.kanjiWords, 2);
});
test("the Reading shelf remains reachable before sync and rejects stale level loads", () => {
  const js = src("../n2-mock.js"), html = src("../n2-mock.html");
  assert.ok(js.includes('$("game-shelf-open").hidden = false'));
  assert.ok(html.includes('id="game-shelf-open" type="button">'));
  assert.ok(js.includes('request !== readingRequest || root.dataset.mode !== "reading"'));
  assert.ok(js.includes("Sync now. If progress sync fails"));
});
