// Example sentences for the owner's personal study (owner, 8 Dec: "now do the Bunpro and Tatoeba sentences"): raw
// material for gap cards and the exam generator. Nothing this tool downloads or builds is committed: it lives in
// private/sentences/ (git-ignored), and what the app uses goes to the owner's secret gist.
//
//   node tools/example-sentences.mjs bunpro     each grammar point's practice sentences (tools/bunpro-grammar.json's
//                                               slugs; the public grammar pages' own data), cached per point
//   node tools/example-sentences.mjs tatoeba    Japanese–English pairs from Tatoeba's exports (CC BY 2.0 FR)
//   node tools/example-sentences.mjs build      bunpro-<level>.json, tatoeba-<level>.json → private/sentences/build/
//   node tools/example-sentences.mjs push       build, then put them in the owner's secret gist
import {readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync} from "node:fs";
import {execFileSync} from "node:child_process";
import {join, dirname} from "node:path";
import {fileURLToPath, pathToFileURL} from "node:url";
import {textLevel, kanjiTable, LEVELS} from "../text-level.js";

const root = join(dirname(fileURLToPath(import.meta.url)), ".."), dir = join(root, "private", "sentences"), raw = join(dir, "raw"), out = join(dir, "build");
const sleep = ms => new Promise(r => setTimeout(r, ms));
const json = f => JSON.parse(readFileSync(f, "utf8"));

// A Bunpro sentence: "私（わたし）____。" with its answer → the full sentence, readings in （） out; the gap kept apart.
export function bunproSentence(q = {}) {
  const plain = s => String(s || "").replace(/（[ぁ-ゖァ-ヺー]+）/g, "").replace(/<[^>]+>/g, "").trim();
  const answer = plain(q.kanji_answer || q.answer);
  const content = plain(q.content);
  if (!content.includes("____") || !answer) return null;
  return {ja: content.replace("____", answer), gap: content.replace("____", "（　）"), answer,
    // Alternate and wrong answers are {answer: {en: why, …}}: the answer and Bunpro's English reason.
    also: keyed(q.alternate_answers, plain).filter(a => a.text !== answer),
    wrong: keyed(q.wrong_answers, plain),
    en: plain(q.translation)};
}

const keyed = (o, plain) => Array.isArray(o) ? o.map(a => ({text: plain(a)})).filter(a => a.text)
  : Object.entries(o || {}).map(([k, v]) => ({text: plain(k), why: plain(v?.en || "")})).filter(a => a.text);

// Empty cache entries are not successful downloads; retry them on the next run.
export function hasBunproSentences(value) {
  return Array.isArray(value?.sentences) && value.sentences.some(s => s?.ja && s?.gap && s?.answer);
}
async function bunpro({only = null} = {}) {
  const d = join(raw, "bunpro"); mkdirSync(d, {recursive: true});
  const points = json(join(root, "tools", "bunpro-grammar.json"));
  let got = 0;
  for (const p of points) {
    if (only !== null && p.order !== only) continue;
    const file = join(d, String(p.order).padStart(4, "0") + ".json");
    if (existsSync(file)) { try { if (hasBunproSentences(json(file))) continue; } catch {} }
    let page = null;
    for (let i = 0; i < 3 && !page; i++) {
      try { const r = await fetch("https://bunpro.jp/grammar_points/" + p.slug, {headers: {"user-agent": "Mozilla/5.0"}}); if (r.ok) page = await r.text(); else if (r.status === 404) break; } catch {}
      if (!page) await sleep(5000 * (i + 1));
    }
    const data = page && /<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/.exec(page);
    if (!data) { console.log("missing", p.order, p.title); continue; }
    let pp;
    try { pp = JSON.parse(data[1]).props?.pageProps || {}; } catch { console.log("invalid page", p.order, p.title); continue; }
    const sentences = (pp.included?.studyQuestions || []).map(bunproSentence).filter(Boolean);
    if (!hasBunproSentences({sentences})) { console.log("no sentences", p.order, p.title); continue; }
    writeFileSync(file, JSON.stringify({order: p.order, title: p.title, level: p.level, meaning: pp.reviewable?.meaning || p.hint || "",
      structure: pp.reviewable?.casual_structure || "", sentences}));
    if (++got % 25 === 0) console.log("bunpro", got, p.title);
    await sleep(1500);
  }
}

