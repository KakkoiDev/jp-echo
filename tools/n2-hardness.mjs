// The difficulty floors of docs/N2-PAPER-GENERATION.md, measured on one N2 paper.
// Usage: node tools/n2-hardness.mjs path/to/n2-set-N.json [--report]   (exit 1 when a floor is not met)
// --report prints the measurements even when every floor is met.
import {readFileSync} from "node:fs";

const KEIGO = /いらっしゃ|おっしゃ|召し上が|ご覧|存じ|伺|申し上げ|拝見|拝借|参り|参る|おり(ます|まし)|いただ|くださ|なさ|お[^\s（）]{1,6}にな|ご[^\s（）]{1,6}にな|お[^\s（）]{1,6}(する|します|した|いたし)|ご[^\s（）]{1,6}(する|します|した|いたし)|させていただ/;
const VOICE = /させ|られ|せられ|てもら|でもら|てくれ|でくれ|てあげ|であげ|てやる|ていただ|てくださ/;
const len = s => [...String(s || "").replace(/\s|（[　 ]*）|＿＿|★/g, "")].length;
const speakers = s => new Set([...String(s || "").matchAll(/^([^\n：]{1,6})：/gm)].map(m => m[1])).size;

export function measure(set, {used = new Set()} = {}) {
  const qs = set.questions || [], of = (skill, m) => qs.filter(q => q.skill === skill && q.mondai === m);
  const g7 = of("Grammar", 7), g8 = of("Grammar", 8);
  const both = q => q.prompt + " " + (q.choices?.[q.key - 1] || "");
  const contexts = (skill, m) => [...new Set(of(skill, m).map(q => q.context))];
  const m = {
    dialogue: g7.filter(q => /「[^」]*」\s*\n?.*「/.test(q.prompt) || /^[ＡＢAB男女][^\n]{0,3}「/m.test(q.prompt)).length,
    keigo: g7.filter(q => KEIGO.test(both(q))).length,
    voice: g7.filter(q => VOICE.test(both(q))).length,
    stem7: g7.length ? Math.round(g7.reduce((s, q) => s + len(q.prompt), 0) / g7.length) : 0,
    stem8: g8.length ? Math.round(g8.reduce((s, q) => s + len(q.prompt), 0) / g8.length) : 0,
    passage9: Math.min(...contexts("Grammar", 9).map(len)),
    r10: Math.min(...contexts("Reading", 10).map(len)), r11: Math.min(...contexts("Reading", 11).map(len)),
    r12: Math.min(...contexts("Reading", 12).flatMap(c => c.split(/\n\s*\n/).filter(x => x.trim()).map(len))),
    r13: Math.min(...contexts("Reading", 13).map(len)), r14: Math.min(...contexts("Reading", 14).map(len)),
    l1: Math.min(...contexts("Listening", 1).map(len)), l2: Math.min(...contexts("Listening", 2).map(len)), l3: Math.min(...contexts("Listening", 3).map(len)),
    reused: qs.filter(q => q.target && used.has(JSON.stringify(q.target))).map(q => q.target[1]),
  };
  // The key as the strictly longest choice is a test-taker's tell (6 Dec: 66–73% of reading and listening keys in every
  // paper, against 25% by chance). Capped at LONGEST_KEY.
  const told = qs.filter(q => (q.skill === "Reading" || q.skill === "Listening") && q.choices?.length === 4);
  const longest = told.filter(q => { const k = [...q.choices[q.key - 1]].length; return q.choices.every((c, i) => i === q.key - 1 || [...c].length < k); }).length;
  m.longestKey = told.length ? Math.round(longest / told.length * 100) : 0;
  // Nor any other place in length order (6 Dec: lengthened wrong choices made the key the second longest in 54–68%):
  // the share of the key's most common rank (choices strictly longer than it: 0–3).
  const ranks = [0, 0, 0, 0];
  for (const q of told) { const k = [...q.choices[q.key - 1]].length; ranks[q.choices.filter(c => [...c].length > k).length]++; }
  m.keyRanks = ranks.join("/"); m.keyRank = told.length ? Math.round(Math.max(...ranks) / told.length * 100) : 0;
  // The key that copies the text (6 Dec, every blind solve): the share of reading and listening questions whose key has
  // more of the text's three-character runs than any wrong choice (25% by chance). Capped at KEY_COPY.
  const grams = t => { const c = [...String(t || "").replace(/[\s、。「」『』（）・：]/g, "")], g = new Set(); for (let i = 0; i + 3 <= c.length; i++) g.add(c.slice(i, i + 3).join("")); return g; };
  const overlap = (c, text) => { const g = grams(c); let n = 0; for (const x of g) if (text.has(x)) n++; return g.size ? n / g.size : 0; };
  const copied = told.filter(q => { const text = grams(q.context), s = q.choices.map(c => overlap(c, text)); return s.every((v, i) => i === q.key - 1 || v < s[q.key - 1]); }).length;
  m.keyCopy = told.length ? Math.round(copied / told.length * 100) : 0;
  const five = of("Listening", 5);
  [m.l5a, m.l5b, m.l5c] = [0, 1, 2].map(i => len(five[i]?.context));
  m.five = five.length === 4 && five[2].context === five[3].context && five[0].context !== five[1].context && five[1].context !== five[2].context
    && speakers(five[0].context) >= 2 && speakers(five[1].context) >= 3 ? "1番 2番 3番(2)" : "not 1番 / 2番 (three speakers) / 3番 (two questions on one script)";
  return m;
}
// Raised to the official 2018 sample's measurements or above (docs/N2-OFFICIAL-CALIBRATION.md, 6 Dec): harder, never easier.
export const FLOORS = Object.freeze({dialogue: 4, keigo: 2, voice: 4, stem7: 52, stem8: 42, passage9: 650, r10: 230, r11: 560, r12: 320, r13: 1100, r14: 720, l1: 450, l2: 400, l3: 320, l5a: 620, l5b: 660, l5c: 660});
export const LONGEST_KEY = 30, KEY_RANK = 40, KEY_COPY = 30;
export function problemsOf(m) {
  const out = Object.entries(FLOORS).filter(([k, floor]) => !(m[k] >= floor)).map(([k, floor]) => `${k}: ${m[k]} (floor ${floor})`);
  if (m.longestKey > LONGEST_KEY) out.push(`longestKey: ${m.longestKey}% of reading and listening keys are the longest choice (at most ${LONGEST_KEY}%)`);
  if (m.keyRank > KEY_RANK) out.push(`keyRank: the key sits at one place in length order in ${m.keyRank}% of reading and listening questions (${m.keyRanks}, longest first; at most ${KEY_RANK}%)`);
  if (m.keyCopy > KEY_COPY) out.push(`keyCopy: in ${m.keyCopy}% of reading and listening questions the key shares more of the text's wording than any wrong choice (at most ${KEY_COPY}%): paraphrase the key, let wrong choices reuse the text`);
  if (m.reused.length) out.push(`targets already tested in sets 2–20: ${m.reused.join("、")}`);
  if (!m.five.startsWith("1番")) out.push("問題5 (listening): " + m.five);
  return out;
}
export function usedTargets(dir = new URL("../n2-sets/", import.meta.url)) {
  const used = new Set();
  for (let n = 2; n <= 20; n++) for (const q of JSON.parse(readFileSync(new URL(`n2-set-${n}.json`, dir), "utf8")).questions) if (q.target) used.add(JSON.stringify(q.target));
  return used;
}
if (process.argv[1]?.endsWith("n2-hardness.mjs")) {
  const set = JSON.parse(readFileSync(process.argv[2], "utf8")), own = /n2-set-([2-9]|1\d|20)\.json$/.test(process.argv[2]);
  const m = measure(set, {used: own ? new Set() : usedTargets()}), problems = problemsOf(m);
  if (problems.length || process.argv.includes("--report")) console.log(JSON.stringify(m));
  console.log(problems.length ? problems.join("\n") : "OK");
  process.exit(problems.length ? 1 : 0);
}
