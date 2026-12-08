// The official JLPT workbooks for the owner's personal study (official-papers.js). Nothing this tool reads or writes
// is committed: the downloads, transcriptions and built papers live in private/ (git-ignored), and the papers go to a
// secret gist of the owner's described "Echo private papers", which the app finds with its sync token.
//
//   zsh private/fetch.sh                       download the PDFs and recordings (Internet Archive)
//   (transcribe: private/official/BRIEF.md → private/official/<year>/<level>.json)
//   node tools/official-papers.mjs check       validate every transcription
//   node tools/official-papers.mjs build       + recordings' addresses and booklet pages → private/official/build/
//   node tools/official-papers.mjs push        build, then create or update the gist (gh, signed in)
import {readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, rmSync} from "node:fs";
import {execFileSync} from "node:child_process";
import {createHash} from "node:crypto";
import {join, dirname} from "node:path";
import {fileURLToPath, pathToFileURL} from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), ".."), dir = join(root, "private", "official"), out = join(dir, "build");
const GIST = "Echo private papers", SKILLS = ["Vocabulary", "Grammar", "Reading", "Listening"];
const papers = () => ["2012", "2018"].flatMap(y => ["n1", "n2", "n3", "n4", "n5"].map(l => ({year: y, level: l, file: join(dir, y, l + ".json")}))).filter(p => existsSync(p.file));

export function problems(doc) {
  const out = [], qs = doc.questions || [];
  if (!/^n[1-5]-official-\d{4}$/.test(doc.id || "")) out.push("id " + doc.id);
  if (!qs.length) out.push("no questions");
  qs.forEach((q, i) => {
    const at = "#" + i + " (" + q.skill + " " + q.mondai + ")";
    if (!SKILLS.includes(q.skill)) out.push(at + ": skill");
    if (!Number.isInteger(q.mondai) || q.mondai < 1) out.push(at + ": mondai");
    if (!Array.isArray(q.choices) || q.choices.length < 3 || q.choices.length > 4) out.push(at + ": choices");
    else if (!(q.key >= 1 && q.key <= q.choices.length)) out.push(at + ": key");
    if (typeof q.prompt !== "string") out.push(at + ": prompt");
    if (q.skill === "Listening" && !Number.isInteger(q.track)) out.push(at + ": track");
    if (q.page != null && !/^[VGRL]:\d+(,[VGRL]:\d+)*$/.test(q.page)) out.push(at + ": page " + q.page);
    if (/^\s*[1-4１-４][\s.．、]/.test(q.choices?.[0] || "")) out.push(at + ": numbered choice");
  });
  return out;
}

function check() {
  let bad = 0;
  for (const p of papers()) {
    const doc = JSON.parse(readFileSync(p.file, "utf8")), found = problems(doc);
    const by = Object.fromEntries(SKILLS.map(s => [s, doc.questions.filter(q => q.skill === s).length]));
    console.log(p.year, p.level, doc.questions.length, JSON.stringify(by), found.length ? "✗ " + found.slice(0, 6).join("; ") : "ok");
    bad += found.length;
  }
  return bad;
}

// Where the Internet Archive keeps each recording: a dated address, so the app streams the same file every time.
function trackUrl(year, level, n) {
  const path = "www.jlpt.jp/samples/sample" + year + "/mp3/" + level.toUpperCase() + "Q" + n + ".mp3";
  const ts = JSON.parse(execFileSync("curl", ["-s", "https://archive.org/wayback/available?url=" + path])).archived_snapshots?.closest?.timestamp;
  return ts ? "https://web.archive.org/web/" + ts + "id_/https://" + path : "";
}
function pageImages(year, level, refs) {
  const bin = join(dir, "..", "bin", "pdf-pages");
  if (!existsSync(bin)) { mkdirSync(dirname(bin), {recursive: true}); execFileSync("swiftc", ["-O", join(root, "tools", "pdf-pages.swift"), "-o", bin]); }
  const pages = {}, tmp = join(out, "tmp");
  for (const code of [...new Set(refs.map(r => r.split(":")[0]))]) {
    rmSync(tmp, {recursive: true, force: true}); mkdirSync(tmp, {recursive: true});
    execFileSync(bin, [join(dir, year, "raw", level.toUpperCase() + code + ".pdf"), tmp, "2"], {stdio: "ignore"});
    for (const ref of refs.filter(r => r.startsWith(code + ":"))) {
      const png = join(tmp, "p" + ref.split(":")[1].padStart(2, "0") + ".png"), jpg = png.replace(/png$/, "jpg");
      if (!existsSync(png)) { console.warn("  no page", year, level, ref); continue; }
      execFileSync("sips", ["-s", "format", "jpeg", "-s", "formatOptions", "70", "--resampleWidth", "1000", png, "--out", jpg], {stdio: "ignore"});
      pages[ref] = "data:image/jpeg;base64," + readFileSync(jpg).toString("base64");
    }
  }
  rmSync(tmp, {recursive: true, force: true});
  return pages;
}
function build() {
  if (check()) throw new Error("Fix the transcriptions first.");
  mkdirSync(out, {recursive: true});
  const files = {};
  for (const p of papers()) {
    const doc = JSON.parse(readFileSync(p.file, "utf8"));
    const tracks = Object.fromEntries([...new Set(doc.questions.filter(q => q.track).map(q => q.track))].map(n => [n, trackUrl(p.year, p.level, n)]));
    const refs = [...new Set(doc.questions.flatMap(q => q.page ? q.page.split(",") : []))];
    const paper = {...doc, tracks, edition: createHash("sha1").update(JSON.stringify(doc.questions)).digest("hex").slice(0, 8)};
    files["official-" + doc.id + ".json"] = JSON.stringify(paper);
    if (refs.length) files["official-" + doc.id + "-pages.json"] = JSON.stringify(pageImages(p.year, p.level, refs));
    console.log("built", doc.id, Object.keys(tracks).length, "tracks,", refs.length, "pages");
  }
  for (const [name, text] of Object.entries(files)) writeFileSync(join(out, name), text);
  return files;
}
function push() {
  const files = build(), gh = args => execFileSync("gh", args, {encoding: "utf8", maxBuffer: 1 << 28});
  const list = JSON.parse(gh(["api", "gists?per_page=100"]));
  let id = list.find(g => g.description === GIST)?.id;
  if (!id) id = JSON.parse(gh(["api", "-X", "POST", "gists", "-f", "description=" + GIST, "-F", "public=false", "-f", "files[README.md][content]=Official JLPT workbooks for personal study. Not for sharing."])).id;
  // One file a call: large page files stay under the API's body limit.
  for (const name of Object.keys(files)) {
    const body = join(out, name + ".body");
    writeFileSync(body, JSON.stringify({files: {[name]: {content: files[name]}}}));
    gh(["api", "-X", "PATCH", "gists/" + id, "--input", body]);
    rmSync(body); console.log("pushed", name);
  }
  console.log("gist", id, "(secret)");
}

const cmd = process.argv[2] || "check", main = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (!main) {}
else if (cmd === "check") process.exit(check() ? 1 : 0);
else if (cmd === "build") build();
else if (cmd === "push") push();
