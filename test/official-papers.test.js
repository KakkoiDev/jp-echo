// The real JLPT workbooks as bosses (owner, 8 Dec: "I was unprepared for the real exam because I didn't get to see the
// real thing"), for personal study: never in the repository, brought from the owner's secret gist (official-papers.js).
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync, existsSync} from "node:fs";
import {listeningScript} from "../n2-forms.js";
import {importPapers, writtenIds, PRIVATE_KIND, syncOfficial, officialIds, officialPaper, officialPages, isOfficial, officialLevel, OFFICIAL_GIST, OFFICIAL_KEY, POINTER_FILE, paperFile} from "../official-papers.js";
import {setLevel, setForm, levelRows} from "../jlpt-sets.js";
import {bossSet} from "../n2-game.js";
import {problems} from "../tools/official-papers.mjs";

const src = p => readFileSync(new URL(p, import.meta.url), "utf8");
const memoryStore = () => { const m = new Map(); return {getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v)}; };
const memoryCaches = () => { const all = new Map(); return {open: async name => { if (!all.has(name)) all.set(name, new Map()); const c = all.get(name); return {put: async (k, r) => c.set(k, await r.text()), match: async k => c.has(k) ? new Response(c.get(k)) : undefined}; }}; };
const paper = {id: "n5-official-2012", level: "N5", year: 2012, title: "Official workbook 2012", tracks: {1: "https://example/N5Q1.mp3"},
  questions: [{skill: "Vocabulary", mondai: 1, kind: "漢字読み", prompt: "【道】", choices: ["みち", "まち", "どう", "とおり"], key: 1},
    {skill: "Listening", mondai: 1, kind: "課題理解", context: "女：…", prompt: "何を？", choices: ["1", "2", "3", "4"], key: 2, track: 1, page: "L:3"}]};

test("the owner's private gist is found with the sync token, its papers kept on the device, looked for at most hourly", async () => {
  const calls = [], gist = {id: "g1", description: OFFICIAL_GIST, updated_at: "2026-12-08T10:00:00Z"};
  const fetchImpl = async u => { calls.push(u); return new Response(JSON.stringify(u.includes("/gists?") ? [{id: "other", description: "Echo backup"}, gist] : {files: {[paperFile(paper.id)]: {content: JSON.stringify(paper)}, "README.md": {content: "x"}}})); };
  const store = memoryStore(), caches = memoryCaches();
  assert.equal((await syncOfficial({token: "", fetchImpl, store, caches})).changed, false, "no token, no request");
  assert.equal(calls.length, 0);
  const got = await syncOfficial({token: "t", fetchImpl, store, caches, now: 1000});
  assert.equal(got.changed, true); assert.deepEqual(Object.keys(got.papers), ["n5-official-2012"]);
  assert.deepEqual(officialIds("N5", JSON.parse(store.getItem(OFFICIAL_KEY))), ["n5-official-2012"]);
  assert.equal((await officialPaper("n5-official-2012", caches)).questions.length, 2);
  calls.length = 0;
  assert.equal((await syncOfficial({token: "t", fetchImpl, store, caches, now: 2000})).changed, false); assert.equal(calls.length, 0, "within the hour: nothing asked");
  assert.equal((await syncOfficial({token: "t", fetchImpl, store, caches, now: 1000 + 3600_001})).changed, false, "unchanged gist: not downloaded again");
  assert.equal(calls.length, 1);
  assert.equal((await syncOfficial({token: "t", fetchImpl: async () => { throw new Error("offline"); }, store, caches, force: true})).papers["n5-official-2012"].level, "N5", "offline keeps what is here");
});

