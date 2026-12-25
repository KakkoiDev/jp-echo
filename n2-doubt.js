// The player's results point at bad questions (owner, 25 Dec: "Player results don't flag bad questions yet: fix now").
// One player's answers are not statistics, so only patterns that a sound question rarely gives are taken:
//   same    the same wrong choice picked again and again, with no right answer between: it may be right too;
//   never   wrong pick after wrong pick and never once right, by a player who gets most cards right: the key may be wrong;
//   unread  a paper's passage questions all right, and none marked unsure, in less time than its text takes to skim:
//           the choices give the answer away;
//   resat   the same wrong choice, both times sure, in two sittings of one paper.
// A doubt is a question for the maintainer, never a verdict: it files one card report (reports.js) saying what was
// seen, and the card rests a week (flagCard). "I don't know" and a timeout say nothing about the question and are not
// counted. Pure; the screen (n2-mock.js) files the report. Tested in test/doubt.test.js.
export const DOUBT = Object.freeze({same: 3, never: 5, accuracy: .5, answers: 100, skim: 25, unreadText: 150, keep: 1500, kept: 300});
const clip = s => String(s ?? "").slice(0, 60);
const chars = s => [...String(s || "").replace(/\s/g, "")].length;

// The player's share of right answers over the days kept; null before DOUBT.answers of them.
export function accuracyOf(state = {}) {
  const days = Object.values(state.days || {}), n = days.reduce((a, d) => a + (d.answered || 0), 0);
  return n >= DOUBT.answers ? days.reduce((a, d) => a + (d.right || 0), 0) / n : null;
}
const newest = (map, keep) => { const rows = Object.entries(map); return rows.length <= keep ? map : Object.fromEntries(rows.sort((a, b) => b[1].t - a[1].t).slice(0, keep)); };
export const doubted = (state = {}, id) => !!state.doubt?.[id];
export const addDoubt = (state = {}, id, why, now = Date.now()) => ({...state, doubt: newest({...(state.doubt || {}), [id]: {why, t: now}}, DOUBT.kept)});

// After an answer of a round. `qc` keeps, for a card being missed, the last wrong pick, how often running (n) and all
// wrong picks since the last right one (x). state is the game's after rememberAnswer. → {state, why, picked, n}
export function doubtAfter(state = {}, q, {outcome, picked = "", now = Date.now()} = {}) {
  const id = q?.id;
  if (!id || !["right", "wrong"].includes(outcome)) return {state, why: ""};
  const was = state.qc?.[id];
  if (outcome === "right") return was?.x ? {state: {...state, qc: {...state.qc, [id]: {w: "", n: 0, x: 0, t: now}}}, why: ""} : {state, why: ""};
  const w = clip(picked), row = {w, n: was && was.w === w ? was.n + 1 : 1, x: (was?.x || 0) + 1, t: now};
  let next = {...state, qc: newest({...(state.qc || {}), [id]: row}, DOUBT.keep)};
  if (doubted(state, id)) return {state: next, why: ""};
  const rights = (state.tried?.[id] || 0) - (state.missed?.[id] || 0), good = accuracyOf(state);
  const why = row.n >= DOUBT.same ? "same" : row.x >= DOUBT.never && rights <= 0 && good !== null && good >= DOUBT.accuracy ? "never" : "";
  return why ? {state: addDoubt(next, id, why, now), why, picked: w, n: why === "same" ? row.n : row.x} : {state: next, why: ""};
}

// After a paper: its questions are the paper's own rows ({index, skill, context, key, choices, prompt}), answers 1–4,
// guesses true where marked unsure, time in ms a question. earlier: finished sittings of the same paper.
export function paperDoubts({book = "", questions = [], attempt = {}, earlier = []} = {}) {
  const out = [], {answers = [], guesses = [], time = []} = attempt, groups = new Map();
  questions.forEach((q, i) => {
    const id = book + "#" + i;
    if (answers[i] && answers[i] !== q.key && !guesses[i] && earlier.some(a => a.answers?.[i] === answers[i] && !a.guesses?.[i])) out.push({id, index: i, why: "resat", picked: q.choices?.[answers[i] - 1] || ""});
    if ((q.skill === "Reading" || q.skill === 2) && chars(q.context) >= DOUBT.unreadText) groups.set(q.context, [...(groups.get(q.context) || []), i]);
  });
  for (const [context, at] of groups) {
    const ms = at.reduce((a, i) => a + (time[i] || 0), 0);
    if (!earlier.length && ms > 0 && at.every(i => answers[i] && answers[i] === questions[i].key && !guesses[i]) && ms < chars(context) / DOUBT.skim * 1000)
      out.push({id: book + "#" + at[0], index: at[0], why: "unread", seconds: Math.round(ms / 1000), chars: chars(context), questions: at.length});
  }
  return out;
}

export const doubtNote = d => "From the results, not from the player: " + ({
  same: `the same wrong choice (${d.picked}) was picked ${d.n} times running. It may be right too.`,
  never: `wrong ${d.n} times and never right, by a player who gets most cards right. Check the key.`,
  resat: `the same wrong choice (${d.picked}) in two sittings, both times sure. Check the key and that choice.`,
  unread: `${d.questions} question${d.questions === 1 ? "" : "s"} right and sure in ${d.seconds} s on a text of ${d.chars} characters. The choices may give the answer away.`,
}[d.why] || "check this question.");
// One id a question and reason, so two devices that notice the same thing file one report, not two.
export const doubtReportId = d => "auto-" + d.why + "-" + d.id;
export const doubtCount = (state = {}) => Object.keys(state.doubt || {}).length;
// For a sync: card by card the later change wins.
export const mergeLater = (a, b) => { const out = {...(a || {})}; for (const [k, v] of Object.entries(b || {})) if (!out[k] || (v?.t || 0) > (out[k].t || 0)) out[k] = v; return out; };
