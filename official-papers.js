// The official JLPT workbooks (2012 and 2018, N5–N1), for the owner's personal study only (owner, 8 Dec: "I was
// unprepared for the real exam because I didn't get to see the real thing"). They are never in this repository or on
// the public site: tools/official-papers.mjs builds them from the owner's own download and puts them in a secret gist
// of the owner's, described OFFICIAL_GIST. This device finds that gist with the gist-sync token it already holds,
// keeps the papers in Cache Storage (OFFICIAL_CACHE) and an index in localStorage (OFFICIAL_KEY). The listening is the
// real recording, streamed from where the owner's tool found it; a booklet picture is a page image in its own file.
// A paper is `<level>-official-<year>` (n2-official-2012); jlpt-sets.js's SET_ID knows the form.
import {GIST_API, parseGistId} from "./gist-backup.js";

export const OFFICIAL_GIST = "Echo private papers";
export const OFFICIAL_CACHE = "jp-echo-official";
export const OFFICIAL_KEY = "echo-official";
// A file in the progress gist (sync.js) naming the private gist, so a device whose token cannot list gists finds it.
export const POINTER_FILE = "echo-private.json";
export const OFFICIAL_ID = /^n([1-5])-official-(\d{4})$/;
export const isOfficial = id => OFFICIAL_ID.test(String(id || ""));
export const officialLevel = id => { const m = OFFICIAL_ID.exec(String(id || "")); return m ? "N" + m[1] : ""; };
export const officialYear = id => { const m = OFFICIAL_ID.exec(String(id || "")); return m ? Number(m[2]) : 0; };
// A paper file and its pictures in the gist.
export const paperFile = id => "official-" + id + ".json";
export const pagesFile = id => "official-" + id + "-pages.json";
const FILE = /^official-(n[1-5]-official-\d{4})(-pages)?\.json$/;
// The Reading page's texts (reading.js, tools/reading-texts.mjs): one file a level, in the same gist.
export const readingFile = level => "reading-" + String(level).toLowerCase() + ".json";
const READING = /^reading-(n[1-5])\.json$/;
// Example sentences (tools/example-sentences.mjs): Bunpro's practice sentences by grammar point, and a Tatoeba sentence
// for each word of a level's list. Same gist, same cache.
const SENTENCES = /^(bunpro|tatoeba)-(n[1-5])\.json$/;
const url = name => new URL("./official/" + name, globalThis.location?.href || "https://echo.local/").href;
// Look at most this often for a newer gist.
export const OFFICIAL_EVERY_MS = 60 * 60_000;

const deviceStore = () => { try { return globalThis.localStorage || null; } catch { return null; } };
export function officialIndex(store = deviceStore()) {
  try { const i = JSON.parse(store?.getItem(OFFICIAL_KEY) || "{}"); return i && typeof i === "object" && i.papers ? i : {papers: {}}; } catch { return {papers: {}}; }
}
// The papers of a level on this device, the older workbook first (both are proposed before any other boss).
// A paper opened by hand counts when it has its listening (`full`): without it there is no pass to judge.
const localIds = (index, full) => Object.keys(index.local || {}).filter(id => !index.papers?.[id] && !!index.local[id].full === full);
const ofLevel = (ids, level) => ids.filter(id => officialLevel(id) === level).sort((a, b) => officialYear(a) - officialYear(b));
export const officialIds = (level, index = officialIndex()) => ofLevel([...Object.keys(index.papers || {}), ...localIds(index, true)], level);

// ---- A paper file opened by hand (owner, 25 Dec: "add to the app"): real papers from a file the owner keeps, private
// like the gist's: on this device only, never in a backup. A paper with its listening (the script, said by this device's
// voices, and the booklet's pictures under `pages`) is a boss like the gist's (v392); one with the written part only has
// no pass, so it is sat from Mock papers. The gist's copy, which has the real recordings, always wins.
export const PRIVATE_KIND = "echo-private-papers";
const SKILL_NAMES = ["Vocabulary", "Grammar", "Reading", "Listening"];
const soundPaper = p => !!p && OFFICIAL_ID.test(String(p.id || "")) && p.level === officialLevel(p.id) && Array.isArray(p.questions) && p.questions.length > 0 && p.questions.length <= 200
  && p.questions.every(q => q && SKILL_NAMES.includes(q.skill) && Number.isInteger(q.mondai) && typeof q.prompt === "string" && typeof (q.context ?? "") === "string" && Array.isArray(q.choices) && [3, 4].includes(q.choices.length)
    && q.choices.every(c => typeof c === "string" && c) && Number.isInteger(q.key) && q.key >= 1 && q.key <= q.choices.length)
  && (p.pages === undefined || p.pages && typeof p.pages === "object" && !Array.isArray(p.pages) && Object.entries(p.pages).every(([ref, src]) => /^[VGRL]:\d+$/.test(ref) && /^data:image\/(jpeg|png|webp);base64,[\w+/=]+$/.test(src)));
