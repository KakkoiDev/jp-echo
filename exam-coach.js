// The exam coach (owner, 1 Dec: "add those advices and coaching help on miss cards"). One habit per 問題 of the real
// N2, said after a miss only (never on the card), with the trap the pick fell into where it can be seen: a choice that
// copies the passage, a plan that changed after やっぱり, a reply that echoes a word just heard. Pacing for a sitting
// or a mini-boss that ran out of time or left blanks, and the exam-day sheet. No DOM: n2-mock.js shows it.

// Sections: V vocabulary 1–6, G grammar 7–9, R reading 10–14, L listening 1–5 (BLUEPRINT, n2-forms.js).
export const COACH = Object.freeze({
  V1: "Readings: the traps are one sound off: voiced or not (か/が), long vowel or not (こう/こ), small っ or not. Check those three.",
  V2: "Spelling: the wrong kanji share a part or a sound with the right one. Picture what each kanji means, not how it looks.",
  V3: "Word parts: say the whole word with each part (無責任, 非常識, 未経験). The one you have heard before is the answer.",
  V4: "Gap words: read the words right around the gap. What goes with them decides, not the whole sentence.",
  V5: "Same meaning: put each choice in place of the underlined word. Drop any that changes the tense, the negation or the feeling.",
  V6: "Usage: the wrong sentences use the word where a look-alike belongs (破る a promise, 担う a duty). Ask what the word does, then find the sentence where it does that.",
  G7: "Grammar form: read what comes after the gap first. What it joins (a ない-stem, a noun, a plain form) rules out choices before meaning does.",
  G8: "Sentence order: ★ can be on any of the four blanks. Fix the ends first (the tile that follows the text before, the tile that joins the text after), then the middle; build the whole line, then count to ★.",
  G9: "Connectives: before the choices, name how the sentence before and the one after relate: a turn, an addition, a cause or a restatement. Then pick the word with that job.",
  R10: "Read the question first, then find its line. The right choice says that line in other words; a choice that copies the passage is often the trap.",
  R11: "Questions follow the passage: question 2's answer comes after question 1's. The right choice paraphrases; a copied phrase is often the trap.",
  R12: "A and B: read only for each writer's position on the point the question asks. Skip the rest.",
  R13: "The writer's opinion is near the end, often after でも or しかし, or in ～のではないだろうか.",
  R14: "Information search: read the question's conditions first, then scan the table. The trap hides in a ※ note or an exception.",
  L1: "What to do: the answer is what happens first or next. A change of plan (やっぱり, じゃあ, それより) overrides what came before.",
  L2: "Key point: you hear the question first, so hold its key word. The reason comes after 実は or でも, not in the first sentence.",
  L3: "Summary: no question first. Catch the speaker's position: it usually comes at the end.",
  L4: "Quick reply: a choice that repeats a word you just heard is often the trap. Judge the intention: a request, an apology, an offer?",
  L5: "Comparing options: note the options as they come, then which one each person chooses.",
});

// Which 問題 a card stands for. Paper and boss cards carry `mondai` (and `heard` for listening); round cards by kind.
const KIND_SECTION = {reading: "V1", homophone: "V2", affix: "V3", partgap: "V3", meaning: "V4", definition: "V4", para: "V5",
  grammar: "G7", gap: "G7", build: "G7", infer: "G7", block: "G7", order: "G8", link: "G9", pair: "G9", connective: "G9"};
export function sectionOf(q = {}) {
  const label = String(q.label || "").match(/問題\s*(\d+)/), m = Number(q.mondai || q.paper?.mondai || (label && label[1]) || 0);
  if (q.kind === "dialog" || q.heard) return m ? "L" + m : "";
  if (q.kind === "sprint") return "R" + (m || 10);
  if (m && ["paper", "exam"].includes(q.kind)) return m <= 6 ? "V" + m : m <= 9 ? "G" + m : "R" + m;
  return KIND_SECTION[q.kind] || "";
}

// The longest run of characters two texts share (punctuation and spaces ignored).
export function sharedRun(a = "", b = "") {
  const clean = s => String(s).replace(/[\s、。「」（）・,.!?！？]/g, "");
  const x = clean(a), y = clean(b);
  let best = "";
  for (let i = 0; i < x.length; i++) for (let j = i + best.length + 1; j <= x.length; j++) { const run = x.slice(i, j); if (y.includes(run)) best = run; else break; }
  return best;
}
const CHANGE = /やっぱり|やっぱ|それより|やめて|やめよう|やめましょう|変更/;
const KANJI_RUN = /[一-龯々]{2,}/g;

