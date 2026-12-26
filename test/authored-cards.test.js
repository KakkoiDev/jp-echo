import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync, existsSync} from "node:fs";
import {gamePool, choicesFor, nextRound, rememberAnswer, answerSpeech, SECONDS, KIND_LABEL, KIND_SKILL, orderStar, LONG_KINDS} from "../n2-game.js";
import {CONNECTIVES, OVERLAP, jobOf} from "../n2-connectives.js";
import {SET_EDITIONS, SETS_EDITION, TURNED, asSat, editionOf, realisticPaperId, sameQuestions} from "../n2-forms.js";

const read = p => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const src = p => readFileSync(new URL(p, import.meta.url), "utf8");
const has = p => existsSync(new URL(p, import.meta.url));
const inventory = read("../n2-inventory.json");
const plain = s => String(s || "").replace(/【[^】]*】/g, "");
const seeded = (n = 1) => () => { n = (n * 16807) % 2147483647; return n / 2147483647; };
const items = f => has(f) ? read(f).items : [];
const extras = {paraphrase: items("../n2-paraphrase.json"), pairs: items("../n2-pairs.json"), ordering: items("../n2-ordering.json"), pieces: has("../n2-word-pieces.json") ? read("../n2-word-pieces.json").pieces : {}, gapWrong: has("../n2-gap-wrong.json") ? read("../n2-gap-wrong.json").wrong : {}};
const pool = gamePool({inventory, extras});

test("sentence order (問題8): four tiles, the one on ★; only items a second reader rebuilt the same way", () => {
  const cards = pool.filter(q => q.kind === "order");
  assert.ok(cards.length >= 100, "the file holds what passed the blind rebuild");
  assert.equal(SECONDS.order, 8); assert.equal(KIND_LABEL.order, "Sentence order · ★"); assert.equal(KIND_SKILL.order, "grammar");
  for (const q of cards) {
    assert.equal(q.tiles.length, 4); assert.equal(q.star, orderStar(q.id.slice(3))); assert.equal(q.answer, q.tiles[q.star]); assert.deepEqual([...q.wrong].sort(), q.tiles.filter((_, i) => i !== q.star).sort());
    assert.equal(q.prompt.split(/＿＿|★/).length, 5); assert.equal([...q.prompt.matchAll(/＿＿|★/g)].findIndex(m => m[0] === "★"), q.star, "the ★ drawn where the answer is");
    assert.equal(q.lead + q.tiles.join("") + q.tail, q.sentence, q.id); assert.equal(q.sentence, plain(q.solution.ja));
    assert.equal(new Set(choicesFor(q, seeded(2), .5).choices).size, 4); assert.ok(!q.practice && q.target === null);
    assert.ok(q.solution.meaning && !/[ぁ-んァ-ヶ一-龯]/.test(q.solution.meaning), q.id + ": its English");
    assert.equal(q.say, q.solution.ja, "the whole sentence is spoken in the review, with its readings");
  }
  assert.ok(!cards.some(q => q.id === "or:or-025"), "an item with a second possible order is not asked");
  // Owner, 5 Dec: ★ is on any blank on the real paper, so the cards put it on every blank, none much more than another.
  const at = [0, 1, 2, 3].map(i => cards.filter(q => q.star === i).length);
  assert.ok(at.every(n => n >= cards.length / 8), "every blank carries ★: " + at);
  const js = src("../n2-mock.js");
  assert.ok(js.includes('if (q.kind === "order") $("game-sentence").replaceChildren(q.lead, ...[0, 1, 2, 3].flatMap(i =>'));
  assert.ok(js.includes('if (q.kind === "order") $("game-sentence").replaceChildren(q.lead, ...q.tiles.map((t, i) => i === (q.star ?? 2) ? el("u", {class: "n2-mark", text: t}) : t), q.tail);'));
});

test("clause pairs: a gap between two short clauses, wrong choices from jobs that cannot stand in", () => {
  const cards = pool.filter(q => q.kind === "pair");
  assert.ok(cards.length >= 150, "what passed the blind test");
  assert.equal(SECONDS.pair, 6); assert.equal(KIND_SKILL.pair, "reading");
  for (const q of cards) {
    const job = jobOf(q.answer), blocked = new Set(OVERLAP[job] || [job]);
    assert.equal(q.sentence.split("（　）、").length, 2, q.id); assert.ok(!q.sentence.includes(q.answer), q.id);
    for (const w of q.wrong) assert.ok(!blocked.has(jobOf(w)), q.id + ": " + w + " could do the same job");
    assert.ok(q.wrong.length >= 3 && !q.en, "no English on the card: it would name the relation");
    assert.equal(answerSpeech(q), q.answer); assert.ok(q.solution.en && q.solution.why);
  }
});

test("paraphrase: one sentence, the choice that says the same", () => {
  const cards = pool.filter(q => q.kind === "para");
  assert.ok(cards.length >= 230, "what passed the blind test");
  assert.ok(src("../sw.js").includes('"./n2-paraphrase.json"'));
  assert.equal(SECONDS.para, 8); assert.equal(KIND_LABEL.para, "Same meaning"); assert.equal(KIND_SKILL.para, "reading");
  for (const q of cards) {
    assert.equal(q.wrong.length, 3); assert.ok(!q.wrong.includes(q.answer)); assert.equal(q.sentence, plain(q.solution.ja));
    assert.equal(new Set(choicesFor(q, seeded(2), .5).choices).size, 4); assert.ok(q.solution.meaning && q.solution.why);
  }
});

