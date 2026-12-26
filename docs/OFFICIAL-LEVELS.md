# What the real exam measures, N5 to N1 (26 Dec 2026)

Numbers only: no official text is in this repository. Source: both official
workbooks, 2012 and 2018, one paper a level each: booklets, listening scripts and
answer sheets, 1,001 questions. The PDFs are served by jlpt.jp
(`/samples/sample2018/pdf/N2script.pdf`, `…/sample2012/pdf/…`) even while its pages
show the maintenance notice; its recordings are not. They were typed by AI readers,
the keys compared with the answer sheets, and all but the 75 written questions of
the 2012 N2 paper solved by readers who had not seen the keys: 917 of 926 agree. Of
the other nine, four were ordering questions whose choices stood in the wrong
order (fixed against the PDF), four asked about a picture the reader was not
given, one was the reader's slip. The 2012 N2 written part is kept as pictures of
its pages, so its text is in no size below.

**Corrected 26 Dec:** the first figures here came from a public copy of the 2018
papers, which had lost sentences, notes and titles.

## How much can be guessed without the texts

Reading. Two AI solvers, 25 Dec, on that first copy of the 2018 papers, real and Echo's papers mixed and not
labelled (Echo's: one paper a level).

| | Real 2018 | Echo |
|---|---|---|
| N5 (6 / 5 questions) | 67% | 60% |
| N4 (10 / 8) | 80% | 75% |
| N3 (16 / 16) | 94% | 94% |
| N2 (21 / 21) | 76% | 98% |
| N1 (25 / 25) | 84% | 28% |
| All (78 / 75) | **82%** (83 and 81) | 69% |

- **The real exam is guessable too**: its right answer is usually the sensible
  one. Chance is 25%. The figure is good to about ±9 points, one level's to
  ±15 or worse. The solvers may have met these papers before (they said not).
- **82% is the limit** (`CLOSED_REAL`, the default of `paper-gate.mjs --closed`):
  a new paper may not be easier to guess than the exam.
- The old N1 papers (86–91%) were therefore near the real rate, not broken as
  the audit said. The new ones (14–28%) are much harder to guess than the
  exam: the text has to be read. That is on the hard side, on purpose.
- **N2, all 24 papers (25 Dec, v390, one solver, 504 questions):** 92% guessed, over
  the limit. Rewording the wrong choices of 188 questions did not help (170 still
  guessed), so that was dropped. What worked: 72 short texts were *turned*: a random
  other choice made right, and the text written again to prove it (`TURNED` in
  `n2-forms.js`). The solver guesses 78% now (the real N2 paper: 76%); sets 20,
  22 and 24 were still at 86–90%, so five more were turned in v391: 81%, 76% and 81%
  (a second solver; the last of the five by its own answer). In a turned text the expected answer is wrong, so
  a paper has about four of them, never most: more would only teach the opposite guess.

## Listening without the talk

Two AI solvers, 26 Dec, the question and its choices only (問題1 and 2, and 問題3 and
the last 問題 of N3–N1; picture questions left out), real and Echo's mixed and not labelled.

| | Real, both years | Echo |
|---|---|---|
| N5 (13 / 13 questions) | 27% | 23% |
| N4 (18 / 15) | 33% | 57% |
| N3 (28 / 15) | 54% | 70% |
| N2 (40 / 40) | 55% | 71% |
| N1 (46 / 19) | 60% | 32% |
| All (145 / 102) | **51%** | 55% |

Small numbers: ±8 points for a total, ±15 to 25 for a level. The difference is in 課題理解 at N3–N1
(38% / 55%): the real choices are things anyone might do next, and Echo's right one is
often the sensible one.

## Size

Characters without spaces, real / Echo's average (`node tools/official-level.mjs`,
needs the private transcriptions). Notes （注） and source lines are not counted.

