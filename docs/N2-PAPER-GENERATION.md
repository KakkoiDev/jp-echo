# How N2 papers are generated (from 6 Dec 2026)

The owner sat the real N2 on 6 Dec 2026 and found the grammar harder than Echo's
papers and the listening laid out differently. From now on a new N2 paper is
written to be **harder than the real one, never easier**: finding out on the
day that the practice was too easy is the failure this pipeline exists to
prevent.

Echo's papers are original. Official papers and samples are references only:
they are measured (lengths, shapes, kinds of trap) and never copied or adapted
(`docs/N2-OFFICIAL-CALIBRATION.md` holds the measurements, `.papers/official/`
the downloaded files, which git ignores).

## The steps

1. **Write.** One writer (a Sonnet agent) per paper follows this page plus
   `tools/level-set-brief.md` (the general rules for every kind of question,
   read with N2 for {LEVEL}). Output: `.papers/n2/n2-set-<N>.json`, git-ignored.
2. **Check the layout.** `node tools/n2-validate-set.mjs <file>` until it prints OK
   (the 問題 layout of `BLUEPRINT` in n2-forms.js, targets from
   `n2-inventory.json`, key balance).
3. **Check the difficulty.** `node tools/n2-hardness.mjs <file>` until it prints
   OK: the floors below, measured, not promised.
4. **Solve blind.** A second agent sits the paper without the key
   (`tools/paper-pipeline/SOLVER.md`, `blind.mjs` to strip the keys, `score.mjs`
   to score). A question solved "sure" and right in under its share of time is
   not by itself a defect; a question with two defensible answers, an unnatural
   sentence, or one answerable without its text is.
5. **Edit.** Fix every flagged question (`tools/paper-pipeline/EDITOR.md`), and
   rewrite any question the solver found trivially easy for the wrong reason (a
   wrong choice that is not a real word, a choice of the wrong part of speech, a
   key that copies the text).
6. **Solve again** (the edited questions, choices reshuffled) until no question
   has a second answer.
7. **Ship.** The paper joins `n2-sets/` with its edition in `SET_EDITIONS`, its
   theme in `n2-sets/index.json`, then `tools/n2-build-content.mjs`, keys
   (`tools/boss-keys/`), tags and English as for sets 2–20.

Sample first: five papers (sets 21–25) go through all seven steps and are shown
to the owner before any batch. Batches of ten follow only after the owner has
judged the difficulty.

## Harder than the real paper: the floors

**Raised on 6 Dec to the official samples' measurements** (`docs/N2-OFFICIAL-CALIBRATION.md`):
the numbers in `FLOORS` (tools/n2-hardness.mjs) are the ones that count, and
they override the lengths written below where higher: 問題7 stems 52 on average
with 4 voice items, 問題8 42, 問題9 650, 問題10 230, 問題11 560, 問題12 320 a text,
問題14 720, listening 問題1 450, 問題2 400, 問題3 320, 問題5 1番 620, 2番 660,
3番 660.

Measured by `tools/n2-hardness.mjs`; the numbers come from what the owner met on
6 Dec and from the gap found in sets 2–20 (228 問題7 questions: stems of 27
characters on average, no dialogue, 3 honorific and 11 causative or passive
items, choices of unrelated patterns).

**Vocabulary (問題1–6)**
- Targets are taken from the less common half of the N2 list first, and never a
  target any of sets 2–20 already tested.
- 漢字読み: every wrong reading is a real trap (voicing, length, small っ, the
  kanji's other on'yomi, the reading of a look-alike).
- 表記: wrong spellings are real kanji, mostly real words of the same sound.
- 文脈規定 and 言い換え: the four choices share a part of speech and a field;
  at least two are plausible until the whole sentence is read.
- 用法: each wrong sentence uses a real sense of a near-synonym's slot, so it
  fails on collocation or nuance, never on grammar alone.

**Grammar (問題7–9)**
- 問題7, twelve questions: at least **4 dialogue stems** (`Ａ「…」\nＢ「…（　）…」`),
  at least **2 honorific or humble** items (敬語 decides the answer), at least
  **2 voice** items (causative, passive, causative-passive, or giving and
  receiving with てもらう / てくれる / てあげる), and stems of **38 characters
  or more on average**.
- Every 問題7 choice set is one family of close variants (～ざるを得ない /
  ～ずにはいられない / ～てはいられない / ～ようがない), never four unrelated
  patterns of which one meaning stands out.
- 問題8 (★): fragments that attach in two places locally, so only the whole
  sentence settles the order; stems of 30 characters or more.