test("authored cards are answers like any other: scored, counted, and a miss comes back", () => {
  const q = pool.find(c => c.kind === "order");
  const st = rememberAnswer({}, {q, outcome: "wrong", points: -200});
  // A long card's miss waits for the next Sprint (sprintBack), not a round that cannot ask it (audit, 29 Nov).
  assert.equal(st.total, -200); assert.equal(st.answered, 1); assert.deepEqual(st.comeback, []); assert.deepEqual(st.sprintBack, [q.id]);
  // Without the files the pool is what it was.
  assert.equal(gamePool({inventory}).filter(c => ["para", "pair", "order"].includes(c.kind)).length, 0);
  assert.ok(src("../n2-mock.js").includes('["./n2-paraphrase.json", "./n2-pairs.json", "./n2-ordering.json", "./n2-sets/en.json", "./n2-word-pieces.json", "./n2-gap-wrong.json"]'));
  for (const f of ["./n2-ordering.json", "./n2-pairs.json", "./n2-sets/en.json", "./n2-word-pieces.json"]) assert.ok(src("../sw.js").includes('"' + f + '"'), f + " is precached");
});

test("the audited word pieces reach the cards of their word", () => {
  const n = Object.keys(extras.pieces).length;
  assert.ok(n >= 600, "614 dissections passed the blind solve");
  for (const [word, p] of Object.entries(extras.pieces)) { assert.equal(p.parts.map(x => x[0]).join(""), word, word); assert.ok(p.parts.length >= 2 && p.literal); }
  const hiki = pool.filter(q => q.pieces && q.solution.word === "引き出す");
  assert.ok(hiki.length >= 2 && hiki.every(q => q.pieces.parts.length === 2), "on every card of the word");
  assert.ok(pool.filter(q => q.pieces).length > 1500);
  assert.ok(!gamePool({inventory}).some(q => q.solution?.word === "引き出す" && q.pieces), "only when the file is given");
});

test("the papers' sentences have their English, shown in the review of a paper's question", () => {
  const {en} = read("../n2-sets/en.json"), want = read("../tools/content/exam-sentences.json");
  assert.deepEqual(Object.keys(en).sort(), Object.keys(want).sort()); assert.equal(Object.keys(en).length, 890);
  for (const [k, v] of Object.entries(en)) assert.ok(v.length >= 6 && v.length <= 260 && !/[ぁ-んァ-ヶ一-龯]/.test(v), k);
  assert.match(en["n2-set-2#31"], /now that/);
  assert.ok(src("../n2-mock.js").includes('examEn?.en?.[source] || ""].filter(Boolean).join(" · ")'));
});

