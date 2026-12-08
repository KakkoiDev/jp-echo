// Texts for the Reading page (owner, 8 Dec: "scrape text online and make a level validator to rank them from N5 to
// N1"), for the owner's personal study. Nothing this tool downloads or builds is committed: it all lives in
// private/reading/ (git-ignored), and the ranked texts go to the owner's secret gist "Echo private papers" as
// reading-n5.json … reading-n1.json, which official-papers.js brings to the device with the sync token.
//
//   node tools/reading-texts.mjs fetch    download (cached in private/reading/raw/)
//   node tools/reading-texts.mjs build    extract, rank with text-level.js → private/reading/build/
//   node tools/reading-texts.mjs push     build, then put the files in the gist (gh, signed in)
//
// Sources: Tadoku's free graded readers (tadoku.org, CC BY-NC-ND: the PDFs' own text layer, furigana lines taken
// out), MATCHA's easy-Japanese articles (matcha-jp.com/easy, kept private), Aozora Bunko's children's stories in modern spelling (public domain; ruby and notes stripped), and the
// opening paragraphs of random Japanese Wikipedia articles (CC BY-SA). NHK Easy news needs a sign-in, so it is not here.
import {readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, rmSync} from "node:fs";
import {execFileSync} from "node:child_process";
import {join, dirname} from "node:path";
import {fileURLToPath, pathToFileURL} from "node:url";
import {textLevel, kanjiTable, LEVELS} from "../text-level.js";

const root = join(dirname(fileURLToPath(import.meta.url)), ".."), dir = join(root, "private", "reading"), raw = join(dir, "raw"), out = join(dir, "build");
const GIST = "Echo private papers", UA = "Mozilla/5.0 (personal study reader)";
// A text longer than this is cut at a sentence end: a reading, not a book.
export const MAX_CHARS = 6000, MIN_CHARS = 80;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const get = async (url, {binary = false, tries = 3} = {}) => {
  for (let i = 0; i < tries; i++) {
    try { const r = await fetch(url, {headers: {"user-agent": UA}}); if (r.ok) return binary ? Buffer.from(await r.arrayBuffer()) : await r.text(); if (r.status === 404) return null; } catch {}
    await sleep(2000 * (i + 1));
  }
  return null;
};

