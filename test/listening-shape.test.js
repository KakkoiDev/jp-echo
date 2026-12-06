// Listening as on the paper (owner, 6 Dec, after the exam: "the way the questions are put in the audio section were
// not good at all … long text with no pre-filled questions … not present"). The booklet never prints a question.
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {listeningShape, listeningScript, PREVIEW_MS} from "../n2-forms.js";

const read = p => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const src = p => readFileSync(new URL(p, import.meta.url), "utf8");

test("what each 問題 prints and plays", () => {
  for (let n = 2; n <= 20; n++) {
    const {questions} = read(`../n2-sets/n2-set-${n}.json`), L = questions.filter(q => q.skill === "Listening");
    for (const q of L) {
      const shape = listeningShape(q, questions), lines = listeningScript(q, questions), said = lines.filter(l => typeof l === "string");
      if (q.mondai === 1 || q.mondai === 2) { assert.ok(shape.printed && shape.before); assert.equal(said[0], q.prompt); assert.equal(said.at(-1), q.prompt, "asked before and again after"); }
      if (q.mondai === 2) assert.deepEqual(lines[1], {pause: PREVIEW_MS}, "time to read the choices");
      if (q.mondai === 3 || q.mondai === 4) { assert.ok(!shape.printed && shape.spoken); assert.notEqual(said[0], q.prompt, "no question before the talk"); assert.ok(said.at(-1).endsWith(q.choices.at(-1)), "the choices are heard"); }
    }
    const five = L.filter(q => q.mondai === 5), third = five.filter(q => q.context === five.at(-1).context);
    assert.deepEqual(third.map(q => listeningShape(q, questions).label), ["質問1", "質問2"], "3番: two questions, choices printed");
    assert.ok(third.every(q => listeningShape(q, questions).printed));
    for (const q of five.filter(q => !third.includes(q))) assert.ok(!listeningShape(q, questions).printed, "1番 and 2番 print nothing");
    assert.deepEqual(listeningScript(third[1], questions, {heard: true}), ["質問2。" + third[1].prompt], "a talk is heard once for both questions");
  }
});

test("the exam screen prints no listening question, plays once, and stops the voice on moving", () => {
  const js = src("../n2-mock.js");
  assert.match(js, /\$\("stem"\)\.replaceChildren\(listening \? shape\.label : marked\(q\.prompt\)\)/);
  assert.match(js, /textual = native && !\(listening && !listeningShape\(q, questions\)\.printed\)/);
  assert.match(js, /if \(\(state\.played \|\| \[\]\)\.includes\(at\)\) return;/);
  assert.match(js, /function move\(index\) \{\n    if \(!answering\(state\) \|\| tick\(\)\) return;\n    stopScript\(\);/);
});

test("a script has a man's and a woman's voice, and a long line is said a sentence at a time (owner, 6 Dec)", async () => {
  const {voiceForSpeaker, spokenChunks, speakerKind, PITCH, SPOKEN_MAX} = await import("../speech.js");
  const kyoko = {name: "Kyoko"}, otoya = {name: "Otoya"}, google = {name: "Google 日本語"};
  assert.equal(voiceForSpeaker("男", {voices: [kyoko, otoya], base: kyoko}).voice, otoya);
  assert.equal(voiceForSpeaker("母", {voices: [kyoko, otoya], base: kyoko}).voice, kyoko);
  assert.deepEqual(voiceForSpeaker("父", {voices: [google], base: google}), {voice: google, pitch: PITCH.male}, "one voice: a man speaks lower");
  assert.deepEqual(voiceForSpeaker("女", {voices: [google], base: google}), {voice: google, pitch: 1});
  const speakers = ["アナウンサー", "店員"];
  assert.notEqual(voiceForSpeaker("アナウンサー", {voices: [kyoko, otoya], base: kyoko, speakers}).voice, voiceForSpeaker("店員", {voices: [kyoko, otoya], base: kyoko, speakers}).voice, "unlabelled speakers differ");
  assert.equal(speakerKind("息子"), "male"); assert.equal(speakerKind("娘"), "female");
  const {questions} = read("../n2-sets/n2-set-5.json");
  for (const q of questions.filter(q => q.skill === "Listening")) for (const line of q.context.split("\n")) {
    const chunks = spokenChunks(line.replace(/^[^：]{1,6}：/, ""));
    assert.ok(chunks.every(c => c.length <= SPOKEN_MAX + 1)); assert.equal(chunks.join(""), line.replace(/^[^：]{1,6}：/, "").replace(/\s+(?=\S)/g, m => m).trim().replace(/(?<=[。！？!?])\s+/g, ""));
  }
  assert.match(src("../n2-mock.js"), /voiceForSpeaker\(who, \{voices, base, speakers\}\)/);
});
