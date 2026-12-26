// Two-way sync through the learner's gist. Each device keeps its own data;
// the gist is where they meet. One gist, one file per kind of data:
//   echo-backup.json   the library (buildBackup in app.js): sentences, notes,
//                      saved words, catalogues, preferences, deletions
//   echo-n2.json       N2 study (n2-progress.js): papers, finished attempts,
//                      recall records, Day Radio events, the goal
//   echo-reports.json  flags and bug reports (reports.js)
// A sync pulls first — a tiny version check, then only files whose content
// changed — merges each into this device, then pushes the files this device
// changed, or whose merge left this device with something the gist lacks.
// Merges are unions that never lose a review; deletions travel as dated
// tombstones, so a delete on one device is not undone by another.
//
// Pure parts (merges, tombstones, signatures, the decision what to push) are
// tested in test/sync.test.js; the engine takes its fetch from gist-backup.js.
import {GIST_API, QUIET_MS, MIN_INTERVAL_MS, parseGistId, readGistIndex, readGistFile, writeGistFiles, gistVersion} from "./gist-backup.js";
import {mergeRead} from "./reading.js";
import {mergeLater} from "./n2-doubt.js";

export const FILES = Object.freeze({backup: "echo-backup.json", n2: "echo-n2.json", reports: "echo-reports.json"});
const time = value => value ? Date.parse(value) || 0 : 0;

// ---- Tombstones ----
// {sentences: {id: at}, notes: {key: at}}. The later deletion wins a merge;
// an item survives a tombstone only if it was changed after the deletion.
export function mergeDeleted(...lists) {
  const out = {sentences: {}, notes: {}};
  for (const list of lists) for (const kind of ["sentences", "notes"]) for (const [id, at] of Object.entries(list?.[kind] || {})) {
    if (typeof id !== "string" || !id || !time(at)) continue;
    if (!out[kind][id] || time(at) > time(out[kind][id])) out[kind][id] = new Date(time(at)).toISOString();
  }
  return out;
}
export function applyDeleted(items, deleted = {}, {key = "id", stamp = item => item.updatedAt || item.createdAt} = {}) {
  return items.filter(item => { const at = deleted[item?.[key]]; return !at || time(stamp(item)) > time(at); });
}
const DELETED_KEY = "jp-echo-deleted";
export function readDeleted() { try { return mergeDeleted(JSON.parse(localStorage.getItem(DELETED_KEY) || "{}")); } catch { return mergeDeleted(); } }
export function saveDeleted(value) { try { localStorage.setItem(DELETED_KEY, JSON.stringify(mergeDeleted(value))); } catch {} }
export function recordDeletion(kind, ids, now = new Date()) {
  const at = now.toISOString(), current = readDeleted();
  for (const id of [].concat(ids)) if (id) current[kind][id] = at;
  saveDeleted(current);
}

export function forgetDeletion(kind, ids) {
  const current = readDeleted();
  for (const id of [].concat(ids)) if (id) delete current[kind][id];
  saveDeleted(current);
}

// Two copies of one sentence edited in the same millisecond: the library
// merge keeps the local copy on a tie, so each device would keep its own.
// Before merging, the copy with the greater content takes the local place on
// every device; reviews are still combined by the merge.
export function breakTies(current, incoming) {
  const byId = new Map((incoming || []).map(x => [x?.id, x]));
  return current.map(c => { const o = byId.get(c?.id); return o && o.updatedAt === c.updatedAt && JSON.stringify(o) > JSON.stringify(c) ? {...o, reviews: c.reviews} : c; });
}

