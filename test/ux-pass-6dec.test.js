// The UX pass of 6 Dec (owner: "Make a UX pass. Check loadings, navigation, teaching style"), from an audit at 375 px.
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {instructionEn, BLUEPRINT} from "../n2-forms.js";
import {leagueNext, leagueOf} from "../n2-league.js";

const src = p => readFileSync(new URL(p, import.meta.url), "utf8");
const js = src("../n2-mock.js"), html = src("../n2-mock.html");

test("a reload keeps the round: cards are saved whole, mini-boss and reading flags too", () => {
  assert.match(js, /items: round\.map\(q => \(\{\.\.\.q, bonus: !!q\.bonus, comeback: !!q\.comeback\}\)\)/);
  assert.match(js, /items = s\.items\.map\(it => it\.kind && it\.answer !== undefined \? it :/);
  assert.match(js, /miniRound = !!kept\.miniRound; readingRound = !!kept\.readingRound;/);
});

test("Back steps back one screen inside the game, and each screen opens at its top", () => {
  assert.match(js, /history\.pushState\(\{gameScreen: m\}, "", location\.href\)/);
  assert.match(js, /addEventListener\("popstate", \(\) => \{/);
  assert.match(js, /if \(paperReview\) \$\("game-review-back"\)\.click\(\); else review\(misses\.length\);/, "Back in a round's review records the round");
  assert.match(js, /root\.scrollTop = 0;/);
});

test("teaching: a miss shows the answer read and meant; the review says what it is and can be skipped", () => {
  assert.match(js, /const sol = q\.solution \|\| \{\}, said = teach &&/);
  assert.match(html, /id="game-review-skip" type="button" hidden>Skip to the round’s end<\/button>/);
});

test("the exam: an English line per 問題, a way out while paused", () => {
  for (const b of BLUEPRINT) assert.ok(instructionEn(b), b.skill + " " + b.mondai);
  assert.match(html, /id="exam-paused-leave"/); assert.match(html, /id="instruction-en" lang="en" hidden/);
  assert.match(leagueNext(leagueOf({}, "N3")), /^Rounds above 80% right add LP, under it cost LP · /, "a fresh league says how it moves");
});
