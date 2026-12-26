// What a real paper of each level measures, beside Echo's papers of that level: numbers only, no official text.
//   node tools/official-level.mjs            needs private/official/<year>/n1.json … n5.json (git-ignored)
// Characters are counted without spaces, （　）, ＿ and ★. "listed" is the share of a text's kanji on the N5…level lists.
import {readFileSync, readdirSync, existsSync} from "node:fs";
import {pathToFileURL} from "node:url";
const root = new URL("../", import.meta.url), read = p => JSON.parse(readFileSync(new URL(p, root), "utf8"));
// The words of the text itself: the real booklet also prints （注） lines and a source line, which Echo's texts have none of.
const body = s => String(s || "").split("\n").filter(x => !/^\s*[（(]注\s*[\d０-９]*[）)]/.test(x) && !/(による|より)[）)]\s*$/.test(x)).join("\n");
const size = s => [...String(s || "").replace(/[\s＿★【】]|（[　 ]*）/g, "")].length, kanji = s => String(s || "").match(/[一-龯々]/g) || [];
const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
export function measure(papers, known) {
  const rows = papers.flatMap(p => p.questions.filter(q => q.skill !== "Listening" && !/^問い \d+$/.test(q.prompt)))  /* a booklet drawn as pictures has no text to count */, out = {};
  const texts = kind => [...new Set(rows.filter(q => q.kind === kind).map(q => body(q.context)).filter(Boolean))];
  for (const kind of ["内容理解（短文）", "内容理解（中文）", "内容理解（長文）", "統合理解", "主張理解（長文）", "情報検索", "文章の文法"]) if (texts(kind).length) out[kind] = Math.round(mean(texts(kind).map(size)));
  for (const kind of ["文法形式の判断", "文の組み立て", "文脈規定"]) { const r = rows.filter(q => q.kind === kind); if (r.length) out[kind] = Math.round(mean(r.map(q => size(q.prompt)))); }
  // Grammar stems by quartile: a few long dialogues pull a mean up, and the typical question is the one to match.
  for (const kind of ["文法形式の判断", "文の組み立て"]) { const s = rows.filter(q => q.kind === kind).map(q => size(q.prompt)).sort((x, y) => x - y); if (s.length) out[kind + " ¼·½·¾"] = [.25, .5, .75].map(p => s[Math.round(p * (s.length - 1))]).join("·"); }
  // Listening (v392): characters of a talk without its labels, turns, the longest turn, and the choices as heard or printed.
  const heard = papers.flatMap(p => p.questions.filter(q => q.skill === "Listening"));
  for (const kind of ["課題理解", "ポイント理解", "概要理解", "発話表現", "即時応答", "統合理解"]) {
    const qs = heard.filter(q => q.kind === kind), talks = [...new Set(qs.map(q => q.context))].map(t => t.split("\n").filter(Boolean).map(l => l.replace(/^[^：:]{1,6}[：:]/, "")));
    if (!talks.length) continue;
    out["聴 " + kind] = Math.round(mean(talks.map(t => size(t.join("")))));
    if (!["発話表現", "即時応答"].includes(kind)) out["聴 " + kind + " turns"] = Math.round(10 * mean(talks.map(t => t.length))) / 10;
    out["聴 " + kind + " choice"] = Math.round(mean(qs.flatMap(q => q.choices.map(size))));
  }
  const all = [...new Set(rows.filter(q => q.skill === "Reading").map(q => q.context))].join(""), k = kanji(all), four = rows.filter(q => q.skill === "Reading" && q.choices.length === 4);
  out.kanjiShare = Math.round(100 * k.length / size(all)); out.listed = Math.round(100 * k.filter(c => known.has(c)).length / k.length);
  out.longest = Math.round(100 * mean(four.map(q => { const l = q.choices.map(size), m = Math.max(...l); return Number(l[q.key - 1] === m && l.filter(x => x === m).length === 1); })));
  return out;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const {SET_LEVELS} = await import("../jlpt-sets.js"), {BLUEPRINT} = await import("../n2-forms.js"), {version} = read("levels/manifest.json");
  const known = new Set();
  for (const level of ["N5", "N4", "N3", "N2", "N1"]) {
    const inv = read(level === "N2" ? "n2-inventory.json" : "levels/" + version + "/" + level.toLowerCase() + ".json");
    for (const w of inv.words) for (const c of kanji(w[0])) known.add(c);
    const real = ["2012", "2018"].map(y => "private/official/" + y + "/" + level.toLowerCase() + ".json").filter(p => existsSync(new URL(p, root))).map(read);
    const kindOf = q => (level === "N2" ? BLUEPRINT : SET_LEVELS[level].blueprint).find(b => b.skill === q.skill && b.mondai === q.mondai)?.kind;
    const dir = level === "N2" ? "n2-sets/" : "sets/" + level.toLowerCase() + "/" + read("sets/" + level.toLowerCase() + "/index.json").edition + "/";
    const own = readdirSync(new URL(dir, root)).filter(f => /-set-\d+\.json$/.test(f)).map(f => read(dir + f)).map(p => ({...p, questions: p.questions.map(q => ({...q, kind: kindOf(q)}))}));
    const a = real.length ? measure(real, known) : null, b = measure(own, known);
    console.log("\n" + level + "  (real papers: " + real.length + ", Echo's: " + own.length + ")");
    for (const k of new Set([...Object.keys(a || {}), ...Object.keys(b)])) console.log("  " + k.padEnd(12, "　") + " real " + String(a?.[k] ?? "–").padStart(5) + "   Echo " + String(b[k] ?? "–").padStart(5));
  }
}
