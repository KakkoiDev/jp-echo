// The exam coach (owner, 1 Dec): a habit per 問題 after a miss, the trap the pick fell into, pacing, the exam-day sheet.
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {COACH, sectionOf, coachFor, sharedRun, paceLine, paceAdvice, paceSplit, roundPace, EXAM_DAY} from "../exam-coach.js";

const src = p => readFileSync(new URL(p, import.meta.url), "utf8");

test("every 問題 of the real N2 has a habit; cards find theirs by kind or by 問題", () => {
  for (const k of ["V1", "V2", "V3", "V4", "V5", "V6", "G7", "G8", "G9", "R10", "R11", "R12", "R13", "R14", "L1", "L2", "L3", "L4", "L5"]) assert.ok(COACH[k], k);
  assert.equal(sectionOf({kind: "paper", mondai: 6}), "V6");
  assert.equal(sectionOf({kind: "paper", mondai: 9}), "G9");
  assert.equal(sectionOf({kind: "paper", mondai: 14}), "R14");
  assert.equal(sectionOf({kind: "paper", mondai: 2, heard: true}), "L2", "listening 問題2 is not vocabulary 問題2");
  assert.equal(sectionOf({kind: "sprint", label: "Reading · 問題12"}), "R12");
  assert.equal(sectionOf({kind: "sprint"}), "R10");
  assert.equal(sectionOf({kind: "dialog", paper: {mondai: 1}}), "L1");
  assert.equal(sectionOf({kind: "gap"}), "G7"); assert.equal(sectionOf({kind: "link"}), "G9"); assert.equal(sectionOf({kind: "reading"}), "V1");
  assert.equal(sectionOf({kind: "kana"}), "", "kana and kanji cards have no 問題");
});

test("the trap is named where the pick shows it", () => {
  const passage = "来週水曜日に予定しておりました打ち合わせの件ですが、ご都合のよい時間帯をお知らせいただければ、こちらで会議室を手配いたします。";
  const copied = coachFor({kind: "sprint", sentence: passage, answer: "都合のよい日時を知らせること"}, "会議室を手配いたします");
  assert.match(copied, /^Copied-word trap: your pick repeats 「会議室を手配いたします」/);
  assert.equal(coachFor({kind: "sprint", sentence: passage, answer: "x"}, "Time ran out"), COACH.R10, "a timeout gets the habit");
  assert.match(coachFor({kind: "dialog", paper: {mondai: 1, context: "女：やっぱり、先に資料をコピーしてくれる？\n男：はい。"}}, "会議室を予約する"), /after 「やっぱり」/);
  assert.match(coachFor({kind: "paper", mondai: 4, heard: true, context: "男：この資料、明日までに見てもらえる？"}, "資料は明日です"), /Sound trap: your pick repeats 「資料」/);
  assert.equal(coachFor({kind: "paper", mondai: 6}, "x"), COACH.V6);
  assert.equal(sharedRun("abcXYZdef", "zzXYZdefzz"), "XYZdef");
});

test("pacing: a quarter of the written clock for vocabulary and grammar, and advice only after a timeout or blanks", () => {
  assert.deepEqual(paceSplit(105), {vg: 25, reading: 80});
  assert.match(paceLine(105), /about 25 min \(40 s a question at most\), reading in the other 80/);
  assert.equal(paceAdvice({blanks: 0, ranOut: false}), "");
  assert.match(paceAdvice({blanks: 4, ranOut: true, writtenMinutes: 52}), /^Time ran out · 4 blank\. On the day: vocabulary and grammar in about 12 min/);
  assert.equal(roundPace(0), ""); assert.match(roundPace(2), /^Time ran out on 2\./);
});

test("the exam-day sheet covers time and the four sections", () => {
  assert.deepEqual(EXAM_DAY.map(g => g.ja), ["時間", "語彙", "文法", "読解", "聴解"]);
  assert.ok(EXAM_DAY.every(g => g.tips.length >= 3 && g.tips.every(t => t.length <= 240)));
  // Owner, 5 Dec: the full advice, one tip per 問題: vocabulary 1–6, grammar 7–9, reading 10–14, listening 1–5.
  const has = (ja, n) => EXAM_DAY.find(g => g.ja === ja).tips.some(t => t.startsWith("問題" + n + " "));
  for (const [ja, ns] of [["語彙", [1, 2, 3, 4, 5, 6]], ["文法", [7, 8, 9]], ["読解", [10, 11, 12, 13, 14]], ["聴解", [1, 2, 3, 4, 5]]]) for (const n of ns) assert.ok(has(ja, n), ja + " 問題" + n);
  assert.ok(!JSON.stringify(EXAM_DAY).match(/third of four|always (the )?third/), "★ is on any blank");
});

test("the screens: coach after a miss only, the round-end pace, the intro pace, the results advice, the nudge, the sheet", () => {
  const js = src("../n2-mock.js"), html = src("../n2-mock.html"), sw = src("../sw.js");
  assert.ok(js.includes('const coach = q.kind === "order" ? "" : coachFor(q, picked, q.context || "");'), "in review(), which shows misses only");
  assert.ok(html.includes('id="game-review-coach"') && html.includes('id="game-done-pace"') && html.includes('id="intro-pace"') && html.includes('id="exam-nudge"'));
  assert.ok(js.includes("roundPace(marks.filter(m => m === \"to\").length)") && js.includes("state.ranOut = state.phase"));
  assert.ok(js.includes("paceAdvice({blanks, ranOut: !!state.ranOut") && js.includes("paceLine(minutes(\"written\"))"));
  assert.ok(html.includes('id="game-examday-open"') && js.includes('["game-examday", "examday"]'));
  assert.ok(sw.includes('"./exam-coach.js"'), "precached: the coach works offline");
  assert.ok(js.includes('heard: it.heard, context: paper.questions?.[it.index]?.context'), "boss cards know listening from vocabulary");
});