test("a real paper is a level paper: its id, its rows by kind, and first in the boss order", () => {
  assert.ok(isOfficial("n2-official-2018") && !isOfficial("n2-set-4")); assert.equal(officialLevel("n1-official-2012"), "N1");
  assert.equal(setLevel("n2-official-2012"), "N2"); assert.equal(setForm("n2-official-2012"), "boss");
  const rows = levelRows({...paper, id: paper.id});
  assert.equal(rows[0].kind, "漢字読み"); assert.ok(rows[0].instruction.includes("ことば"));
  assert.equal(rows[1].skill, 3); assert.equal(rows[1].listening.printed, "choices");
  const n2 = levelRows({id: "n2-official-2012", level: "N2", questions: [{skill: "Vocabulary", mondai: 3, kind: "語形成", prompt: "（　）", choices: ["a", "b", "c", "d"], key: 1}]});
  assert.ok(n2[0].instruction, "N2's 語形成 has an instruction though no layout of today's has it");
  const boss = ids => bossSet({sets: ids, attempts: [], prefix: "n5-", held: []}).id;
  assert.equal(boss(["n5-official-2012", "n5-official-2018", "n5-set-1"]), "n5-official-2012", "the real paper first");
  assert.equal(bossSet({sets: ["n5-official-2012", "n5-official-2018", "n5-set-1"], attempts: [{book: "n5-official-2012", completedAt: "2026-12-08"}], prefix: "n5-", held: []}).id, "n5-official-2018");
});

test("the screens and the tool: real recording, booklet pages, nothing official in the repository", () => {
  const js = src("../n2-mock.js"), html = src("../n2-mock.html");
  assert.ok(js.includes("bossIds = [...officialIds(level), ...bossIds];"), "real papers lead every level's bosses");
  assert.ok(js.includes('isOfficial(boss.id) ? "Real JLPT " + officialYear(boss.id)'));
  assert.ok(js.includes("const real = paper.official && listening ? paper.tracks?.[q.track] : \"\";") && html.includes('id="real-audio"') && html.includes('id="figure"'));
  assert.ok(js.includes("syncOfficial({token: settings.gistToken, home: settings.gistUrl})"));
  assert.ok(src("../.gitignore").includes("\nprivate/\n"), "the downloads and transcriptions are never committed");
  assert.ok(src("../sw.js").includes('"./official-papers.js"'));
  assert.deepEqual(problems(paper), []);
  assert.deepEqual(problems({...paper, questions: [{...paper.questions[0], choices: ["1 みち", "b", "c", "d"]}]}).map(p => p.split(": ")[1]), ["numbered choice"]);
});

test("Sync now says why the private gist was not reached, one file's failure never stops the others, and an unchanged file is not downloaded again", async () => {
  const m = new Map(), store = {getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v)};
  const all = new Map(), caches = {open: async n => { if (!all.has(n)) all.set(n, new Map()); const c = all.get(n); return {put: async (k, r) => c.set(k, await r.text()), match: async k => c.has(k) ? new Response(c.get(k)) : undefined}; }};
  assert.match((await syncOfficial({token: "t", store, caches, force: true, fetchImpl: async () => new Response("", {status: 401})})).reason, /refused the sync token \(HTTP 401: expired or revoked/);
  assert.match((await syncOfficial({token: "t", store, caches, force: true, fetchImpl: async () => new Response("[]")})).reason, /no gist named/);
  const calls = [], gistDoc = {files: {[paperFile(paper.id)]: {truncated: true, raw_url: "https://raw/p1"}, "reading-n5.json": {truncated: true, raw_url: "https://raw/r1"}}};
  let broken = true;
  const fetchImpl = async u => { calls.push(u);
    if (u.includes("/gists?")) return new Response(JSON.stringify([{id: "g", description: OFFICIAL_GIST, updated_at: "t1"}]));
    if (u.includes("/gists/g")) return new Response(JSON.stringify(gistDoc));
    if (u === "https://raw/r1" && broken) return new Response("", {status: 500});
    return new Response(u === "https://raw/p1" ? JSON.stringify(paper) : JSON.stringify({texts: [{id: "x"}]})); };
  const first = await syncOfficial({token: "t", store, caches, force: true, fetchImpl});
  assert.deepEqual(first.failed, ["reading-n5.json"]); assert.equal(first.fetched, 1); assert.ok(first.papers["n5-official-2012"], "the paper arrived though the reading file failed");
  assert.notEqual(first.updated, "t1", "a partial sync is tried again");
  broken = false; calls.length = 0;
  const second = await syncOfficial({token: "t", store, caches, force: true, fetchImpl});
  assert.deepEqual(second.failed, []); assert.equal(second.fetched, 1); assert.ok(!calls.includes("https://raw/p1"), "the paper, unchanged, is not downloaded again");
  assert.deepEqual(second.reading, {N5: 1});
});

