# The question bank

`n2-bank.json` holds short reading units, N5 to N1, each checked on its own.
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

## The limit

On 25 Dec the first 66 units scored 79% and 71% without their texts. 45 were
turned round; six went back to the original (awkward Japanese, or to keep the
sensible choice right sometimes). The bank then scored 27% and 29%.

Chance is 25%. What a good paper scores without its texts is not known here:
measure it with the same solvers on the official papers you hold, and use that
rate (`score --limit`). Until then the bank feeds Rule it out, which pays
nothing, and no paper.
