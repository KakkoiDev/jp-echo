// The league (owner, 6 Dec: "a gamification of the progression from N5 to N1 … experience that goes up and down
// according to the performance … go up a league, like League of Legends"). The JLPT levels are the tiers, each with
// four hidden divisions (IV → I) of the bar to its boss. Since 8 Dec the bar is the round's own points (it was LP,
// a second point system): a round's points fill it, a round below zero takes some back, a quarter of the bar climbs a
// division and dropping under its floor drops one. A tier is left upward only by beating its boss,
// the exam (the castle at the top of Division I); it is left downward only after its protection runs out (Riot keeps
// protection between tiers, not between divisions, and a player who drops lands part-way into the tier below).
// Two modes: auto climbs from N5 to N1 and back down with performance; focus holds one level (owner: "a mode where we
// focus on just one … N3 or N2 or N1"), its divisions still moving, never its tier.
// Logic only, no DOM; the game state keeps `league` (synced by mergeGame, the later `t` winning).
export const TIERS = Object.freeze(["N5", "N4", "N3", "N2", "N1"]);
export const DIVISIONS = Object.freeze(["IV", "III", "II", "I"]);
export const MODES = Object.freeze(["auto", "focus"]);
// One point system (owner, 8 Dec: "what is pl? … just say points, only 1 point system not 2"): the bar to the boss
// fills with the round's own points (scoreAnswer, n2-game.js), the same number the round end shows. A division is a
// quarter of the bar; the divisions stay hidden, a floor that keeps one bad round from emptying the bar.
// LEAGUE.unit marks a league saved in points; an older one (100 LP a division) is scaled on read (leagueOf).
export const LEAGUE = Object.freeze({
  lp: 12500, unit: 2, scale: 125,
  // The boss opens at the top of the bar (LEAGUE_SPAN). Sitting it spends the bar unless it promotes: a pass without
  // the margin (hold), a pass in focus (passed) or a boss skipped from Home leaves half the bar to climb again; a fail,
  // the whole bar. A skip verdict lands half a division into the next level.
  boss: Object.freeze({skip: 6250, after: Object.freeze({hold: 25000, passed: 25000, skipped: 25000, fail: 0})}),
  // Rounds that lose points at the bottom of the bar before the level drops; where the drop lands in the level below.
  shield: 3, landing: 6250, dropTo: 9375,
});

