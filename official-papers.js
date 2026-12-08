// The official JLPT workbooks (2012 and 2018, N5–N1), for the owner's personal study only (owner, 8 Dec: "I was
// unprepared for the real exam because I didn't get to see the real thing"). They are never in this repository or on
// the public site: tools/official-papers.mjs builds them from the owner's own download and puts them in a secret gist
// of the owner's, described OFFICIAL_GIST. This device finds that gist with the gist-sync token it already holds,
// keeps the papers in Cache Storage (OFFICIAL_CACHE) and an index in localStorage (OFFICIAL_KEY). The listening is the
// real recording, streamed from where the owner's tool found it; a booklet picture is a page image in its own file.
// A paper is `<level>-official-<year>` (n2-official-2012); jlpt-sets.js's SET_ID knows the form.
import {GIST_API} from "./gist-backup.js";

export const OFFICIAL_GIST = "Echo private papers";
export const OFFICIAL_CACHE = "jp-echo-official";
export const OFFICIAL_KEY = "echo-official";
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
export const officialIds = (level, index = officialIndex()) => Object.keys(index.papers || {}).filter(id => officialLevel(id) === level).sort((a, b) => officialYear(a) - officialYear(b));

const headers = token => ({accept: "application/vnd.github+json", "x-github-api-version": "2022-11-28", ...(token ? {authorization: "Bearer " + token} : {})});
// Finds the owner's private-papers gist and brings its files to this device when it changed. Never throws: no token,
// no gist or no network leaves what the device already holds.
export async function syncOfficial({token, force = false, now = Date.now(), fetchImpl = globalThis.fetch?.bind(globalThis), store = deviceStore(), caches = globalThis.caches} = {}) {
  const index = officialIndex(store);
  if (!token || !fetchImpl) return {...index, changed: false};
  // An index saved before the reading files existed (v373) is looked at again at once, and downloaded whole: the
  // hourly wait and the unchanged-gist check kept the Reading page from ever appearing (owner, 8 Dec).
  const old = index.checked && (!index.reading || !index.sentences);
  if (!force && !old && index.checked && now - index.checked < OFFICIAL_EVERY_MS) return {...index, changed: false};
  try {
    let gist = null;
    for (let page = 1; page <= 5 && !gist; page++) {
      const r = await fetchImpl(GIST_API + "/gists?per_page=100&page=" + page, {headers: headers(token), cache: "no-store"});
      if (!r.ok) break;
      const list = await r.json();
      gist = list.find(g => g.description === OFFICIAL_GIST) || null;
      if (list.length < 100) break;
    }
    const save = next => { try { store?.setItem(OFFICIAL_KEY, JSON.stringify(next)); } catch {} return next; };
    if (!gist) return {...save({...index, checked: now}), changed: false};
    if (gist.updated_at === index.updated && !force && !old) return {...save({...index, checked: now}), changed: false};
    const full = await (await fetchImpl(GIST_API + "/gists/" + gist.id, {headers: headers(token), cache: "no-store"})).json();
    const cache = caches ? await caches.open(OFFICIAL_CACHE) : null, papers = {}, reading = {}, sentences = {};
    for (const [name, f] of Object.entries(full.files || {})) {
      const m = FILE.exec(name), r = READING.exec(name), x = SENTENCES.exec(name);
      if (!m && !r && !x) continue;
      const text = !f.truncated && typeof f.content === "string" ? f.content : await (await fetchImpl(f.raw_url, {cache: "no-store"})).text();
      const doc = JSON.parse(text);
      if (cache) await cache.put(url(name), new Response(text, {headers: {"content-type": "application/json"}}));
      if (x) (sentences[x[1]] ||= []).push(x[2].toUpperCase());
      else if (r) reading[r[1].toUpperCase()] = doc.texts?.length || 0;
      else if (!m[2]) papers[m[1]] = {level: doc.level, year: doc.year, title: doc.title, questions: doc.questions?.length || 0, pages: !!full.files[pagesFile(m[1])]};
    }
    return {...save({papers, reading, sentences, updated: gist.updated_at, gist: gist.id, checked: now}), changed: true};
  } catch { return {...index, changed: false}; }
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