// The coach line for a missed card: the trap the pick fell into where it shows, else the 問題's habit.
// `picked` is the text chosen ("Time ran out" and the like are not choices); `context` the passage or script.
export function coachFor(q = {}, picked = "", context = "") {
  const section = sectionOf(q), text = String(context || q.context || q.paper?.context || (q.kind === "sprint" ? q.sentence : "") || "");
  const chose = picked && !/^(Time ran out|I don’t know|No answer|Right, but marked unsure)$/.test(picked) ? String(picked) : "";
  if (!section) return "";
  if (section[0] === "R" && chose && text) {
    const copied = sharedRun(chose, text), fair = sharedRun(q.answer || "", text);
    if (copied.length >= 6 && copied.length > fair.length) return "Copied-word trap: your pick repeats 「" + copied + "」 from the passage. The right choice says the line in other words.";
  }
  if (section === "L1" && text) { const turn = text.match(CHANGE); if (turn) return "The plan changed after 「" + turn[0] + "」: the last decision counts, not the first idea."; }
  if (section === "L4" && chose && text) { const echo = (chose.match(KANJI_RUN) || []).find(w => text.includes(w)); if (echo) return "Sound trap: your pick repeats 「" + echo + "」 from what you heard. Judge what the speaker wants instead."; }
  return COACH[section] || "";
}

// Pacing (owner, 1 Dec): vocabulary and grammar in about a quarter of the written clock (25 of 105 min), the rest for
// reading; every question answered, since a blank scores the same as a wrong guess.
export const PACE = Object.freeze({share: 25 / 105, vocabSeconds: 40});
export const paceSplit = writtenMinutes => { const vg = Math.max(1, Math.round(writtenMinutes * PACE.share)); return {vg, reading: Math.max(0, writtenMinutes - vg)}; };
export function paceLine(writtenMinutes) {
  const {vg, reading} = paceSplit(writtenMinutes);
  return "Pace: vocabulary and grammar in about " + vg + " min (" + PACE.vocabSeconds + " s a question at most), reading in the other " + reading + ". Answer everything: a blank scores like a wrong guess.";
}
export function paceAdvice({blanks = 0, ranOut = false, writtenMinutes = 105} = {}) {
  if (!blanks && !ranOut) return "";
  const {vg, reading} = paceSplit(writtenMinutes);
  return (ranOut ? "Time ran out" : "Questions left blank") + (blanks ? " · " + blanks + " blank" : "") + ". On the day: vocabulary and grammar in about " + vg +
    " min, " + PACE.vocabSeconds + " s a question at most, then " + reading + " min for reading. Guess and mark unsure rather than stay; in the last minute fill every blank.";
}
export function roundPace(timeouts = 0) {
  return timeouts ? "Time ran out on " + timeouts + ". Read the question first, then go straight to its line; at the exam a guess beats a blank." : "";
}

// The exam-day sheet: the same habits, short, to reread on the morning of the exam.
export const EXAM_DAY = Object.freeze([
  {ja: "時間", title: "Time", tips: ["Written: 105 min. Vocabulary and grammar in about 25, reading in about 80.", "40 s at most on a vocabulary question: guess, mark it, move on.", "Never leave a blank: a guess costs nothing.", "Each section needs 19 of 60 on its own."]},
  {ja: "語彙", title: "Vocabulary", tips: ["Readings: voiced, long vowel, small っ: the traps are one sound off.", "Usage (問題6): the wrong sentences use a look-alike's meaning.", "Same meaning: try each choice in place; drop any that flips tense or negation."]},
  {ja: "文法", title: "Grammar", tips: ["Read what follows the gap first: what it joins rules out choices.", "★ can be on any blank: build the whole line from both ends, then count to ★.", "Connectives: name the relation (turn, add, cause, restate) before the choices."]},
  {ja: "読解", title: "Reading", tips: ["Question first, then its line.", "A choice that copies the passage is often the trap.", "Answers follow the passage's order.", "A and B: each writer's position on the asked point.", "Opinion: near the end, after でも or しかし.", "Information search: conditions first; the trap is in ※."]},
  {ja: "聴解", title: "Listening", tips: ["What to do: first or next; やっぱり and じゃあ change the plan.", "Key point: hold the question's word; the reason comes after 実は or でも.", "Summary: the position comes at the end.", "Quick reply: a repeated word is the sound trap.", "Comparing options: note each option, then who picks which."]},
]);
