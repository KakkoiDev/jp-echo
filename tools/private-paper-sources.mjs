// Prepare private source packets for authors, never a finished exam or a public build.
// Usage: node tools/private-paper-sources.mjs N5 1-10 (also N4–N1)
// Reads the private ranked texts and sentence builds; writes only private/paper-sources/.
import {readFileSync, writeFileSync, mkdirSync, realpathSync, existsSync} from "node:fs";
import {join, dirname, resolve, relative, isAbsolute} from "node:path";
import {fileURLToPath, pathToFileURL} from "node:url";
import {blueprintOf} from "../jlpt-sets.js";
import {BLUEPRINT} from "../n2-forms.js";
const LEVELS = ["N5", "N4", "N3", "N2", "N1"];
const root = dirname(dirname(fileURLToPath(import.meta.url)));
const json = path => JSON.parse(readFileSync(path, "utf8"));
const clean = s => String(s || "").normalize("NFKC").replace(/\s+/g, "").trim();
const distinct = (items, key) => {
  const seen = new Set();
  return items.filter(item => { const k = key(item); if (!k || seen.has(k)) return false; seen.add(k); return true; });
};
function take(items, count, offset) {
  if (!items.length) return [];
  const at = offset % items.length;
  return [...items.slice(at), ...items.slice(0, at)].slice(0, count);
}
export function sourcePacket({level, number, reading, bunpro, tatoeba}) {
  if (!LEVELS.includes(level) || !Number.isInteger(number) || number < 1 || number > 100) throw new Error("Expected level N5–N1 and paper number 1–100");
  for (const doc of [reading, bunpro, tatoeba]) if (doc?.level !== level) throw new Error("Source level mismatch");
  const texts = distinct((reading.texts || []).filter(t => t.level === level && t.text && t.id && t.source), t => clean(t.text));
  const points = distinct((bunpro.points || []).filter(p => p.title && p.order && Array.isArray(p.sentences)), p => String(p.order));
  const grammar = points.flatMap(p => distinct(p.sentences.filter(s => s.ja && s.gap && s.answer), s => clean(s.gap)).map(s => {
    const accepted = new Set([s.answer, ...(s.also || []).map(a => a.text)].map(clean));
    return {order: p.order, title: p.title, meaning: p.meaning, ...s, wrong: distinct((s.wrong || []).filter(w => w.text && !accepted.has(clean(w.text))), w => clean(w.text))};
  }));
  const gaps = distinct(grammar, s => clean(s.gap));
  const vocab = distinct(Object.entries(tatoeba.words || {}).filter(([w, pair]) => w && Array.isArray(pair) && pair[0]?.includes(w)).map(([word, [ja, en]]) => ({word, ja, en})), x => clean(x.ja));
  if (!texts.length || !gaps.length || !vocab.length) throw new Error("Missing usable reading, grammar or vocabulary source data for " + level);
  const blueprint = level === "N2" ? BLUEPRINT : blueprintOf(level);
  const count = skill => blueprint.filter(b => b.skill === skill).reduce((n, b) => n + b.count, 0);
  const readingCount = count("Reading"), grammarCount = count("Grammar"), vocabCount = count("Vocabulary"), listeningCount = count("Listening");
  const chosenTexts = take(texts, readingCount + listeningCount, (number - 1) * (readingCount + listeningCount));
  return {
    id: level.toLowerCase() + "-set-" + number, level, status: "source-packet-only",
    blueprint: blueprint.map(b => ({skill: b.skill, mondai: b.mondai, kind: b.kind, count: b.count, options: b.options, chars: b.chars})),
    reading: chosenTexts.slice(0, readingCount),
    listeningSourceIdeas: chosenTexts.slice(readingCount),
    grammar: take(gaps, grammarCount * 3, (number - 1) * grammarCount * 3),
    vocabulary: take(vocab, vocabCount * 3, (number - 1) * vocabCount * 3),
    coverage: {texts: texts.length, grammar: gaps.length, vocabulary: vocab.length},
    notices: ["Private personal study only. Never commit or publish this packet or a paper derived from these sources.",
      "Author scripts, questions, close distractors, explanations and deciding lines. Do not assume a source wrong answer is unambiguously wrong.",
      "Validate against the full blueprint and difficulty gate, blind solve, edit, solve again, and compare all sets for repetition. Source packets are not scored exams.",
      "Finite source pools may repeat across packets; no claim of unique papers or of native review is made."]
  };
}
function inside(parent, child) { const rel = relative(parent, child); return rel !== ".." && !rel.startsWith("../") && !rel.startsWith("..\\") && !isAbsolute(rel); }
export function privateOutput(rootDir) {
  const repo = realpathSync(rootDir), parent = join(repo, "private");
  mkdirSync(parent, {recursive: true});
  if (realpathSync(parent) !== parent) throw new Error("private/ must not be a symlink");
  const out = join(parent, "paper-sources");
  mkdirSync(out, {recursive: true});
  if (realpathSync(out) !== out || !inside(parent, realpathSync(out))) throw new Error("Output must remain inside private/");
  return out;
}
const main = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (main) {
  const [level, range] = process.argv.slice(2);
  const m = /^(\d+)-(\d+)$/.exec(range || "");
  if (!LEVELS.includes(level) || !m || +m[1] < 1 || +m[2] > 100 || +m[1] > +m[2]) throw new Error("Usage: node tools/private-paper-sources.mjs N5 1-10");
  const l = level.toLowerCase(), read = name => json(join(root, "private", name));
  const reading = read("reading/build/reading-" + l + ".json"), bunpro = read("sentences/build/bunpro-" + l + ".json"), tatoeba = read("sentences/build/tatoeba-" + l + ".json");
  const out = privateOutput(root);
  for (let number = +m[1]; number <= +m[2]; number++) {
    const packet = sourcePacket({level, number, reading, bunpro, tatoeba}), path = join(out, packet.id + ".sources.json");
    // No overwrite: a reviewed draft or linked file must not be silently replaced.
    if (existsSync(path)) throw new Error("Packet already exists: " + packet.id);
    writeFileSync(path, JSON.stringify(packet, null, 2) + "\n", {flag: "wx"});
    console.log(packet.id, "source packet prepared; not a paper");
  }
}