// ---- Cleaning (pure, tested) ----
const KANJI = /[一-鿿々]/, KANA_LINE = /^[ぁ-ゖァ-ヺー・\s]+$/;
// A Tadoku page's text layer: the furigana sit on their own kana-only line above the line they read; page numbers
// (─3─), photo credits (東京都文京区 六義園（上）), the rules page and the colophon are not the story.
// readings: Map word → its kana reading (words-data.js), to take out a reading the layer glued after its word (肉にく).
export function tadokuText(pages = [], readings = new Map()) {
  const story = pages.filter(p => !/多読の読み方|How to do Tadoku|クリエイティブ・コモンズ|creativecommons|発行\s*$|指導者の?皆さんへ/m.test(p));
  // ￼ (a picture's place) and the page digit after it break the text; furigana left after a sentence on the same
  // line come as kana with spaces (読みます。 ほん よ3).
  const J = "[぀-ヿ一-鿿々、。「」！？・ー]";
  // A page number after a sentence end (」2キツネは), or furigana and a page number opening a line (ほんよ3すいか);
  // never a counted number (3日, 5人).
  const COUNTER = "(?![0-9０-９]*[日時分円人回年月歳才本枚匹階番度つ個冊台])";
  const lines = story.slice(1).join("\n").replace(/─\d+─/g, "\n").replace(/￼\d*/g, "\n").replace(/\s*[-－ー─]\s*[0-9０-９]{1,2}\s*[-－ー─]+\s*/g, "\n")
    .replace(new RegExp("([。！？」])[0-9０-９]+" + COUNTER, "g"), "$1\n").replace(new RegExp("^[ぁ-ゖァ-ヺー]*[0-9０-９]+" + COUNTER, "gm"), "").split(/\n/)
    .map(l => l.replace(/([。！？」])[\s　]*[ぁ-ゖァ-ヺー]+(?:[\s　]+[ぁ-ゖァ-ヺー]+)*[\s　]*\d*$/, (m, end) => /[\s　]|\d$/.test(m.slice(1)) ? end : m)
      .replace(new RegExp("(" + J + ")[ 　]+(?=" + J + ")", "g"), "$1").trim()).filter(Boolean);
  const kept = lines.filter((l, i) => {
    if (KANA_LINE.test(l) && !/[。！？」]/.test(l) && lines.slice(i + 1).some(n => !KANA_LINE.test(n)) && KANJI.test(lines.slice(i + 1).find(n => !KANA_LINE.test(n)) || "")) return false;
    if (/[A-Za-z]{3}/.test(l)) return false;
    if (/[（(][上下左右中][）)]/.test(l) || (/[都道府県市区郡町村]/.test(l) && !/[。！？、」]/.test(l) && /\s/.test(l))) return false;
    if (/(作|文|絵|写真|監修|朗読|発行日?|再話|マンガ|協力|イラスト|翻訳)\s*[：:]/.test(l) || /語彙数|文字数|日本語学習読本|ISBN|レベル\s*[0-5０-５]/.test(l)) return false;
    return true;
  });
  // A katakana word's hiragana furigana left in the line (ちゅーりっぷこれは「チューリップ」, ぴんくピンク).
  const hira = k => k.replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60));
  const unglue = l => { for (const k of l.match(/[ァ-ヺー]{2,}/g) || []) { const h = hira(k); if (l.startsWith(h) && !l.startsWith(k)) l = l.slice(h.length); l = l.replace(h + k, k); } return l; };
  // A line that does not end a sentence runs on into the next (the PDF wraps them).
  // A kanji word followed by its own reading (肉にく, 日本語にほんご): the reading out. Two kana at least, so に after 肉
  // in 肉に is never taken.
  const reread = l => l.replace(/([一-鿿々]{1,4})([ぁ-ゖ]{2,})/g, (m, k, kana) => { for (let i = k.length; i > 0; i--) { const r = readings.get(k.slice(-i)); if (r && r.length >= 2 && kana.startsWith(r)) return k + kana.slice(r.length); } return m; });
  return kept.reduce((s, l) => s + (/[。！？…][」』]?$/.test(s) ? "\n" : "") + l, "").split("\n").map(l => reread(unglue(l))).join("\n");
}
// An Aozora text file: header, ruby 《》, the ruby start mark ｜, editor's notes ［＃…］, and the colophon after 底本：.
export function aozoraText(text = "") {
  let t = String(text).replace(/\r/g, "");
  const parts = t.split(/^-{20,}$/m); if (parts.length >= 3) t = parts.slice(2).join("");
  else t = t.split("\n").slice(2).join("\n");
  t = t.split(/^底本[：:]/m)[0];
  return t.replace(/《[^》]*》/g, "").replace(/｜/g, "").replace(/［＃[^］]*］/g, "").replace(/〔[^〕]*〕/g, "")
    .split("\n").map(l => l.replace(/^[\s　]+/, "").trimEnd()).filter(Boolean).join("\n").trim();
}
// The share of a text's Japanese characters inside words the dictionary knows (wordSpans, words.js). A PDF whose layer
// comes out scrambled (肉に糸い切きります, 昔む人々集あ町まち) falls under MIN_COVERAGE; clean readers sit at 0.8–0.95.
export const MIN_COVERAGE = .76;
export function coverage(text = "", wordSpans) {
  const t = String(text).replace(/\s/g, ""), hit = new Uint8Array(t.length);
  for (const s of wordSpans(t)) hit.fill(1, s.start, s.end);
  let jp = 0, known = 0;
  [...t].forEach((ch, i) => { if (/[぀-ヿ一-鿿]/.test(ch)) { jp++; known += hit[i]; } });
  return jp ? known / jp : 0;
}
// Cut at the last sentence end before `max` characters.
export function cut(text = "", max = MAX_CHARS) {
  if (text.length <= max) return text;
  const head = text.slice(0, max), at = Math.max(head.lastIndexOf("。\n"), head.lastIndexOf("」\n"), head.lastIndexOf("。"));
  return at > max / 2 ? head.slice(0, at + 1) : head;
}