async function tatoeba() {
  const files = ["jpn/jpn_sentences.tsv.bz2", "jpn/jpn-eng_links.tsv.bz2", "eng/eng_sentences.tsv.bz2"];
  mkdirSync(raw, {recursive: true});
  for (const f of files) {
    const local = join(raw, f.split("/")[1]);
    if (!existsSync(local.replace(/\.bz2$/, ""))) {
      if (!existsSync(local)) writeFileSync(local, Buffer.from(await (await fetch("https://downloads.tatoeba.org/exports/per_language/" + f)).arrayBuffer()));
      execFileSync("bunzip2", ["-kf", local]);
    }
  }
  const tsv = f => readFileSync(join(raw, f), "utf8").split("\n").filter(Boolean).map(l => l.split("\t"));
  const jpn = new Map(tsv("jpn_sentences.tsv").map(([id, , t]) => [id, t]));
  const want = new Set(), links = tsv("jpn-eng_links.tsv").filter(([j]) => jpn.has(j));
  for (const [, e] of links) want.add(e);
  const eng = new Map(); for (const [id, , t] of tsv("eng_sentences.tsv")) if (want.has(id)) eng.set(id, t);
  const pairs = new Map();
  for (const [j, e] of links) if (eng.has(e) && !pairs.has(j)) pairs.set(j, {id: Number(j), ja: jpn.get(j), en: eng.get(e)});
  writeFileSync(join(raw, "tatoeba-pairs.json"), JSON.stringify([...pairs.values()]));
  console.log("tatoeba pairs", pairs.size, "of", jpn.size, "Japanese sentences");
}

