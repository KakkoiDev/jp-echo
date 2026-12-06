# N2: Echo's papers against the official ones (6 Dec 2026)

Numbers and abstract descriptions only. No question, passage, script line or
choice of an official paper is quoted or adapted here. The downloaded files are
in `.papers/official/n2/` (git ignores `.papers/`), one folder per source, each
with a `sources.txt` of URLs and fetch dates. Text was extracted with macOS
PDFKit and Vision OCR (scripts in `.papers/official/tools/`, never run from
inside the data folders). OCR and ruby filtering make every length below good
to about ±10%; read them as ranges.

## Sources

jlpt.jp redirected to its maintenance page on 6 Dec 2026, so each file is the
web.archive.org copy (raw, `id_`) of the same jlpt.jp URL, fetched 6 Dec 2026.

| Folder | URL base (all https://www.jlpt.jp/) | Holds |
|---|---|---|
| `jlpt.jp-sample2018` | `samples/sample2018/pdf/N2{V,G,R,L,answer,script,sheet}.pdf`, `mp3/N2Q{1,3,4,5}.mp3` | the N2 sample in the current format |
| `jlpt.jp-sample2012` | `samples/sample2012/pdf/…`, `mp3/…` (listed on `samples/sampleindex.html`) | the 2012 problem-book sample |
| `jlpt.jp-sample09` | `samples/pdf/N2-{mondai,script,seikai,kaitou}.pdf`, `mp3/N2Sample.mp3` (`samples/sample09.html`) | a 2009 two-items-per-問題 sampler |
| `jlpt.jp-guideline-n2` | `guideline/pdf/n2.pdf`, `e/guideline/pdf/n2_e.pdf` | official N2 大問のねらい table (no counts) |
| `jlpt.jp-guides` | `reference/pdf/guidebook1.pdf` (73 p), `guidebook_s_{j,e}.pdf`, `guide_2025.pdf`, `about/pdf/scaledscore_j.pdf` | the 2010 guidebook with the 小問数 table; 2025 pamphlet |
| `jlpt.jp-pages` | `guideline/testsections.html` (2023, 2024, 2025 snapshots), `samples/forlearners.html`, … | section times |
| `jlpt.jp-teacher-ppt` | `samples/ppt/N2.zip` | teacher slides (never opened) |

The official forlearners page (`samples/n2/index.html`) is an interactive
animation, not a file; it holds nothing to download. The JEES site
(jees.or.jp) publishes no separate N2 sample. Paid workbooks were not fetched.

## Current composition

**Times (official, 2023, 2024 and 2025 snapshots of `guideline/testsections.html`,
and guidebook table 2):** 言語知識（文字・語彙・文法）・読解 105 min; 聴解 50 min.
Echo matches.

**問題 layout (official, `guideline/pdf/n2.pdf`):** N2 has 14 written 大問 and 5
listening 大問, and **問題3 語形成 is still a N2 大問** ("N2 only", guidebook
p. 22 and the English `n2_e.pdf`). The aims give 問題10 about 200 characters,
問題11 about 500, 問題12 about 600 in all (several texts), 問題13 about 900,
問題14 about 700. Since the 2018 revision the guideline no longer prints 小問数.

**Counts, by source:**

| | 問題 1/2/3/4/5/6 | 7/8/9 | 10/11/12/13/14 | Listening 1/2/3/4/5 |
|---|---|---|---|---|
| Official guidebook 2010, p. 22 (小問数 目安) | 5/5/**5**/7/5/5 | 12/5/5 | 5/9/2/3/2 | 5/6/5/**12**/4 |
| Official sample 2012 (answer sheet, script) | 5/5/**5**/7/5/5 | 12/5/5 | 5/9/2/3/2 | 5/6/5/9 (sample)/4 |
| Official sample 2018, current format (answer sheet, script) | 5/5/**5**/7/5/5 | 12/5/5 | 5/9/2/3/2 | 5/6/5/12/4 |
| Third party, Dec 2025 mock and a Dec 2025 listening write-up (passjapanese.com, wrexaedge.com; not official, not opened in full) | vocabulary 30 in all | grammar 21 | reading 20 | 5/6/5/11/3 scripts |
| Echo `BLUEPRINT` | 5/5/**3**/7/5/5 | 12/5/5 | 5/9/2/3/2 | 5/6/5/12/4 |

Findings.
- The counts the owner quoted (5/5/3/7/5/5 …) are Echo's own, not any official
  table. **No official source gives 問題3 as 3 questions**: all three official
  documents give 5. The only support for 3 is the third-party Dec 2025 mock
  (vocabulary 30 = 5+5+3+7+5+5), which is a practice site, not the paper. The
  guidebook calls every count a 目安 that "differs somewhat" per sitting, so the
  real 6 Dec paper may have had 3 or 5; this could not be settled from
  published material. Writing 5 is the safe, harder choice.
- 問題4 of listening is 12 in the 2010 guidebook and 2018 sample; the third-party
  Dec 2025 write-up says 11. Keep 12.
- 問題5 listening is **three scripts, four questions**: 1番 two speakers, 2番
  three speakers, 3番 a talk then a short exchange with 質問1 and 質問2. This is
  in the 2012 sample (2 + 3 + 3 speakers) and the 2018 sample (1番 two
  speakers, 2番 three, 3番 three with two questions). Echo's new layout is right.
- Test-taker reports for 2024–2026 sittings that give per-問題 counts were not
  found in reachable form (the search surfaced only prep-site summaries, one
  403 and one login wall). The official sample of 2018, which is the current
  format, is the best evidence.

## Measurements: official samples against Echo and the floors

Official columns: 2012 sample / 2018 sample (the latter is the current format).
Echo columns: range over sets 2, 5, 9, 14, 20 (`node tools/n2-hardness.mjs
n2-sets/n2-set-N.json --report`). Lengths are characters without spaces, with
（　）, ＿＿ and ★ removed, the same way `tools/n2-hardness.mjs` counts.

| Metric | Official 2012 | Official 2018 | Echo sets 2–20 | Floor now |
|---|---|---|---|---|
| 問題7 average stem | 42 | 50 (speaker names counted) | 23–25 | 38 |
| 問題7 two-person dialogues (of 12) | 3 | 2 name-labelled (+1 quoting speech inside the stem) | 0 | 4 |
| 問題7 honorific/humble items | 1 (one more false hit) | 2 | 0–1 | 2 |
| 問題7 voice items (regex upper bound) | 1–2 | up to 5 (3 or more by reading) | 1–2 | 2 |
| 問題8 average stem | 39 | 35 | 15–16 | 30 |
| 問題9 passage | about 610 | about 620 | 363–416 | 500 |
| 問題10 each passage | 214–250 | 160–215 (some merged groups read higher) | 142–217 (min 142) | 200 |
| 問題11 each passage | 440–580 | 490–640 | 402–485 | 450 |
| 問題12 two texts | 275 + 270 | about 570 in all | each 185–409 | each 300 |
| 問題13 | about 830 | about 865 | 730–847 | 1,100 |
| 問題14 information page (tables partly uncounted) | about 600 | 315 or more, probably 500–700 | 278–503 | 600 |
| 聴解1, talk with intro and question, no choices | 290–370 | 445–570 (average about 490) | 198–305 (talk only) | 250 |
| 聴解2 | 345–390 | 320–485 (average about 420) | 148–244 | 250 |
| 聴解3 (talk, question after) | 217–359 (average 280) | 255–306 (average 280) | 177–259 | 300 |
| 聴解4 opener plus three replies | 22–31 | 35–49 | 15–38 (opener only) | none |
| 聴解5, 1番 / 2番 / 3番 (with both questions) | 375 / 447 / 557 | 636 / 667 / 651 | 273–512 / 347–425 (1番, 2番 as stored) | none |

Reading the table.
- The "official" listening length includes the one-line introduction (about 30
  characters) and the question (about 25–40), so the talk alone is about 60–70
  characters shorter. Echo's `context` is the talk alone. Even so the 2018
  sample's 問題1 and 問題2 talks are about 1.5 times Echo's, and 問題5 talks
  about 1.7 times. This matches the owner's impression that the listening felt
  different.
- Echo's reading and 問題9 passages sit at or below the official size, and the
  existing floors for 問題13 (1,100) already exceed it. 問題9, 問題11, 問題14 and
  the three listening floors are the ones that sit below the official figures.
- 問題7 is the largest gap: Echo's stems are about half the official length and
  contain no dialogue.

## Kinds of trap, by 問題 (abstract)

- **問題1 漢字読み**: four readings of one word that differ in voicing,
  vowel length, small っ, or on'yomi against kun'yomi; the wrong ones are
  readings of real neighbouring words.
- **問題2 表記**: four real kanji spellings sharing a sound or a component; only
  the compound's meaning decides.
- **問題3 語形成**: one affix or compound element to add (a prefix, a suffix, a
  counter-like element, a verb-forming tail); the choices are all real elements
  that attach to something, so only the combined word is natural.
- **問題4 文脈規定**: four words of one part of speech and one field (often
  Sino-Japanese compounds or katakana words) that differ in collocation.
- **問題5 言い換え**: a near-synonym among three other words of the same field,
  one of them close in sound or kanji.
- **問題6 用法**: four sentences using one word; three give it a sense or
  collocation it does not have.
- **問題7**: the four choices are one family of close forms: tense and aspect
  of one verb (plain, past, progressive, past progressive); voice (causative,
  passive, causative-passive, past forms); particles that look alike; four
  patterns of the same register that differ in a single element; a speaker's
  honorific against humble form; a negative inside a pattern that reverses the
  meaning. The stem carries the clue far from the blank (an earlier clause, the
  other speaker's remark, or the sentence's last part). The dialogues are
  short office, phone or friend exchanges where who is speaking about whom
  decides the form.
- **問題8**: fragments that each attach in two places locally; the sentence's
  opening fixes one end and its meaning fixes the other; one fragment is a
  quoted thought or a long modifier that must sit before a noun.
- **問題9**: blanks decided by the flow of the passage: a connective, a
  demonstrative that must point back, an additive pattern, a sentence-final
  form for the writer's stance, a full sentence that continues the paragraph.
- **問題10–13**: each wrong choice states a fact from the text but attaches it
  to the wrong cause, person, time or conclusion, or exaggerates the writer's
  claim ("always", "only"); questions ask why, what the writer thinks, what an
  underlined phrase means; 問題12 asks what A and B share or where they differ.
- **問題14**: a conditions puzzle across a table, a notice and a user's
  situation, where two or three conditions combine and a small-print line
  changes the answer.
- **聴解1**: a plan changes in the conversation, or an item is mentioned and
  dropped; the answer is the next action, not what is discussed longest.
- **聴解2**: the question is asked first; choices are printed; the answer is
  one point among several that are all mentioned.
- **聴解3**: nothing printed; the question comes after the talk and asks the
  speaker's point or attitude, with choices that are details of the talk.
- **聴解4**: short openers answered by indirect or polite replies; one reply
  repeats a word of the opener, one answers a different question.
- **聴解5**: a customer weighs options with an assistant (1番), a family
  decides among conditions (2番, three speakers), a talk presents options then
  two people react (3番: 質問1 for one speaker, 質問2 for the other).

## Recommended floor changes

Every proposal stays at or above the official figure (harder, never easier).
The tool was not edited.

| Floor | Now | Proposed | Why |
|---|---|---|---|
| stem7 | 38 | **52** | official 42 and 50 |
| voice | 2 | **4** | 2018 sample up to 5 |
| stem8 | 30 | **42** | official 39 and 35 |
| passage9 | 500 | **650** | official about 610–620 |
| r10 | 200 | **230** | official up to about 250 |
| r11 | 450 | **560** | official 440–640 |
| r12 (each text) | 300 | **320** and total at least 650 | official total 545–575 |
| r14 | 600 | **720** | official 600–700 |
| l1 | 250 | **450** | official talk about 380–500 |
| l2 | 250 | **400** | official talk about 260–420 |
| l3 | 300 | **320** | official 255–360 |
| new l5 (min per 番, 1番 / 2番 / 3番) | none | **620 / 660 / 660** | official 375–667 |

Unchanged: dialogue 4, keigo 2 (above official 2–3 and 1–2), r13 1,100 (above
official 830–865).

Other changes to consider.
- `BLUEPRINT` 問題3 `count` 3 → 5 (and `tools/n2-validate-set.mjs`), because
  every official document says 5; the validator could accept 3 or 5 so that
  sets 2–20 still pass.
- Add `l5` to `measure()`: the lengths of the three 問題5 scripts, with the
  floors above.
- The measuring code counts speaker labels as characters, like the official
  script text does; keep it that way so the floors stay comparable.
- A 問題7 dialogue should be written with speaker names or A/B and at least
  one turn from each person before the blank; the current dialogue regex
  already accepts both.
- Re-measure after any floor change: Echo's sets 2–20 would fail the new
  floors (they are 25-character stems, 400-character 問題9), which is the intent.
