# CLAUDE.md — Echo maintainer constitution

Read this file and `COMPONENTS.md` before changing Echo.

## Purpose

Echo is a language-production and automaticity tool. A learner expresses what
they mean, Echo helps produce correct target-language material, and repeated
listening, speaking, retrieval and review make that material automatic.

The user often does **not know the target language well enough to type or edit
it manually**. Therefore the UI should minimize required target-language typing.
Prefer intent, dictation, language switching and AI-assisted revision.

The core loop is:

**mean something → get/shape the target-language expression → hear it → say it
repeatedly → retrieve it later → use it naturally**

Features are useful only insofar as they strengthen that loop.

## Product principles

1. **One action, one implementation.** Repeated behavior belongs in
   `components.js`; screens configure components rather than cloning them.
2. **Voice first, typing available.** Learner-language inputs use the shared
   LearnerComposer: input + language switch + mic + submit.
3. **AI adjustment instead of forced manual editing.** Editable/generated
   learning content exposes the shared AIAdjuster. Feed the current content back
   to the model with the learner's instruction. Manual editing is an escape hatch.
4. **Local first.** Learning state and credentials stay on-device unless a
   feature explicitly requires a configured model/provider.
5. **URLs are navigation state.** Do not create another workspace/navigation
   state system. Preserve canonical routes, reload and back/forward behavior.
6. **Audio is practice, not decoration.** Preserve the shadowing/repetition
   model when changing presentation.
7. **Visual consistency is correctness.** A functionally correct feature that
   looks like a different application is unfinished.

## Visual language — Washi and seal

Echo already has a design system in `styles.css`. Reuse it.

- Background: warm washi texture, not generic white/gray application chrome.
- Typography: Shippori Mincho for expressive/display Japanese; Zen Kaku Gothic
  New for UI. Use the existing `--display` and `--ui` tokens.
- Accent: restrained vermilion seal (`--seal`), not arbitrary new colors.
- Surfaces/lines/text must use existing semantic tokens such as `--washi`,
  `--panel`, `--sumi`, `--ink-muted`, `--hairline`, `--rule`.
- Controls are quiet. Do not introduce generic Bootstrap/material/chat-app
  aesthetics, thick pill selectors, bright chat bubbles, gradients or arbitrary
  shadows unless the existing system already has the equivalent.
- Mobile is primary. Desktop should feel like the same object with more room.

### Before inventing a visual

Search `styles.css` and existing screens for the closest existing control or
surface. Reuse its component/class/tokens. If no equivalent exists, add the
smallest reusable primitive to the component/design system first.

Do not solve a local screen with one-off CSS if the concept exists elsewhere.

## Visual invariants

A change must not:
- introduce raw colors where a semantic token exists;
- introduce a new font family;
- create a second visual treatment for the same action;
- copy SVG/control markup already owned by a component;
- make a new screen look like a generic web app or messaging product;
- obscure the bottom learner composer;
- break dark/system themes;
- break narrow mobile layouts;
- depend on hover to expose a required action.

Practice has one start screen. Discussion, Reading and Extract live with the
other tools in Library's tools shelf; Practice keeps one 話読本 row that opens
it. Both are pushed screens with `.tool-head`. There is no mode bar. The
Practice tab, tapped again, returns to the start screen. (Owner approved the
one tools home on 7 Nov; see `docs/design/november/README.md`.) Discussion messages are learning material, not social-media chat:
alignment may distinguish speakers, but typography, paper surfaces, borders and
accent remain Echo's.

## Safe change workflow

Before editing:
1. Read this file and `COMPONENTS.md`.
2. Find the existing component that owns the action.
3. Find the existing visual primitive closest to the requested UI.
4. Identify route, offline, mobile, dark-mode and persistence consequences.

While editing:
1. Change the shared primitive before individual call sites.
2. Keep domain logic out of presentation components.
3. Never add save-on-blur or render-time persistence.
4. Await persistence before showing success.
5. Never force page reload/navigation from service-worker activation.
6. Keep provider/model behavior behind existing API/domain modules.

Before considering the change complete:
1. Run tests.
2. Add a regression test for the behavior being changed.
3. Check narrow mobile and desktop structure.
4. Check light, dark and system-theme token use.
5. Compare the new UI with adjacent existing Echo UI.
6. Verify back/forward/reload for route changes.
7. Verify offline cache entries when adding runtime modules.
8. Ask: **Did I introduce a new way to perform an action that Echo already had?**
   If yes, refactor it to the existing component.
9. Ask: **Could this screenshot plausibly be from a different app?** If yes,
   the visual work is not finished.

## Architecture map

- `components.js`: reusable UI behavior/components. One action lives here once.
- `COMPONENTS.md`: component contracts and usage rules.
- `styles.css`: design tokens and shared visual language.
- `app.js`: screen orchestration and legacy code being migrated toward components.
- `api.js`: model/provider-facing behavior.
- `core.js`: shared Japanese/domain logic synchronized from JP Core where noted.
- `actions.js`: explicit persistence mutations.
- `routes.js`: canonical URL/navigation model.
- `speech.js`: speech and repetition engines.
- `db.js`: IndexedDB.
- `sw.js`: offline cache/service worker. Never navigate/reload clients on update.
- `test/`: behavior/regression contracts.

## Product constraints (added October 2026)

- **Sentence decks come in by file or URL; Echo never automatically imports a built-in deck.** The Kanji view precaches one read-only meaning-family teaching catalogue, with example sentences available individually via explicit Add. It never injects all catalogue cards into the user library. Settings → Import takes
  a deck or a backup file, or a deck URL, and merges. The format is
  `DECK-FORMAT.md` (with `decks/example-deck.json` and `decks/deck.schema.json`),
  held to the importer by `test/deck-format.test.js` — change the importer and
  the page together. The only built-in content is the optional ミニ本語 Minihongo
  starter seed (Japanese only). Do not add one-click buttons for third-party
  decks.
- **Grammar UI has two hosts and one ask.** The GrammarList and the "Explain the
  grammar" action render only into `#sentence-grammar` (which may ask) and
  `#review-grammar` (which never asks), via `enableVocabulary(...,{grammarHost})`.
  Never append controls inside a sentence element, a row button or a bubble.
- **Review skills are Listening, Reading and Writing.** Writing is a typed
  answer by design (`test/session-regressions.test.js`). Speaking is practised
  by the shadowing loop, not graded in review.
- **Untrusted text never reaches markup unescaped.** Language codes go through
  `safeLanguage`; imported codes must be on `LANGUAGES`. Credentials of every
  kind are stripped in `exportBackup` — provider keys, speech keys, the GitHub
  gist token and the gist URL. Add any new credential there, with a test.
- **A shared AI key travels encrypted, in the #fragment only.** Settings → Invite
  someone seals `{provider, key, model?}` and/or `speech: {groq}` (the AI key,
  the Groq speech key, or both) with `key-share.js`, Echo's thin layer over
  `link-core.js` (vendored from KakkoiDev/link-core, the header names the
  commit; never edit the copy, change link-core and bring it over: PBKDF2 600k
  + AES-GCM, associated data `echo-ai-key-v1` forever). The unlock code
  is shown to the sender only and never goes into the link or the Share sheet.
  On arrival the key is saved like a typed key (an explicit save), marked in
  `settings.sharedKey` (`provider`, `speech`), both removed after its expiry, and once unlocked the token
  leaves the address. It is a credential: never in an export, a backup or the gist.
  Settings → Backup → Link another device seals `{sync: {token, gist}}` (and,
  if chosen, the AI keys) the same way into `#link=…`, valid for one day; on
  arrival the gist sync is switched on and a first sync pulls everything.
  The sheet also shows that link as a QR (`link-core-qr.js`, ScanCode); the
  code is never in the QR.
  Linked keys are the learner's own, so they are not marked `sharedKey`.
- **The gist is a two-way sync of three files** (sync.js). `echo-backup.json`
  is the library and `buildBackup()` is its only producer (Export downloads
  the same document); `echo-n2.json` is N2 study (`n2Adapter`, n2-progress.js);
  `echo-reports.json` is reports. A sync checks the gist version (tiny), pulls
  only files whose raw-URL hash changed, merges each into the device, then
  pushes what is dirty or what the merge left ahead (compared by `signatures`,
  so devices never echo each other). Sentences merge in one IndexedDB
  transaction (`mergeIntoStore`). Deletions travel as dated tombstones
  (`recordDeletion`; `deleted` in the library file): every removal of a
  sentence or note must record one, or another device brings it back. Writes
  that change the library go through the `saveSentence` / `deleteSentence` /
  note / word wrappers in `app.js` (which call `markBackupDirty`); every N2
  write goes through `access` (which marks N2 dirty). Earlier saves preview a
  restore with the very merges Apply runs (`restorePreview`, restore.js),
  naming additions, recoveries of what was deleted here, and updates; only
  the latest choice may publish its preview (`latestRequest`). Never PATCH a file the
  page did not build; never write the library from the N2 page.
- **Updates are offered, never forced.** A new worker waits while Echo is open
  (no `skipWaiting` on install). `app.js` shows "A new version of Echo is ready"
  and, on the person's tap, posts `echo:activate-update`; the page reloads only
  after that request. Never reload or navigate from the worker.
  The install stores rebuilt responses (no URL): Safari refuses a module the
  worker answers under another address (`test/pwa.test.js`).
- **AI prose carries readings.** Any prompt whose answer is shown as an
  explanation includes `READINGS_RULE` (api.js), and the answer is rendered with
  `rubyHtml`, so every kanji the model writes has furigana.
- **Radio follows the sleep-cueing research where it has one.** The deep-sleep
  cues (`radio.js`) are the sentence alone: a translation right after a cue
  cancels its benefit (Schreiner, Lehmann & Rasch 2015). The meaning plays in
  the wind-down and, by the learner's choice, the rest of the night. The night
  needs the screen on (wake lock): a locked phone stops speech on iOS and Android.
  Night plays today's N2 work by default (`nightPlan`, n2-night.js): the batch
  Today's checks opens tomorrow, each item as its deck sentence. Sleep only
  strengthens what was studied awake, so the night never brings in new items.
  "Cue half" holds a fixed half back and `nightComparison` counts the next
  day's checks by half. Each night (`nightRecord`, id `night-<day>`) lives in
  localStorage `echo-n2-night` and travels as `nights` in the N2 file and the
  N2 export (merged by day in `mergeN2`, the later save winning), so it can be
  shared and studied; it is a record of what played, never recall evidence.
  Evening recall (`?view=evening`, `eveningRecall`) is the checks session on
  tonight's items, both halves, in the sentence the night cues; its grades use
  `EVENING_SOURCE`, never `CHECK_SOURCE`, so tomorrow's checks still test all.
- **Mora pictures are the owner's drawn set.** `anchors/` and `anchors-dark/`
  hold one picture per current anchor (MORA_MNEMONICS v5), switched by theme
  through `themedPictureHtml`; `mora-pictures.js` maps kana to file, section and
  cell (`/mora?section=…#<kana>`). Voiced/p-sounds reuse the base drawing with the
  one corner mark. The light set is the owner's 512px masters at 128px; the dark
  set is the same drawing with ink → `#F2EEE3` and seal → `#E0614B`.
  v5 (owner, 7 Nov): よ 鎧, れ レモン, ち 地図, ん 判子, こ 駒; そ keeps ソファ.
  Changing an anchor bumps the version in core.js and JP Core
  (browser/jp-core.js) together; the AI validator follows `moraMnemonicTokens`,
  and `MORA_V4_RETIRED` (app.js) points out notes written with an old anchor.
- **The dictionary is two parts.** `words-data.js` (shipped, precached) holds
  JMdict's common words and every JLPT word; it alone feeds the Words wall, its
  bands and totals. The rest of JMdict is `dict/<version>/NNN.json`, fetched by
  `dictionary.js` only for the characters a sentence contains, added to a
  separate matcher (`addLookupWords`, words.js) and kept by the worker in
  `jp-echo-dict`, which app updates never clear. Both come from one JMdict file
  through `tools/build-words-data.mjs`; never hand-edit either.
- **N2 is its own page on Echo's styles.** `n2-mock.html` links `styles.css`
  and reuses its primitives; the only N2-specific CSS is the block headed
  "JLPT N2" (choice rows, question grid, section meter). Logic without DOM
  lives in `n2-study.js`. Never give it a second palette or font again.
  Sets 02–20 are authored papers in `n2-sets/` that follow `BLUEPRINT`
  (n2-forms.js: the real 問題 layout) and pass `tools/n2-validate-set.mjs`;
  they load as edition `SETS_EDITION`, so older attempts keep their papers.
  Revise a set → bump `SETS_EDITION`. Rebuild with `tools/n2-build-content.mjs`.
