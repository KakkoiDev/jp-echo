# The question bank

`n2-bank.json` holds short texts and talks (`kind: "listen"`), N5 to N1, each checked on its own.
Whole papers written in one go kept the same faults (one paper's choices reused
in the next, the right answer longer or wiser than the rest), so a unit is
checked before anything is made of it. The tool is `tools/question-bank.mjs`;
it calls no model.

## One unit

`{id, level, kind, theme, text, question, choices[4], key 1–4, keyLine, why,
traps: {"<wrong choice>": {line, why, also}}}`. `keyLine` and each `line` are
word for word from the text. `also` holds other lines a blind reader accepted.

## Making some

1. **Write the four choices first**, as four claims equally reasonable for the
   question, then decide which is right, then write the text that says it and
   rules out the other three, each by its own line.
2. `node tools/question-bank.mjs lint units.json`
3. `node tools/question-bank.mjs out units.json work/` and give
   - `closed.txt` (no texts) to two solvers → `work/closed-a.json`, `closed-b.json`
   - `open.txt` to a reader → `work/open.json`
   - `lines.txt` to a reader, who lists for each wrong choice the numbers of the
     lines that rule it out → `work/lines.json`

   Answers are `{"<id>": 1–4}`. Solvers never see `key.json`.
4. `node tools/question-bank.mjs score work/`
5. **A unit every closed-book solver guessed is turned round, once:** keep the
   choices, make right one that nobody picked, and write a new text for it.
   Then out and score again. **Do not turn every one round**: a bank nobody can
   guess has a rule of its own (the sensible choice is never right). Aim for
   25–35% without the text.
6. `node tools/question-bank.mjs add work/ units.json` adds the units read right
   with the text, leaving out guessed ones until each solver is at 35%.
7. Give a sample to a native reader before any score is made of them.

## Papers from units

`node tools/bank-paper.mjs <units.json> <base-paper.json> <out>` makes a level paper:
the units give every question asked on a text or a talk, the base paper the
vocabulary, grammar and quick replies. Then `validate-level-set.mjs`,
`paper-gate.mjs`, and `build-level-sets.mjs <out> --edition <new>`.

The N1 papers were made in this order, and need no turning round:

1. One writer writes the questions and four choices each with **no text at
   all**: four things an author could equally have said.
2. The right answer is rolled at random (`key`), spread evenly.
3. Another writer gets the questions with their keys and writes the text that
   makes that choice right and rules out the others, each by its own line.
4. Two solvers without the texts, one reader with them per paper. The reader
   copies **the wording** of the choice, not its number: of 30 disagreements in
   the first run 27 were slips of the number. Look at every one all the same:
   one of them was a wrong key.

## Talks

A listening unit is written like a script: one turn a line, each with its
speaker (`男：`, `女：`, `女１：`). It is played by the device's voice.

## The limit

On 25 Dec the first 66 units scored 79% and 71% without their texts. 45 were
turned round; six went back to the original (awkward Japanese, or to keep the
sensible choice right sometimes). The bank then scored 27% and 29%.

The 35 talks score 33% and 36%, the three N1 papers 27% and 14–20%.

Chance is 25%. **A real paper scores 82%** with solvers of the same kind
(docs/OFFICIAL-LEVELS.md), so that is the limit for a new paper and the default
of `paper-gate.mjs --closed`. The bank keeps its own, stricter 35%: Rule it out
is worth playing only when the text has to be read.
