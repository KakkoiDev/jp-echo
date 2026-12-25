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
- N2 set 5 scored 98%, over the limit. The other N2 sets were not measured.

## Size

Characters without spaces, real / Echo's average (`node tools/official-level.mjs`,
needs the private transcriptions). Stems for the first three rows, texts after.

| | N5 | N4 | N3 | N2 | N1 |
|---|---|---|---|---|---|
| 文脈規定 | 20 / 20 | 25 / 24 | 27 / 24 | 28 / 27 | 28 / 25 |
| 文法形式の判断 | 28 / 24 | 38 / 28 | 48 / 27 | 47 / 32 | 63 / 28 |
| 文の組み立て | 21 / 12 | 29 / 15 | 34 / 14 | 35 / 23 | 45 / 13 |
| 文章の文法 | 319 / 267 | 296 / 361 | 447 / 401 | 479 / 453 | 499 / 571 |
| 内容理解（短文） | 98 / 123 | 105 / 164 | 185 / 157 | 238 / 192 | 260 / 257 |
| 内容理解（中文） | 293 / 285 | 525 / 408 | 380 / 339 | 697 / 482 | 681 / 607 |
| 内容理解（長文） |  |  | 655 / 546 |  | 1128 / 1116 |
| 統合理解 |  |  |  | 577 / 435 | 639 / 659 |
| 主張理解（長文） |  |  |  | 774 / 843 | 1259 / 1089 |
| 情報検索 | 234 / 178 | 408 / 339 | 562 / 375 | 542 / 418 | 630 / 646 |
| kanji in reading texts, % | 21 / 20 | 30 / 28 | 29 / 29 | 26 / 33 | 30 / 31 |
| … of them on the lists up to the level, % | 97 / 100 | 98 / 99 | 100 / 100 | 99 / 99 | 100 / 99 |
| right answer is the longest choice, % | 0 / 34 | 40 / 33 | 44 / 9 | 24 / 7 | 8 / 13 |

- **Grammar stems are the gap at every level**: 文の組み立て is about half the real
  length or less, 文法形式の判断 60–85% of it from N5 to N2 and under half at N1.
- N1's reading is the right size. N2's middle texts (482 for 697) and N3's
  notices are short.
- Kanji and vocabulary range match the level everywhere except N2, whose texts
  hold more kanji than the real one.