- **Mock exams for the other levels are fetched, never precached.**
  `jlpt-sets.js` holds each level's 問題 blueprint (`SET_LEVELS`; N3 so far),
  how each listening 問題 is presented (`LISTENING`) and the loader; sets live
  in `sets/<level>/<edition>/<id>.json` with `sets/<level>/index.json`, kept
  by the worker in `jp-echo-sets` once served. An edition never changes
  (`tools/build-level-sets.mjs`: whole batch or nothing, index last). A boss
  is gated on `ready(level)`, the edition the device holds whole after
  `keep(level)`, never on the index alone. `tools/validate-level-set.mjs`
  passing means well-formed, not correct: a set counts only after the blind
  solve, the review with keys, the comparison with the official workbook and
  with the level's other sets (docs/JLPT-LEVEL-SETS.md). Official papers are
  referenced, never copied. N2's `n2-sets/` stays as it is. Nothing sits
  these papers yet: the exam screen and the boss are N2's.
- **The N2 decks are offered, never imported.** `decks/n2-grammar.json` and
  `decks/n2-words.json` (one sentence per inventory item, ids
  `n2-grammar-<i>` / `n2-word-<i>`) reach the library only when the learner
  taps Import: the N2 page links `/settings/import?deck=/decks/…`, which only
  pre-fills the box, and only for same-origin `/decks/*.json`.
- **Day Radio is awake listening, kept apart from other evidence.** It lives
  on the N2 page (`?view=radio`, logic in `day-radio.js`, tested in
  `test/day-radio.test.js`); Echo's Radio screen links to it. Exposure and
  listening recall go to the `events` store (IndexedDB v2), never to `recall`,
  so a written-reading record changes only after a written-reading check.
- **Today's checks is the one next-day check.** `n2-delayed.js` picks
  yesterday's misses, slow answers, guesses and Day Radio plays (`?view=check`);
  the hub counts the same `delayedChecks` batch it opens. A print check writes
  the recall record of its dimension; an audio check writes a listening event,
  so the two never move each other. Day Radio has no check mode of its own.
- **Every N2 recall card carries its example sentence.** The N2 decks give
  each word and grammar point one (`examplesFromDecks`); Recall shows it with
  furigana and the item underlined (`exampleSegments`, n2-delayed.js), grammar
  from the start, words with the answer. A pattern with two meanings is one
  prompt with `sense`/`senses`, never ①② on the card. Exam solutions get
  furigana from the dictionary resolver, loaded only when a review is opened
  (`solutionOf`, `whyReadings`, n2-forms.js).
- **An N2 exam may be paused, honestly.** The pause stops the clock, hides
  the question and keeps `pausedMs`/`pauses` on the attempt; the results line
  says how long it was paused. Paused time is never answer time, and a
  paused attempt takes no answers, moves, unsure marks or exposure
  (`answering`, n2-study.js) until Resume.
- **The N2 day fits six hours including breaks.** `BUDGET`, `capMinutes` and
  `firstCheckForecast` (n2-study.js) size every plan, the coach's included;
  first-check minutes follow `measuredPace`. Timed reading and listening sections
  are adaptive-style papers built from an unsat set (`paper.drill`).
- **Comprehension is tagged by what decides it.** Every authored reading and
  listening question has 1–2 reviewed tags from `TAGS` (n2-comprehension.js) in
  `n2-sets/tags.json`, keyed `n2-set-N#index` (copies keep `source`), built by
  `tools/n2-build-tags.mjs` and held by `test/n2-comprehension.test.js`. Misses
  group by tag; drills take unseen tagged questions from unsat sets and never
  from `HELD_OUT` (sets 19–20, kept for unseen-passage mocks). Scores are
  practice signals until `docs/N2-REVIEW-SAMPLE.md` has a native review.
- **The N2 coach and generator act only through app actions.** The coach's
  plan steps are limited to check / recall / section / drill / radio / mock / generate /
  review / rest / checklist (`STEP_KINDS`); generated questions must name a `BLUEPRINT` 問題
  and pass `validateGenerated`. Without a provider, `todayPlan` still plans.
- **Saved words are a mark, not a state** (specs/echo-reader SPEC §4, D6, R1).
  They live in their own IndexedDB database (`saved-words.js`, `jp-echo-words`,
  keyPath word id), never in `sentences`, so they never reach review, the due
  badge or the Cards filter. Writes go through the `saveWord` / `removeWord` /
  `replaceWords` wrappers in app.js (which call `markBackupDirty`). Remove is a
  `removedAt` tombstone, never a delete, and a tombstone wins by time in
  `mergeWords`. `buildBackup` carries them as a top-level `words` key next to
  `catalogues`; decks may not. The way in is the 栞 row under 記 Echo's notes,
  opening `/words?saved=1`; the mark is `SavedMark` (COMPONENTS.md).
- **Flags carry a reason and reach the maintainer through the gist.** Every
  screen head has the one report button (ReportSheet, COMPONENTS.md); a card
  flag asks why. Reports live in `jp-echo-reports` (reports.js), shared by
  Echo and the N2 page, and sync as `echo-reports.json` through the gist sync
  (sync.js; merged by `updatedAt`). They are not learning data: never in `buildBackup`,
  an export or a deck. The screen path drops the #fragment. A maintainer reads
  the open reports with `gh api gists/<id>` (docs/REPORTS.md) and marks a fix
  by setting `status: "fixed"`, `fix`, and a newer `updatedAt` in that file.
- **Quick round is the N2 game** (`?view=game`, logic in `n2-game.js`, tested
  in `test/n2-game.test.js`). Blitz, not shogi: `SECONDS` and `PAUSE` stay
  short (3–8 s a question). Rounds of 10 mixed multiple-choice questions
  (reading near-misses, meaning, definition, listen, homophone, grammar,
  問題9-style connectives from passages of sets already sat (`OVERLAP` keeps
  every wrong choice unable to stand in for the answer), and
  short exam questions only from sets already sat, never `HELD_OUT`), a timed
  review of the misses, and the next round opens with them. A right answer
  saves nothing (picking is not recalling); a miss, timeout or "I don't know"
  saves a missed recall check with source `game`. Scoring rewards speed and
  punishes mistakes hard (`POINTS`: right 50 + up to 250 for speed × combo,
  wrong −200), so a blind guess always loses to "I don't know". Day totals (goal 1,000), round history, ranking
  and the boss (a full mock on an unsat set once the 1,000 are done) live in
  localStorage `echo-n2-game`. Settings → "Open Echo on Quick round" sends a
  fresh launch there once per session (`echo-launched`), so Back reaches Echo.
  A hidden staircase level (`FLOW`, `flowStep`) keeps the player about 80%
  right; it sets the round mix, the clock and how close the wrong choices are.
  About one question in eight is a ×3 bonus; combos of 5 and 10 pay jackpots
  (`BONUS`). Fast, light, fun: it is a game.
  From the learner's bedtime (`settings.gameBedtime`, default `BEDTIME`
  23:30) until 5 am, the round's end leads to Evening recall and the Night
  Radio (`atBedtime`), with "One more round" a tap away: sleep keeps the day.
  Home is Play, Radio, Settings. The boss comes every 1,000 questions
  (`BOSS_EVERY`, `bossProgress`): the real mock at half the time
  (`?book=…&boss=1`, `state.boss`), never checkpoint or chart evidence. A run
  is the 1,000 questions' points plus the boss estimate × `EXAM_POINT`
  (`runTable`), both parts kept. Rounds pace in waves (`pace`: hook, breather
  … peak, final stretch) on top of the zone level.
  The run clock (`runClock`, `RUN_CLOCK`) multiplies a run ×1.5 if its boss
  falls within 24 h of its first answer, ×1.2 within 48 h. Settings →
  Quick round difficulty (`DIFFICULTY`): Easy 90% right ×0.75, Normal the
  adaptive 80%, Hard 65% ×1.25.
  After each answer the right word or pattern is spoken once (`answerSpeech`,
  default voice, with its reading; never a whole sentence).
  The scored pool must be trustworthy (audit, 26 Nov): exam items are written
  sections only (`WRITTEN`); no wrong choice shares the answer's meaning
  (`sameSense`), its spelling, or (listening) its sound; accepted readings and
  reviewed exclusions live in `n2-game-review.js`; every card has four
  distinct choices. One answer's positive payout is capped at
  `payoutCap(choices)` = 200 × (n − 1) − 50, a wrong answer costs −200 × the
  streak step it breaks (up to −400), so guessing never pays over one or two
  cards; jackpots pay nothing, a flag scores
  zero and ends the combo, connectives are practice. The boss halves only the
  written clock (`BOSS_MINUTES`).
  Its markup and styles follow the designer's boards to the letter (the `qr-`
  block in styles.css, boards 1–11; anything not on a board is asked of the
  designer first). Echo's base element styles are reset inside `.n2-game`
  (`:where()` reset), and the game has no paper texture.
  Its look is "Blitz on washi" (designer canvas, 26 Nov; fixes 1–12 built):
  Echo's paper, ink and seal, plain surfaces in the loop, a 14 px clock bar
  with tenths, a one-line head (back, ten pips, score and combo), choices in
  the UI sans in the thumb zone, "I don't know" (no "· 0": owner, 27 Nov) and a quiet flag icon,
  right in `--chip-learn-*` (indigo), bonus in the one new token `--gold`.
  v280 was measured against every board at 375 px (docs/QUICK-ROUND-BACKLOG.md
  lists what is built and what waits): the points float lives in the combo
  line's slot, never over the clock; numbers below zero use U+2212 (`num`);
  beat ribbons sit above the clock; Home's run clock ticks (`paintClock`) and
  `mergeGame` keeps a run's earliest start; in the game the voice notice is
  the one-line `#game-notice` on Home, never Echo's panel.
  The Sound switch also silences the voice and vibration and takes listen
  cards out. Board specs: docs/design/game/DESIGNER-HANDOFF.md (canvas link).
  Its progress (`echo-n2-game`) travels in the N2 gist file as `game`
  (`mergeGame`, sync.js) and the N2 export; every save is stamped and marks N2
  dirty. The game has its own Radio screen (Day Radio and Evening recall
  return with `?from=game`; the Night Radio runs in the game) and its own Settings screen writing the same
  `jp-echo-settings` keys. What is set aside: docs/QUICK-ROUND-BACKLOG.md.
  After a bad round (`inSlump`) the next is a warm-up of questions already won
  (`wins`, `WARM_UP`) with only two misses back, to keep the player going.
  Its flag is one tap with no sheet (owner, 26 Nov: "I don't think, you
  think"): it files a card report with the question exactly as shown and the
  game moves on; the audit (docs/REPORTS.md) works out why. The head report
  button still opens the full sheet, with the clock paused (`reportPause`).
- **The voice gets the reading.** Any word or sentence handed to a device
  voice carries its 【reading】 (`spokenWord` / `withReading`, day-radio.js;
  `speechText` speaks it) — a bare kanji word is guessed (重役 → おもやく).
  A reading only binds to the kanji right before its bracket, so `spokenWord`
  spreads a word's reading over its kanji (`spreadReading`, japanese-readings.js:
  生【い】け花【ばな】, 間【ま】もなく, 女【じょ】～); grammar patterns take theirs
  from the example sentence (`patternVoice`, n2-game.js).
  Reduced motion stills the game's juice, never `#game-bar`: the bar is the clock.
- **Quick round, from the owner's reports (v281).** The round after a hard one
  (`inSlump`, `WARM_UP`) is shown as a "Recovery round" (復): the name changed,
  the effect did not. A listen card sits in its example sentence with the heard
  word as a gap, no furigana, when the sentence holds the word as written.
  Effects are mixed for a phone speaker (`LOUD`, no note under 196 Hz, the
  context resumed on every note). Every report from the N2 page carries a
  `snapshot` (`screenSnapshot`, reports.js: visible markup, viewport, theme,
  motion; capped at `SNAPSHOT_MAX`), rebuilt with `tools/reports.mjs --html`.
- **Three files are shared with JP Core** (`japanese-readings.js`,
  `japanese-words.js`, `grammar-spans.js`; JP Core's copies live in its
  `browser/` and import `./jp-core.js`). Change one here, bring it to JP Core
  with its test, and run `node tools/check-jp-core.mjs <jp-core checkout>`:
  it fails on any other difference.
- **Quick round v286.** Item strength (board 9): `itemLevel` / `levelAfter`
  (n2-game.js), levels 0–5 in `state.lv`, five squares on the card, 極 at five
  resting three days. A round in progress is kept in `echo-n2-round` on the
  device for 30 minutes and resumed from Play (board 12 · B). A recovery
  round follows accuracy only (`inSlump`). Listen cards leave the mix when
  nothing can be heard (`hears`), and take no answer until the word has
  played (`voiceWait`). Under 760 px of height the loop tightens so the four
  choices stay on screen.