test("a token GitHub refuses still reaches the private gist: the progress gist points to it and a secret gist reads without the token", async () => {
  const m = new Map(), store = {getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v)};
  const all = new Map(), caches = {open: async n => { if (!all.has(n)) all.set(n, new Map()); const c = all.get(n); return {put: async (k, r) => c.set(k, await r.text()), match: async k => c.has(k) ? new Response(c.get(k)) : undefined}; }};
  const calls = [];
  const fetchImpl = async (u, o) => { const auth = !!o?.headers?.authorization; calls.push([u, auth]);
    if (auth) return new Response("", {status: 401});
    if (u.endsWith("/gists/aaaabbbbccccddddeeee12")) return new Response(JSON.stringify({files: {[POINTER_FILE]: {content: JSON.stringify({gist: "priv456"})}}}));
    if (u.includes("/gists/priv456/commits")) return new Response(JSON.stringify([{committed_at: "c1"}]));
    if (u.endsWith("/gists/priv456")) return new Response(JSON.stringify({files: {[paperFile(paper.id)]: {content: JSON.stringify(paper)}}}));
    return new Response("", {status: 404}); };
  const got = await syncOfficial({token: "dead", home: "https://gist.github.com/me/aaaabbbbccccddddeeee12", store, caches, force: true, fetchImpl});
  assert.equal(got.reason, ""); assert.equal(got.fetched, 1); assert.ok(got.papers["n5-official-2012"]); assert.equal(got.gist, "priv456");
  calls.length = 0;
  const again = await syncOfficial({token: "dead", store, caches, now: Date.now() + 7200_000, fetchImpl});
  assert.equal(again.reason, "unchanged", "the id is kept: no pointer needed again");
  assert.ok(!calls.some(([u]) => u.includes("aaaabbbbccccddddeeee12")));
});

test("a known private gist can be read without any saved token", async () => {
 const m = new Map([[OFFICIAL_KEY,JSON.stringify({gist:"known",papers:{}})]]), store={getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};
 const fetchImpl=async (url,opts)=>{assert.ok(!opts.headers.authorization); assert.ok(!url.includes("/gists?")); return new Response(JSON.stringify(url.includes("/commits?")?[{committed_at:"new"}]:{files:{[paperFile(paper.id)]:{content:JSON.stringify(paper)}}}));};
 const result=await syncOfficial({token:"",store,caches:memoryCaches(),force:true,fetchImpl});
 assert.equal(result.fetched,1); assert.ok(result.papers[paper.id]);
});