- 問題9: a passage of 500 characters or more, its blanks decided by the flow
  (connectives, こ・そ・あ, the writer's stance in an ending), not by the
  sentence alone.

**Reading (問題10–14)**
- Lengths at least: 問題10 each 200 characters, 問題11 each 450, 問題12 each
  text 300, 問題13 1,100, 問題14 a notice of 600 with conditions that combine.
- Every wrong choice borrows a true fact from the text and attaches it to the
  wrong cause, person, time or conclusion. No key copies the text's words.

**Listening (聴解)**
- 問題1 and 問題2: scripts of 250 characters or more, with at least one change
  of plan or an option raised and dropped.
- 問題3 (概要理解): a monologue or talk of 300 characters or more; the question is
  about the speaker's point or attitude, heard after the talk; nothing printed.
- 問題4 (即時応答): twelve one-line openers that turn on register, indirect
  refusals, giving and receiving, or what the speaker really means.
- 問題5 (統合理解) is laid out as the real paper: **1番** two speakers, one
  question; **2番** three speakers (`男：女１：女２：` or similar) weighing
  options, one question; **3番** a talk followed by a two-person exchange,
  **two questions on the same script** (`質問1`, `質問2`: the same `context` for
  both). The app prints 3番's choices and nothing else in 問題5.

## What the first five blind solves taught (6 Dec)

Sets 21–25 met every length floor and every key held (104–105 of 105 agreed
blind), yet each solver called 30–45 questions easy for the wrong reason. The
same faults in every paper, so writers now check them before handing in:
1. 漢字読み and 表記 traps that are random. Invented readings and spellings are
   allowed (the official samples use them: 流域 against りゅうえき), but each
   must be a real confusion: voicing, length, small っ, the kanji's other
   reading, a look-alike kanji, a same-sound kanji.
6. The key as the longest choice: 66–73% of reading and listening keys in every
   paper so far, sets 2–20 included, against 25% by chance. Wrong choices are
   as long and as specific as the key; `n2-hardness.mjs` caps it at 30%, and caps any one place of
   the key in length order (longest, second, third, shortest) at 40%: the first
   fix made the key the second longest in 54–68%. It also caps `keyCopy` at 30%:
   the key sharing more of the text's three-character runs than any wrong
   choice (25% by chance; 17–49% in sets 21–25 before the cap, 22–59% in sets
   2–20).
2. 用法 wrong sentences that are ungrammatical or absurd. Each must look
   natural and fail on the word's collocation or nuance alone.
3. 問題7 and 問題9 wrong forms that do not fit grammatically. Use forms of the
   same family that a learner would pick.
4. Reading and listening keys that copy the text's words. Paraphrase the key;
   wrong choices reuse the text's words.
5. 即時応答 wrong replies that are absurd. Each wrong reply misreads one thing
   (who acts, tense, giving and receiving, an indirect refusal).
7. Listening keys flagged in the script (second solves, 6 Dec): a speaker says
   「一番の目的は…」 or 「結局…にします」 right before the answer, so it is found by
   keyword. Speakers weigh options and change their minds; the answer is
   inferred, never announced.
8. A 問題14 notice must state every condition the key depends on: a solver
   reached set 23's key only by elimination.

**The control (6 Dec).** The same solver brief run on the official 2018 sample
(問題7–14, 43 questions) answered 34 sure, flagged 13 (30%) as easy for a wrong
reason, found the key the longest choice in 7 of 21 reading questions, and
called the official paper "a little easier than a real N2". So a solver's
verdict of "easier" is its bias, not a measurement: a paper is done when its
blind solve finds **no defect** (no second answer, nothing broken or unnatural)
and flags **no more than about 30%** of its questions, the official sample's
rate, with every number in `n2-hardness.mjs` met.

The second solves (after the length fix) still agreed with 104–105 keys, and
every solver still called the paper easier than the real N2 until 1–8 were
fixed question by question: each paper takes two edit passes after its first
solve, not one.

Blind copies: `node tools/paper-pipeline/n2-blind.mjs <N>` (from
`.papers/n2/n2-set-<N>.json` to `.papers/n2/blind/`), answers to
`.papers/n2/answers/`, scored by `tools/paper-pipeline/score.mjs`. The solver is
asked to flag "easy for a wrong reason" as well as defects.

## Kept out

- No question, passage, scene or phrasing from official papers, workbooks or
  textbooks. The calibration file holds measurements, never text.
- No theme or scene repeated from sets 2–20 (`n2-sets/index.json`).