// What the app takes (official-papers.js brings them from the gist):
//   bunpro-<level>.json  {level, points: [{order, title, meaning, sentences: [{ja, gap, answer, also, wrong, en}]}]}
//   tatoeba-<level>.json {level, words: {word: [ja, en]}}: one short sentence for each word of the level's list, the
//                        shortest that holds the word as written and reads at the word's level or under it.
export const TATOEBA_CHARS = [6, 32];
export function pickSentences(pairs, words, levelOf) {
  const order = [...LEVELS, "N1+"], want = new Set(words.map(w => w.word)), cands = {};
  for (const p of pairs) {
    if (p.ja.length < TATOEBA_CHARS[0] || p.ja.length > TATOEBA_CHARS[1] || /[A-Za-z]/.test(p.ja)) continue;
    for (const w of p.words) if (want.has(w)) { const c = cands[w] ||= []; c.push(p); if (c.length > 12) { c.sort((a, b) => a.ja.length - b.ja.length); c.length = 5; } }
  }
  // The five shortest, the first that reads at the word's level or under (levelOf is costly: asked only here).
  const out = {};
  for (const {word, level} of words) {
    const p = (cands[word] || []).sort((a, b) => a.ja.length - b.ja.length).slice(0, 5).find(p => order.indexOf(levelOf(p)) <= order.indexOf(level));
    if (p) out[word] = [p.ja, p.en];
  }
  return out;
}
async function build() {
  const {wordSpans, word} = await import("../words.js"), {READINGS} = await import("../kanji-readings.js");
  const kanji = kanjiTable(json(join(root, "levels", "manifest.json")).kanji, READINGS);
  const level = ja => textLevel(ja, {wordSpans, word, kanji}).level;
  mkdirSync(out, {recursive: true});
  const files = {};
  // Bunpro: each level's grammar points, their sentences as Bunpro wrote them (Bunpro's level is the point's).
  const bp = existsSync(join(raw, "bunpro")) ? readdirSync(join(raw, "bunpro")).filter(f => f.endsWith(".json")).map(f => json(join(raw, "bunpro", f))) : [];
  for (const l of LEVELS) files["bunpro-" + l.toLowerCase() + ".json"] = {level: l, points: bp.filter(p => p.level === l && p.sentences.length).sort((a, b) => a.order - b.order)};
  // Tatoeba: the words of each level's list (levels/<version>/n*.json, N2 from n2-inventory.json).
  const pairs = existsSync(join(raw, "tatoeba-pairs.json")) ? json(join(raw, "tatoeba-pairs.json")) : [];
  const manifest = json(join(root, "levels", "manifest.json"));
  const listOf = l => l === "N2" ? json(join(root, "n2-inventory.json")).words : json(join(root, "levels", manifest.version, l.toLowerCase() + ".json")).words;
  const lists = Object.fromEntries(LEVELS.map(l => [l, listOf(l).map(([w]) => w).filter(w => /[一-鿿]/.test(w) && !/[〜～]/.test(w))]));
  const all = new Set(Object.values(lists).flat());
  // Matching words in 150,000 sentences takes minutes: kept in raw/tatoeba-short.json until the lists change.
  const cacheFile = join(raw, "tatoeba-short.json"), listKey = [...all].length + ":" + pairs.length;
  const cached = existsSync(cacheFile) ? json(cacheFile) : null;
  const short = cached?.key === listKey ? cached.pairs : pairs.filter(p => p.ja.length >= TATOEBA_CHARS[0] && p.ja.length <= TATOEBA_CHARS[1])
    .map(p => ({...p, words: wordSpans(p.ja).map(s => p.ja.slice(s.start, s.end)).filter(w => all.has(w))})).filter(p => p.words.length);
  if (cached?.key !== listKey) writeFileSync(cacheFile, JSON.stringify({key: listKey, pairs: short}));
  const levelCache = new Map(), levelOf = p => levelCache.get(p.id) || (levelCache.set(p.id, level(p.ja)), levelCache.get(p.id));
  for (const l of LEVELS) files["tatoeba-" + l.toLowerCase() + ".json"] = {level: l, words: pickSentences(short, lists[l].map(w => ({word: w, level: l})), levelOf)};
  for (const [name, doc] of Object.entries(files)) writeFileSync(join(out, name), JSON.stringify(doc));
  for (const l of LEVELS) console.log(l, "bunpro points", files["bunpro-" + l.toLowerCase() + ".json"].points.length, "· tatoeba words", Object.keys(files["tatoeba-" + l.toLowerCase() + ".json"].words).length, "of", lists[l].length);
  return files;
}
async function push() {
  const files = await build(), gh = args => execFileSync("gh", args, {encoding: "utf8", maxBuffer: 1 << 28});
  const id = JSON.parse(gh(["api", "gists?per_page=100"])).find(g => g.description === "Echo private papers")?.id;
  if (!id) throw new Error("No private-papers gist: run tools/official-papers.mjs push first.");
  for (const [name, doc] of Object.entries(files)) {
    const body = join(out, name + ".body");
    writeFileSync(body, JSON.stringify({files: {[name]: {content: JSON.stringify(doc)}}}));
    gh(["api", "-X", "PATCH", "gists/" + id, "--input", body]); execFileSync("rm", [body]); console.log("pushed", name);
  }
}

const cmd = process.argv[2], main = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (main && cmd === "bunpro") {
  const arg = process.argv[3];
  if (arg !== undefined && !/^[1-9]\d*$/.test(arg)) throw new Error("Usage: bunpro [order]");
  await bunpro({only: arg === undefined ? null : Number(arg)});
}
else if (main && cmd === "tatoeba") await tatoeba();
else if (main && cmd === "build") await build();
else if (main && cmd === "push") await push();
else if (main) console.log("node tools/example-sentences.mjs bunpro | tatoeba | build | push");