test("a papers file opened by hand adds the written part of a real paper; the gist's full copy always wins, and a sync keeps it", async () => {
  const store = memoryStore(), caches = memoryCaches(), index = () => JSON.parse(store.getItem(OFFICIAL_KEY));
  const written = id => ({id, level: "N" + id[1], year: 2018, questions: [paper.questions[0]]}), file = papers => JSON.stringify({kind: PRIVATE_KIND, papers});
  assert.deepEqual(await importPapers(file([written("n5-official-2018"), written("n1-official-2018")]), {store, caches}), {added: ["n5-official-2018", "n1-official-2018"], held: []});
  assert.deepEqual(writtenIds("N5", index()), ["n5-official-2018"]); assert.deepEqual(officialIds("N5", index()), [], "not a boss: it has no listening, so no pass");
  assert.equal((await officialPaper("n1-official-2018", caches)).questions.length, 1);
  const gist = {id: "g1", description: OFFICIAL_GIST, updated_at: "2026-12-08T10:00:00Z"}, full = {...paper, id: "n5-official-2018", year: 2018};
  await syncOfficial({token: "t", store, caches, fetchImpl: async u => new Response(JSON.stringify(u.includes("/gists?") ? [gist] : {files: {[paperFile(full.id)]: {content: JSON.stringify(full)}}}))});
  assert.deepEqual(officialIds("N5", index()), ["n5-official-2018"]); assert.deepEqual(writtenIds("N5", index()), []); assert.deepEqual(writtenIds("N1", index()), ["n1-official-2018"]);
  assert.deepEqual(await importPapers(file([written("n5-official-2018")]), {store, caches}), {added: [], held: ["n5-official-2018"]});
  assert.equal((await officialPaper("n5-official-2018", caches)).questions.length, 2, "the full copy is not overwritten");
  for (const bad of ["{", "[]", file([]), file([{...written("n5-official-2018"), level: "N1"}]), file([written("n5-set-1")]), file([{...written("n1-official-2018"), questions: [{...paper.questions[0], key: 9}]}])])
    await assert.rejects(importPapers(bad, {store, caches}), /not a private papers file/);
  const js = src("../n2-mock.js"), html = src("../n2-mock.html");
  assert.ok(js.includes("if (paper.practiceOnly || paper.written) state.boss = false;")); assert.ok(html.includes('id="game-private-file"') && html.includes('id="game-set-private"'));
});

test("a papers file with listening is a boss like the gist's: its script is said, its pictures kept, the scene said once (v392)", async () => {
  const store = memoryStore(), caches = memoryCaches(), index = () => JSON.parse(store.getItem(OFFICIAL_KEY));
  const heard = {skill: "Listening", mondai: 1, kind: "課題理解", track: 1, scene: "店で二人が話しています。", context: "男：これをください。\n女：はい。", prompt: "男の人は何をしますか。", choices: ["ア", "イ", "ウ", "エ"], key: 1, page: "L:3"};
  const full = {id: "n5-official-2018", level: "N5", year: 2018, edition: "f1", questions: [paper.questions[0], heard], pages: {"L:3": "data:image/webp;base64,AAAA"}};
  const file = p => JSON.stringify({kind: PRIVATE_KIND, papers: [p]});
  // The written part opened first is replaced by the whole paper.
  await importPapers(file({...full, questions: [paper.questions[0]], pages: undefined}), {store, caches});
  assert.deepEqual(officialIds("N5", index()), []);
  await importPapers(file(full), {store, caches});
  assert.deepEqual(officialIds("N5", index()), ["n5-official-2018"]); assert.deepEqual(writtenIds("N5", index()), []);
  assert.equal((await officialPaper(full.id, caches)).pages, undefined, "the pictures are kept apart"); assert.deepEqual(await officialPages(full.id, caches), full.pages);
  for (const pages of [{"L:3": "https://x/y.png"}, {"L:3": "data:text/html;base64,AAAA"}, {"<b>": "data:image/webp;base64,AAAA"}, []]) await assert.rejects(importPapers(file({...full, pages}), {store, caches}), /not a private papers file/);
  assert.deepEqual(listeningScript(heard, [heard]), [heard.scene, heard.prompt, "男：これをください。", "女：はい。", heard.prompt]);
  const talk = {...heard, mondai: 3, choices: ["あ", "い", "う", "え"]};
  assert.deepEqual(listeningScript(talk, [talk]).slice(0, 3), [heard.scene, "男：これをください。", "女：はい。"]);
});
