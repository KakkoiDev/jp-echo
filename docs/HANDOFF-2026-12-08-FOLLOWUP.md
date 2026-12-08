# 8 December handoff — implementation follow-up

This change is staged on a separate branch. It does not contain private texts, papers, gist IDs, tokens, or learner state.

## Implemented

- Reading shelf remains reachable before private sync; empty states direct the learner to Sync now and Backup. Out-of-order level loads cannot replace the current list.
- The text validator handles the two reported mixed spellings without changing the printed kanji signal. Re-run the 236-passage calibration before claiming improved accuracy.
- Quick round content flags explicitly name content review. Boss uncertainty is a question-mark control rather than the flag; marking unsure is not reporting.
- Bunpro downloader retries empty/corrupt cache records and supports a targeted retry: `node tools/example-sentences.mjs bunpro 79`. Rebuild and push privately on the owner's machine.
- Timeouts still affect game pacing/points and comeback, but do not write a missed recall check. Real wrong and explicit unknown answers still do.
- `node tools/private-paper-sources.mjs N5 1-10` prepares private authoring packets from the ranked texts, Bunpro and Tatoeba; works for all five levels. Not a finished exam generator: authors must write and audit every item. No public output or automatic gist push.
- `node tools/level-hardness.mjs <draft> private/official/2012/n5.json private/official/2018/n5.json` compares mechanical length and key-tell measures against both local references. Apply in addition to the existing validator, N2 hardness rules, and blind solves. This is diagnostic, not a proof of difficulty.

## Still open / owner or private work required

- Replace the revoked phone token in Echo Settings → Backup, then Sync now. Do not start over or clear app data. Check reports after a successful progress sync.
- Owner verdict on N2 sets 21–25 before the next ten; no new scored mock papers are approved here.
- Private generation, N1 draft audit, 100-per-level target, official booklet pages, audio and spacing/layout calibration remain open.
- Native review and design boards remain open. Do not set REVIEWED flags or imply native approval.
- Excluded questions, overlapping distractors and homophones require item-level review; keep them excluded until then. Wetness reading and gloss overrides already exist in n2-game-review.js; inventory and non-game checks were not modified.
- Run multiplier and listening picker behavior require a product decision; no change to their historical scoring rules.

## Local validation

Run `npm test`, `npm run check`, then the private commands above with the owner's source files. All generated materials stay under private/. Do not publish them.

## Follow-up after owner approval to merge

- Reworked 16 flagged N2 exam items, including explanations and distractors; 15 are released from the Quick round exclusion list after the source edits. The 湿気 question remains excluded pending migration of the legacy inventory target しっき to しっけ. Every affected paper has a new per-paper edition. Independent native validation remains outstanding.
- Excluded ambiguous homophone spellings cannot be offered as homophone distractors. The genuinely interchangeable spellings remain excluded rather than claiming a uniquely right answer.
- If a private gist pointer or cached ID is known, its read-only sync works even after removing a dead token. Progress writes still require valid authorization.