const clampTier = t => TIERS.includes(t) ? t : "N5";
export function leagueOf(state = {}, rank = "N5") {
  const l = state?.league;
  if (l && TIERS.includes(l.tier)) {
    const k = l.u === LEAGUE.unit ? 1 : LEAGUE.scale, climb = l.climb && TIERS.includes(l.climb.tier) ? {...l.climb, lp: (Number(l.climb.lp) || 0) * k} : null;
    return {mode: MODES.includes(l.mode) ? l.mode : "auto", focus: TIERS.includes(l.focus) ? l.focus : l.tier, tier: l.tier,
      div: Math.min(3, Math.max(0, l.div | 0)), lp: Math.min(LEAGUE.lp, Math.max(0, (Number(l.lp) || 0) * k)), shield: l.shield | 0, passed: l.passed || {}, t: l.t || 0, u: LEAGUE.unit, ...(l.bossAt ? {bossAt: l.bossAt} : {}),
      ...(climb ? {climb} : {})};
  }
  return {mode: "auto", focus: clampTier(rank), tier: clampTier(rank), div: 0, lp: 0, shield: 0, passed: {}, t: 0, u: LEAGUE.unit};
}
// The level a round draws on: the tier in auto, the chosen level in focus.
export const leagueLevel = l => l.mode === "focus" ? l.focus : l.tier;
// Owner, 6 Dec: "no need to display the IV–I league number. The league to the user is the N value". The divisions
// stay inside (they keep one bad round from dropping a level) and are shown as one bar: points toward the level's boss,
// 0 to LEAGUE_SPAN.
export const LEAGUE_SPAN = DIVISIONS.length * LEAGUE.lp;
export const leagueName = l => leagueLevel(l);
export const leagueProgress = l => l.div * LEAGUE.lp + l.lp;
// Adds a round's points to the bar and moves the hidden divisions. Events: "division-up", "division-down", "shield", "demoted", "top" (100 LP at
// Division I: the boss is the way up), or "".
export function addLp(l, delta, now = Date.now()) {
  let {tier, div, lp, shield} = l, event = "";
  lp += delta;
  if (delta > 0) shield = 0;
  while (lp >= LEAGUE.lp) {
    if (div < DIVISIONS.length - 1) { div++; lp -= LEAGUE.lp; event = "division-up"; }
    else { lp = LEAGUE.lp; event = event || "top"; break; }
  }
  if (lp < 0) {
    if (div > 0) { div--; lp = LEAGUE.dropTo; event = "division-down"; }
    else if (l.mode === "focus" || TIERS.indexOf(tier) === 0) lp = 0;
    else if (shield < LEAGUE.shield) { shield++; lp = 0; event = "shield"; }
    else { tier = TIERS[TIERS.indexOf(tier) - 1]; div = DIVISIONS.length - 1; lp = LEAGUE.landing; shield = 0; event = "demoted"; }
  }
  return {league: {...l, tier, div, lp, shield, t: now}, event, delta};
}
// The bar set to `progress` LP (0 to LEAGUE_SPAN) within the tier.
export function atProgress(l, progress, now = Date.now()) {
  const p = Math.max(0, Math.min(LEAGUE_SPAN, progress)), div = Math.min(DIVISIONS.length - 1, Math.floor(p / LEAGUE.lp));
  return {...l, div, lp: p - div * LEAGUE.lp, shield: 0, t: now};
}
// The boss is open at the top of the bar.
export const bossOpen = l => leagueProgress(l) >= LEAGUE_SPAN;
// Taking the boss spends the bar at once (to LEAGUE.boss.after.skipped), so it cannot open again before its verdict,
// and a boss begun then skipped from Home leaves it there; the verdict then promotes, keeps it (hold, passed) or
// empties it (fail). `bossAt`: when a boss last moved this bar, so a merge keeps it (mergeGame, sync.js).
export const leagueSpend = (l, now = Date.now()) => ({...atProgress(l, LEAGUE.boss.after.skipped, now), bossAt: now});
// A boss verdict (bossVerdict: "up", "skip", "hold", "fail"). In auto a pass promotes to the next tier's Division IV
// (with LP on a skip); in focus it marks the level passed and pays LP. `open`: the levels whose boss exists on this
// device, so nobody is promoted onto a level with no paper. `spent`: taking this boss already spent the bar, so a hold
// or a pass in focus leaves it, with the points of the rounds played since.
export function leagueBoss(l, verdict, {open = TIERS, now = Date.now(), spent = false} = {}) {
  const {league, ...rest} = bossMove(l, verdict, open, now, spent);
  return {league: rest.event ? {...league, bossAt: now} : league, ...rest};
}
function bossMove(l, verdict, open, now, spent) {
  if (verdict === "hold" && spent) return {league: {...l, t: now}, event: verdict, delta: 0};
  if (verdict === "fail" || verdict === "hold") return {league: atProgress(l, LEAGUE.boss.after[verdict], now), event: verdict, delta: 0};
  if (verdict !== "up" && verdict !== "skip") return {league: l, event: "", delta: 0};
  const level = leagueLevel(l), passed = {...l.passed, [level]: new Date(now).toISOString()};
  const next = TIERS[TIERS.indexOf(l.tier) + 1];
  if (l.mode === "auto" && next && open.includes(next))
    return {league: {...l, passed, tier: next, div: 0, lp: verdict === "skip" ? LEAGUE.boss.skip : 0, shield: 0, t: now}, event: "promoted", delta: 0};
  return {league: spent ? {...l, passed, t: now} : atProgress({...l, passed}, LEAGUE.boss.after.passed, now), event: "passed", delta: 0};
}
// Settings: the mode and the focused level. Focus keeps the climb aside (`climb`: tier, division, LP) and plays the
// chosen level from its own place (its division if the climb stood there, else Division IV); back to auto, the climb
// resumes where it was left, so focusing on N1 never lifts the climb to N1.
export function setLeagueMode(l, mode, focus = l.focus, now = Date.now()) {
  if (!MODES.includes(mode)) return l;
  const level = TIERS.includes(focus) ? focus : l.focus;
  const climb = l.mode === "auto" ? {tier: l.tier, div: l.div, lp: l.lp} : l.climb || {tier: l.tier, div: l.div, lp: l.lp};
  if (mode === "focus") {
    const here = climb.tier === level;
    return {...l, mode, focus: level, tier: level, div: here ? climb.div : 0, lp: here ? climb.lp : 0, shield: 0, climb, t: now};
  }
  if (l.mode === "auto") return l;
  const {climb: _, ...rest} = l;
  return {...rest, mode, tier: climb.tier, div: climb.div, lp: climb.lp, shield: 0, t: now};
}
// Points, as the game writes them (12,500).
export const pts = n => Math.round(n).toLocaleString("en-US");
// What comes next, for Home: what the boss does in this mode.
// lp: false leaves out the points left (Home's run card already shows the bar: one meter, v371).
export function leagueNext(l, {lp = true} = {}) {
  const level = leagueLevel(l), up = TIERS[TIERS.indexOf(l.tier) + 1], down = TIERS[TIERS.indexOf(l.tier) - 1], left = LEAGUE_SPAN - leagueProgress(l);
  const parts = [!lp ? "" : left > 0 ? pts(left) + " points to the " + level + " boss" : "The " + level + " boss is the way on",
    l.mode === "auto" ? (up ? "pass it with a margin to reach " + up : "N1 is the top level") : "the boss marks " + level + " passed; the level stays"];
  // A league not yet moved says how it moves.
  if (!l.div && !l.lp && !l.shield) parts.unshift("every round's points fill the bar");
  if (l.mode === "auto" && l.shield && down) parts.push((LEAGUE.shield - l.shield) + " protected " + (LEAGUE.shield - l.shield === 1 ? "round" : "rounds") + " left before " + down);
  return parts.filter(Boolean).map(p => p[0].toUpperCase() + p.slice(1)).join(" · ");
}
// The rules in one paragraph, for Settings.
export function leagueHint(l) {
  return l.mode === "focus"
    ? "Focus on " + l.focus + ": every round and boss is " + l.focus + ". Your points still fill the bar to its boss; the level never changes. Back to Auto, your climb resumes where you left it."
    : "Auto: you climb from N5 to N1. Every round's points fill the bar; at " + pts(LEAGUE_SPAN) + " the level's boss opens, and the boss is the way up: passed without the margin, half the bar again; failed, the whole bar. Three rounds below zero at an empty bar drop you a level.";
}
// One line for Home and the round end.
export function leagueLine(l, event = "") {
  const name = leagueName(l), bar = pts(leagueProgress(l)) + " of " + pts(LEAGUE_SPAN) + " to the boss";
  const moved = {promoted: "Promoted to " + name, demoted: "Down to " + name,
    shield: "Protected · " + (LEAGUE.shield - l.shield) + " left before " + (TIERS[TIERS.indexOf(l.tier) - 1] || ""), top: name + " · the boss is open",
    passed: leagueLevel(l) + " passed", hold: "Boss passed · " + pts(LEAGUE_SPAN - leagueProgress(l)) + " points to the next", fail: "Boss missed · " + pts(LEAGUE_SPAN) + " points to the next"}[event];
  return moved || name + " · " + bar;
}