| | N5 | N4 | N3 | N2 | N1 |
|---|---|---|---|---|---|
| 文脈規定 | 17 / 20 | 22 / 24 | 25 / 24 | 28 / 27 | 26 / 25 |
| 文法形式の判断 | 31 / 28 | 37 / 36 | 48 / 46 | 47 / 48 | 64 / 58 |
| … a quarter · half · three quarters | 21·27·40 / 18·25·39 | 23·31·50 / 23·27·51 | 34·49·58 / 33·41·57 | 38·44·53 / 37·45·56 | 44·64·75 / 39·52·69 |
| 文の組み立て | 31 / 19 | 35 / 27 | 35 / 32 | 35 / 34 | 39 / 41 |
| … a quarter · half · three quarters | 14·31·43 / 14·17·20 | 17·32·56 / 18·21·28 | 22·30·40 / 21·28·39 | 30·37·38 / 27·32·41 | 37·42·44 / 36·45·48 |
| 文章の文法 | 330 / 267 | 306 / 361 | 506 / 401 | 641 / 453 | 688 / 571 |
| 内容理解（短文） | 102 / 123 | 132 / 164 | 234 / 157 | 235 / 233 | 224 / 257 |
| 内容理解（中文） | 283 / 285 | 479 / 512 | 399 / 366 | 604 / 686 | 610 / 607 |
| 内容理解（長文） |  |  | 623 / 640 |  | 967 / 1116 |
| 統合理解 |  |  |  | 577 / 596 | 650 / 659 |
| 主張理解（長文） |  |  |  | 829 / 843 | 1113 / 1089 |
| 情報検索 | 183 / 231 | 485 / 405 | 594 / 565 | 685 / 553 | 738 / 646 |
| kanji in reading texts, % | 19 / 20 | 25 / 28 | 29 / 29 | 26 / 32 | 31 / 31 |
| … of them on the lists up to the level, % | 98 / 100 | 98 / 99 | 100 / 100 | 99 / 99 | 99 / 99 |
| right answer is the longest choice, % | 17 / 34 | 20 / 33 | 34 / 9 | 24 / 10 | 8 / 13 |

Listening: characters of the talk, turns, characters of a choice.

| | N5 | N4 | N3 | N2 | N1 |
|---|---|---|---|---|---|
| 課題理解 | 107 / 126 | 158 / 186 | 232 / 214 | 315 / 337 | 371 / 382 |
| 課題理解, turns | 4.6 / 5.5 | 5.8 / 6.8 | 7.1 / 7.8 | 9.1 / 9.9 | 10.3 / 10.3 |
| 課題理解, a choice | 5 / 7 | 5 / 9 | 7 / 10 | 11 / 12 | 11 / 14 |
| ポイント理解 | 115 / 115 | 164 / 163 | 237 / 230 | 295 / 312 | 321 / 373 |
| ポイント理解, turns | 4.6 / 4.9 | 5.3 / 6.3 | 6.1 / 7.9 | 7.2 / 8.8 | 5.3 / 8.2 |
| ポイント理解, a choice | 5 / 6 | 9 / 9 | 12 / 9 | 12 / 16 | 14 / 18 |
| 概要理解 |  |  | 188 / 200 | 233 / 229 | 254 / 370 |
| 概要理解, turns |  |  | 3.3 / 4.3 | 3.6 / 3.4 | 1.1 / 1.4 |
| 概要理解, a choice |  |  | 12 / 16 | 13 / 19 | 12 / 18 |
| 統合理解 |  |  |  | 462 / 432 | 584 / 630 |
| 統合理解, turns |  |  |  | 9.2 / 10.5 | 10.3 / 12 |
| 統合理解, a choice |  |  |  | 7 / 11 | 7 / 14 |
| 発話表現 | 16 / 35 | 20 / 39 | 23 / 43 |  |  |
| 発話表現, a choice | 9 / 12 | 13 / 15 | 13 / 18 |  |  |
| 即時応答 | 17 / 17 | 21 / 22 | 25 / 27 | 29 / 25 | 29 / 26 |
| 即時応答, a choice | 8 / 11 | 10 / 15 | 12 / 18 | 13 / 18 | 14 / 18 |

- **Grammar stems have the real length since v390** (717 questions written again,
  same points and keys). Compare quartiles: a few long dialogues pull a mean up.
- **Reading has the real size since v391** (250 texts of N2–N5 written again longer).
  Still short: 文章の文法 at N3–N1, N3's short texts and N2's notices.
- **Listening has the real length since v393:** 247 talks of N2's 問題1 and 2 (they were 279 and
  217 characters) and N3's 問題2 (182) written again longer, same questions and keys. Readers who
  had not seen the keys answered all 247 as the key does; they named 32 faults of wording, all
  dealt with. No native reader has read them.
  Still different: the real choices are about a third shorter than Echo's, 発話表現's situations
  half as long, N1's 概要理解 shorter, and in Echo the right answer's words are heard in the talk a
  little more often than the wrong ones' (in the real exam, less often).
- Kanji and vocabulary range match the level everywhere except N2, whose texts
  hold more kanji than the real one.