- **Radio from Quick round (v283).** The game's Radio screen starts Day and
  Night the same way (one 60 px button per card). Day Radio and Evening recall
  are still Echo's screens and logic; with `?from=game` they wear the game's
  look through one skin (`body[data-from=game]`, right after the Quick round block in styles.css)
  and lead back to the game's Radio. Never fork those players for the game.
- **Quick round has a rank, a JLPT level (v288).** `rank` / `rankAt` in the
  game state (`rankOf`, `setRank`, n2-game.js); a state without one is N2, so
  earlier progress is untouched. `mergeGame` keeps the rank set last. The rank
  picks the pool (`rankLevels`): its own level, and `REVIEW_SHARE` places a
  round for the levels under it (`nextRound`'s `review`). N2 is
  `n2-inventory.json`; N5, N4, N3 and N1 are `levels/<version>/n*.json`, built
  by `tools/build-level-inventories.mjs` from `words-data.js` and
  `grammar-data.js` (never by hand), fetched by `jlpt-levels.js` and kept by
  the worker in `jp-echo-levels`, never precached. `gamePool({level})` gives
  another level's word cards only, ids carrying the level (`r:N3:就任`), no
  recall target, and `practice: true` until the level is in `REVIEWED_LEVELS`
  (n2-game-review.js): add a level there only after its pool is audited. N2
  ids never change. Only N2 has a boss (`hasBoss`).
- **Questions build the record; only the boss moves the rank (owner, 26 Nov,
  v289).** Every answer keeps the item record (`tried`, `missed`, with `lv`,
  `seen`, `wins`; `itemRecord`). An unreviewed level's card (`record: true`)
  moves the record and comes back after a miss, but pays no points and never
  counts toward the day, the boss or the hidden level; connectives stay
  exposure only. `applyBoss` gives each finished boss one verdict
  (`bossVerdict`, `RANK_RULES`): pass total + 10 with every section at its
  minimum moves the rank up; 150 or more also opens the next boss at once
  (`bossReady`); the second fail in a row moves it down. A ladder, not Elo. A
  rank moves only to a level that has a boss; otherwise the verdict is kept
  (`waits`) and the rank stays. Runs from before the rules (no `rank` on them)
  are never judged. Where a rank has no boss, Home's run card shows
  `levelCoverage` (words known, at item level 3 or more). When 95% of the
  rank's words have been met, the level above joins the review places
  (`aheadLevel`, `isCovered`). The Settings segment still sets the rank by hand.
- **Quick round learns kanji, not word lists (owner, 26 Nov, v290).** The
  unit is the kanji with its reading; a word is the example that carries it.
  `kanji-split.js` (build-time only) splits a word's reading over its kanji
  with KANJIDIC, through voicing, p-sounds and small っ; the base readings
  are an inventory row's fourth field, N2's are `n2-kanji-parts.json`
  (precached), and `levels/manifest.json` `kanji` names the kanji each level
  brings (436, 332, 638, 247, 263). All of it comes from
  `tools/build-level-inventories.mjs`. Word cards carry `kanji` (就しゅう);
  `kj` in the game state keeps met / right / missed / transfer per
  kanji-and-reading (`kanjiAfter`), synced by `mergeGame`. A kanji is known
  after one transfer (read right in a word never shown, the kanji met before)
  or three right readings (`KANJI_KNOWN`). Levels of word cards are picked
  kanji first (`kanjiPick`: a missed reading again, new kanji in the level's
  order, then proving them in unseen words, with words from other levels as
  examples); N2 rounds are picked by card as before. Home counts kanji
  (`kanjiCoverage`). Outside N2 every kanji word has a reading card: where a
  reading has no trap of its own, readings of words sharing a kanji are the
  wrong choices. N2's reading cards are not widened.
- **Every rank has a boss (owner, 27 Nov, v291).** The exam screen sits a
  paper of any level: `?book=n3-set-4` opens `sets/<level>/` through
  `createSets()` / `levelRows` (jlpt-sets.js), saved as `<set>@<edition>` with
  `level` on the paper. `LEVEL_EXAM` (n2-study.js) holds each level's
  sections, minimums, pass mark and clocks; `estimate` follows the paper's
  level (N4 and N5: two sections, 120 and 60). The written part is one clock
  on this screen; on the real N3, N4 and N5 papers vocabulary has its own.
  A level paper is never N2 evidence (`scored`, n2-progress.js). In the game
  `BOSS_LEVELS` is every rank, so `applyBoss` moves the rank freely; the boss
  of a rank is one of its own papers (`bossIds`, `bossSet` with the level's
  held-out sets), kept on the device by `keep(level)` when the rank is
  loaded. A rank whose papers are not there shows
  kanji coverage and has no boss. Unreviewed level cards still pay no points,
  but their answers count toward the day and the 1,000 that open the boss.
- **A recovery round is made of what the player has won (v294).** In a
  recovery round `pickRound` runs `calm`: won cards are taken even if seen
  minutes ago (the four-hour rest used to leave the round to new cards:
  owner's report, 27 Nov), then the familiar, then the new; at most one new
  card and two misses. It comes first at a kanji-first rank too. `nextRound`
  only reports `warmUp` (the 復 ribbon) when half the round is familiar.
- **Grammar from its parts follows board 13 (v301).** N2 grammar is also
  learned from its blocks (`n2-grammar-blocks.json`, precached; design in
  `docs/GRAMMAR-BLOCKS.md`): cards `b:` Grammar piece, `gb:` Grammar parts,
  `gi:` New grammar, practice until `REVIEWED_GRAMMAR_BLOCKS`. On a build
  card the parts are a ruled list (`partRows`: piece in the Mincho, gloss in
  sans, repeats as ×2, no row without a gloss) and the underline is cut per
  part (`cutUnderline`); after the answer the `literal` reading takes the
  line's slot ("piece by piece"); the review of a miss shows the list; an
  infer card that proves a piece shows the 証 strip and holds `PROVED_MS`;
  Home has one "Known · Grammar pieces" strip under the run card, hidden
  until a piece is proved. N5 and N4 particles and endings are taken as
  known (`BASIC_BLOCK`). A hint says what the form shown does, negation
  included: a part carries its own `gloss` where the block's would mislead,
  and a hint may share words with the answer (content review, 27 Nov:
  `tools/grammar-blocks/reviews/`, with a ledger of every finding). Reviewed
  grammar answers are `GLOSS_FIX["g:…"]`; `GRAMMAR_CONFUSABLE` keeps
  look-alike patterns apart on scored and practice cards alike.
- **A boss's misses: what transfers goes into the rounds, the questions into
  a review (owner, 27 Nov, v303).** Asking a boss question again only teaches
  its answer, so no card does. `bossCards` (n2-game.js) takes, from the wrong
  and unsure answers of the latest N2 boss, the card of the word or pattern a
  vocabulary or grammar question tested, and the N2 words and whole patterns
  of a reading or listening passage (its deciding lines' first, `BOSS_WORDS`
  a passage, known ones left out). `bossQueue` gives them `BOSS_PLACES`
  places a round until each is answered right (`bossDone`, synced by
  `mergeGame`); a recovery round has none; nothing says where they come from,
  and the next boss is always a fresh paper. A finished run on Home opens the
  boss review (`bossReview`, `startPaperReview`): every wrong or unsure
  answer on the round's own review screen, read and never answered,
  `BOSS_REVIEW` seconds a card (5, or 8 for reading and listening) with the
  hold button, a "Full paper" link and its own back button to Home
  (`#game-review-back`: the review hides the head); the run row says
  "Boss review" (v304). A vocabulary or grammar card there reads like a
  round's review card: the word, its reading and its meaning large (from the
  pool card of the question's `target`), the paper's sentence in the example
  card, then the why; a question with no pool card keeps the question-and-
  answer layout. It is not an exercise: it writes no
  state and counts toward nothing. A reading or listening card shows the
  question's deciding lines (`n2-sets/keys.json`, precached), built by
  `tools/n2-build-keys.mjs` from `tools/boss-keys/<set>.json`: word for word
  from the paper, kept only where a blind solver picked the key from the
  lines alone (`solved`). Sets 2 and 3 so far; without lines the card shows
  the question, the answer and the why.
- **Rest is the night of the boss (owner, 27 Nov, v304).** `resting`
  (n2-game.js) holds from the boss's finish until `REST_ENDS` (5 am), and
  ends at once when the Night Radio is started from Home (`endRest`,
  `restOver` in the game state). Never the whole calendar day.
- **Prefixes and suffixes are word parts with a card (owner, 27 Nov, v305).**
  The N2 list's 167 entries written with ～ (前～, ～気味) were never asked:
  they are not words. `affixCards` (n2-game.js) gives each one written once
  in its deck sentence a card `a:<text>`, kind `affix`, label "Word part":
  the sentence with the part underlined, its meaning to pick among other
  parts' meanings, the same side (prefix or suffix) first. `REVIEWED_AFFIXES`
  (n2-game-review.js) is false: the glosses are the list's and the sentences
  the deck's, not reviewed as affix content. A missed 問題3 question brings its
  part into the rounds, and the boss review shows it large. Only N2's list
  holds parts; the fetched levels have none.
- **Every card in a round pays and costs (owner, 27 Nov, v305: `SCORE_ALL`,
  n2-game-review.js).** "Plus when success, minus when fail": no card of a
  round is practice any more: connectives, the other levels' words, grammar
  pieces and word parts are scored like the rest. This overrides every
  earlier line here that says a kind is "practice", "not scored" or "pays no
  points" until reviewed. The `REVIEWED_*` flags stay as the record of what a
  reviewer has read, and decide again only if `SCORE_ALL` is set to false; the
  unpaid path (`practice`, `record`) is kept for that. A practice card never
  writes recall evidence (`recallsMiss`).
- **A flagged card rests (v306).** `flagCard` (n2-game.js) takes the card out
  of the misses and keeps it out of every round for `FLAG_REST_MS` (a week;
  `flags` in the game state, synced by `mergeGame`): flagged while waiting as
  a miss, it used to come back every round. Flags do reach the gist
  (`node tools/reports.mjs`) once the device has synced.
- **Scored content no reviewer has read** is gathered for a reviewer by
  `tools/scored-review/make-review.mjs` (word parts, connectives, the open
  grammar findings, the deciding lines, a sample of each other level);
  `docs/SCORED-CONTENT-REVIEW-HANDOFF.md` is the brief.
- **A card's rest doubles with its level (v307).** `restFor` (n2-game.js):
  4 h at level 0, then 8, 16, 32, 64 h, three days at 極. A flat four hours
  made a small kind loop (eleven connective excerpts with one paper sat)
  until the answer was known by the look of the card. Every boss review card
  is spoken once (`say`): the word, the pattern, a listening line, or else
  the answer.
- **A connective is asked on its own (owner, 27 Nov, v307).** `linkCards`
  (n2-game.js): one word large, its meaning to pick in three seconds, kind
  `link`, id `k:<word>`, from the table in n2-connectives.js; no wrong choice
  is the meaning of a connective whose job overlaps (`OVERLAP`); the job
  shows in a line after the answer. The passage excerpts (`c:` cards,
  問題9-style) are **out of the rounds**: fair meant long, and long was not
  fun; one sentence was unfair. `gamePool({excerpts: true})` still builds
  them for the audit and the reviewer. This replaces every earlier line here
  about connective cards in a round. Next: short clause pairs
  (docs/QUICK-ROUND-BACKLOG.md).
- **The scored content had a second read on 27 Nov (v308), by Sonnet agents,
  not by an outside reviewer.** 210 findings in
  `tools/scored-review/reviews/2026-11-27-sonnet.json`, each with its line in
  `…-sonnet-applied.json`. Applied: word-part meanings (`AFFIX_GLOSS`), parts
  never offered against each other (`AFFIX_CONFUSABLE`), 18 deck sentences,
  the connective fixes (`LINK_NOT_WRONG`, `LINK_SHOWN`, もっとも is an
  exception), 従う's gloss and つつ(も)'s も, seven deciding lines. Not
  applied: the other levels' 41 findings and the missing word parts (backlog).
  The `REVIEWED_*` flags stay false: the same model family drafted part of
  this content.
- **An outside reviewer read the scored content on 27 Nov (v308).** 113
  findings in `tools/scored-review/reviews/2026-11-27-outside.json`, each
  with its line in `…-outside-applied.json`. All "wrong" and "unfair" ones in
  word parts, connectives and grammar are applied (`AFFIX_SHOWN`,
  `AFFIX_READING`, `LINK_WHY` added to n2-game-review.js; かねない is learned
  whole; 通して is not a form of 通じる). Left: two findings that change a
  paper's own question (set 2 #71, set 3 #72: a new `SETS_EDITION`), and the
  other levels (the reviewer's verdict: hold scoring for N5, N3 and N1).
  The `REVIEWED_*` flags are still false: the fixes themselves have not been
  read back by a reviewer.
- **28 word parts were added to the N2 list on 27 Nov (v309).** The last 28
  words of `n2-inventory.json` (不～ … 真～, indexes 1748–1775) are prefixes
  and suffixes the JLPT list lacked, named by two reviews, each with a deck
  sentence (`n2-word-<i>`) written for Echo. They are N2 recall items like
  any other and have word-part cards. New entries are appended, never
  inserted: the deck ids are indexes. Unreviewed.
- **A paper's 【word】 mark is an underline, never shown raw (v310).** An
  exam card in a round showed 人の自転車を【勝手に】使って… with its
  brackets, which reads as a furigana reading left in the text (owner's
  flags, 27 Nov). `ask()` underlines it, as the boss review (`paperText`)
  and the exam screen (`marked`) do. Exam cards stay in rounds;
  `nextRound({exams: false})` can leave them out. 当てはめる is read
  あてはめる (は, not the particle): the voice is right.
- **The mix follows the last boss (owner, 27 Nov, v311).** `skillWeights`
  (n2-game.js) sets each section's miss rate on the latest N2 boss against
  the mean of the four, clamped to `SKILL_WEIGHT` (0.5 to 2);
  `kindWeights` maps it onto card kinds (`KIND_SKILL`), and `byKindInTurn`
  gives a kind that many turns each time round. No boss yet, or a perfect
  one: every kind takes one turn, as before. It is for every learner: no
  number is the owner's.
- **Grammar and word parts are also asked the exam's way (v311).**
  `gapCards` (`f:<key>`, kind `gap`) and `partGapCards` (`p:<part>`, kind
  `partgap`): the deck sentence with the pattern or part replaced by a gap,
  the form to pick among forms other sentences write, the sentence's English
  under it (`.qr-en`): a rule cannot know that no other form fits, but only
  one gives that meaning. Never a near-twin (`GRAMMAR_CONFUSABLE`,
  `AFFIX_CONFUSABLE`, by written form). Same target as the meaning card, so
  one of the two in a round. Unreviewed, scored.
- **All nineteen papers have their deciding lines (v312).** Sets 4–20 were
  written by an outside AI from `docs/N2-PAPERS-LINES-HANDOFF.md`
  (`tools/boss-keys/returned/` keeps what came back, findings included),
  checked by `tools/boss-keys/check-return.mjs`, then solved blind by Sonnet
  readers: 812 of 874 kept, 62 left out where the reader was right but not
  from the lines alone (`unsolved` says why), 27 skipped by the writer.
  `n2-sets/keys.json` holds 914 lines in all. This replaces "Sets 2 and 3 so
  far" above. `tools/boss-keys/make-handoff.mjs` makes the input files for
  any paper without lines.
- **A round's review speaks every card and shows an exam card like the boss
  review (v313).** `paperCardOf` (n2-mock.js) builds one question of a paper
  as a review card for both: the word or pattern, its reading and meaning
  large, the paper's sentence with the answer in place, the why; never
  "Answer: x" under the same x (owner's flag on e:n2-set-2#31). The paper's
  sentences have no English of their own. `voiced` gives the voice the
  pattern (gap cards too), the word, a part without its ～, or the
  connective: gap, connective and word-part cards were silent.
- **A word is met in its sentence, and a built connective shows its pieces
  (owner, 27 Nov, v314).** An N2 meaning card shows the deck sentence with
  the word underlined, in the form the sentence writes it (`heardGap`), four
  seconds; this replaces "word kinds show the big word" for that kind where a
  sentence exists. `LINK_PARTS` (n2-game-review.js) lists the connectives
  made of plain pieces (それ + な + のに): their card shows the pieces as a
  build card does, says them together after the answer, and repeats them in
  the review; five seconds. The pieces were written by the maintainer agent
  and are unreviewed.
- **Words and patterns asked whole carry their pieces where they have them
  (v315).** `WORD_PIECES` (n2-game-review.js): やむ + を + えない, 以 + 来,
  それ + とも. `gamePool` puts them on the item's grammar, gap, block,
  meaning, definition and listen cards as `q.pieces`: said together after
  the answer and listed in the review of a miss, never on the card. Nine
  more connectives joined `LINK_PARTS`. The pieces joined must be the word.
  All written by the maintainer agent, unreviewed;
  `docs/PIECES-AUDIT-HANDOFF.md` and `tools/scored-review/make-pieces.mjs`
  hand the search for more to an auditor.
- **Authored cards (owner's backlog run, 27 Nov, v316).** Three kinds whose
  content is written for them, each in a precached file that holds only what
  passed a blind test: `n2-ordering.json` (kind `order`, 問題8: four tiles,
  the one on ★, always the third slot; kept where a second reader rebuilt
  the same order and found no other), `n2-pairs.json` (kind `pair`: two short
  clauses and a gap; kept where a reader with all 35 connectives found none
  of another job that fits; wrong choices by `OVERLAP`), `n2-paraphrase.json`
  (kind `para`: the sentence that says the same). `extraCards` (n2-game.js)
  builds them from `gamePool({extras})`; no English on the card. Writers'
  drafts and the checker are in `tools/content/`. A blind test must draw the
  position of the right answer at random: one run with a predictable
  position was answered by pattern and thrown away.
- **Word pieces from the audit (v316).** `n2-word-pieces.json`: 614
  dissections of N2 words (引き + 出す, 以 + 後) from an outside audit, each
  kept after a blind solve; `gamePool({extras: {pieces}})` puts them on the
  word's cards as `q.pieces`, with `WORD_PIECES` taking precedence. The
  audit's 79 fixes are applied (`tools/scored-review/reviews/2026-11-27-pieces-audit*.json`):
  ten of the maintainer's splits were retired as one piece.
- **The papers' sentences have English (v316).** `n2-sets/en.json`: 798
  translations of the vocabulary and grammar questions (answer in place),
  shown under the sentence in a paper question's review. Unreviewed.
- **A paper revised on its own has its own edition.** `SET_EDITIONS`
  (n2-forms.js) and `editionOf`: sets 4, 5, 8, 9, 10, 14 and 20 are r4 after
  eight questions with a second natural answer were fixed; the others keep
  `SETS_EDITION`, so their sittings stay attached to their review lines.
  This replaces "Revise a set → bump `SETS_EDITION`" above.
- **The backlog run of 27 Nov, second part (v318).** Home shows the last
  boss by section (`#game-home-sections`); the round's end offers one tap to
  say why a card was flagged (`flagWhy`, the reason added to the report
  already filed, never asked during play). `LIST_LABEL` gives the 17 list
  entries with a note in their label a clean label and cards (recall target
  unchanged). N2 rounds give `KANJI_PLACES` (2) places to `kanjiPick` over
  the same pool, in `kanjiOrderOf` order. Grammar gap cards take the wrong
  choices written for their sentence (`n2-gap-wrong.json`, 195 after a blind
  test). A reading sprint from Home (`sprintCards`, `SPRINT`: three 問題10
  passages of papers not sat, never `HELD_OUT`, 90 s each, through the
  round's screens). The other levels follow both reviews: `LEVEL_GLOSS`,
  `LEVEL_READING`, `LEVEL_DROP`, `NOT_WRONG`, more `ACCEPTED_READINGS`.
- **The rest of the backlog (owner, 27 Nov: "do it all now", v319).** A boss
  wears the game's look: when the exam is a boss, `body[data-from=game]` and
  `data-boss=true` skin the intro, questions, break and results (the
  `body[data-boss=true]` block in styles.css, after the Day Radio skin); every
  way out leads to Quick round. Built without boards. A new player (no rank,
  no answer) starts at `START_RANK` N5; a state that has answered without a
  rank stays N2. Every word of the N5, N4, N3 and N1 lists was read by nine
  Opus reviewers: `level-review.json` (precached) holds 633 meanings, 124
  sets of accepted readings and 159 drops, applied by `gamePool({review})`.
  `REVIEWED_LEVELS` stays `["N2"]` until 6 Dec: adding a level there mixes
  its cards into N2 rounds. N1 papers are with the mock-exams session.
- **No rank setting (owner, 27 Nov, v320).** The rank segment is gone from
  Settings: a new player starts at N5 and only the boss moves the rank. A
  rank's kanji order keeps only kanji some card can ask (`askableKanji`), so
  a level can be fully known after the word-list review dropped rare
  spellings. Handoffs: `docs/design/game/UNBOARDED-HANDOFF.md` (everything
  built without boards) and `docs/NATIVE-REVIEW-HANDOFF.md` with
  `tools/scored-review/make-native.mjs` (everything an AI wrote).
- **No long cards in a round (owner, 28 Nov, v321).** "Long text blocks in
  the fast rounds slow down and only invite me to memorize": `LONG_KINDS`
  (n2-game.js, Same meaning `para`) never enters a round, a missed one
  included; `gamePool` still builds them for the audit and the native reader
  (`nextRound({long: true})` lets them in). The reading sprint stays, opt-in
  from Home.
- **The papers' last open findings were fixed on 28 Nov (v322).** Set 2 #71
  (she does not work in the city) and #96, set 3 #72 (frozen goods do not
  count toward free delivery), set 7 #43 and set 9 #46 (rebuilt to one
  natural order), set 15 #64: those papers are r5 in `SET_EDITIONS`. A full
  review of every paper is handed to a reviewer AI:
  `docs/PAPERS-REVIEW-HANDOFF.md`, inputs from
  `tools/paper-review/make-inputs.mjs` (not committed).
- **An outside review of N2 sets 2–9 (28 Nov, v323).** 840 questions: no
  wrong key, 46 unfair, 46 weak. 18 unfair applied (a rival answer was
  natural, or the stem left a condition open), 28 rejected with a reason,
  each in `tools/paper-review/reviews/2026-11-28/decisions.json`; the 18
  were solved blind (choices shuffled) with no second answer. Sets 3, 5, 6,
  7, 8 have new editions. Its 46 weak findings (v324): 38 applied (explanations,
  English of deciding lines, two notice dates, four sets of lines), 8 rejected;
  every changed question and line solved blind. Editions: sets 2, 3, 4, 7, 8, 9.
- **The voice says the key word (owner, 28 Nov, v324).** In a round's review a
  clause pair or a sentence order says its answer, not its sentence; a paper
  question with no word card says the word it tests or a short answer
  (`KEY_WORD_MAX`, n2-mock.js), never a sentence-long choice; a listening
  question keeps its deciding line. Every utterance goes through
  `spokenText` (speech.js): Japanese gets its readings, any other language
  loses the ～ an English voice reads aloud (`plainSpoken`).
- **The picker is for learning (owner, 28 Nov, v325: "I want the algorithm to
  help me learn").** A word with a reading card is read before it is asked
  any other way (`readFirst`, n2-game.js); a new kanji comes in with its
  reading (kanjiPick, no kind rotation). The rest is the word's: a word shown
  by any card rests as long as the card's level says (`wordSeen`), so 小学生
  no longer returns round after round as its four kinds. A kanji whose words
  all rest waits; kanjiPick never falls back to a card seen within its rest
  (訴訟 came five times in a session). Comebacks still return a miss next
  round. Replay of the owner's state: distinct words in 40 rounds 282 → 316
  at N2, 240 → 344 at N1.
- **A kanji is met first as itself (owner, 28 Nov, v326: "to help pattern
  recognition when encountering a new word").** `kanjiCards` (n2-game.js):
  kind `kanji`, id `kj:<kanji>`, the kanji large and its meaning (KANJIDIC's
  first three, from the precached kanji-readings.js; radical names dropped)
  among other kanji's meanings of about the same frequency, none sharing a
  meaning word with it or with each other. 1,803 of the levels' 1,916 kanji
  (the rest are rare non-jōyō with no KANJIDIC English). In kanji-first
  picking (every rank's kanji places, N2's two included) a new kanji's place
  is its kanji card; once met, its reading is proved in words. A missed one
  comes back (`glyphs` / `also`). Its review shows readings, meanings and
  up to three words that carry it, and is silent. No recall record.
- **Kana are learned at N5 (owner, 28 Nov, v327: "so that the user gets to
  learn too").** `kanaCards` (n2-game.js): kind `kana`, id `kn:<kana>`, 208
  cards (hiragana then katakana: the base sounds by row, ゛ and ゜, the 33
  small-kana sounds such as ひょ), the kana large and its Hepburn romaji to
  pick; wrong choices are look-alikes first (`KANA_LOOKALIKE`: さ/ち, シ/ツ,
  ソ/ン), then the nearest sounds in the teaching order, never one written the
  same (じ/ぢ). Only a player at rank N5 gets them (`kana`, n2-mock.js):
  `kanaPick` opens each round with up to six (three once half are learned),
  a kana seen again after `KANA_REST` until `KANA_LEARNED` right answers,
  then new ones in order. Its review says the kana and quotes words that begin
  with it. A missed one comes back.
- **One way to play sound in Quick round (designer, 28 Nov, v328).** The
  Transport component (components.js, COMPONENTS.md; board 14) draws every
  start, play, pause, replay, next, later and stop: the Radio screen's Day and
  Night start bars (signs 昼 夜 on the cards, no ▶/☾), Day Radio's player bar
  (in both looks: it is shared markup), the Night player's stop, the listen
  card's hero disc, the bedtime round end, Home's rest and Evening recall's way
  to the night. Colour rule: seal starts something scored, ink plays or moves
  on, indigo is the answer and never a button fill. From the consistency map:
  one voice line ("Say it out loud" on a card, "Say it with the voice" in the
  review), 24-hour times (`clockAt`, the bedtime field), signs in a 40 px
  hairline square, Settings' 設 in the dock, no Echo voice panel in the skins,
  a disabled control always says why. Board files: docs/design/consistency/.
- **Long cards live in the Sprint (owner, 28 Nov, v329: "it just breaks the
  flow of the round … we can have those in the sprints instead").**
  `LONG_KINDS` (n2-game.js) is Same meaning, sentence order (★), clause pairs
  and the paper's own questions: never in a round, a missed one included.
  The Sprint (Home's 読) is a round of ten: its three passages spread among
  seven long cards (`sprintRound`, at most `SPRINT.perKind` of a kind; a long
  miss comes back first in the next Sprint). This replaces v310's "Exam cards
  stay in rounds" and v321's para-only rule.
- **A recovery round rests what it takes (owner, 28 Nov, v330: "結果 and ピストル
  come back way too often").** v294's recovery round took won cards "even if
  seen minutes ago"; with few won cards of a kind (grammar, connectives) the
  same ones filled every recovery round: 〜の結果 was asked 19 times, a 極 card.
  Now a won card rests `CALM_REST` (an hour) in a recovery round and a 極 card
  keeps its three days; the familiar fallback lists cards actually seen first.
- **Difficulty is speed only (owner, 28 Nov, v331).** `DIFFICULTY` (n2-game.js)
  gives each setting a question-clock factor (`speedSeconds`: Easy ×1.5,
  Normal ×1, Hard ×0.7, never under 2 s), a share of the paper's written
  minutes for the boss (`bossWritten`: full, half, a third; a boss keeps the
  setting it began with, `state.bossDifficulty`) and its points (×0.75, ×1,
  ×1.25). The hidden level (`FLOW_STEP`, about 80% right), the mix and the
  wrong choices are the same for every setting. This replaces "Easy 90% right
  ×0.75, Normal the adaptive 80%, Hard 65% ×1.25" above.
- **The Sprint is the mini-boss (owner, 28 Nov, v332: "I never want it … I
  need to be forced into doing it").** Home has no Sprint button. Every
  `MINI.every` (10) rounds the Sprint is due (`miniDue`, `miniAt` in the game
  state): the round end leads with the seal "鬼 Mini-boss" button and "Next
  round" becomes the link under it. It can be skipped, but stays due and
  leads every round end until played (`miniDone`). It pays ×`MINI.points`
  (1.5) and counts toward the day and the 1,000 before the boss like any
  round. Its first card shows the 鬼 "Mini-boss" ribbon. Not at bedtime.
- **Reading cards are fair (owner's audit, 28 Nov, v333).** They were missed 68%
  of the time: their wrong choices were the answer with a small kana made big
  (しやかいかがく), which tests the eye at three seconds. `nearMisses` keeps the
  exam's traps (voicing, vowel length, small っ added or dropped); `fairMisses`
  adds the sound change left undone (学会: がくかい, from n2-kanji-parts.json)
  and the kanji's other on'yomi (就任: じゅにん, KANJIDIC via kanji-readings.js,
  now `gamePool`'s default `kanjiReadings`). A reading's clock grows with its
  length (`readingSeconds`, 3 to 6 s), and after the answer and in the review
  the reading is taken apart with its rule (`readingRule`: がく + かい → がっかい:
  く → っ before か). N2 reading cards: 909 → 1,103.
- **Today's reading, and a richer mini-boss (owner's audit, 28 Nov, v334).**
  Reading scored 7 of 21 on the boss ("I ran out of time"). Once a day the
  first round end leads with "読 Today's reading" (`readingDue`, `readDay`):
  one mid or long passage (問題11–13) of a paper not sat, all its questions, at
  the exam's pace (`READING.seconds`: 150 / 180 / 180 s, scaled by the
  difficulty), the least recently read passage first (`readingBlock`; 85
  passages), the deciding lines in the review. It leads before the mini-boss.
  The mini-boss now pays ×2 (`MINI.points`), and seven right of ten clears it
  for +1,000 (`miniBonus`: into the total and the day, `miniCleared`), with the
  jackpot's sound and "Mini-boss cleared" on the round end.
- **The boss is 城, the mini-boss 砦 (owner, 28 Nov, v335).** The owner did
  not want 鬼: a run is a march on a castle (城), the mini-boss a fort on the
  way (砦). Every sign that was 鬼 (Home's run and boss cards, the round-end
  strips, Face the boss, the final-stretch ribbon, the boss exam's intro) is
  城; the mini-boss button and ribbon are 砦. Earlier lines here that say 鬼
  mean 城.
- **Each item climbs a ladder (owner, 28 Nov, v336).** `LADDERS` (n2-game.js):
  a word is met in its sentence (meaning), then read (reading), heard
  (listen), told from look-alikes (which word, which kanji); a grammar point
  is met in its sentence, then put in a gap; a word part likewise. `step` in
  the game state (synced like `lv`) is each item's rung: right moves it up,
  a miss back one (`stepAfter`), and the picker asks only an item's current
  rung, skipping kinds it lacks (`ladderGate`). An item answered before the
  ladder starts one rung past the highest kind answered right. A recovery
  round asks at the rung last won. This replaces v325's reading-first rule.
- **A bedtime after midnight (v337).** `atBedtime` treats a bedtime before 05:00
  (02:30) as the stretch from then until 05:00; one after (23:30) runs over
  midnight to 05:00. It used to read "after bedtime or before 5 am", which at
  02:30 made every round end of the day point to sleep (owner's report).
- **The review takes every missed card apart (owner, 28 Nov, v338).** A word
  card with kanji, at every level and kind, carries `compound` (`compoundOf`,
  n2-game.js): each kanji with its reading in the word and its first KANJIDIC
  meanings, and the reading put back together with its sound change (そろ + ばん
  → そろばん). A grammar or gap card carries its glossed blocks from
  n2-grammar-blocks.json as `pieces` (ざる + を + 得ない). Audited pieces
  (WORD_PIECES, n2-word-pieces.json) come first. The review shows whichever
  the card has (`apart`). Coverage: over 97% of word cards with kanji; 170 of
  215 grammar cards (the rest are single blocks such as せめて).
- **The ladder moves, the mini-boss waits (owner, 28 Nov, v339).** A word's
  whole-item rest is now `STEP_REST` (10 minutes); each card keeps its own
  rest by level. The 4-hour word rest, with recovery rounds re-showing the
  won rung hourly, kept 未～'s gap card resting for ever. A right answer that
  climbs shows "Next: its reading" (`nextRung`, `STEP_LABEL`) in the level
  chip. "Next round" past the mini-boss skips it until its next interval
  (`miniDone`) and past Today's reading until tomorrow: this replaces v332's
  "stays due until played". A finished mini-boss counts `MINI.credit` (10)
  more answers toward the boss (`miniPlayed`): 20 in all.
- **The picker after its audit (29 Nov, v340).** A replay of the owner's state
  over 300 rounds and an independent review found and fixed: kanji places now
  take a word at its ladder rung and rest by level (`kanjiPick` uses
  `ladderGate`, `restFor`, `STEP_REST`); a round is never longer than ten
  (kanji and kana places fit the room left; kana not in recovery rounds); the
  mix shares the places left; a Sprint card's miss goes to `sprintBack`, not
  the round's comebacks; a mini-boss or Today's reading never makes the next
  round a recovery round (`special` in the history); a boss miss coming back
  keeps its boss key; a right answer never lowers a step (`stepAfter`); grammar
  pieces take at most `GRAMMAR_BLOCK_PLACES` (1) slot so patterns climb their
  ladder; the grammar fallback rests by level; flags apply to the Sprint,
  kanji cards and kana. Kanji cards only for the rank's level and above;
  connectives and word parts take half a turn (`KIND_SHARE`). The review's
  breakdown says the reading rule once (no line at the bottom). Since v341 a
  kanji breakdown has a "piece by piece" line only for a sound change (学会:
  く → っ before か): a plain join (がく + じゅつ) is what the rows already say.
  Since v342 the review shows no "piece by piece" line on any card (owner):
  the rows are the breakdown. The line after an answer in play stays.
- **The picker's second audit (29 Nov, v343).** A replay of four players (the
  owner at N2, a new N2 player at 40% right, a new N3 player kanji first, a new
  N5 player with kana) and a second review fixed: a mini-boss or reading left
  half-way no longer makes the next round special (`start`/`home` reset it);
  half-turn kinds start with a random credit (`byKindInTurn`) so they are
  reached; kanji-first ranks leave `LADDER_PLACES` (3) to picking by card so
  upper rungs and kana-only words come; comebacks are found in review places
  and kanji examples, one per item, and a recovery round keeps two askable
  ones; a recovery round never re-asks the round just played (`JUST_PLAYED`);
  a beginner's recovery round at N5 keeps kana already met; boss cards are
  never long; passage misses are not kept; a flag clears `sprintBack`;
  grammar-piece cards rest by level. Known limit: with sound off, a word
  passed its listen rung is not asked listen later.
- **Words under way first (owner, 29 Nov, v344: "the ojisan card is still
  stuck").** `pickRound` puts a card never shown of an item already asked in a
  `climb` group that takes the new places before brand-new items, oldest item
  first. A missed recall makes a card weak only until it levels up after the
  miss (`lvAt` later than the record). The picker's handoff for an outside
  audit: `docs/PICKER-AUDIT-HANDOFF.md`, with `tools/picker-audit/replay.mjs`.
- **The picker after an outside audit (29 Nov, v346; picker-audit-findings.md,
  held by `test/picker-audit-3.test.js`).** Practice never shows the next boss:
  Today's reading and the Sprint take `avoid` (the boss's paper) and rank papers
  already exposed first (`practiceRank`); a paper with a seen `sp:`/`rd:` card is
  exposed (`exposedPapers`) and `bossSet` picks an unexposed one first. A recovery
  round comes once (`rememberRound({recovery})`; `inSlump` is false right after
  one), takes nothing from the round just played, opens new items only within
  `WARM_UP.mix.fresh`, looks down the ladder for its rung, may be shorter, and is
  a normal round when the player has won too little for half of one. A listen
  card never answered is owed (`ladderGate`): sound off lets a word climb past
  listen, and listen is asked once the sound is back. Comebacks come from one
  lookup over every source (kanji examples included), one per item. Kana places
  are given before the kanji and ladder places. Flags rest passage questions too
  (a flagged question takes its whole reading block out). When a pool runs dry a
  round may be shorter: never a card whose word was asked within `STEP_REST`
  (grammar pieces included, `itemSeen`), and the Sprint never passes
  `SPRINT.perKind`. Open: a cap on items in progress (owner's call).
- **A begun boss is found from Home (owner, 29 Nov, v347).** Taking a boss
  closes its run, so Home lost a boss left half-way. Home's boss card shows a
  begun boss (`liveBoss`: `a.boss`, not finished) with "Resume the boss" and
  "Skip it, start a new run". Skip archives the sitting in history with
  `phase: "skipped"` (`unfinished` in n2-mock.js treats it as closed), marks its
  run (`skipBoss`), and `scored` (n2-progress.js) leaves it out of evidence.
- **Words under way come back on time (29 Nov, v348; `test/picker-spacing.test.js`).**
  Replayed on the owner's state, 280 of 603 words met in 300 rounds were never
  shown again: the two N2 kanji places brought in two new words a round, more
  than the rounds could carry up their ladders. Now an item under way is due on
  expanding intervals by its step (`CLIMB_DUE`: 10 min, 1 h, 8 h, 1 day, 3 days),
  the just-due first (an item long overdue still comes, after them), and one not
  yet due waits behind new items (`later`). Kanji places bring a new word only
  while fewer than `CLIMB_BACKLOG` (10) words are due (`climbDue`). Replay: never
  shown again 280 → 46 (grammar pieces), ladders finished 207 → 286, new words
  about 100 → 20–40 per 50 rounds while the backlog clears.
  Since v349 kanji-first ranks hold their kanji places the same way (example
  words already met climb with the rank's own; an N3 player's never-again
  words 245 → 12), and a grammar piece met and not yet known is rehearsed
  before a new one is opened (`grammarPick`; the owner's never-again 46 → 13,
  seven of them infer cards, which are one-time proofs by design).
- **A kanji card every round (owner, 29 Nov, v350: "I still didn't see any
  single kanji cards").** On the owner's state no kanji card ever came: nine
  missed kanji took both N2 kanji places, kanji cards existed only for N2 and
  N1 kanji while the next new ones were N3's, and since v348 the places waited
  for the backlog. Now `glyphPick` gives `GLYPH_PLACES` (1) a round to a kanji
  card not yet shown (new kanji first, in the rank's order) whatever the backlog,
  outside recovery rounds; missed kanji take at most half the kanji places
  (`kanjiPick`); kanji cards start one level under the rank. Every card kind
  reaching the owner is now checked on the owner's state, not only on made-up
  players.
- **The mini-boss has conversations to hear (owner, 29 Nov, v351: "make it a
  mini-boss then, add those in there").** Listening in rounds was one word at a
  time. `dialogCards` (n2-game.js): kind `dialog`, id `hr:<set>#<i>`, the
  conversations and talks of papers not sat (`DIALOG.mondai` 1, 2, 3, 5; 問題4's
  replies are heard as choices, which a card cannot show), only questions with
  deciding lines, never the next boss's paper (`avoid`) nor `HELD_OUT`. The card
  shows the question large and the four choices; the script plays once through
  `playScript` (a voice per speaker), then the clock runs `DIALOG.seconds`; the
  review shows and says the deciding lines. A Sprint is three passages, `SPRINT.listen`
  (2) conversations and five long cards, alternating; only where the device can
  speak (`hears()`). `dialog` is a long kind: never in a round, a miss not kept,
  a heard paper exposed (`exposedPapers`). Every way out of the game stops the
  script (`stopScript`), not only the current line.
- **The owner's screenshots of 30 Nov (v352, `test/owner-screens-30nov.test.js`).**
  A parts list has no rule under its last row. A word's reading is never joined
  into a longer compound in its deck sentence (学級【がっきゅう】閉鎖【へいさ】:
  44 sentences split; 丼 in 天丼 is read どん, left). A passage's question
  comes first, held at the top of the scrolling passage, and each passage starts
  from its top. A conversation's voice asks the question first, whatever the
  問題 (`dialogLines`). The review of a passage, a conversation or a Same
  meaning card shows what was asked above the answer. Long cards' clocks follow
  what there is to read (`readSeconds`: `READ_RATE` 7 characters a second, at
  most `READ_MAX` 30); a build card gets a second more per part past two (≤ 10).
- **Signposts (owner, 1 Dec, v353: "show me how to navigate the text with the
  connectors so that I can glide through").** `signposts` (n2-connectives.js)
  reads a passage by its sentences: one that opens with a connective and a comma
  gets its job; one that ends as a view (べきだ, ではないか, のである…) is the
  point, one that asks (てください, お願いします) is the ask; the lines after a
  turn or concession and the last line are read in full too (`key`). On the
  nineteen papers the key lines are 30% of a passage and hold 57% of the
  deciding lines (`test/signposts.test.js`). A passage card in play marks its
  connectives (`signNodes`); its review shows the map (`signMap`, `#game-review-map`):
  one row a sentence, its job in a word, key lines in ink, the rest muted on one
  line, the answer's line ruled in indigo. Built without a board.
- **Pieces after a miss, never on the card (owner, 1 Dec, v354: "I don't
  want to see the grammar explanation in the question").** A build card and a
  built connective no longer show their glossed parts while asked
  (`#game-grammar-parts` stays hidden); the "piece by piece" line after an
  answer comes only after a miss (`teach`), and the review of a miss keeps
  the parts list. お～願う underlines お and 願います, never the verb in its
  slot (`GRAMMAR_SPANS`); および has pieces (及ぶ's stem, not 呼び).
  A passage is plain while asked: no connective marks (owner, 1 Dec: "don't
  show it to me directly in the question"); this replaces v353's marks in
  play. The review of a miss coaches (`signCoach`, in `#game-review-maphint`):
  the signpost that led to the answer line (after なお, the turn, the point,
  the ask, the last line), else the question's word the line repeats; the
  map stays. The marked word is `.qr-signword` (`.qr-sign` is the 40 px sign
  square).
- **The ★ trick, and the review's buttons stay on screen (owner, 1 Dec, v355).**
  A missed sentence-order card's why is `orderTrick` (n2-game.js): ★ is always
  the third of four, so work back from the end with the card's own tiles (the
  fourth joins the tail, the third joins the fourth; the first two never need
  deciding). In the review, flag, Hold and Next stick to the bottom
  (`#game-review>.qr-acts`, sticky), so a long card needs no scrolling to go on.
- **The exam coach (owner, 1 Dec, v356: "add those advices and coaching help
  on miss cards").** `exam-coach.js` (precached, no DOM): one habit per 問題 of
  the real N2 (`COACH`, keyed V1–6, G7–9, R10–14, L1–5; `sectionOf` reads a
  card's kind, or its `mondai` with `heard` for listening), and the trap the
  pick fell into where it shows (`coachFor`: a reading pick that copies the
  passage, a 問題1 plan changed after やっぱり/それより/やめ, a 問題4 reply that
  echoes a heard word). Shown only in the review of a miss
  (`#game-review-coach`, `.qr-coach`), never on a card; a ★ card keeps its
  trick as its why. Pacing: vocabulary and grammar in a quarter of the written
  clock (`PACE`, 25 of 105 min), 40 s a question at most: on a sitting's intro
  (`#intro-pace`), after a sitting that ran out (`state.ranOut`) or left blanks
  (`paceAdvice` on the results), after a mini-boss or Today's reading with a
  timeout (`roundPace`, `#game-done-pace`), and as a nudge on a vocabulary or
  問題7 question left 40 s (`#exam-nudge`). The exam-day sheet (`EXAM_DAY`) is
  Home's 試 Exam day, a pushed panel like Settings.
- **The mini-boss never repeats a passage while an unseen one is left (owner,
  1 Dec, v357: "the texts are always the same … I just click the right
  answer").** `sprintCards` and `dialogCards` (n2-game.js) sort by when a card
  was last seen first (never seen: first), across papers; `practiceRank` only
  breaks ties. The paper used to come first, so one exposed paper's five 問題10
  passages came back until that paper was sat.
- **Quick round starts fast (owner, 3 Dec, v358: "booting is getting slower
  and slower").** At a phone's speed (6× CPU throttle, the owner's synced
  state) Home took 2.2 s, now 0.86 s; Play 0.56 s, now 0.30 s. `gloss` and
  `senseWords` are memoized (`memo`, n2-game.js: never mutate what they
  return); `kanjiCards` reads only the kanji asked for and indexes the quoted
  words once; `sound()` reads `peekGame()`, the state parsed once per stored
  version (n2-mock.js; read-only, `readGame()` gives a copy to change). The
  gist sync at start costs about 0.1 s and was not the cause. Held by
  `test/boot-speed.test.js`.
  Home shows first (owner, 3 Dec): `game()` opens Home before loading
  anything, Play `aria-busy` with a spinner (`.qr-play[aria-busy=true]`); a
  tap says "Setting up the cards…" in its subtitle; `start` takes Play over
  when the pool is ready. The N2 pool is kept on the device between launches
  (`pool-cache.js`, IndexedDB `jp-echo-pool`, one record): keyed by the
  version the worker in control serves (`servingVersion`, reports.js), the
  papers sat and the grammar switch; kept right after the build, before play
  changes a card; never learning data (never synced, exported or backed up).
  At a phone's speed Home with the spinner is up in 0.15 s, the cards ready
  in 1.2 s on a new version and 0.5 s after.
- **An update installs a few files at a time (owner, 3 Dec, v359: "v358 isn't
  installing … no connection").** The worker's install fetched all 239 files
  (12.7 MB) at once; on a phone one dropped request failed the whole version.
  Now `INSTALL_AT_ONCE` (6) at a time, a dropped request or a 5xx tried up to
  `INSTALL_TRIES` (4) times, a 4xx failing at once; still whole or nothing.
  Quick round's update line checks sw.js first ("no connection" only when that
  fails) and says "… didn't finish downloading: tap to try again" when the
  install fails after it.
- **The question pass of 3 Dec (v360, `test/question-pass.test.js`).** From the
  72 open flags and a scan of every card: a reading's wrong choices keep the
  word's kana (`fairMisses` takes `text`: 当てはめる gives とうてはめる, never とう;
  on'yomi over three kana such as リットル are not readings); no choice is a bare
  symbol (the list's ×); a gap's needle cut inside a word is taken on to the end
  of its kana (`wholeNeedle`: ずに済 → ずに済んだ), and authored gap choices take
  the same ending; 崩す/崩れる and 当てはめる/当てはまる have glosses that say which
  does what (`GLOSS_FIX`). The 19 papers had no malformed question.
- **Today's checks shows its sentence as Recall does (owner's notes of 25 Nov,
  v361).** `checkSegments` (n2-delayed.js): furigana and the item underlined;
  before the answer a reading check keeps the underlined word bare. A grammar
  check's answer is followed by `grammarMore`: the pattern piece by piece from
  n2-grammar-blocks.json (`#check-more`, the ruled `.grammar-list` lines, never
  GrammarList's buttons), its literal reading, and another example sentence
  with English. Recall's head already has its back arrow.
- **Your words (owner, 4 Dec, v362, `test/your-words.test.js`): "tap any word and
  have a little ? appear next to it, to add it to the list of words to study".**
  A tap on Japanese text in `#game-card` or `#game-review` finds the dictionary
  word under the finger (`wordSpans`, words.js, loaded on the first tap; an
  all-kana surface prefers an exact entry, これ is not 凝る) and draws a mark and a
  ? over it (`#game-wordtap`, `#game-wordask`): the text itself is never changed,
  and no meaning is shown, so a live question is not given away. The ? adds it to
  `study` in the game state (`addStudy`, keyed word/reading, with the sentence;
  `removeStudy` leaves a dated tombstone; `mergeGame` keeps the later change).
  `mineCards` gives each word one card a round, oldest first: a word the pool
  knows by its own cards up its ladder, any other by a meaning card in its
  sentence and a reading card (`mw:`/`mr:`, no target, so no recall record).
  They take the first `MINE_PLACES` (3) places, ahead of the boss's misses, until
  answered right `MINE_DONE` (3) times; they stay listed as known. Settings →
  the Learning queue screen (Home → Menu) lists them with a remove button; the ? confirms "✓ Added to your learning queue". Built without a board.
- **Home has one Menu (owner, 4 Dec, v363).** `#game-menu-open` (覧 Menu) beside
  Play opens a ruled list under it, `#game-menu`: 設 Settings, 音 Radio, 試 Exam
  day, 習 Learning queue (with the count still to learn). A tap elsewhere or any
  screen change closes it. The Learning queue is its own screen (`#game-queue`,
  mode `queue`), no longer in Settings. This replaces "Home is Play, Radio,
  Settings" above. Built without a board.
- **★ is on any blank (owner, 5 Dec, v364: the advice that ★ is never on the first
  or second blank "is wrong").** On the real 問題8, and in our 19 papers (third 78,
  first 10, second 5, fourth 2), ★ can fall on any blank. Each ★ card keeps one
  position spread evenly by its id (`orderStar`, `q.star`), the trick after it
  fixes both ends, builds the line and counts to ★ (`orderTrick`), and the coach's
  G8 tip and the exam-day sheet say the same. This replaces v316's "always the
  third slot" and `ORDER_STAR`.
  The exam-day sheet (Home → Menu → Exam day, `EXAM_DAY`) holds the full advice
  of 5 Dec: the rules for the paper, then one tip per 問題 (vocabulary 1–6,
  grammar 7–9, reading 10–14, listening 1–5), its label in bold.
- **The grammar deck (owner, 5 Dec, v365: "it only speedruns through all the
  grammar").** Menu → 文 Grammar deck (`#game-deck`, mode `deck`): every N2
  pattern of `n2-inventory.json` in its order (`grammarDeck`, n2-game.js), one
  card each: the pattern, its meaning (`GLOSS_FIX` first), its deck sentence
  with furigana and English, its parts from n2-grammar-blocks.json where every
  part has a gloss, and the look-alikes of `GRAMMAR_CONFUSABLE`. Previous / Next
  (← →), Hear it; the place is kept in localStorage `echo-n2-grammar-deck`. It is
  reading only: it writes no game state and no recall evidence. Built without a board.
- **The kanji deck (owner, 5 Dec, v366: "the same as the ones shown in the
  training").** Menu → 字 Kanji deck, the grammar deck's panel (`deckPanel`,
  one panel, a deck per kind, its place in `echo-n2-kanji-deck`): the
  rounds' kanji cards (`kanjiCards` → `kanjiDeck`, n2-game.js) in N2's order
  (`kanjiOrderOf`), then the N2 level's other kanji; each with its meanings,
  readings and the words that carry it in furigana. Hear it says the first word.
- **The decks, most likely met first (owner, 6 Dec, v367).** The kanji deck is
  ordered by KANJIDIC's newspaper frequency (`byKanjiFrequency`; no rank: last).
  The grammar deck by the newspaper too where it can (`grammarFrequency`):
  `n2-grammar-frequency.json` holds, for the 80 patterns that are one long unit
  of NINJAL's BCCWJ (に過ぎない, 恐らく, を通じて), the newspaper subcorpus's
  frequency per million words, built by `tools/build-grammar-frequency.mjs`
  from the free BCCWJ list (research and education use; only these numbers are
  shipped). The rest are estimated from the 19 N2 papers (a question testing
  it × `GRAMMAR_TESTED`, plus each appearance), scaled by the median ratio of
  the two; a one-character pattern counts only when tested.
- **Listening as on the paper, and two voices (owner, 6 Dec, after the exam,
  v368).** `listeningShape` / `listeningScript` (n2-forms.js) decide what a
  listening question prints and says: the booklet never prints a question;
  問題1 and 2 print the choices (2 with `PREVIEW_MS` to read them after the
  question), 問題3, 問題4 and 問題5's single talks print nothing (talk, question,
  choices heard), 問題5's last talk (3番) prints its options with 質問1 / 質問2
  and is heard once for both. The exam plays each question once (`state.played`,
  `state.heard`) and stops the voice on moving. `playScript` speaks a sentence
  at a time (`spokenChunks`, `SPOKEN_MAX`), says a cut sentence once more, and
  gives each speaker a voice by their label (`voiceForSpeaker`, speech.js: 男 父
  息子 a male voice by name, 女 母 娘 a female one; a device with one voice speaks
  a man lower, `PITCH`). Known gap: every paper's 問題5 is 2 + 2; the real one
  is 1番, 2番 (three speakers), 3番 (two questions).
- **The mini-boss is a mini full exam (owner, 6 Dec, v369: "at least 1 question
  in each exercise type", "the star questions, plus extra listening and
  reading").** `miniExam` (n2-game.js) replaces the Sprint's mix: one question
  of every `BLUEPRINT` 問題 in the paper's order (vocabulary `mx:`, grammar
  `mx:`/`rd:`, reading `rd:`, listening `hr:`), from papers not sat, never
  `HELD_OUT` nor the next boss, exposed papers first (`practiceRank`); after
  問題8 the ★ sentence order (2), a clause pair and Same meaning; one more
  passage and one more talk (`MINI_EXAM.extra`). Listening only where the
  device speaks, laid out as the paper (`listeningShape`): the card prints the
  question where the paper does, else the 問題's instruction, and choices the
  paper does not print show as numbers until answered (`heardOnly`). Exam pace
  (`MINI_EXAM.seconds`). Cleared at 70% of the cards scored (`miniCleared`).
  `sprintRound` is kept for its tests and the audit, not played.
- **The league (owner, 6 Dec, v369; n2-league.js, `test/league.test.js`).** The
  JLPT levels are tiers with four divisions (IV → I) of 100 LP, after League of
  Legends' current ranked rules: a round pays above 80% right and costs under
  it (`roundLp`, half in a recovery round), a mini-boss ±35/−15, a boss hold
  +50, a fail −40. 100 LP climbs a division; under 0 drops one (to 75); at 0 LP
  in Division IV three losses are protected, the fourth drops the level to the
  one below's Division I at 50 (`addLp`). Only the boss goes up a level:
  `applyBoss` → `leagueBoss`, a pass with margin promotes in Auto (onto a level
  with papers, else `waits`). Focus (Settings → Progression) holds one chosen
  level: its divisions move, the level never does, a pass marks it `passed`;
  the Auto climb is kept aside (`climb`) and resumes on return. The rank
  follows the league (`setRank` whenever `leagueLevel` changes): this replaces
  v289's "second fail in a row moves it down" and v320's "No rank setting".
  `league` syncs whole, the later `t` winning (`mergeGame`). Home: the rank
  chip names the division (N2 III), the League card shows LP, the five levels
  (passed ticked) and `leagueNext`; the round end shows the LP won or lost.
- **New N2 papers are harder than the real one (owner, 6 Dec).** The pipeline
  and its floors: `docs/N2-PAPER-GENERATION.md`, measured by
  `tools/n2-hardness.mjs` (dialogue, 敬語 and voice items in 問題7, stem and
  passage lengths, 問題5 as 1番 / 2番 with three speakers / 3番 with two
  questions on one script, no target reused from sets 2–20). Official
  samples are measured, never copied (`docs/N2-OFFICIAL-CALIBRATION.md`; the
  files in `.papers/official/`, ignored by git).
- **Sets 21–25 are the first papers written harder than the real N2 (6 Dec,
  v369).** `HARDER_IDS` (n2-forms.js) appends them to `bookIds`: authored
  papers only (no legacy topic, no generated form), sat from the exam list as
  21–25 and drawn on by the game like sets 2–20. Each passed
  `docs/N2-PAPER-GENERATION.md`: the layout check, the floors of
  `tools/n2-hardness.mjs` (lengths, dialogue, keigo, voice, and caps on the key
  being the longest choice, at one place in length order, or copying the text),
  and blind solves until one agreed with all 105 keys with no defect left. A
  solver's "easier than N2" is not a measure: the same brief says it of the
  official sample (the control in that doc). Their tags and cues are the
  writers', merged by `tools/n2-merge-paper-extras.mjs`, unreviewed; they have
  no deciding lines in keys.json yet. Batches of ten wait for the owner's
  judgement of these five.
- **A mini-boss's misses go into the normal rounds; the league shows only the
  N level (owner, 6 Dec, v370).** A missed mini-boss or Today's reading question
  is never asked again, but what it tested is (`miniTransfers`, n2-game.js,
  through `bossCards`): the word or pattern of a vocabulary or grammar question,
  the not-yet-known words of a passage or talk (`BOSS_WORDS`). They wait in
  `miniBack` (`MINI_BACK`, synced by `mergeGame`) until answered right and share
  the boss's places (`miniQueue` beside `bossQueue`); the boss's own misses
  already came this way (v303). The league keeps its divisions inside (one bad
  round never drops a level) but never names them: the rank chip and the card
  say the level, with one bar of `LEAGUE_SPAN` (400) LP toward its boss
  (`leagueProgress`).
- **One meter, a pile, what you know (owner, 6 Dec, v371: the card-collection design
  reviewed, "do all recommendations"; `test/one-meter.test.js`).** The boss opens at the
  top of the league bar, `BOSS_AT` = `LEAGUE_SPAN` (400 LP), never on questions:
  `bossProgress` reads the league, `BOSS_EVERY` and the mini-boss's answer credit are gone
  (a mini-boss moves the boss through `LEAGUE.mini`). Taking the boss spends the bar to 200
  LP (`leagueSpend`), so it cannot reopen before its verdict; a skip leaves it there, a hold
  or a pass in focus keeps it there, a fail empties it (`LEAGUE.boss.after`), and only rounds
  lost at 0 LP drop a level. The stretch is the last `STRETCH.left` (50) LP; waves follow
  `state.rounds`. Home has one bar (the run card, in LP); the league card keeps mode, levels
  and `leagueNext(l, {lp: false})`; the round end's league strip shows every round and the
  boss strip is gone. **To fix** (`toFix`, `fixWord`): comebacks, Sprint, mini-boss/reading
  and last-boss misses as one pile, one card an item, on Home (`#game-fix`) and its own
  screen (`?view=game&panel=fix`); where a card comes from is still never said. **What you
  know** (`kanjiFamilies`, Menu 知): the rank's kanji met, the level's order first, each with
  its words seen and their ladder rungs. The day's goal is `DAILY_ROUNDS` (10) rounds, never
  questions or points. A failed boss's rest line gives its score, how many of its misses are
  in the rounds and that the run's points stay; `verdictLine` says "the bar starts again".
  The Mekuri reskin, the pack screen and the push reminder were dropped (UX over UI).
- **One point system, and a start-over (owner, 8 Dec, v372).** LP is gone: the
  bar to the boss fills with the round's own points (`addLp(…, score)`), the
  number the round end shows; `LEAGUE.lp` is 12,500 a hidden division, the bar
  50,000 (about 30 rounds at 80% right); hold, skip and a pass in focus leave
  25,000, a fail 0. A league saved in LP is scaled ×125 on read (`LEAGUE.unit`).
  Settings → "Start over at N5" (two taps) writes `freshStart` (keeps sound,
  flags and the player's words; the old game in localStorage
  `echo-n2-game-before-fresh`); `mergeGame` keeps the save with the later
  `freshAt` whole, and boss sittings before it are not the game's
  (`sinceFresh`). Official JLPT samples are linked from the Menu, never copied
  (jlpt.jp allows personal-study reproduction only).
- **The real papers are the first bosses (owner, 8 Dec, v373), for personal
  study only.** The official 2012 and 2018 workbooks (N5–N1) are never in this
  repository or on the site: `private/` is git-ignored (downloads by
  `private/fetch.sh`, transcriptions to `private/official/BRIEF.md`), and
  `tools/official-papers.mjs push` puts them in the owner's secret gist "Echo
  private papers". `official-papers.js` finds that gist with the sync token
  (`syncOfficial`, hourly), keeps the papers in Cache Storage
  `jp-echo-official`; ids are `n5-official-2012` (`SET_ID` knows the form,
  `levelRows` finds a 問題 by `kind`). `bossIds` puts `officialIds(level)`
  first, so every level's next boss is a real paper until both are sat, and a
  level with only real papers (N1) has a boss. Listening plays the real
  recording, one track a 問題, streamed from the Internet Archive
  (`#real-audio`); a question that needs the booklet shows its page images
  (`#figure`, `q.page`). Never copy official content anywhere public.
- **Reading (owner, 8 Dec, v374).** Quick round's Menu has 読 Reading (shown
  once the device holds texts): the texts of a level, opening on the rank's,
  in New (shortest first) and Read (latest first); a text moves either way
  from its row (✓ / ↺) or the reader. The reader shows furigana (a switch,
  kept on the device) and a tapped word goes to the learning queue. What was
  read is `read` in the game state, `{id: {t, on}}` (reading.js): the later
  mark wins in `mergeGame`, and Start over keeps it (`FRESH_KEEP`). The texts
  are private like the papers: `tools/reading-texts.mjs` scrapes Tadoku's
  free readers, MATCHA's easy Japanese, Aozora's children's stories,
  Wikipedia intros and Echo's own graded stories (written for N5 and N4,
  `private/reading/raw/echo/`, each passing `reading-texts.mjs check`) into
  `private/reading/`, ranks each with `text-level.js` and pushes
  `reading-n5.json` … `reading-n1.json` to the same secret gist;
  `syncOfficial` caches them (`readingTexts`, `readingCounts`). The
  validator: the harder of the share of kanji words on the lists and the
  share of kanji, each up to a level (`LEVEL_RULES`); grammar is not counted,
  so it rates N2 text a little easy. Past N1 is "N1+", kept off the page.
- **Bunpro and Tatoeba sentences, and the decks follow the rank (owner, 8 Dec,
  v375).** `tools/example-sentences.mjs` takes each Bunpro grammar point's
  practice sentences (its public pages' data: the gap, the answer, the answers
  Bunpro accepts, the wrong ones with Bunpro's reason, the English) and
  Tatoeba's Japanese–English pairs, and pushes `bunpro-<level>.json` and
  `tatoeba-<level>.json` (one short sentence a listed word, at its level or
  under) to the private gist. They are the owner's, never committed.
  `bunproCards` (n2-game.js) makes gap cards of the rank's points, the
  grammar every rank under N2 lacked: `item` per point, no recall target, an
  accepted answer never a wrong choice. `withTatoeba` gives a word card with
  no sentence Tatoeba's. Both are added to each level's pool as it loads
  (`privateCards`, n2-mock.js), after the kept pool; the gist is looked at
  before any pool is built. The Menu's Grammar and Kanji decks are the
  rank's: N2's as before, otherwise Bunpro's points and the level's kanji,
  each deck's place kept per level. An index saved before these files is
  looked at again at once (`syncOfficial`).
- **Sync now (owner, 8 Dec, v376).** Quick round's Settings → App has one
  "Sync now" row: it checks for a new version and applies a waiting one (the
  person asked), syncs the progress gist (`autoSync.syncNow`), and fetches
  the private gist with `force` (no hourly wait); new private files reload
  the page so the pools are rebuilt. Updates are still never applied
  without a tap. `syncOfficial` returns a `reason` the row shows (token
  refused with its HTTP code, gist not among the token's, files that
  failed); each file is fetched on its own, a failure keeps the rest and
  what the device had, and a file whose `raw_url` is the one kept (and still
  cached) is not downloaded again (`index.files`, v377).
  A token GitHub refuses (401) still reaches the private gist (owner, 8 Dec,
  v379): a secret gist reads without a token, so a refused request is made
  again without it, and the gist is found by the id the device kept or by
  `echo-private.json` (`POINTER_FILE`) in the progress gist, `{gist: <id>}`,
  which the maintainer writes with `gh api -X PATCH gists/<progress id>`.
  Never commit either id. Progress sync still needs a token that works.
- **The audit of 25 Dec (v383, `test/audit-25dec.test.js`).** A new player's first
  answer writes `START_RANK` with no `rankAt` (`rememberAnswer`): a rank nobody
  chose gives way in `mergeGame` to a save from before ranks. The league merged is
  the latest one *at the rank set last*, so a boss beaten on one device is not
  undone by a round another played before it synced. A round is recorded on its
  last answer (`settle`, called by `keepPlace`), before the review; `done` only
  shows it. A save the device refuses is kept in memory (`unsaved`) and said
  (`#game-unsaved`). No card starts while the page is hidden (`ask`). Home is up
  before the private gist is asked; only a device that never looked waits for it.
  Below N2 the boss is one of `gameSets.ready(level)`, never of the index;
  `bossComing` says it is downloading. An index may name `hidden` papers
  (`listedPapers`, jlpt-sets.js): off the list, their files kept for sittings
  already begun (N1 4–10, which can be answered without their texts).
- **Every new or revised paper passes `tools/paper-gate.mjs`** besides its
  validator: template text, recycled choices, the key longest by length, answers
  spoken word for word, sentences copied from another paper. `--closed-out`
  writes the paper without its texts for a solver; what it gets right without
  them is measured with `--closed`; the limit is what the real papers score, 82%
  (`CLOSED_REAL`, docs/OFFICIAL-LEVELS.md).
- **The papers' choices, reworded 25 Dec (v384).** The key was the longest choice
  in up to 73% of a paper's text questions. N2 2–20 and 24 are `2026.12-r1`, N3
  and N4 `2026-12-r3`, N1 1–3 `2026-12-practice-r2`. Only choices changed (and a
  few prompts or closing lines), so `sameQuestions` (n2-forms.js) keeps a sitting
  on the edition before attached to its lines and misses. AI solvers with the
  texts agreed with every key; **no native reader has read the new choices**.
  The N1 papers of that edition were 86–91% solvable without their texts; they
  were written again from units (v388, below).
- **Home shows four things (owner's design update, 25 Dec, v385; `test/modes.test.js`).**
  The run or boss card, To fix, the album, and Play with Menu under it, all on one
  375 × 667 screen. The league card is in Settings → Progression; the 14 days, the
  best runs and the last boss by section are Menu → Progress; the official samples
  are the last row of Mock papers. The Menu is grouped Study, Practice, Exam, More.
  This replaces what earlier lines say Home holds. **The album** (`albumGrid`) is a
  tile per kanji of the rank *that some card can ask*, most common first, 50 a page:
  blank, met (its bar), known (gold edge), a seal dot when last missed; a tile opens
  the kanji's own screen. Its counts are `kanjiCoverage`'s, never a second count.
- **First steps and the practice screens (owner: "implement all", 25 Dec, v385;
  `n2-modes.js`, no DOM; one panel, `#game-drill`).** A player with no answer meets
  five things untimed, then a gentle round on them (three times the clock, a miss
  takes nothing); the first three rounds never go under zero (`cushioned`), and a
  round's new kana are shown before they are asked. Say it (話), Mix-ups (混), Rule it
  out (消) and One play only (聴) **pay nothing, cost nothing and write no recall
  record**; Say it's misses join To fix, a wrong pick between two words is kept in
  `mix` (synced, `mergeMix`), a quick reply heard marks its paper exposed. When a word
  was said or a text read is on the device only (`echo-n2-drills`). Under N2 the day's
  reading is one bank text and there is no mini-boss: both are made of N2 papers.
- **The question bank (`n2-bank.json`, v385, turned round v387).** 66 short texts, N5 to
  N1, written by AI writers; every one was read right with its text by AI readers who
  never saw the key. Every wrong choice names the line that rules it out (`traps`;
  `also` holds other lines a blind reader accepted). The first drafts scored 79% and
  71% without their texts; after 39 were given another right answer and a new text,
  27% and 29% (chance 25%). Not read by a native. Since v388 it also holds 35 short
  talks (`kind: "listen"`, every line `男：` or `女：`), 33% and 36% without them: Rule it
  out plays one after each text, heard first, its script shown after (or from the start
  on a device without a Japanese voice).
- **N1's papers are made of units, and N1 has a boss (owner: "complete now", v388).**
  `tools/bank-paper.mjs` puts checked reading and listening units
  (`tools/content/bank-papers/`) into a paper, with the vocabulary, grammar and quick
  replies of a base paper. N1 1–3, edition `2026-12-r3` (now r4), were made questions first: four
  choices equally likely with no text, the right one rolled at random, then a text
  written by someone else to make it right. Solvers without the texts score 27, 27, 27%
  and 18, 20, 14% (it was 86–91%). A reader with the texts disagreed with 20 of 132 keys:
  17 were slips of the number (a second reader copied the right wording), two were the
  reader's error and **one key was wrong** (paper 1 #63, fixed): read every disagreement,
  never put it down to the reader. `reviewStatus` is `ai-checked`: a boss, not a draft,
  and never "native".
  `build-level-sets.mjs` drops `practiceOnly` when a new edition holds no draft.
- **Every N4, N3 and N1 word is met in a sentence (v388).** `examples/<edition>/n4.json`,
  `n3.json`, `n1.json` (5,239, `tools/level-examples.mjs` builds and checks), fetched with
  the rank's words and kept in the levels cache; an edition never changes, other sentences
  mean another `EXAMPLES_EDITION`. AI-written, not read by a native.
- **Results flag questions (v388, `n2-doubt.js`, `test/doubt.test.js`).** The same wrong
  choice three times running, or five misses and never right by a player who gets half
  of their cards right, files one report (`auto-…`, once a card) and rests the card a
  week. After a finished N2 or level paper: the same sure wrong choice in two sittings, or
  a text's questions all right in less time than it takes to skim it. It never changes a
  score: a person decides. Real papers are not judged. State keys `qc` and `doubt`, merged
  by `mergeLater`; Menu → Progress says how many.
- **What a real paper measures (v389, again v392, docs/OFFICIAL-LEVELS.md, `tools/official-level.mjs`).**
  Numbers only, from both official workbooks (2012 and 2018, N5–N1), listening included. Without
  the texts solvers get 82% of the real reading questions, without the talks 51% of the real
  listening ones, so a high closed-book rate alone does not make a paper bad. Compare quartiles,
  never means. jlpt.jp serves the PDFs even when its pages say maintenance.
- **Reading texts (v391) and talks (v393) at the real length.** 250 texts of N2–N5, and 247 talks of
  N2's 問題1 and 2 and N3's 問題2. N3 is edition `2026-12-r6`, N4 and N5 `2026-12-r5`, N2 `2026.12-r4`, N1 `2026-12-r4`. `EARLIER` (n2-forms.js) lists the
  editions that asked the same questions: add the old one there with every new edition, or older
  sittings lose their lines and misses.
- **What a merge may not undo (v391, `test/audit-26-dec.test.js`).** The league bar carries
  `bossAt`: the bar a boss moved last wins over a round another device played before it had
  synced. `miniAt` and `readDay` take the later. A start-over still joins the other device's words,
  texts read and flags (`keptParts`). A skip, a hold or a pass in focus keeps the points played
  since the boss was taken (`spent`). A paper without listening shows no total and no verdict.
- **Quick round's Home leads back to a paper left half-way (v391, `paperLeft`, n2-study.js):** the
  newest full paper of the last two weeks, never a boss (its own card) nor a drill. Echo's
  offline panel never shows in Quick round or its papers, and the no-voice panel not over
  a paper's questions or results.
- **Echo's own grammar cards (v390, edition `2026-12-g2` since v391: 40 wrong choices that also fitted, `tools/grammar-cards.mjs`, `test/grammar-cards.test.js`).**
  Two gap sentences for each point of N5, N4, N3 and N1 in `examples/<GRAMMAR_CARDS_EDITION>/`
  (an edition never changes), loaded with the level (`grammarPoints`) and asked by rounds,
  the Grammar deck and Progress. The owner's private points win where a device has them.
  Their three wrong choices are fixed (`fixedWrong`): another point's answer is often
  right too. Kansai points get no card. Written by AI, solved blind, a second answer
  looked for in each; no native reader yet.
- **Turned texts (v390, `TURNED`, `asSat`).** 72 N2 questions (and 5 of v391) have another right
  answer than before, listed by the edition that turned them. An older sitting of such a question takes no line or card from the new
  text. Changing a key means adding the question there and a new edition of its paper.
- **Progress says where you stand (v390, `n2-standing.js`, `test/standing.test.js`).** Known and
  met of the rank's words, kanji and grammar, right answers by kind (from 20 on, weakest
  first) and the last full paper against the pass line. Counts only: never a probability
  of passing, no second meter, no second To fix list.
- **`stories.js` loads with the first kanji opened, never with the page (v390).** It was a
  fifth of the first download. Do not import it at the top of a module again.
- **A switch says `aria-checked` (v390)**, with `role="switch"`; the CSS follows that attribute.
  Every page and view has one level-1 heading.
- **A papers file opened by hand (v389, `importPapers`).** Settings → Private papers file
  takes `{kind: "echo-private-papers", papers}` and keeps it in `jp-echo-official`; the
  index lists it under `local`. The gist's copy (with listening) always wins; a
  written-only paper is sat from Mock papers, is never a boss and claims no pass. Since v392
  a paper with Listening in that file is a boss like the gist's (`full`): the device voice says
  the script, the setting (`q.scene`) first; `pages` holds the booklet's pictures as data URLs,
  shown by `q.page` and enlarged by a tap. Mock papers lists the real papers a device holds first. **Such a file is never committed.**
- **Cards after the audit (v386, `test/question-bank.test.js`).** Every N5 word has a
  sentence (`n5-sentences.json`, precached, `gamePool({sentences})`), so N5 words are
  met in one as N2's are; a deck's own sentence still comes first. A reading's wrong
  choice no longer starts with a voiced sound the word lacks (びとり, `voicedFirst`)
  unless the card has nothing else. 343 long N1 meanings are at most 30 characters
  (`level-review.json`). Written by AI, unreviewed by a native reader.
- **New reading units go through `tools/question-bank.mjs`** (docs/QUESTION-BANK.md):
  lint, two solvers without the text, one with it, one for the ruling lines, then add.
  A unit every solver guesses is turned round once (another choice made right, a new
  text); a few guessed ones stay, or the sensible choice would never be right.
- Bump `CACHE` in `sw.js` (and the `styles.css?v=` query) with any shipped
  change to precached files; `test/pwa.test.js` follows the current name.

## Design handoff decisions (October 2026)

- **Skills are glyphs.** 聴 読 書 via `SkillGlyph` (components.js); never emoji.
  Skill copy derives from `review-modes.js` (`skillReason`, `skillMix`,
  `dueLine`) — change the copy to fit the logic, never the logic to fit copy.
- **Answered grammar is a list, not chips** (`GrammarList`). Word marks
  (`.review-vocab`, interactive) and grammar marks (`.grammar-mark`, not
  interactive) differ in weight and colour and may share a segment.
- **Settings is a route.** Preferences commit on `change` through
  `saveSettings()`, which must never touch credentials; credentials have their
  own explicit saves. In-page Back pops history only via `settingsStack`.
- **Discoverability lives in empty states**, not louder switches. Library's
  tools shelf (`/library#tools`) is the one home for the other modes and the
  study tools; Extract from text keeps its own route, `/extract`.

## Migration rule

Legacy duplication exists. Do not use it as precedent. When touching a duplicated
area, move it toward the component library rather than adding another variant.
Migration should be incremental and behavior-preserving.

Do not perform a giant visual rewrite. Echo's established design is the source of
truth; consolidate around it.

## Agent handoff

Leave the repository easier for the next agent to understand than you found it.
For a new reusable interaction, update `COMPONENTS.md`. For a new architectural
constraint, update this file. Tests should encode important invariants rather than
leaving them only in prose.
