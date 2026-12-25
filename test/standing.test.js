// Menu → Progress says where the player stands at their level (n2-standing.js): counts of what was answered.
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {standing, asksStanding, grammarStanding, paperStanding, paperSentence, ENOUGH} from "../n2-standing.js";
import {estimate} from "../n2-study.js";
const word = (id, w, kind = "meaning") => ({id, kind, target: ["word", w], item: "word:" + w});
const point = (id, p, kind = "grammar") => ({id, kind, target: ["grammar", p]});

test("grammar points count once whatever card asks them; known needs the known level", () => {
  const pool = [point("a", "はず"), point("b", "はず", "gap"), point("c", "わけ"), point("x", "ため", "exam")];
  assert.deepEqual(grammarStanding(pool, {seen: {a: 1, c: 1}, lv: {b: 3, c: 2}}), {items: 2, met: 2, known: 1});
});
test("right answers by what was asked, weakest first, silent under ENOUGH answers", () => {
  const pool = [word("r", "山", "reading"), word("m", "山"), word("l", "山", "listen")];
  const got = asksStanding(pool, {tried: {r: 20, m: 40, l: ENOUGH - 1}, missed: {r: 10, m: 4, l: 9}});
  assert.deepEqual(got.map(a => [a.ask, a.share]), [["Kanji readings", .5], ["Word meanings", .9]]);
});
test("the last whole paper of the level against its own pass line; a half sitting or another level never counts", () => {
  const q = (index, skill) => ({index, skill, key: 1}), questions = [0, 1, 2, 3].flatMap(s => Array.from({length: 10}, (_, i) => q(s * 10 + i, s)));
  const papers = new Map([["n3-set-1@e", {level: "N3", questions}], ["n2", {questions}], ["w", {level: "N3", questions: questions.slice(0, 30)}]]);
  const sat = (paper, right, completedAt, extra = {}) => ({paper, book: paper, phase: "results", completedAt, answers: questions.map((x, i) => i % 10 < right ? 1 : 2), ...extra});
  const list = [sat("n3-set-1@e", 6, "2026-12-01"), sat("n2", 9, "2026-12-05"), sat("w", 9, "2026-12-06"), {...sat("n3-set-1@e", 9, "2026-12-07"), phase: "written"}];
  const p = paperStanding("N3", list, papers);
  assert.equal(p.total, estimate(papers.get("n3-set-1@e"), list[0]).total); assert.equal(p.pass, 95); assert.equal(p.total, 108);
  assert.match(paperSentence(p, "N3"), /^Last full paper: 108 of 180\. N3 passes at 95: over the line\./);
  assert.match(paperSentence(paperStanding("N3", [sat("n3-set-1@e", 5, "x")], papers), "N3"), /: 5 short\./);
  assert.match(paperSentence(paperStanding("N3", [sat("n3-set-1@e", 2, "x")], papers), "N3"), /under the section minimum/);
  assert.match(paperSentence(null, "N3"), /^No full N3 paper yet/);
});
test("Progress paints it, promises no chance of passing, and the switches say on or off to a screen reader", () => {
  const src = p => readFileSync(new URL(p, import.meta.url), "utf8"), html = src("../n2-mock.html"), js = src("../n2-mock.js");
  assert.ok(html.includes('id="game-standing"') && js.includes("paintStanding(); }")); assert.ok(!/chance|likely|probab/i.test(paperSentence(null, "N1")));
  assert.equal(standing({rank: "N3", pool: [], state: {}}).rows.length, 0);
  assert.equal(html.match(/role="switch"/g).length, html.match(/role="switch"[^>]*aria-checked=/g).length);
  assert.ok(src("../sw.js").includes('"./n2-standing.js"'));
  // The kanji stories are a fifth of Echo's download: never with the page, always from the worker.
  assert.ok(!/^import .*stories\.js/m.test(src("../app.js")) && src("../app.js").includes('import("./stories.js")') && src("../sw.js").includes('"./stories.js"'));
});
