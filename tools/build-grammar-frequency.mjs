// The N2 grammar's newspaper frequency (owner, 6 Dec: "No grammar frequency list from the newspaper?").
// Reads NINJAL's BCCWJ long-unit frequency list (BCCWJ_frequencylist_luw2_ver1_0.tsv, free for research and education:
// https://clrd.ninjal.ac.jp/bccwj/freq-list.html) and writes n2-grammar-frequency.json: per pattern of
// n2-inventory.json, the newspaper subcorpus's (PN) frequency per million words, where a long unit is the pattern.
// A one-character pattern (上, 気) is left out: its count is the plain word's. Only these numbers are shipped, never the list. Usage: node tools/build-grammar-frequency.mjs <path to the tsv>
import {readFileSync, writeFileSync} from "node:fs";
import {patternNeedles} from "../n2-delayed.js";

const tsv = process.argv[2]; if (!tsv) { console.error("usage: node tools/build-grammar-frequency.mjs <BCCWJ_frequencylist_luw2_ver1_0.tsv>"); process.exit(1); }
const inventory = JSON.parse(readFileSync(new URL("../n2-inventory.json", import.meta.url), "utf8"));
const kata = s => s.replace(/[ぁ-ゖ]/g, c => String.fromCharCode(c.charCodeAt(0) + 0x60));
const KANA = /^[ぁ-ゖー]+$/, FUNCTION = /^(助詞|助動詞|副詞|接続詞|連体詞|感動詞)/;
const byLemma = new Map(), byForm = new Map();
const lines = readFileSync(tsv, "utf8").split("\n"), head = lines[0].split("\t");
const [FORM, LEMMA, POS, PN] = ["lForm", "lemma", "pos", "PN_pmw"].map(c => head.indexOf(c));
for (const line of lines.slice(1)) {
  const c = line.split("\t"); if (!c[LEMMA]) continue;
  const pmw = Number(c[PN]) || 0; if (!pmw) continue;
  byLemma.set(c[LEMMA], (byLemma.get(c[LEMMA]) || 0) + pmw);
  // By reading only where a homophone is unlikely: a function word, or three kana or more.
  if (FUNCTION.test(c[POS]) || [...c[FORM]].length >= 3) byForm.set(c[FORM], (byForm.get(c[FORM]) || 0) + pmw);
}
const pn = {};
for (const [key, name] of inventory.grammar) {
  const hits = patternNeedles(name).filter(n => [...n].length > 1).map(n => byLemma.get(n) || (KANA.test(n) ? byForm.get(kata(n)) : 0) || 0);
  const best = Math.max(0, ...hits); if (best) pn[key] = Math.round(best * 10) / 10;
}
writeFileSync(new URL("../n2-grammar-frequency.json", import.meta.url), JSON.stringify({source: "BCCWJ long-unit frequency list v1.0 (NINJAL), newspaper subcorpus PN, per million words", pn}) + "\n");
console.log(Object.keys(pn).length + " of " + inventory.grammar.length + " patterns found");