export async function importPapers(text, {store = deviceStore(), caches = globalThis.caches} = {}) {
  let doc; try { doc = JSON.parse(text); } catch { throw new Error("This file is not a private papers file."); }
  const papers = doc?.kind === PRIVATE_KIND && Array.isArray(doc.papers) ? doc.papers : [];
  if (!papers.length || !papers.every(soundPaper)) throw new Error("This file is not a private papers file.");
  if (!caches) throw new Error("This browser cannot keep papers offline.");
  const index = officialIndex(store), local = {...(index.local || {})}, added = [], held = [], cache = await caches.open(OFFICIAL_CACHE);
  for (const p of papers) {
    if (index.papers[p.id]) { held.push(p.id); continue; }
    const {pages, ...paper} = p, json = {headers: {"content-type": "application/json"}};
    await cache.put(url(paperFile(p.id)), new Response(JSON.stringify(paper), json));
    if (pages) await cache.put(url(pagesFile(p.id)), new Response(JSON.stringify(pages), json));
    local[p.id] = {level: p.level, year: officialYear(p.id), questions: p.questions.length, ...(p.questions.some(q => q.skill === "Listening") ? {full: true} : {})}; added.push(p.id);
  }
  try { store.setItem(OFFICIAL_KEY, JSON.stringify({...index, local})); } catch { throw new Error("This device refused to keep the papers."); }
  return {added, held};
}
export const writtenIds = (level, index = officialIndex()) => ofLevel(localIds(index, false), level);