// A book page's title without its ruby readings (<rt>), which would read 怠なまけ者もの.
export const pageTitle = page => (/<h1[^>]*>([\s\S]*?)<\/h1>/.exec(page)?.[1] || "").replace(/<(rt|rp)[^>]*>[\s\S]*?<\/\1>/g, "").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").trim();
// Tadoku grades its readers (L0–L5); the validator, calibrated on exam passages, finds a 300-character L0 book with one
// N3 kanji in twenty an N3 text. A graded text is placed at the validator's level kept within one level of its
// publisher's (`by.publisher`, `by.validator` both kept).
// Books whose PDF layer comes out scrambled or holds only pictures, found by reading every N5–N3 text (8 Dec).
export const TADOKU_SKIP = Object.freeze(["2747", "4908", "5372", "5883", "7787", "8576"]);
export const TADOKU_LEVEL = Object.freeze({0: "N5", 1: "N5", 2: "N4", 3: "N3", 4: "N2", 5: "N1"});
export function placed(validator, publisher) {
  const order = [...LEVELS, "N1+"], v = order.indexOf(validator), p = order.indexOf(publisher);
  return p < 0 ? validator : order[Math.max(p - 1, Math.min(p + 1, v))];
}
// ---- Fetching ----
async function fetchTadoku() {
  const d = join(raw, "tadoku"); mkdirSync(d, {recursive: true});
  const list = await get("https://tadoku.org/japanese/free-books/");
  const books = [...new Set([...(list || "").matchAll(/https:\/\/tadoku\.org\/japanese\/book\/(\d+)\/?/g)].map(m => m[1]))];
  for (const n of books) {
    const meta = join(d, n + ".json");
    if (existsSync(meta)) continue;
    const page = await get("https://tadoku.org/japanese/book/" + n + "/");
    if (!page) continue;
    // The PDF with one page a sheet (…e-….pdf; the …p-… print layout loses the first page), else the only one.
    const pdfs = [...new Set([...page.matchAll(/https:\/\/tadoku\.org\/japanese\/wp-content\/uploads\/[^"']+\.pdf/g)].map(m => m[0]))];
    const pdf = pdfs.find(u => /\de-/.test(u)) || pdfs[0];
    const title = pageTitle(page);
    const level = /Level\s*([0-5])/.exec(page)?.[1];
    if (pdf) { const b = await get(pdf, {binary: true}); if (b) writeFileSync(join(d, n + ".pdf"), b); }
    writeFileSync(meta, JSON.stringify({n, title, tadokuLevel: level == null ? null : Number(level), pdf, url: "https://tadoku.org/japanese/book/" + n + "/"}));
    console.log("tadoku", n, title, level); await sleep(800);
  }
}
const csvRows = text => text.split(/\r?\n/).slice(1).filter(Boolean).map(l => (l.match(/("([^"]|"")*"|[^,]*)(,|$)/g) || []).map(c => c.replace(/,$/, "").replace(/^"|"$/g, "").replace(/""/g, '"')));
async function fetchAozora({perAuthor = 25, total = 220} = {}) {
  const d = join(raw, "aozora"); mkdirSync(d, {recursive: true});
  const listZip = join(d, "list.zip");
  if (!existsSync(listZip)) writeFileSync(listZip, await get("https://www.aozora.gr.jp/index_pages/list_person_all_extended_utf8.zip", {binary: true}));
  const csv = execFileSync("unzip", ["-p", listZip], {encoding: "utf8", maxBuffer: 1 << 28});
  // Children's literature (NDC K…), modern spelling, out of copyright, the author's own row.
  const works = csvRows(csv).filter(r => r[9] === "新字新仮名" && /^NDC K/.test(r[8]) && r[23] === "著者" && r[10] === "なし" && /\.zip$/.test(r[45]));
  const per = {}, picked = [];
  for (const r of works) { const a = r[15] + r[16]; if ((per[a] = (per[a] || 0) + 1) <= perAuthor) picked.push(r); }
  for (const r of picked.slice(0, total)) {
    const id = r[0], file = join(d, id + ".json");
    if (existsSync(file)) continue;
    const zip = await get(r[45], {binary: true});
    if (!zip) continue;
    const z = join(d, id + ".zip"); writeFileSync(z, zip);
    let text = "";
    try { const name = execFileSync("unzip", ["-Z1", z], {encoding: "utf8"}).split("\n").find(n => /\.txt$/i.test(n)); text = new TextDecoder("shift_jis").decode(execFileSync("unzip", ["-p", z, name], {maxBuffer: 1 << 26})); } catch {}
    rmSync(z);
    writeFileSync(file, JSON.stringify({id, title: r[1] + (r[4] ? " " + r[4] : ""), author: r[15] + r[16], url: r[13], text}));
    console.log("aozora", id, r[1]); await sleep(600);
  }
}
// MATCHA's やさしい日本語 edition (matcha-jp.com/easy): travel and culture articles written for learners, words spaced.
async function fetchMatcha({count = 160} = {}) {
  const d = join(raw, "matcha"); mkdirSync(d, {recursive: true});
  const ids = new Set();
  for (let page = 1; page <= 20 && ids.size < count; page++) {
    const list = await get("https://matcha-jp.com/easy/list?page=" + page);
    for (const m of (list || "").matchAll(/https:\/\/matcha-jp\.com\/easy\/(\d+)/g)) ids.add(m[1]);
    await sleep(800);
  }
  for (const id of [...ids].slice(0, count)) {
    const file = join(d, id + ".html");
    if (existsSync(file)) continue;
    const page = await get("https://matcha-jp.com/easy/" + id);
    if (page) writeFileSync(file, page);
    console.log("matcha", id); await sleep(800);
  }
}
// An article's title and body paragraphs, ruby readings and English asides out (乳酸菌飲料(probiotic …)).
export function matchaText(page = "") {
  const plain = h => h.replace(/<(rt|rp)[^>]*>[\s\S]*?<\/\1>/g, "").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;/g, "'")
    .replace(/[(（][\x20-\x7E※]+[)）]/g, "").trim();
  const title = plain(/<h1 class="title">([\s\S]*?)<\/h1>/.exec(page)?.[1] || "");
  const body = [...page.matchAll(/<p>([\s\S]*?)<\/p>/g)].map(m => plain(m[1]))
    .filter(p => /[ぁ-ん]/.test(p) && !/MATCHA」を通じて|を通じて.*発信|Written by|ライター/.test(p));
  return {title, text: body.join("\n")};
}
async function fetchWikipedia({count = 120} = {}) {
  const d = join(raw, "wikipedia"); mkdirSync(d, {recursive: true});
  let have = readdirSync(d).length;
  while (have < count) {
    const r = JSON.parse(await get("https://ja.wikipedia.org/w/api.php?action=query&format=json&generator=random&grnnamespace=0&grnlimit=20&prop=extracts&exintro=1&explaintext=1") || "{}");
    for (const p of Object.values(r.query?.pages || {})) {
      if (!p.extract || p.extract.length < 200) continue;
      writeFileSync(join(d, p.pageid + ".json"), JSON.stringify({id: p.pageid, title: p.title, url: "https://ja.wikipedia.org/?curid=" + p.pageid, text: p.extract}));
      have++;
    }
    console.log("wikipedia", have); await sleep(1500);
  }
}

// ---- Building ----
let readingsMap = null;
// Each kanji word's reading, for tadokuText; only words of two kanji or more and single kanji with a reading of two kana.
const kanaReadings = async () => readingsMap ||= new Map((await import("../words-data.js")).WORDS.filter(w => /^[一-鿿々]+$/.test(w.w) && /^[ぁ-ゖ]{2,}$/.test(w.r || "")).map(w => [w.w, w.r]));
function pdfPages(file) {
  const bin = join(root, "private", "bin", "pdf-text");
  if (!existsSync(bin)) { mkdirSync(dirname(bin), {recursive: true}); execFileSync("swiftc", ["-O", join(root, "tools", "pdf-text.swift"), "-o", bin]); }
  return execFileSync(bin, [file], {encoding: "utf8", maxBuffer: 1 << 26, stdio: ["ignore", "pipe", "ignore"]}).split("\f");
}
const json = f => JSON.parse(readFileSync(f, "utf8"));
const files = (d, ext) => existsSync(d) ? readdirSync(d).filter(f => f.endsWith(ext)).map(f => join(d, f)) : [];
export async function rankAll(texts) {
  const {wordSpans, word} = await import("../words.js");
  const {READINGS} = await import("../kanji-readings.js");
  const kanji = kanjiTable(json(join(root, "levels", "manifest.json")).kanji, READINGS);
  return texts.map(({publisher, ...t}) => {
    const r = textLevel(t.text, {wordSpans, word, kanji});
    return {...t, level: placed(r.level, publisher), chars: t.text.length, by: {...r.by, validator: r.level, ...(publisher ? {publisher} : {})}, unknown: r.unknown.slice(0, 5)};
  });
}
async function build() {
  const texts = [], {wordSpans} = await import("../words.js");
  let scrambled = 0;
  for (const m of files(join(raw, "tadoku"), ".json").map(json)) {
    const pdf = join(raw, "tadoku", m.n + ".pdf");
    if (!existsSync(pdf) || TADOKU_SKIP.includes(String(m.n))) continue;
    const text = cut(tadokuText(pdfPages(pdf), await kanaReadings()));
    if (text.length >= MIN_CHARS && (coverage(text, wordSpans) < MIN_COVERAGE || /[!"#$%&'()*+]{3,}/.test(text))) { scrambled++; continue; }
    // A picture book of words (たまご, ゆでます) is not a text to read.
    if (text.length >= MIN_CHARS && (text.match(/[。！？]/g) || []).length >= 4) texts.push({id: "tadoku-" + m.n, title: m.title, source: "Tadoku", license: "CC BY-NC-ND 4.0", url: m.url, text, publisher: TADOKU_LEVEL[m.tadokuLevel]});
  }
  for (const a of files(join(raw, "aozora"), ".json").map(json)) {
    if (!a.text) continue;
    const text = cut(aozoraText(a.text));
    if (text.length >= MIN_CHARS) texts.push({id: "aozora-" + a.id, title: a.title, author: a.author, source: "Aozora Bunko", license: "Public domain", url: a.url, text});
  }
  for (const f of files(join(raw, "matcha"), ".html")) {
    const {title, text} = matchaText(readFileSync(f, "utf8")), id = f.split("/").pop().replace(".html", "");
    if (text.length >= MIN_CHARS) texts.push({id: "matcha-" + id, title, source: "MATCHA", license: "© MATCHA, personal study", url: "https://matcha-jp.com/easy/" + id, text: cut(text)});
  }
  // Echo's own graded stories (owner, 8 Dec: "then make the stories yourself"): written for N5 and N4, kept only at the
  // level the validator gives them (private/reading/raw/echo/*.json: [{title, text, level}]).
  for (const f of files(join(raw, "echo"), ".json")) for (const [i, st] of json(f).entries()) {
    const id = "echo-" + f.split("/").pop().replace(".json", "") + "-" + (i + 1);
    // Spaces between words came and went within a story: none, so every story reads the same way.
    const text = String(st.text || "").replace(/(?<=[぀-ヿ一-鿿々、。「」！？])[ 　]+(?=[぀-ヿ一-鿿々、。「」！？])/g, "");
    if (text.length >= MIN_CHARS) texts.push({id, title: st.title.replace(/[ 　]+/g, ""), source: "Echo", license: "Written for Echo", url: "", text, publisher: st.level});
  }
  for (const w of files(join(raw, "wikipedia"), ".json").map(json)) {
    const text = cut(w.text.split("\n").filter(Boolean).join("\n"), 2500);
    if (text.length >= MIN_CHARS) texts.push({id: "wiki-" + w.id, title: w.title, source: "Wikipedia", license: "CC BY-SA 4.0", url: w.url, text});
  }
  const ranked = await rankAll(texts);
  mkdirSync(out, {recursive: true});
  const built = {};
  for (const level of LEVELS) {
    const list = ranked.filter(t => t.level === level).sort((a, b) => a.chars - b.chars);
    built["reading-" + level.toLowerCase() + ".json"] = JSON.stringify({level, texts: list});
  }
  const count = Object.fromEntries([...LEVELS, "N1+"].map(l => [l, ranked.filter(t => t.level === l).length]));
  const bySource = {}; for (const t of ranked) (bySource[t.source] ||= {})[t.level] = ((bySource[t.source] ||= {})[t.level] || 0) + 1;
  console.log("left out", scrambled, "scrambled Tadoku layers");
  console.log("ranked", ranked.length, JSON.stringify(count)); for (const [s, c] of Object.entries(bySource)) console.log(" ", s, JSON.stringify(c));
  for (const [name, text] of Object.entries(built)) writeFileSync(join(out, name), text);
  return built;
}
async function push() {
  const built = await build(), gh = args => execFileSync("gh", args, {encoding: "utf8", maxBuffer: 1 << 28});
  const id = JSON.parse(gh(["api", "gists?per_page=100"])).find(g => g.description === GIST)?.id;
  if (!id) throw new Error("No gist described " + GIST + ": run tools/official-papers.mjs push first.");
  for (const name of Object.keys(built)) {
    const body = join(out, name + ".body");
    writeFileSync(body, JSON.stringify({files: {[name]: {content: built[name]}}}));
    gh(["api", "-X", "PATCH", "gists/" + id, "--input", body]); rmSync(body); console.log("pushed", name);
  }
}

const cmd = process.argv[2], main = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (main && cmd === "fetch") { await fetchTadoku(); await fetchMatcha(); await fetchAozora(); await fetchWikipedia(); }
else if (main && cmd === "fetch-matcha") await fetchMatcha();
else if (main && cmd === "build") await build();
// check <file.json>: each story's level by the validator, and the words and kanji above the level it was written for.
else if (main && cmd === "check") {
  const {wordSpans, word} = await import("../words.js"), {READINGS} = await import("../kanji-readings.js");
  const kanji = kanjiTable(json(join(root, "levels", "manifest.json")).kanji, READINGS), order = [...LEVELS, "N1+"];
  for (const st of json(process.argv[3])) {
    const r = textLevel(st.text, {wordSpans, word, kanji}), aim = order.indexOf(st.level || "N5");
    const over = [...new Set(wordSpans(st.text.replace(/\s/g, "")).map(s => word(s.id)).filter(w => w && /[一-鿿]/.test(w.w) && order.indexOf(w.jlpt || "N1+") > aim).map(w => w.w + "(" + (w.jlpt || "–") + ")"))];
    const hardKanji = [...new Set([...st.text].filter(c => /[一-鿿]/.test(c) && order.indexOf(kanji.get(c) || "N1+") > aim).map(c => c + "(" + (kanji.get(c) || "–") + ")"))];
    console.log((order.indexOf(r.level) <= aim ? "ok  " : "OVER") + " " + r.level + " (aim " + (st.level || "N5") + ") " + st.title + " · " + st.text.length + " chars" + (over.length ? " · words: " + over.join(" ") : "") + (hardKanji.length ? " · kanji: " + hardKanji.join(" ") : ""));
  }
}
else if (main && cmd === "push") await push();
else if (main) console.log("node tools/reading-texts.mjs fetch | build | push | check <stories.json>");
