// The mini-boss's passages (owner, 1 Dec: "the texts are always the same … I just click the right answer").
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync, readdirSync} from "node:fs";
import {sprintCards, dialogCards, SPRINT} from "../n2-game.js";

const src = p => readFileSync(new URL(p, import.meta.url), "utf8");
const sets = readdirSync(new URL("../n2-sets/", import.meta.url)).filter(f => /^n2-set-\d+\.json$/.test(f)).map(f => JSON.parse(src("../n2-sets/" + f)));
const keys = JSON.parse(src("../n2-sets/keys.json")).keys;

for (const [name, make, size] of [["passages", sprintCards, SPRINT.size], ["conversations", dialogCards, SPRINT.listen]]) {
  test("a seen exposed paper does not hold the mini-boss: no " + name.slice(0, -1) + " repeats while one is unseen", () => {
    // The owner's state: one paper exposed (seen yesterday), the rest never shown.
    const first = make({sets, keys, seen: {}, random: () => .5, avoid: "n2-set-4"});
    const paper = first[0].id.slice(3).split("#")[0];
    let t = 1, seen = Object.fromEntries(first.filter(q => q.id.slice(3).startsWith(paper + "#")).map(q => [q.id, t++]));
    const unseen = first.length - Object.keys(seen).length, shown = [];
    for (let n = 0; n < Math.floor(unseen / size); n++) make({sets, keys, seen, random: () => .5, avoid: "n2-set-4"}).slice(0, size).forEach(q => { shown.push(q.id); seen[q.id] = t++; });
    assert.ok(shown.length >= 10 * size, shown.length + " shown");
    assert.equal(new Set(shown).size, shown.length, "every " + name.slice(0, -1) + " shown once before any comes back");
    assert.ok(!shown.some(id => id.slice(3).startsWith(paper + "#")), "the exposed paper's seen ones wait for the unseen");
  });
}