const headers = token => ({accept: "application/vnd.github+json", "x-github-api-version": "2022-11-28", ...(token ? {authorization: "Bearer " + token} : {})});
// Finds the owner's private-papers gist and brings its files to this device when they changed. Never throws: no token,
// no gist or no network leaves what the device already holds. `reason` says what stopped it (Settings → Sync now
// shows it; owner, 8 Dec: "private gist not reached"). Each file is fetched on its own: one that fails is named in
// `failed` and the rest still arrive. A file whose address (raw_url, one a revision) is the one already kept, and is
// still in the cache, is not downloaded again: after the first sync a Sync now costs a few small requests.
export async function syncOfficial({token, home = "", force = false, now = Date.now(), fetchImpl = globalThis.fetch?.bind(globalThis), store = deviceStore(), caches = globalThis.caches} = {}) {
  const index = officialIndex(store);
  if (!fetchImpl || (!token && !index.gist && !parseGistId(home))) return {...index, changed: false, reason: "no sync token or known private gist on this device"};
  // An index saved before the reading files existed (v373) is looked at again at once, and downloaded whole: the
  // hourly wait and the unchanged-gist check kept the Reading page from ever appearing (owner, 8 Dec).
  // A device that has no private gist (most people) has neither: it waits the hour like any other.
  const old = index.checked && (index.gist || index.updated) && (!index.reading || !index.sentences);
  if (!force && !old && index.checked && now - index.checked < OFFICIAL_EVERY_MS) return {...index, changed: false, reason: "checked within the hour"};
  const save = next => { try { store?.setItem(OFFICIAL_KEY, JSON.stringify(next)); } catch {} return next; };
  // A secret gist is readable by anyone who has its id: a token GitHub refuses (401) is dropped and the request made
  // again without it (owner, 8 Dec: "fix so that I can use the same key"). Listing the token's gists needs the token.
  const get = async u => { const r = await fetchImpl(u, {headers: headers(token), cache: "no-store"}); return r.status === 401 ? fetchImpl(u, {headers: headers(""), cache: "no-store"}) : r; };
  let gist = null, seen = 0, refused = 0;
  try {
    for (let page = 1; token && page <= 10 && !gist; page++) {
      const r = await fetchImpl(GIST_API + "/gists?per_page=100&page=" + page, {headers: headers(token), cache: "no-store"});
      if (!r.ok) { refused = r.status; break; }
      const list = await r.json();
      seen += list.length;
      gist = list.find(g => g.description === OFFICIAL_GIST) || null;
      if (list.length < 100) break;
    }
    // Not listed (a refused token): the id this device found before, or the one the progress gist points to
    // (POINTER_FILE, put there by the maintainer: CLAUDE.md, v379), then its last revision's time.
    if (!gist) {
      let id = index.gist || "";
      if (!id && parseGistId(home)) { const r = await get(GIST_API + "/gists/" + parseGistId(home)); if (r.ok) { try { id = JSON.parse((await r.json()).files?.[POINTER_FILE]?.content || "{}").gist || ""; } catch {} } }
      if (id) { const r = await get(GIST_API + "/gists/" + id + "/commits?per_page=1"); if (r.ok) { const c = await r.json(); gist = {id, updated_at: Array.isArray(c) && c[0]?.committed_at || ""}; } }
    }
  } catch { return {...index, changed: false, reason: "no connection to GitHub"}; }
  if (!gist && refused) return {...index, changed: false, reason: "GitHub refused the sync token (HTTP " + refused + (refused === 401 ? ": expired or revoked, save a new one in Echo's Settings → Backup" : "") + ")"};
  if (!gist) return {...save({...index, checked: now}), changed: false, reason: "no gist named “" + OFFICIAL_GIST + "” among this token's " + seen + " gists"};
  if (gist.updated_at && gist.updated_at === index.updated && !force && !old) return {...save({...index, checked: now}), changed: false, reason: "unchanged"};
  let full;
  try { const r = await get(GIST_API + "/gists/" + gist.id); if (!r.ok) throw new Error("HTTP " + r.status); full = await r.json(); }
  catch (e) { return {...index, changed: false, reason: "the gist could not be read (" + (e.message || "no connection") + ")"}; }
  const cache = caches ? await caches.open(OFFICIAL_CACHE).catch(() => null) : null, kept = index.files || {};
  const papers = {}, reading = {}, sentences = {}, files = {}, failed = [];
  let fetched = 0;
  for (const [name, f] of Object.entries(full.files || {})) {
    const m = FILE.exec(name), r = READING.exec(name), x = SENTENCES.exec(name);
    if (!m && !r && !x) continue;
    try {
      let summary = f.raw_url && kept[name]?.raw === f.raw_url && kept[name].summary && (!cache || await cache.match(url(name))) ? kept[name].summary : null;
      if (!summary) {
        let text = !f.truncated && typeof f.content === "string" ? f.content : "";
        if (!text) { const res = await fetchImpl(f.raw_url, {cache: "no-store"}); if (!res.ok) throw new Error("HTTP " + res.status); text = await res.text(); }
        const doc = JSON.parse(text);
        if (cache) await cache.put(url(name), new Response(text, {headers: {"content-type": "application/json"}}));
        summary = x ? {kind: "sentences"} : r ? {kind: "reading", count: doc.texts?.length || 0}
          : m[2] ? {kind: "pages"} : {kind: "paper", level: doc.level, year: doc.year, title: doc.title, questions: doc.questions?.length || 0};
        fetched++;
      }
      files[name] = {raw: f.raw_url, summary};
      if (x) (sentences[x[1]] ||= []).push(x[2].toUpperCase());
      else if (r) reading[r[1].toUpperCase()] = summary.count;
      else if (!m[2]) papers[m[1]] = {level: summary.level, year: summary.year, title: summary.title, questions: summary.questions, pages: !!full.files[pagesFile(m[1])]};
    } catch { failed.push(name); if (kept[name]) files[name] = kept[name]; }
  }
  // A file that failed keeps what the device had of it.
  for (const name of failed) { const k = kept[name]?.summary; const x = SENTENCES.exec(name), r = READING.exec(name), m = FILE.exec(name);
    if (!k) continue; if (x) (sentences[x[1]] ||= []).push(x[2].toUpperCase()); else if (r) reading[r[1].toUpperCase()] = k.count; else if (m && !m[2]) papers[m[1]] = index.papers?.[m[1]]; }
  // `updated` only moves when everything arrived, so a partial sync is tried again on the next look.
  const next = save({...(index.local ? {local: index.local} : {}), papers, reading, sentences, files, updated: failed.length ? index.updated : gist.updated_at, gist: gist.id, checked: now});
  return {...next, changed: fetched > 0, fetched, failed, reason: failed.length ? failed.length + " file" + (failed.length > 1 ? "s" : "") + " failed: " + failed.join(", ") : ""};
}
// A paper (questions, tracks) or its pictures ({page: data URL}), from this device; null when not here.
async function read(name, caches = globalThis.caches) {
  try { const r = caches && await (await caches.open(OFFICIAL_CACHE)).match(url(name)); return r ? await r.json() : null; } catch { return null; }
}
export const officialPaper = (id, caches) => read(paperFile(id), caches);
export const officialPages = (id, caches) => read(pagesFile(id), caches);
// A level's reading texts on this device ([] when none), and how many each level has.
export const readingTexts = async (level, caches) => (await read(readingFile(level), caches))?.texts || [];
export const readingCounts = (index = officialIndex()) => index.reading || {};
// A level's Bunpro grammar points ([]) or Tatoeba sentences by word ({}), from this device.
export const bunproPoints = async (level, caches) => (await read("bunpro-" + String(level).toLowerCase() + ".json", caches))?.points || [];
export const tatoebaWords = async (level, caches) => (await read("tatoeba-" + String(level).toLowerCase() + ".json", caches))?.words || {};