test("a paper revised on its own has its own edition; the others keep theirs and their sittings", () => {
  assert.equal(editionOf("n2-set-99"), SETS_EDITION); assert.equal(realisticPaperId("n2-set-21"), "n2-set-21@2026.12-r3");
  // Only the choices were reworded on 25 Dec: a sitting on the edition before keeps its lines and its misses.
  assert.ok(sameQuestions("n2-set-11", "n2-set-11@" + SETS_EDITION) && sameQuestions("n2-set-8", "n2-set-8@2026.11-r7") && sameQuestions("n2-set-8", realisticPaperId("n2-set-8")) && !sameQuestions("n2-set-8", "n2-set-8@2026.11-r6"));
  assert.deepEqual(Object.keys(SET_EDITIONS).sort(), [...Array(24).keys()].map(i => "n2-set-" + (i + 2)).sort());
  assert.ok(sameQuestions("n2-set-21", "n2-set-21@" + SETS_EDITION), "a paper first revised in v390 keeps the sittings before it");
  // A turned text has another right answer: an older sitting of it takes no line or card from the new one.
  assert.ok(Object.values(TURNED).flat().length > 60 && Object.values(TURNED).flat().every(k => /^n2-set-\d+#(5[2-9]|6\d)$/.test(k)));
  const [turned, at] = TURNED["2026.12-r2"][0].split("#");
  assert.ok(asSat(turned, realisticPaperId(turned), +at) && asSat(turned, turned + "@2026.12-r2", +at) && !asSat(turned, turned + "@2026.12-r1", +at) && asSat(turned, turned + "@2026.12-r1", 0) && !asSat(turned, turned + "@2020", 0));
  assert.equal(realisticPaperId("n2-set-8"), "n2-set-8@2026.12-r3");
  assert.ok(sameQuestions("n2-set-8", "n2-set-8@2026.12-r1"), "v390 lengthened the sentences and kept the points: the sitting before still counts");
  const q = (n, i) => read("../n2-sets/n2-set-" + n + ".json").questions[i];
  // A second natural answer is gone from each of the eight.
  assert.ok(!q(4, 33).choices.includes("ものの")); assert.ok(!q(10, 19).choices.includes("交換")); assert.ok(!q(14, 39).choices.includes("に先立って")); assert.ok(!q(20, 36).choices.includes("を通して"));
  for (const [n, i, lead] of [[5, 46, "母が"], [8, 42, "ここ十年で"], [8, 45, "ついでにこの手紙を"], [9, 45, "今日は"], [7, 43, "地図で自宅から"], [9, 46, "決勝戦は雨が"]]) {
    const x = q(n, i); assert.ok(x.prompt.includes(lead), n + "#" + i + ": the movable phrase is fixed in the frame"); assert.equal(new Set(x.choices).size, 4);
    assert.ok(x.why.includes(x.choices[x.key - 1]) && /★ = /.test(x.why), n + "#" + i);
    assert.ok(!x.choices.includes("ここ十年で") && !x.choices.includes("今日は") && !x.choices.includes("田舎から"));
  }
  for (const [n, i] of [[4, 33], [10, 19], [14, 39], [20, 36]]) assert.equal(q(n, i).choices.length, 4);
});

test("Home shows the last boss by section, and the round's end asks once why a card was flagged", () => {
  const html = src("../n2-mock.html"), js = src("../n2-mock.js");
  assert.ok(html.includes('id="game-home-sections" hidden') && html.includes('id="game-flagwhy" hidden'));
  assert.ok(js.includes('const lastRun = [...(st.runs || [])].reverse().map(run => examOf(run)).find(e => e?.complete);'));
  assert.ok(js.includes('(s.ok === false ? " (under " + (s.min ?? SECTION_MIN) + ")" : "")'), "a section under its minimum says so");
  // The reason is one tap, after the round, on the report already filed; never asked during play.
  assert.ok(js.includes("try { next.report = await reportHistory.edit(next.report, {reasons: [reason]}); } catch {}"));
  assert.ok(js.includes("roundFlags.push(entry)") && js.includes("misses = []; marks = []; ups = []; roundFlags = [];"));
  const why = js.match(/const FLAG_WHY = (\[.*\]);/)[1];
  for (const r of ["answer", "meaning", "reading", "voice", "unnatural", "other"]) assert.ok(why.includes('"' + r + '"'), r);
});

test("list entries with a note in their label are shown clean and get cards; their recall target stays the list's", async () => {
  const {LIST_LABEL} = await import("../n2-game-review.js");
  const examples = (await import("../day-radio.js")).examplesFromDecks(inventory, [read("../decks/n2-words.json"), read("../decks/n2-grammar.json")]);
  const full = gamePool({inventory, examples});
  assert.equal(Object.keys(LIST_LABEL).length, 17); assert.deepEqual(inventory.words.filter(w => /[()（）]/.test(w[0])).map(w => w[0]).sort(), Object.keys(LIST_LABEL).sort(), "every labelled entry");
  for (const [label, clean] of Object.entries(LIST_LABEL)) {
    assert.ok(inventory.words.some(w => w[0] === label), label + " is in the list");
    const cards = full.filter(q => q.target?.[1] === label);
    assert.ok(cards.length >= 1, label + " has a card");
    for (const q of cards) assert.ok(q.prompt === clean.text || q.solution.word === clean.text || q.prompt === clean.answer, q.id);
    assert.ok(!/[()（）\s]/.test(clean.text) && clean.answer.length <= 40);
  }
  assert.ok(full.some(q => q.id === "a:～ごと") && full.some(q => q.id === "p:～式") && full.some(q => q.id === "m:しわ"));
  assert.ok(!full.some(q => q.kind !== "definition" && /[()（）]/.test(q.prompt || "") && q.target?.[0] === "word"), "no Japanese prompt shows a note in its label");
});

test("N2 rounds give two places to kanji-first picking; without an order the round is as before", async () => {
  const {kanjiOrderOf, KANJI_PLACES} = await import("../n2-game.js");
  const examples = (await import("../day-radio.js")).examplesFromDecks(inventory, [read("../decks/n2-words.json"), read("../decks/n2-grammar.json")]);
  const full = gamePool({inventory, examples, parts: read("../n2-kanji-parts.json")}), order = kanjiOrderOf(full);
  assert.equal(KANJI_PLACES, 2); assert.ok(order.length > 600 && order[0] === "日", "kanji in the order of how many N2 words carry them");
  for (let n = 1; n <= 10; n++) {
    const {round} = nextRound({pool: full, state: {}, random: seeded(n), kanjiOrder: order});
    assert.equal(round.length, 10); assert.equal(round.filter(q => q.focus).length, KANJI_PLACES);
    assert.equal(new Set(round.map(q => q.id)).size, 10);
  }
  assert.deepEqual(nextRound({pool: full, state: {}, random: seeded(3)}).round.map(q => q.id), nextRound({pool: full, state: {}, random: seeded(3), kanjiOrder: ""}).round.map(q => q.id));
  // A recovery round needs won cards to be one (outside audit, 29 Nov): this player has won thirty.
  const won = full.filter(q => q.kind === "meaning").slice(0, 30), slump = {history: [{at: "x", score: -500, right: 2, n: 10}], wins: Object.fromEntries(won.map(q => [q.id, 1])), seen: Object.fromEntries(won.map(q => [q.id, 1e12]))};
  assert.equal(nextRound({pool: full, state: slump, random: seeded(2), kanjiOrder: order}).round.filter(q => q.focus).length, 0, "a recovery round is left alone");
  assert.ok(src("../n2-mock.js").includes('kanjiOrder: pool === n2Pool ? n2KanjiOrder : "",'));
});

test("a grammar gap card takes the wrong choices written for its sentence, where they passed their blind test", async () => {
  const authored = read("../n2-gap-wrong.json").wrong;
  const examples = (await import("../day-radio.js")).examplesFromDecks(inventory, [read("../decks/n2-words.json"), read("../decks/n2-grammar.json")]);
  const gaps = gamePool({inventory, examples, extras: {gapWrong: authored}}).filter(q => q.kind === "gap");
  assert.equal(Object.keys(authored).length, 195, "196 written, one dropped: a choice failed on form");
  assert.ok(!authored["とも"]);
  let own = 0;
  for (const q of gaps) {
    const key = q.id.slice(2);
    // A needle taken on to the end of its word (ずに済 → ずに済んだ, 3 Dec) gives the authored choices the same ending.
    if (authored[key]) { own++; assert.ok(q.fixedWrong); assert.ok(q.wrong.every((w, i) => w.startsWith(authored[key][i])), key); assert.deepEqual(q.near, []); assert.deepEqual([...choicesFor(q, seeded(4), .5).choices].sort(), [q.answer, ...q.wrong].sort()); }
    else assert.ok(!q.fixedWrong && q.wrong.length >= 3, key + ": other sentences' forms, as before");
  }
  assert.ok(own >= 190);
  // Without the file the cards are as they were.
  assert.ok(gamePool({inventory, examples}).filter(q => q.kind === "gap").every(q => !q.fixedWrong));
  assert.ok(src("../sw.js").includes('"./n2-gap-wrong.json"'));
});

test("the reading sprint: short passages from papers not sat, ninety seconds, never a held-out paper", async () => {
  const {sprintCards, SPRINT} = await import("../n2-game.js");
  const {HELD_OUT} = await import("../n2-comprehension.js");
  const ids = Object.keys(read("../n2-sets/index.json")), sets = ids.map(id => read("../n2-sets/" + id + ".json")), keys = read("../n2-sets/keys.json").keys;
  const cards = sprintCards({sets, sat: new Set(["n2-set-2"]), keys, random: seeded(2)});
  assert.deepEqual(SPRINT, {size: 3, seconds: 90, mondai: [10], long: 5, perKind: 2, listen: 2});
  assert.ok(cards.length > 60);
  for (const q of cards) {
    const [set, i] = q.id.slice(3).split("#"), src = read("../n2-sets/" + set + ".json").questions[i];
    assert.ok(set !== "n2-set-2" && !HELD_OUT.includes(set), q.id); assert.equal(src.mondai, 10); assert.equal(q.seconds, 90);
    assert.deepEqual(q.fixed, src.choices); assert.equal(q.answer, src.choices[src.key - 1]); assert.equal(q.sentence, src.context.replace(/【[^】]*】/g, ""));
    if (keys[set + "#" + i]) assert.equal(q.solution.ja, keys[set + "#" + i].lines.join(""), "its deciding lines in the review");
  }
  // Least recently seen first.
  const first = cards[0].id, later = sprintCards({sets, sat: new Set(["n2-set-2"]), keys, seen: {[first]: 5}, random: seeded(2)});
  assert.notEqual(later[0].id, first);
  const js = src("../n2-mock.js"), html = src("../n2-mock.html");
  assert.ok(!html.includes('id="game-sprint"') && html.includes('id="game-mini"') && js.includes('$("game-mini").onclick = async () => {'), "the Sprint is the mini-boss, not a Home button");
  // Since 6 Dec the mini-boss is a mini full exam (test/mini-exam.test.js); its passages still come from papers not sat.
  assert.ok(js.includes("const cards = miniExam({sets: loaded, sat, keys: bossKeys, seen: g.seen || {}, avoid: bossNow()?.id || null, flags: g.flags || {}, hears: hears(), pool: n2Pool, state: g, recall: data.recall})"));
  assert.equal(KIND_LABEL.sprint, "Reading sprint"); assert.equal(KIND_SKILL.sprint, "reading");
});

test("the other levels' cards follow the reviews: the expected sense, accepted readings, no synonym against its word", async () => {
  const {LEVEL_GLOSS, LEVEL_DROP, NOT_WRONG, ACCEPTED_READINGS} = await import("../n2-game-review.js");
  const m = read("../levels/manifest.json"), pools = {};
  for (const lv of ["N5", "N4", "N3", "N1"]) pools[lv] = gamePool({inventory: {words: read("../levels/" + m.version + "/" + lv.toLowerCase() + ".json").words, grammar: []}, level: lv});
  const card = (lv, id) => pools[lv].find(q => q.id === id);
  assert.equal(card("N5", "l:N5:シャツ").answer, "shirt"); assert.equal(card("N1", "d:N1:延べ").prompt, "total, cumulative"); assert.equal(card("N4", "d:N4:先輩").prompt, LEVEL_GLOSS["N4:先輩"]);
  for (const id of LEVEL_DROP) { const [lv] = id.split(":"), word = id.split("/")[0]; assert.ok(!pools[lv].some(q => id.includes("/") ? q.item === id : q.item?.startsWith(word + "/")), id + " is dropped"); }
  assert.ok(pools.N3.some(q => q.item === "N3:分/ぶん"), "分 read ぶん keeps its cards");
  assert.equal(card("N3", "r:N3:吝嗇").answer, "りんしょく", "the standard reading, not the synonym ケチ");
  for (const [lv, id, reading] of [["N5", "r:N5:本当", "ほんと"], ["N5", "r:N5:大丈夫", "だいじょぶ"]]) assert.ok(!card(lv, id).wrong.includes(reading), id + ": " + reading + " is accepted");
  assert.ok(ACCEPTED_READINGS["寂しい"].includes("さみしい"));
  for (const lv of Object.keys(pools)) for (const q of pools[lv].filter(c => c.kind === "definition")) for (const [a, b] of NOT_WRONG) {
    if (q.answer === a) assert.ok(!q.wrong.includes(b), lv + " " + a + " against " + b);
    if (q.answer === b) assert.ok(!q.wrong.includes(a), lv + " " + b + " against " + a);
  }
  assert.ok(!card("N3", "d:N3:遅刻").wrong.includes("遅れ") && !card("N3", "d:N3:助ける").wrong.includes("救助") && !card("N1", "d:N1:促進").wrong.includes("推進"));
});

test("every word of the other levels was read by a reviewer: their meanings, accepted readings and drops apply", () => {
  const rv = read("../level-review.json"), m = read("../levels/manifest.json");
  assert.ok(Object.keys(rv.gloss).length > 600 && Object.keys(rv.also).length > 100 && Object.keys(rv.drop).length > 150);
  for (const [k, v] of Object.entries(rv.gloss)) assert.ok(v.length <= 40 && !/[ぁ-んァ-ヶ一-龯]/.test(v), k);
  const pool = lv => gamePool({inventory: read("../levels/" + m.version + "/" + lv.toLowerCase() + ".json"), level: lv, review: rv});
  const n5 = pool("N5"), n3 = pool("N3"), n1 = pool("N1");
  assert.equal(n5.find(q => q.id === "m:N5:肉").answer, "meat"); assert.equal(n1.find(q => q.id === "m:N1:延べ")?.answer, rv.gloss["N1:延べ/のべ"]);
  assert.ok(!n5.some(q => q.item === "N5:イクラ/イクラ"), "dropped: the N5 word is いくら");
  assert.ok(!n5.find(q => q.id === "r:N5:七")?.wrong.includes("なな"), "a second reading is never a wrong choice");
  assert.ok(n3.length < gamePool({inventory: read("../levels/" + m.version + "/n3.json"), level: "N3"}).length);
  assert.ok(src("../n2-mock.js").includes(`gamePool({inventory: inv, level: l, review: levelReview, sentences: own, kanjiReadings: kanjiTable})`));
  assert.ok(src("../sw.js").includes('"./level-review.json"'));
});

test("a new player starts at N5; a boss wears the game's look", async () => {
  const {rankOf, START_RANK} = await import("../n2-game.js");
  assert.equal(START_RANK, "N5"); assert.equal(rankOf({}), "N5"); assert.equal(rankOf({answered: 1}), "N2"); assert.equal(rankOf({rank: "N3"}), "N3");
  const js = src("../n2-mock.js"), css = src("../styles.css");
  assert.ok(js.includes('document.body.dataset.from = "game"; document.body.dataset.boss = "true";'));
  assert.ok(js.includes('$("result-next").href = "?view=game"; $("result-next").textContent = "Back to Quick round";'));
  assert.ok(css.includes("body[data-boss=true] .n2-choice{") && css.includes("body[data-boss=true] #exam .drill-bar{height:14px"));
});

test("after the word-list review every kanji a level counts can still be asked somewhere", async () => {
  const {askableKanji} = await import("../n2-game.js");
  const rv = read("../level-review.json"), m = read("../levels/manifest.json"), pools = {};
  for (const lv of ["N5", "N4", "N3", "N1"]) pools[lv] = gamePool({inventory: read("../levels/" + m.version + "/" + lv.toLowerCase() + ".json"), level: lv, review: rv});
  const n2 = gamePool({inventory, parts: read("../n2-kanji-parts.json")});
  const all = [...Object.values(pools), n2];
  for (const lv of Object.keys(pools)) {
    const order = askableKanji(m.kanji[lv], all), has = new Set(all.flatMap(p => p.filter(q => q.kind === "reading").flatMap(q => (q.kanji || []).map(k => [...k][0]))));
    for (const k of order) assert.ok(has.has(k), lv + " " + k);
    assert.ok(order.length >= m.kanji[lv].length - 10, lv + ": only the kanji of dropped rare spellings leave");
  }
  assert.ok(!askableKanji(m.kanji.N5, all).includes("咖") && !askableKanji(m.kanji.N3, all).includes("吝"));
  assert.ok(src("../n2-mock.js").includes("rankKanji = askableKanji((await gameLevels.ready())?.kanji?.[pools[0] ? level : \"N2\"] || \"\", [pools[0], lower, n2Pool]);"));
});

test("the handoffs: one for the designer, one for a native reader with its data", () => {
  const design = src("../docs/design/game/UNBOARDED-HANDOFF.md"), native = src("../docs/NATIVE-REVIEW-HANDOFF.md"), data = read("../tools/scored-review/native-review-data.json");
  for (const s of ["Sentence order · ★", "The boss review", "The boss exam", "What to hand back"]) assert.ok(design.includes(s), s);
  for (const part of ["paraphrase", "ordering", "pairs", "gapWrong", "addedParts", "connectives", "wordPieces", "partMeanings", "listLabels", "examEnglish", "decidingLines"]) {
    assert.ok(native.includes("`" + part + "`"), part); assert.ok(Object.keys(data[part] || {}).length > 0, part);
  }
  assert.equal(data.paraphrase.length, read("../n2-paraphrase.json").items.length);
});

test("long cards stay out of the rounds, a missed one too; the pool still builds them (owner, 28 Nov)", () => {
  assert.deepEqual([...LONG_KINDS], ["para", "order", "pair", "exam", "dialog"]);
  const para = pool.filter(q => q.kind === "para");
  assert.ok(para.length >= 230, "built for the audit and the reviewer");
  for (let n = 1; n <= 20; n++) assert.ok(!nextRound({pool, state: {comeback: [para[0].id]}, random: seeded(n)}).round.some(q => LONG_KINDS.has(q.kind)));
  assert.ok([1, 2, 3, 4, 5, 6, 7, 8].some(n => nextRound({pool, state: {}, random: seeded(n), long: true}).round.some(q => q.kind === "para")));
});

test("the last open findings on the N2 papers are fixed, each paper in a new edition (28 Nov)", () => {
  const q = (n, i) => read("../n2-sets/n2-set-" + n + ".json").questions[i];
  assert.ok(q(2, 71).prompt.includes("市内で働いてもいない"), "she is not a city worker either: only ② is open");
  assert.ok(q(2, 96).choices.includes("そうだね。すぐ怒るところが惜しいよね。"));
  assert.ok(q(3, 72).context.includes("冷凍食品はお預かりできません（配送料の計算にも含みません）。"), "frozen goods do not count toward the total");
  assert.ok(q(9, 46).prompt.includes("は雨が ＿＿"), "雨が in the frame: 予定どおり cannot lead, so only 関係なく is on ★");
  assert.equal(q(15, 64).choices[3], "線路が止まると代わりの手段がすぐに見つからないこと");
  const brief = src("../docs/PAPERS-REVIEW-HANDOFF.md"), maker = src("../tools/paper-review/make-inputs.mjs");
  assert.ok(brief.includes("tools/paper-review/input/<paper>.json") && brief.includes("<paper>.review.json") && maker.includes("sets/<level>/"));
});

test("the outside review of sets 2–9: 18 of 46 unfair findings applied, each decision recorded (28 Nov)", () => {
  const d = read("../tools/paper-review/reviews/2026-11-28/decisions.json"), q = (n, i) => read("../n2-sets/n2-set-" + n + ".json").questions[i];
  assert.equal(d.unfair.length, 46); assert.ok(d.unfair.every(x => ["applied", "rejected", "deferred"].includes(x.decision) && x.reason));
  assert.equal(d.unfair.filter(x => x.decision === "applied").length, 18);
  assert.ok(q(3, 71).prompt.includes("年齢がわかる保険証を見せて") && q(3, 72).prompt.includes("40歳の男性"), "the conditions the notice asks are in the stem");
  assert.ok(q(3, 100).context.startsWith("男：これから晩ご飯、食べに行こうよ。"), "the offer comes before the meal");
  assert.ok(q(5, 55).context.includes("当日受付でお支払いください") && q(8, 71).prompt.includes("今回は一人で参加する予定"));
  for (const [n, i, gone] of [[3, 14, "割合"], [3, 36, "ことにしている"], [3, 47, "それで"], [5, 32, "何かにつけ"], [5, 38, "かならず"], [6, 35, "いけない"], [7, 36, "はもちろん"], [7, 36, "に限らず"], [7, 41, "だけあって"], [8, 38, "について"]])
    assert.ok(!q(n, i).choices.includes(gone), n + "#" + i + ": " + gone);
  assert.deepEqual([q(7, 43).choices[q(7, 43).key - 1], q(7, 43).prompt.includes("地図で自宅から ＿＿")], ["経路", true]);
  for (const [n, r] of [[2, "r6"], [3, "r8"], [4, "r5"], [5, "r6"], [6, "r5"], [7, "r8"], [8, "r7"], [9, "r7"]]) assert.ok(sameQuestions("n2-set-" + n, "n2-set-" + n + "@2026.11-" + r));
  assert.equal(read("../n2-sets/keys.json").keys["n2-set-3#100"].lines[0], "これから晩ご飯、食べに行こうよ。今日は僕がごちそうするよ。");
});

test("the review's weak findings: 38 of 46 applied, each changed question and line solved blind (28 Nov)", () => {
  const d = read("../tools/paper-review/reviews/2026-11-28/decisions.json"), q = (n, i) => read("../n2-sets/n2-set-" + n + ".json").questions[i], keys = read("../n2-sets/keys.json").keys;
  assert.equal(d.weak.length, 46); assert.equal(d.weak.filter(x => x.decision === "applied").length, 38); assert.ok(d.weak.every(x => x.reason));
  assert.ok(q(2, 71).context.includes("１月２６日（日）") && !q(2, 72).context.includes("１月２５日（日）"), "January 25 was a Saturday");
  assert.ok(q(3, 71).context.includes("１３:００を過ぎてからの受付") && !q(3, 72).context.includes("１３:００以降"), "13:00 sits in one range");
  assert.ok(q(2, 78).prompt.includes("一番の理由") && q(4, 96).context.includes("在庫がなく") && !q(8, 75).context.includes("少し少ない"));
  assert.ok(!/needs negative endings/.test(q(7, 30).why) && /choice 1 makes the manager/i.test(q(8, 91).why), "explanations say what is true");
  assert.ok(keys["n2-set-7#85"].lines[0].startsWith("今日は、中世に") && keys["n2-set-9#67"].lines[0].startsWith("会社員の副業") && !keys["n2-set-9#101"], "lines that name their referent; none where three turns are needed");
  assert.ok(!/over 30/.test(keys["n2-set-4#87"].en), "the English keeps the Japanese hedges and boundaries");
});

test("the voice says the key word, and an English voice never reads a tilde (owner, 28 Nov)", async () => {
  const {plainSpoken, spokenText} = await import("../speech.js");
  assert.equal(plainSpoken("slightly ~"), "slightly"); assert.equal(plainSpoken("former ~, ex-~"), "former, ex-"); assert.equal(plainSpoken("in the manner of ～"), "in the manner of");
  assert.equal(spokenText("~ or not", "en"), "or not");
  const speech = src("../speech.js");
  assert.ok(!speech.includes('lang==="ja"?speechText(text):text'), "every utterance goes through spokenText");
  const js = src("../n2-mock.js");
  assert.ok(js.includes('const voiced = q.kind === "kanji" ? "" : (["pair", "order"].includes(q.kind) ? q.answer : q.say) ||'), "a clause pair or an order card says its key word in the review");
  assert.ok(js.includes('const keyWord = it.target ? examWord(it.target) : it.answer.length <= KEY_WORD_MAX ? it.answer : "";') && js.includes("const KEY_WORD_MAX = 12;"), "a paper question says its word, never a sentence-long choice");
  assert.equal(plainSpoken("Bonjour, tout le monde !"), "Bonjour, tout le monde !", "other text is left as it is");
});

test("the Sprint holds the long cards: its passages among seven long cards, a long miss first next time (owner, 28 Nov)", async () => {
  const {sprintRound, LONG_KINDS, SPRINT} = await import("../n2-game.js");
  const passages = [1, 2, 3].map(i => ({id: "sp:" + i, kind: "sprint"}));
  const r = sprintRound({passages, pool, random: seeded(4), now: 1e12});
  // Never more than SPRINT.perKind of a kind (outside audit, 29 Nov): with few kinds the Sprint is shorter than ten.
  assert.ok(r.length <= 8 && r.length >= 7, String(r.length)); assert.equal(r.filter(q => q.kind === "sprint").length, SPRINT.size);
  const kindCount = {}; for (const q of r) if (q.kind !== "sprint") kindCount[q.kind] = (kindCount[q.kind] || 0) + 1;
  assert.ok(Object.values(kindCount).every(n => n <= SPRINT.perKind), JSON.stringify(kindCount));
  assert.ok(r.filter(q => q.kind !== "sprint").every(q => LONG_KINDS.has(q.kind)));
  assert.ok(r[0].kind !== "sprint" && r.at(-1).kind === "sprint", "passages spread through it");
  for (let n = 1; n <= 10; n++) assert.ok(!nextRound({pool, state: {}, random: seeded(n), now: 1e12}).round.some(q => LONG_KINDS.has(q.kind)), "never in a round");
  const q = pool.find(c => c.kind === "order"), st = rememberAnswer({}, {q, outcome: "wrong", now: 1e12});
  assert.equal(sprintRound({passages, pool, state: st, random: seeded(5), now: 1e12 + 60_000})[0].id, q.id);
});

test("the mini-boss: due every ten rounds, skipped until the next interval, ×2 points, a clear bonus and 20 toward the boss (owner, 28 Nov)", async () => {
  const {MINI, miniDue, miniDone} = await import("../n2-game.js");
  assert.deepEqual(MINI, {every: 10, points: 2, clear: 7, bonus: 1000}, "since v371 the mini-boss moves the boss through LP (LEAGUE.mini), not answers");
  assert.equal(miniDue({rounds: 9}), false); assert.equal(miniDue({rounds: 10}), true);
  assert.equal(miniDue({rounds: 14, miniAt: 0}), true, "skipped, it stays due");
  const played = miniDone({rounds: 14}); assert.equal(played.miniAt, 14); assert.equal(miniDue({...played, rounds: 23}), false); assert.equal(miniDue({...played, rounds: 24}), true);
  const js = src("../n2-mock.js"), html = src("../n2-mock.html");
  assert.ok(html.includes('class="qr-btn" id="game-mini" type="button" hidden>'), "the seal start: something scored");
  assert.ok(js.includes("mini = !late && !reading && miniDue(state) && papersFit;") && js.includes('$("game-again").className = late || mini || reading ? "qr-lnk" : "qr-btn";'), "Next round becomes the link under it");
  assert.ok(js.includes("if (miniRound) { const won = miniBonus(miniPlayed(state), {right: rights, of: scoredN}); state = won.state; cleared = won.bonus; score += cleared; }"));
  const {miniPlayed} = await import("../n2-game.js");
  assert.equal(miniPlayed({rounds: 30}).miniAt, 30, "played: its count restarts");
  assert.ok(js.includes("const league = addLp(leagueOf(state, rankOf(state)), score);"), "its points, bonus included, move the boss");
  assert.ok(js.includes('if (!$("game-mini").hidden) st = miniDone(st);') && js.includes('if (!$("game-reading").hidden) st = readingDone(st, localDay());'), "Next round past it skips it");
  assert.ok(js.includes('beat = {name: "mini"}; miniRound = true;'));
  assert.ok(js.includes('mini: ["砦", "Mini-boss", "×2 points · 7 right clears it: +1,000", "seal"]'));
});

test("a cleared mini-boss pays its bonus into the total and the day; Today's reading is one passage a day at exam pace", async () => {
  const {miniBonus, MINI, readingBlock, readingDue, readingDone, READING} = await import("../n2-game.js");
  const now = Date.parse("2026-11-28T10:00:00Z"), won = miniBonus({total: 100, days: {}}, {right: 7, now});
  assert.equal(won.bonus, MINI.bonus); assert.equal(won.state.total, 1100); assert.equal(Object.values(won.state.days)[0].points, 1000); assert.equal(won.state.miniCleared, 1);
  assert.equal(miniBonus({total: 100}, {right: 6, now}).bonus, 0, "six right is not a clear");
  // The reading block: one passage of a paper not sat, all its questions, 問題11–13, the exam's seconds.
  const ids = Object.keys(read("../n2-sets/index.json")), sets = ids.map(id => read("../n2-sets/" + id + ".json")), keys = read("../n2-sets/keys.json").keys;
  const block = readingBlock({sets, sat: new Set(["n2-set-2"]), keys});
  assert.ok(block.length >= 2 && new Set(block.map(q => q.sentence)).size === 1, "one passage, all its questions");
  for (const q of block) { const [set, i] = q.id.slice(3).split("#"), src = read("../n2-sets/" + set + ".json").questions[i];
    assert.ok(set !== "n2-set-2" && !["n2-set-19", "n2-set-20"].includes(set)); assert.ok(READING.mondai.includes(src.mondai)); assert.equal(q.seconds, READING.seconds[src.mondai]); assert.match(q.label, /^Reading · 問題1[123]$/); }
  const next = readingBlock({sets, sat: new Set(["n2-set-2"]), keys, seen: Object.fromEntries(block.map(q => [q.id, now]))});
  assert.notEqual(next[0].id, block[0].id, "the next day, another passage");
  assert.equal(readingDue({}, "2026-11-28"), true); assert.equal(readingDue(readingDone({}, "2026-11-28"), "2026-11-28"), false); assert.equal(readingDue(readingDone({}, "2026-11-28"), "2026-11-29"), true);
  const js = src("../n2-mock.js"), html = src("../n2-mock.html");
  assert.ok(html.includes('class="qr-btn" id="game-reading" type="button" hidden>') && js.includes('$("game-reading").onclick = async () => {'));
  assert.ok(js.includes("reading = !late && readingDue(state, localDay()) && (papersFit || levelTexts())"), "it leads the first round end of the day");
});

test("the boss is 城 and the mini-boss 砦, never 鬼 (owner, 28 Nov)", () => {
  const html = src("../n2-mock.html"), js = src("../n2-mock.js");
  assert.ok(!html.includes("鬼") && !js.includes("鬼"));
  assert.ok(html.includes('<span class="qr-onitile" lang="ja" aria-hidden="true">城</span>') && html.includes('<span lang="ja">城</span>Face the boss'));
  assert.ok(html.includes('id="game-mini" type="button" hidden><span class="qr-glyph" lang="ja" aria-hidden="true">砦</span>'));
  assert.ok(js.includes('stretch: ["城", "Final stretch"') && js.includes('g.textContent = "城";'));
});

test("revised handoff exam questions have new editions and rejoin the scored pool only after correction", async () => {
 const {EXCLUDED} = await import("../n2-game-review.js");
 const revised = ["e:n2-set-3#14","e:n2-set-3#36","e:n2-set-5#32","e:n2-set-6#35","e:n2-set-7#16","e:n2-set-8#38","e:n2-set-8#9","e:n2-set-10#1","e:n2-set-12#10","e:n2-set-12#17","e:n2-set-14#0","e:n2-set-14#11","e:n2-set-16#13","e:n2-set-17#18","e:n2-set-17#20"];
 for (const id of revised) { const [book,index]=id.slice(2).split("#"); const q=read("../n2-sets/"+book+".json").questions[Number(index)]; assert.ok(!EXCLUDED[id],id); assert.ok(q.why && q.choices[q.key-1],id); assert.equal(new Set(q.choices).size,4,id); }
 assert.ok(EXCLUDED["e:n2-set-9#2"], "legacy reading target still needs migration");
});
