// Signposts (owner, 1 Dec): navigate a passage by its connectives.
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync, readdirSync} from "node:fs";
import {signposts, KEY_JOBS} from "../n2-connectives.js";

const src = p => readFileSync(new URL(p, import.meta.url), "utf8");

test("each sentence gets its connective's job; a comma decides (また、 is also, また雨だ is again)", () => {
  const rows = signposts("確かに、便利だ。しかし、それだけでは足りない。つまり、使い方が大切なのである。また雨だ。");
  assert.deepEqual(rows.map(r => r.job), ["concede", "turn", "restate", ""]);
  assert.deepEqual(rows.map(r => r.key), [false, true, true, true], "a turn, a restatement, and the last line are read in full");
  assert.equal(rows[3].why, "last line");
  assert.ok(KEY_JOBS.has("turn") && KEY_JOBS.has("ask") && !KEY_JOBS.has("add"));
});

test("the owner's flagged mail: the request is marked (sp:n2-set-7#53)", () => {
  const rows = signposts("工事中はベランダに足場を組むため、洗濯物を外に干すことができません。また、塗料のにおいが部屋に入らないよう、窓はなるべく閉めておいてください。なお、作業は平日の午前9時から午後5時までに限られます。");
  assert.deepEqual(rows.map(r => r.job), ["", "add", "aside"]);
  assert.ok(rows[1].ask && rows[1].key);
});

test("on the nineteen papers the marked lines hold far more of the deciding lines than their share", () => {
  const keys = JSON.parse(src("../n2-sets/keys.json")).keys;
  let q = 0, hit = 0, share = 0;
  for (const f of readdirSync(new URL("../n2-sets/", import.meta.url)).filter(f => /^n2-set-\d+\.json$/.test(f))) {
    const set = JSON.parse(src("../n2-sets/" + f));
    set.questions.forEach((x, i) => {
      const k = keys[set.id + "#" + i]; if (x.skill !== "Reading" || !x.context || !k?.lines?.length) return;
      const rows = signposts(x.context); q++;
      if (rows.some(r => r.key && k.lines.some(l => r.sentence.includes(l.slice(0, 12)) || l.includes(r.sentence.slice(0, 12))))) hit++;
      share += rows.filter(r => r.key).length / rows.length;
    });
  }
  assert.ok(hit / q >= 0.5 && share / q <= 0.35, Math.round(100 * hit / q) + "% of lines in " + Math.round(100 * share / q) + "% of sentences");
});

test("the screen: connectives marked in a passage, the map in its review", () => {
  const mock = src("../n2-mock.js"), page = src("../n2-mock.html"), css = src("../styles.css");
  assert.ok(mock.includes('el("span", {class: "qr-ask top", text: q.prompt}), ...signNodes(q.sentence)'));
  assert.ok(mock.includes('const mapped = q.kind === "sprint" && q.sentence ? signMap(q.sentence, sol.ja) : [];'));
  assert.ok(page.includes('id="game-review-map"') && page.includes('id="game-review-maplist"'));
  assert.match(css, /\.qr-maplist li\[data-key=true\] \.qr-mapline\{color:var\(--sumi\)/);
});