// ---- N2 study ----
// A recall record's history is its events: two devices' records for one item
// combine their events, and the counters are recomputed from them.
export function mergeRecall(a, b) {
  if (!a) return b; if (!b) return a;
  const events = [...new Map([...(a.events || []), ...(b.events || [])].map(e => [e.at + "|" + e.grade, e])).values()].sort((x, y) => time(x.at) - time(y.at));
  const newest = time(b.updatedAt) > time(a.updatedAt) ? b : a;
  let days = [];
  for (const e of events) { const day = e.day || localDayOf(e.at); days = e.grade === "instant" ? [...new Set([...days, day])] : []; }
  const last = events[events.length - 1];
  return {...newest, checks: Math.max(events.length, a.checks || 0, b.checks || 0), events, days: events.length ? days : (newest.days || []),
    last: last?.grade || newest.last, updatedAt: new Date(Math.max(time(a.updatedAt), time(b.updatedAt))).toISOString()};
}
const localDayOf = at => { const d = new Date(at); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
// A finished attempt beats an unfinished one, then more answers, more causes, later.
const attemptRank = a => [a?.phase === "results" ? 1 : 0, (a?.answers || []).filter(Boolean).length, Object.keys(a?.causes || {}).length, time(a?.completedAt || a?.startedAt)];
// Which copy of an attempt leads; a full tie is broken by content, so every
// device picks the same one.
function leader(a, b) {
  const ra = attemptRank(a), rb = attemptRank(b);
  for (let i = 0; i < ra.length; i++) if (ra[i] !== rb[i]) return rb[i] > ra[i] ? [b, a] : [a, b];
  return JSON.stringify(b) > JSON.stringify(a) ? [b, a] : [a, b];
}
// Error causes are per question and can be tagged on either device: both
// devices' tags are kept. For the same question the later dated edit wins
// (causesAt), then the leading copy's tag.
export function mergeCauses(lead, other) {
  const causes = {...(other?.causes || {}), ...(lead?.causes || {})}, at = {...(other?.causesAt || {}), ...(lead?.causesAt || {})};
  for (const index of Object.keys(other?.causes || {})) {
    const mine = time(lead?.causesAt?.[index]), theirs = time(other?.causesAt?.[index]);
    if (lead?.causes?.[index] !== undefined && theirs > mine) { causes[index] = other.causes[index]; at[index] = other.causesAt[index]; }
  }
  return {causes, causesAt: at};
}
export function betterAttempt(a, b) {
  if (!a) return b; if (!b) return a;
  const [lead, other] = leader(a, b);
  if (!lead.causes && !other.causes) return lead;
  const {causes, causesAt} = mergeCauses(lead, other);
  return {...lead, causes, ...(Object.keys(causesAt).length ? {causesAt} : {})};
}
// The pairs of words taken for each other (n2-modes.js): pair by pair, the later change wins; a closed pair stays closed.
export const mergeMix = (a = {}, b = {}) => { const out = {...a}; for (const [k, v] of Object.entries(b)) if (!out[k] || (v?.t || 0) > (out[k].t || 0)) out[k] = v; return out; };
const byId = (list, pick) => { const out = new Map(); for (const x of list || []) if (x?.id) out.set(x.id, out.has(x.id) ? pick(out.get(x.id), x) : x); return out; };
const maxMap = (x = {}, y = {}) => { const out = {...x}; for (const [k, v] of Object.entries(y || {})) if (!(k in out) || v > out[k]) out[k] = v; return out; };
// The parts of a game that outlive a start-over (FRESH_KEEP, n2-game.js), from both devices. Your words: word by word,
// the later change wins; a removal is a dated tombstone. Texts read on the Reading page: the later mark wins, text by text.
function keptParts(a, b) {
  const flags = maxMap(a.flags, b.flags), study = {...(a.study || {})}, read = mergeRead(a.read, b.read);
  for (const [k, y] of Object.entries(b.study || {})) { const x = study[k]; if (!x || (y?.t || 0) > (x.t || 0)) study[k] = y; else if ((y?.t || 0) === (x.t || 0)) study[k] = {...x, right: Math.max(x.right || 0, y?.right || 0)}; }
  return {...(Object.keys(flags).length ? {flags} : {}), ...(Object.keys(study).length ? {study} : {}), ...(Object.keys(read).length ? {read} : {})};
}
// Quick round progress from two devices. Rounds and runs are unions (by
// time); per-question last-seen and wins keep the larger; the best score
// keeps the larger; day totals keep each field's larger (one device per day
// is the usual case, so two devices on one day undercount rather than double).
// Everything else (the boss counter, the run clock, the level, the misses
// waiting for the next round, the sound switch) comes from the newer save.
export function mergeGame(a, b) {
  if (!a || typeof a !== "object") return b && typeof b === "object" ? b : null;
  if (!b || typeof b !== "object") return a;
  // A start-over (freshStart, n2-game.js) wins whole: the save from before it is another game, never merged back.
  // Only what a start-over keeps (your words, texts read, flags) still joins: a word added on the other device is not lost.
  if ((a.freshAt || "") !== (b.freshAt || "")) { const [game, before] = (a.freshAt || "") > (b.freshAt || "") ? [a, b] : [b, a]; return {...game, ...keptParts(game, before)}; }
  const newer = time(b.updatedAt) > time(a.updatedAt) ? b : a, older = newer === a ? b : a;
  const unionBy = (x = [], y = [], key) => [...new Map([...(x || []), ...(y || [])].map(r => [key(r), r])).values()].sort((p, q) => String(key(p)).localeCompare(String(key(q))));
  const days = {...(older.days || {})};
  for (const [day, d] of Object.entries(newer.days || {})) { const o = days[day] || {}; days[day] = Object.fromEntries([...new Set([...Object.keys(o), ...Object.keys(d)])].map(k => [k, Math.max(o[k] || 0, d[k] || 0)])); }
  const history = unionBy(a.history, b.history, r => r.at).slice(-500);
  // One run, one clock: while both saves are in the same run (same boss mark),
  // the run began at the earlier start either of them knows. A save made on a
  // device that had not answered yet (a Sound toggle) must not reset the clock.
  const sameRun = (a.bossFrom || 0) === (b.bossFrom || 0), starts = [a.runStart, b.runStart].filter(Boolean).sort();
  const runStart = sameRun && starts.length ? starts[0] : newer.runStart;
  // Item levels: the newer save's word on an item it knows, the other's on the rest.
  const lv = {...(older.lv || {}), ...(newer.lv || {})}, lvAt = maxMap(a.lvAt, b.lvAt);
  // Ladder steps (n2-game.js LADDERS): like item levels, the newer save's word on an item it knows.
  const step = {...(older.step || {}), ...(newer.step || {})};
  // The rank (n2-game.js): the one set last wins, whichever save is newer, so a
  // save made on a device that never chose a rank cannot take it away.
  const ranked = [a, b].filter(g => g.rank).sort((p, q) => time(q.rankAt) - time(p.rankAt))[0];
  // A rank nobody chose (no rankAt: a new device's starting level) gives way to a save from before ranks (N2), league
  // included, so a second device cannot drop such a player to N5.
  const legacy = [a, b].find(g => !g.rank && g.answered), old = ranked && !ranked.rankAt ? legacy : null;
  // The league (n2-league.js): the save that moved it last wins, whole (tier, division, LP and mode move together), but
  // only among leagues at the rank set last: a boss beaten on the phone is not undone by a round the laptop played at
  // the old level before it had synced (audit, 25 Dec). A bar a boss moved last (`bossAt`) wins the same way: its verdict
  // is logged once, so a bar from before it would open the boss again for nothing (audit, 26 Dec).
  const leagues = [a.league, b.league].filter(l => l?.tier).sort((p, q) => (q.bossAt || 0) - (p.bossAt || 0) || (q.t || 0) - (p.t || 0)), at = l => l.mode === "focus" ? l.focus : l.tier;
  const league = old ? old.league : ranked?.rankAt && leagues.find(l => at(l) === ranked.rank) || leagues[0];
  // The item record (tries, misses) grows on both; boss verdicts are kept once each.
  const tried = maxMap(a.tried, b.tried), missed = maxMap(a.missed, b.missed), bossLog = [...new Map([...(older.bossLog || []), ...(newer.bossLog || [])].map(r => [r.key, r])).values()].sort((p, q) => String(p.at).localeCompare(String(q.at))).slice(-200);
  // Kanji and grammar blocks use the same six-field record.
  const learningRecord = (left, right) => {
    const out = {...left};
    for (const [key, y] of Object.entries(right || {})) {
      const x = out[key];
      if (!x) { out[key] = y; continue; }
      const latest = (y[4] || 0) >= (x[4] || 0) ? y : x;
      out[key] = [0, 1, 2, 3].map(i => Math.max(x[i] || 0, y[i] || 0)).concat(latest[4] || 0, latest[5] || 0);
    }
    return out;
  };
  const kj = learningRecord(a.kj, b.kj), gb = learningRecord(a.gb, b.gb);
  // The boss's misses already answered right: both devices' while it is the same boss, else the newer boss's.
  const kept = keptParts(a, b);
  const bossDone = a.bossDone?.key && a.bossDone.key === b.bossDone?.key ? {key: a.bossDone.key, ids: {...a.bossDone.ids, ...b.bossDone.ids}} : newer.bossDone || older.bossDone;
  return {...newer, ...(Object.keys(kj).length ? {kj} : {}), ...(Object.keys(gb).length ? {gb} : {}), ...(Object.keys(tried).length ? {tried, missed} : {}), ...(bossLog.length ? {bossLog} : {}), ...(bossDone ? {bossDone} : {}), ...(newer.miniBack || older.miniBack ? {miniBack: newer.miniBack || []} : {}), ...kept, ...(a.mix || b.mix ? {mix: mergeMix(a.mix, b.mix)} : {}), ...(a.qc || b.qc ? {qc: mergeLater(a.qc, b.qc)} : {}), ...(a.doubt || b.doubt ? {doubt: mergeLater(a.doubt, b.doubt)} : {}), ...(old ? {rank: undefined} : ranked ? {rank: ranked.rank, rankAt: ranked.rankAt} : {}), ...(old || league ? {league} : {}), ...(runStart === undefined ? {} : {runStart}), ...(Object.keys(lv).length ? {lv, lvAt} : {}), ...(Object.keys(step).length ? {step} : {}), seen: maxMap(a.seen, b.seen), wins: maxMap(a.wins, b.wins), days, history,
    // A mini-boss sat or Today's reading done on either device is done.
    ...(a.miniAt || b.miniAt ? {miniAt: Math.max(a.miniAt || 0, b.miniAt || 0)} : {}), ...(a.readDay || b.readDay ? {readDay: [a.readDay || "", b.readDay || ""].sort()[1]} : {}),
    runs: unionBy(a.runs, b.runs, r => r.at).slice(-200), best: Math.max(a.best || 0, b.best || 0),
    rounds: Math.max(a.rounds || 0, b.rounds || 0, history.length), answered: Math.max(a.answered || 0, b.answered || 0), total: Math.max(a.total || 0, b.total || 0)};
}
export function mergeN2(local = {}, remote = {}) {
  const pick = (map, list, choose) => { for (const x of list || []) if (x?.id) map.set(x.id, map.has(x.id) ? choose(map.get(x.id), x) : x); return [...map.values()]; };
  const localAt = time(local.goalAt), remoteAt = time(remote.goalAt);
  const useRemote = remoteAt !== localAt ? remoteAt > localAt :
    remoteAt ? remote.goal == null : local.goal == null;
  const goalSource = useRemote ? remote : local;
  return {
    app: "echo", kind: "n2", schemaVersion: 1,
    papers: pick(byId(local.papers, a => a), remote.papers, a => a),
    history: pick(byId(local.history, betterAttempt), remote.history, betterAttempt),
    recall: pick(byId(local.recall, mergeRecall), remote.recall, mergeRecall),
    events: pick(byId(local.events, a => a), remote.events, a => a),
    // Night Radio nights (n2-night.js): one per day, the later save wins.
    nights: pick(byId(local.nights, a => a), remote.nights, (a, b) => time(b.at) > time(a.at) ? b : a).sort((a, b) => String(a.day).localeCompare(String(b.day))),
    // Quick round progress (n2-game.js, localStorage echo-n2-game).
    game: mergeGame(local.game, remote.game),
    goal: goalSource.goal ?? null,
    goalAt: goalSource.goalAt || "",
  };
}

// ---- Signatures ----
// What a document holds, ignoring when it was written: if this device's data
// after a merge has the same signature as the gist's file, there is nothing
// to push back. Without this, two devices would echo each other's uploads.
export function hash(text) { let h = 0x811c9dc5; for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(36) + ":" + text.length; }
const rows = (list, fn) => (list || []).map(fn).sort().join("\n");
export const signatures = {
  backup: doc => hash([
    rows(doc?.sentences, s => [s.id, time(s.updatedAt), (s.reviews || []).length, s.srs?.reps || 0, s.echoCount || 0, s.flagged ? 1 : 0].join("|")),
    rows(doc?.notes, n => [n.key, time(n.made)].join("|")),
    rows(doc?.words, w => [w.id, time(w.updatedAt), time(w.removedAt)].join("|")),
    ...["words","grammar","references"].map(key => rows(doc?.catalogues?.[key], item => JSON.stringify(item))),
    rows(Object.entries(doc?.deleted?.sentences || {}), ([id, at]) => id + "|" + time(at)),
    rows(Object.entries(doc?.deleted?.notes || {}), ([id, at]) => id + "|" + time(at)),
  ].join("\n#\n")),
  n2: doc => hash([
    rows(doc?.papers, p => p.id),
    rows(doc?.history, a => attemptRank(a).join("|") + "|" + a.id + "|" + JSON.stringify(Object.entries(a.causes || {}).sort())),
    rows(doc?.recall, r => [r.id, (r.events || []).length, time(r.updatedAt)].join("|")),
    rows(doc?.events, e => e.id),
    rows(doc?.nights, n => [n.id, time(n.at)].join("|")),
    [time(doc?.game?.updatedAt), (doc?.game?.history || []).length, (doc?.game?.runs || []).length].join("|"),
    JSON.stringify(doc?.goal || null), time(doc?.goalAt),
  ].join("\n#\n")),
  reports: doc => hash(rows(doc?.reports, r => [r.id, time(r.updatedAt), r.status].join("|"))),
};

// ---- State and dirty marks (browser) ----
// One key for the whole device: which file contents (by raw URL hash) this
// device has merged, the gist version each page last saw, and what is dirty.
const STATE_KEY = "jp-echo-sync";
export function syncState() { try { const v = JSON.parse(localStorage.getItem(STATE_KEY) || "{}"); return v && typeof v === "object" ? v : {}; } catch { return {}; } }
export function patchSyncState(patch) { const next = {...syncState(), ...patch}; try { localStorage.setItem(STATE_KEY, JSON.stringify(next)); } catch {} return next; }
export function markDirty(kind, now = Date.now()) {
  const state = syncState();
  patchSyncState({dirty: {...(state.dirty || {}), [kind]: now}, lastChangeAt: now});
  try { globalThis.dispatchEvent?.(new CustomEvent("echo:sync-dirty", {detail: {kind}})); } catch {}
}
export function gistSettings() {
  try { const s = JSON.parse(localStorage.getItem("jp-echo-settings") || "{}"); return {on: !!s.gistAuto, token: s.gistToken || "", gist: s.gistUrl || ""}; }
  catch { return {on: false, token: "", gist: ""}; }
}

// Which kinds to push: dirty here, or a merge left this device ahead.
export function toPush({kinds, dirty = {}, ahead = {}}) { return kinds.filter(k => dirty[k] || ahead[k]); }

// ---- The engine ----
// adapters: {[kind]: {read: async () => doc, merge: async remoteDoc => mergedLocalDoc}}
// page: "app" | "n2" (each page remembers the gist version it last saw, since
// the N2 page does not merge the library). Runs under a Web Lock when the
// browser has them, so two open Echo pages never sync at once.
export async function syncGist({adapters, page, push = true, create = null, credentials = null, fetchImpl = globalThis.fetch?.bind(globalThis), onStatus = () => {}} = {}) {
  const run = () => syncOnce({adapters, page, push, create, credentials, fetchImpl, onStatus});
  if (globalThis.navigator?.locks?.request) return navigator.locks.request("echo-gist-sync", run);
  return run();
}
async function syncOnce({adapters, page, push, create, credentials, fetchImpl, onStatus}) {
  const settings = credentials || gistSettings();
  if (!settings.on || !settings.token) return {skipped: "off"};
  const kinds = Object.keys(adapters);
  let id = parseGistId(settings.gist);
  const state = syncState(), seen = {...(state.seen || {})}, ahead = {};
  const versions = {...(state.versions || {})};
  const recovery = {...(state.recovery || {})};
  // A concurrent PATCH may have displaced a revision carrying offline work.
  // Merge its touched files before our next upload, even after restarting.
  const pending = recovery[id] || [];
  for (const entry of pending) {
    if (!adapters[entry.kind]) continue;
    const prior = await readGistIndex({id, revision: entry.revision, token: settings.token, fetchImpl});
    const file = prior.files[FILES[entry.kind]];
    if (file) await adapters[entry.kind].merge(await readGistFile({file, fetchImpl}));
    ahead[entry.kind] = true;
  }
  recovery[id] = pending.filter(entry => !adapters[entry.kind]);
  const pulled = [];
  let observed = null;
  if (id) {
    onStatus("checking");
    const version = observed = await gistVersion({id, token: settings.token, fetchImpl});
    if (version !== versions[page]) {
      const index = await readGistIndex({id, token: settings.token, fetchImpl});
      for (const kind of kinds) {
        const file = index.files[FILES[kind]];
        // Not in the gist yet (a new kind, or a first sync): this device is ahead.
        if (!file) { ahead[kind] = true; continue; }
        if (file.sha && seen[FILES[kind]] === file.sha) continue;
        onStatus("pulling");
        const remote = await readGistFile({file, fetchImpl});
        const merged = await adapters[kind].merge(remote);
        seen[FILES[kind]] = file.sha; pulled.push(kind);
        if (signatures[kind](merged) !== signatures[kind](remote)) ahead[kind] = true;
      }
      versions[page] = version;
    }
  } else if (!create) return {skipped: "no-gist"};
  const dirty = syncState().dirty || {};
  for (const kind of Object.keys(ahead)) if (!dirty[kind]) dirty[kind] = Date.now();
  if (Object.keys(ahead).length) patchSyncState({dirty});
  const kindsToPush = push ? (!id ? kinds : toPush({kinds, dirty, ahead})) : [];
  let wrote = null;
  if (kindsToPush.length) {
    onStatus("pushing");
    const files = {};
    for (const kind of kindsToPush) files[FILES[kind]] = await adapters[kind].read();
    wrote = await writeGistFiles({id, token: settings.token, files, description: create?.description?.(files), fetchImpl});
    if (!id) { id = wrote.id; await create?.created?.(wrote); }
    for (const [name, sha] of Object.entries(wrote.shas)) if (Object.hasOwn(files, name)) seen[name] = sha;
    // Someone else wrote between our check and our write: look again next time.
    const overlap = observed && wrote.previous && wrote.previous !== observed;
    versions[page] = overlap ? null : wrote.version;
    if (overlap) recovery[id] = [...(recovery[id] || []), ...kindsToPush.map(kind => ({kind, revision: wrote.previous}))];
    const now = syncState().dirty || {};
    const left = {...now}; for (const kind of kindsToPush) if (now[kind] === dirty[kind]) delete left[kind];
    if (overlap) for (const kind of kindsToPush) left[kind] ||= Date.now();
    patchSyncState({dirty: left, recovery, lastPushAt: Date.now()});
  }
  patchSyncState({seen, versions, recovery, lastSyncAt: Date.now(), lastError: ""});
  return {pulled, pushed: kindsToPush, wrote};
}
// When a page may push: leaving or opening the app, a manual sync, or once
// changes have been quiet for a while — never more often than the minimum
// interval unless asked. Pulling is a tiny version check and always allowed.
export function mayPush({reason, now = Date.now(), lastChangeAt = 0, lastPushAt = 0, quietMs = QUIET_MS, minGapMs = MIN_INTERVAL_MS}) {
  if (reason === "manual") return true;
  if (now - (Number(lastPushAt) || 0) < minGapMs) return false;
  return reason === "hidden" || reason === "open" || now - (Number(lastChangeAt) || 0) >= quietMs;
}
// One scheduler per page: pull on open and when the page comes back (at most
// once a minute), push after quiet and when the page is hidden.
export function startAutoSync({adapters, page, create = null, onResult = () => {}, onError = () => {}, pullGapMs = 60_000} = {}) {
  let timer = null, running = null, lastPull = 0;
  const go = reason => {
    if (running) return running;
    const state = syncState(), now = Date.now();
    const push = mayPush({reason, now, lastChangeAt: state.lastChangeAt, lastPushAt: state.lastPushAt});
    if (!push && reason === "visible" && now - lastPull < pullGapMs) return Promise.resolve(null);
    lastPull = now;
    running = syncGist({adapters, page, push, create})
      .then(result => { onResult(result, reason); return result; })
      .catch(error => { patchSyncState({lastError: error.message || String(error)}); onError(error, reason); if (reason === "manual") throw error; return null; })
      .finally(() => { running = null; schedule(); });
    return running;
  };
  const schedule = () => {
    clearTimeout(timer);
    const state = syncState(), dirty = Object.keys(state.dirty || {}).filter(k => k in adapters);
    if (!dirty.length || !gistSettings().on) return;
    const at = Math.max((Number(state.lastChangeAt) || 0) + QUIET_MS, (Number(state.lastPushAt) || 0) + MIN_INTERVAL_MS);
    timer = setTimeout(() => go("change"), Math.max(1000, at - Date.now() + 500));
  };
  addEventListener("echo:sync-dirty", schedule);
  document.addEventListener("visibilitychange", () => go(document.hidden ? "hidden" : "visible"));
  setTimeout(() => go("open"), 1500);
  return {syncNow: () => go("manual"), schedule, run: options => syncGist({adapters, page, create, ...options}).then(result => { onResult(result, "manual"); return result; })};
}
export { GIST_API };
