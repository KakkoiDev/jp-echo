# What the real exam measures, N5 to N1 (25 Dec 2026)

Numbers only: no official text is in this repository. Source: the written part
(vocabulary, grammar, reading; 356 questions) of the second official workbook,
2018, one paper a level. jlpt.jp was closed for maintenance and the archive's
copies could not be reached, so the text is a public transcription of those
PDFs, not the PDFs. Its keys were read again: 352 of 356 agreed, one of the
other four was the reader's error and three were a lost blank or a misplaced ★
(four more stems were repaired the same way, by sense, not against the PDF; N1 #42 and N3 #62 have lost a line
of text). **No listening was measured, and the 2012 papers were not found.**
Figures printed in tables or pictures may be partly missing, so read 情報検索 as
a minimum.

## How much can be guessed without the texts

Two AI solvers, reading questions only, real and Echo's papers mixed and not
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

## Size

Characters without spaces, real / Echo's average (`node tools/official-level.mjs`,
needs the private transcriptions). Stems for the first three rows, texts after.

| | N5 | N4 | N3 | N2 | N1 |
|---|---|---|---|---|---|
| 文脈規定 | 20 / 20 | 25 / 24 | 27 / 24 | 28 / 27 | 28 / 25 |
| 文法形式の判断 | 28 / 28 | 38 / 36 | 48 / 46 | 47 / 48 | 63 / 58 |
| … a quarter · half · three quarters | 19·22·39 / 18·25·39 | 25·28·58 / 23·27·51 | 35·44·56 / 33·41·57 | 38·44·53 / 37·45·56 | 44·57·75 / 39·52·69 |
| 文の組み立て | 21 / 19 | 29 / 27 | 34 / 32 | 35 / 34 | 45 / 41 |
| … a quarter · half · three quarters | 14·14·20 / 14·17·20 | 17·21·25 / 18·21·28 | 23·30·40 / 21·28·39 | 30·37·38 / 27·32·41 | 38·44·58 / 36·45·48 |
| 文章の文法 | 319 / 267 | 296 / 361 | 447 / 401 | 479 / 453 | 499 / 571 |
| 内容理解（短文） | 98 / 123 | 105 / 164 | 185 / 157 | 238 / 233 | 260 / 257 |
| 内容理解（中文） | 293 / 285 | 525 / 512 | 380 / 366 | 697 / 686 | 681 / 607 |
| 内容理解（長文） |  |  | 655 / 640 |  | 1128 / 1116 |
| 統合理解 |  |  |  | 577 / 596 | 639 / 659 |
| 主張理解（長文） |  |  |  | 774 / 843 | 1259 / 1089 |
| 情報検索 | 234 / 231 | 408 / 405 | 562 / 565 | 542 / 553 | 630 / 646 |
| kanji in reading texts, % | 21 / 20 | 30 / 28 | 29 / 29 | 26 / 33 | 30 / 31 |
| … of them on the lists up to the level, % | 97 / 100 | 98 / 99 | 100 / 100 | 99 / 99 | 100 / 99 |
| right answer is the longest choice, % | 0 / 34 | 40 / 33 | 44 / 9 | 24 / 10 | 8 / 13 |

- **Grammar stems have the real length since v390** (717 questions written again,
  same points and keys). Before, the typical stem was about half the real one from N3
  up. At N5 and N4 the first note here was wrong: it compared means, which a few long
  dialogues pull up. The typical blank there was already the right length; the
  ordering questions and the long dialogues were short.
- **Reading has the real size since v391:** 250 texts of N2, N3, N4 and N5 written again
  longer (N2's middle texts were 482 characters for 697), same questions and keys but
  five. A reader answered all 511 questions from the new texts: 510 agree with the key,
  the other was the reader's slip. No native reader has read them.
- Kanji and vocabulary range match the level everywhere except N2, whose texts
  hold more kanji than the real one.
