// Quick round's start (owner, 3 Dec: "booting is getting slower and slower"). At a phone's speed Home took 2.2 s,
// most of it gamePool asking the same English glosses again and again, sound() parsing the whole game state on
// every card, and kanjiCards copying all of KANJIDIC.
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {gloss, sameSense, kanjiCards} from "../n2-game.js";
import {poolKey} from "../pool-cache.js";

const src = p => readFileSync(new URL(p, import.meta.url), "utf8");

test("gloss and sameSense are memoized and still give the same answers", () => {
  assert.equal(gloss("(same as 親戚 (しんせき)) relative; kin"), gloss("(same as 親戚 (しんせき)) relative; kin"));
  assert.equal(gloss("steam; water vapor (hot); mist"), "steam, water vapor (hot)");
  assert.ok(sameSense("steam", "water vapor, steam") && !sameSense("steam", "fear"));
  assert.ok(sameSense("steam", "water vapor, steam"), "a second call answers the same");
  assert.match(src("../n2-game.js"), /export const gloss = memo\(/);
});

test("kanjiCards reads only the kanji asked for and quotes the first words carrying each, in order", () => {
  const readings = {学: {on: ["ガク"], en: ["study", "learning"], freq: 63}, 人: {on: ["ジン"], en: ["person"], freq: 5}, 犬: {on: ["ケン"], en: ["dog"], freq: 1300}};
  const cards = kanjiCards(readings, "学人", [{word: "大学"}, {word: "人"}, {word: "学校"}, {word: "学会"}, {word: "学生"}]);
  assert.deepEqual(cards.map(c => c.id), ["kj:学", "kj:人"]);
  assert.equal(cards[0].solution.why, "In 大学 · 学校 · 学会");
  assert.ok(!cards.some(c => c.wrong.includes("dog")), "a kanji not asked for is never read");
});

test("the game's sound switch reads a parsed state once per stored version, never a fresh parse per card", () => {
  const mock = src("../n2-mock.js");
  assert.ok(mock.includes("const sound = () => peekGame().sound !== false;"));
  assert.ok(mock.includes("if (raw !== peeked.raw)"));
});

test("Home shows at once with a spinner on Play; a tap says the cards are being set up (owner, 3 Dec)", () => {
  const mock = src("../n2-mock.js"), css = src("../styles.css");
  const boot = mock.slice(mock.indexOf("async function game() {"), mock.indexOf("await materials();", mock.indexOf("async function game() {")));
  assert.ok(boot.includes('playButton.setAttribute("aria-busy", "true"); playButton.onclick = settingUp;'), "before anything is loaded");
  assert.ok(mock.includes('const settingUp = () => { $("game-play-sub").textContent = "Setting up the cards…"; };'));
  assert.ok(mock.includes('playButton.removeAttribute("aria-busy");\n  if (params.get("panel") === "radio") radioPanel(); else home();'));
  assert.ok(mock.indexOf('$("game-home-play").onclick = start;') < mock.indexOf('playButton.removeAttribute("aria-busy");'), "start takes Play over before the spinner goes");
  assert.match(css, /\.qr-play\[aria-busy=true\] b::before\{content:"";[^}]*animation:qr-spin/);
});

test("the N2 pool is kept between launches under the serving version, the papers sat and the grammar switch", () => {
  assert.equal(poolKey({version: "jp-echo-v358", sat: new Set(["n2-set-3", "n2-set-2"]), grammar: true}), "jp-echo-v358|n2-set-2,n2-set-3|blocks");
  assert.notEqual(poolKey({version: "jp-echo-v358", sat: ["n2-set-2"]}), poolKey({version: "jp-echo-v359", sat: ["n2-set-2"]}), "an update builds again");
  assert.notEqual(poolKey({version: "v", sat: ["n2-set-2"]}), poolKey({version: "v", sat: ["n2-set-2", "n2-set-4"]}), "a paper sat builds again");
  assert.equal(poolKey({version: "", sat: ["n2-set-2"]}), "", "no worker answering, nothing kept");
  const mock = src("../n2-mock.js");
  assert.ok(mock.includes('const cacheKey = previewGrammar ? "" : poolKey({version: await version, sat, grammar: activeGrammar});'));
  assert.ok(mock.includes("let n2Cards = await readPool(cacheKey);\n  if (!n2Cards) { n2Cards = gamePool("), "kept right after the build, before play changes a card");
  assert.ok(src("../sw.js").includes('"./pool-cache.js"'), "precached");
});

// Owner, 3 Dec: "it tells me it can't find the latest version because no connection". Reaching sw.js is the
// connection; an update that fails to install after that is a failed download, said so, with a retry on tap.
test("Quick round's update line tells no connection apart from a failed download", () => {
  const src = readFileSync(new URL("../n2-mock.js", import.meta.url), "utf8");
  const check = src.slice(src.indexOf("const checkUpdate"), src.indexOf("$(\"game-update-now\")"));
  assert.ok(check.indexOf('fetch("./sw.js"') < check.indexOf("registration.update()"), "the connection is checked before the update");
  assert.match(check, /catch \{ updateState = "offline"; paintVersion\(\); return; \}/);
  assert.match(check, /catch \{ updateState = registration\.waiting \? "" : "failed"; \}/);
  assert.match(check, /worker\.state === "redundant" && !registration\.waiting\) updateState = "failed"/);
  assert.match(src, /updateState === "failed" \? \(short\(latest\) \|\| "The update"\) \+ " didn’t finish downloading: tap to try again"/);
});
