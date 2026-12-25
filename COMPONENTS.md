# Echo component library

Echo follows one UI rule: **one action, one implementation**.

Reusable interaction behavior lives in `components.js`. A screen may configure a
component with data and callbacks, but must not recreate its DOM/event behavior.

## Components

### LearnerComposer
The only general learner-language input primitive.

Owns:
- text input
- source/target language switch
- microphone/dictation
- submit action
- keyboard submit
- dictation and action status

Used anywhere the learner is expected to express language: Practice, Discussion,
Kanji, Grammar, Words, and future exercises.

Search and configuration fields are deliberately excluded because they are not
language-production actions.

### AIAdjuster
The only primitive for asking Echo to change generated/editable learning content.

Owns:
- adjustment instruction
- microphone/dictation for the instruction
- rewrite action
- optional manual-save/delete/regenerate hooks

The caller supplies the existing content as model context. Instructions can ask
for simpler/more complex/more natural/more precise output or any other revision.

### SkillGlyph
`skillGlyph(mode,{state,size})` and `skillTrio(current,{size,label})`: the one
mark for a review skill (聴 listen, 読 read, 書 write). States `default`,
`current`, `inactive`, and `filled` (a seal mark in a figure: the skill mix,
the stats tiles, a skill already done). Tiles are `aria-hidden`; the caller
labels the group.

### GrammarList
`grammarList(items,{onOpen})`, items from `grammarListItems()` in grammar.js:
the answered grammar of a sentence as a numbered list (`kanjiNumeral`): the
phrase over its gloss, the level as a chip at the row end, a chevron. Used on
the sentence page and the revealed review answer only.

### Fix this (flagged cards)
On the sentence page a flagged card shows one `notice` with Fix this (app.js
`renderFlagFix`). It runs the same rewrite as "Tell Echo what to change",
with `fixInstruction(reports)` (reports.js): the learner's reasons and note
when the flag has them, otherwise "find what is wrong". The draft opens for
review; only Save changes the card, lifts the flag and closes the card's open
reports (`closeOpen`, status done). Without a translator it says how to fix it
by hand.

### PlanSteps
`planSteps(steps)` (components.js): the day as a numbered list in GrammarList's
shape — kanji numeral, title over one meta line, minutes at the row end. A step
is `{title, line, minutes, state, href|onOpen, glyph?, disabled?}`; `state` is
`"next"` (seal-filled numeral, tinted row, `aria-current="step"`) or `"done"`
(struck through, 済 in the mark, "Done" for the minutes). A finished step
stays in the list: n2-study.js `doneToday` reads today's records and
`markDone` ticks the plan's steps, bringing back a step the plan drops once
finished (Today's checks, today's mock). A step under way may carry
`progress: {done, of}` and shows a thin `.drill-bar` under its line (first
checks: "40 of 197 done today"). Rows are quiet links; the screen's one filled button starts
the next step. Used on the N2 Today plan, its over-budget and shortened views.

### ScoreChart
`scoreChart({points, max, line, caption, label})` (components.js): scores over
time against a line, as a small SVG on the paper's tokens. Points are
`{value, ok, label}` in date order; `ok` fills the dot with the seal, otherwise
it is hollow; the line is dashed seal. No hover: the caption and the accessible
name carry the numbers. Used for the N2 page's finished exams
(n2-study.js `scoreSeries` / `scoreCaption`), never a pass probability.

### LoadMeter
`loadMeter({fits, needs, caption})`: the library meter line for a day's load.
The caption always names its denominator ("6 h of 7 h 10 min fits today") and
is the bar's accessible name; what does not fit is hatched.

### ExamLine
`examLine({text, href, action})`: one row naming the exam and first-pass date
with a "Change" link to the one goal editor (`n2-mock.html#training-goal`).
Used under Review's N2 card.

### EvidenceRow
`evidenceRow({done, title, line, date})` in a `.evidence-list`: one piece of
evidence for one item and skill. The mark is filled when it happened, outlined
when it is planned or was missed. Titles use the copy contract only: heard,
checked once, recalled on another day, understood in a new passage. Each skill
keeps its own list; one never moves another.

### PauseRing
`pauseRing({total, left})` returns `{el, set(left)}`: Day Radio Recall's
countdown, a seal arc over a hairline ring with the seconds in display type.
Under reduced motion the arc stays whole and only the number changes.

### SettingsRow
`.settings-row` (static markup in Settings): title, one-line status, chevron,
64 px floor, `--rule` divider. Opens a settings sub-page.

### FlagButton
`renderFlagButton(button, sentence)` and `flagSvg` (components.js): the one
flag. The glyph is the drawn Icons/flag line, never ⚑; pressed, it fills.
Three forms from one function: an `.icon-button` in a session bar (named by
`aria-label`), a `.settings-row` in a menu sheet, or a labelled text button on
the sentence page. `toggleSentenceFlag` in app.js owns the write: turning a
flag on opens ReportSheet (the reason is optional) and saves the flag with a
card report; turning it off withdraws that card's open reports.

### ReportSheet
`openReportSheet({subjects, reasons, syncLine, syncNow, history, bindDictation, onSubmit})` and
`mountReportButtons(root, onOpen)` (components.js): the one way to flag a card
with a reason or report a problem, on Echo and on the N2 page.
- `mountReportButtons` puts one `.icon-button.report-button` (`reportSvg`, a
  speech bubble with !) in every `header`, `.tool-head`, `.drill-head` and
  `.session-bar`, and in a tool sheet's head (kanji, word, grammar,
  dictionary) before its Close, since a modal sheet hides the screen's button;
  a head with `data-no-report` (Review's card bar, which has the card flag) is
  skipped. The desktop sidebar has the `#nav-report` row. Echo's sheet button
  offers the sheet's kanji, word or grammar point as the card (`sheetSubject`).
- The sheet: overline, the subject quote, an About choice when a card is on
  screen ("This card" / "This screen"), reason chips (`.chips`, multi-select,
  `REPORT_REASONS`), a note with a mic, the sync line, Cancel / Flag it or
  Send report. A bug report needs a reason or a note; a card flag does not.
- `onSubmit` must persist before it resolves (reports.js `fileReport`).
- After sending, the sheet stays open on "Report received" with the sync line;
  `syncNow` (the page's `startAutoSync().syncNow`, only when gist sync is on)
  sends it at once and the line refreshes. `syncLine` may be a function.
- A one-line hint under the quote says what a flag is (marks the card in
  Library → Flagged and tells the maintainer) versus a report (about the app).
- Unsent words and reasons survive a closed sheet for a day
  (`jp-echo-report-draft`, localStorage) and come back with "Clear them".
- `history` (reports.js `reportHistory`) adds Your reports: every report on
  the device, newest first, with its status (Open, Done, Fixed with the fix,
  Withdrawn); Edit and Mark done for open ones, Reopen for the rest. "done" is
  the learner's close; "fixed" stays the maintainer's.
- Each screen describes its card: Echo's `cardOnScreen()` (Practice, Review,
  the sentence page) and the N2 page's `reportCard` (Recall, Today's checks,
  Day Radio, the exam question).

### SavedMark
`savedMarkSvg`, `savedMarkHtml(saved,{size,label})` and
`renderSavedButton(button,saved)` (components.js): the one mark for a saved
word — a drawn bookmark, viewBox 12×16, stroke 1.4 (board SavedStates). Off
is a `--sumi` outline, on is filled `--seal`. Saved is a mark beside the
word's state, never a fourth state: met and learned keep their chips, and
the unmet chip is not shown while a word is saved.
- On the word sheet it is the `#word-save` IconButton with `aria-pressed`
  (the seal-tint ON state the flag uses), named "Save word" / "Saved — remove
  from saved words". `toggleWordSaved` in app.js owns the write.
- In rows (Search results, the Words map, Echo's notes, Saved words) and in
  the sheet's status line it is the 12px `.saved-mark`, never a button. A
  list where some rows are saved keeps a `.saved-mark-slot` gutter on the
  others so the words stay aligned.

The saved-word record lives in `saved-words.js` (its own IndexedDB database,
`jp-echo-words`). It is written only through the `saveWord` / `removeWord` /
`replaceWords` wrappers in app.js (which mark the backup dirty), via
`saveWordAction` / `removeWordAction` in actions.js. Remove is a tombstone
(`removedAt`), never a delete.

### MenuSheet
`.sheet-dialog.menu-sheet` with `.settings-row.menu-row` rows: an overline,
the subject, then one row per action (icon, title, one line of what happens);
a destructive row adds `.menu-row-danger`. Practice's ⋯ (`#practice-more`) is
the first: edit, flag, open its page, delete. Opening it never touches the
loop. Put further per-sentence actions here, not as links under a sentence.

Note: the app imports components.js for these three. Older behaviour still has
inline copies in app.js; move them here as they are touched.

## Rule for new UI

Before adding controls, ask what action they perform. If the action already
exists here, reuse the component. If it does not, add one component here first,
then consume it from the screen.

Do not copy component markup into a new screen. Do not add a second dictation,
language-switch, submit, AI-adjust, save, or playback implementation merely
because the surrounding screen is different.


## Visual contract

Components do not invent their own aesthetic. Their visuals come from Echo's
existing design tokens and shared primitives in `styles.css`.

When a component needs a new state or variant:
1. Prefer an existing Echo control/surface.
2. Express differences with semantic component state, not copied markup.
3. Use existing tokens; do not hard-code a new palette.
4. Verify light/dark/system and narrow mobile.
5. If the visual concept is genuinely new, make it reusable here rather than
   styling one screen locally.

A component API should expose meaning (for example `mode="discussion"`), not
arbitrary styling knobs. This keeps callers from slowly fragmenting the design.


## Primitive rule

Every interactive control is a component, including apparently trivial controls.
Static HTML declares a component host with `data-ui`; `components.js` owns the
primitive implementation and hydration.

Primitive vocabulary:
- `Button` / `IconButton`
- `RecordButton`
- `LanguageSwitchButton`
- `SubmitButton`
- `TextInput` / `TextArea`
- `Status`
- native checkbox/radio/range/select controls wrapped by shared component styling

Higher-level components compose these primitives; they do not copy their icons or
interaction behavior. A screen-specific ID is allowed for orchestration, but a
screen-specific implementation of a generic control is not.

During migration, legacy CSS classes may remain on component hosts to preserve
the established visual design. They are compatibility styling, not permission to
create a new primitive.

### ExpandableList
`expandableList({host,items,render,limit=5,moreLabel,lessLabel})` renders only
the first five items initially. Its shared button toggles the complete list and
the initial subset, exposes `aria-expanded` / `aria-controls`, and resets when
the caller opens a new list. Vocabulary sentence lists use this component.

### FitTextArea
`fitTextArea(field)` expands a generated-content textarea to show its full
value. Sentence editing uses it for the sentence and its separate meaning.

### KanjiFamilyBrowser

The Kanji tab's semantic-family catalogue uses the existing `Button`, `Input`,
`Select` and tappable sentence/loop primitives; it does not create new review
or speech controls. `kanji-families.js` owns read-only validation, search and
derived progress. `app.js` orchestrates the existing Kanji sheet, the theme
filter and one-at-a-time **Add sentence** via `importBackupData`.

The family JSON file is precached in the service worker. Never insert all
catalogue sentences into the local library automatically. Sentence reviews,
playback, dictionary lookup and backup retain their existing owners.

The Kanji Family screen separates **authored example sentences** from **other JMdict words containing the same kanji**. The latter are indexed by `dictionaryIndex` from `words-data.js` and paginated in the detail sheet, linking to Echo's existing Word modal. Dictionary-only words are not assigned synthetic example sentences or SRS state. See `decks/KANJI-FAMILIES-COVERAGE-AUDIT.md` for all-family coverage.

The Kanji Families panel uses native nested `<details>`/`<summary>`: the outer section is collapsed on Kanji navigation, and topic groups inside use JLPT-wall `kanjiCell` buttons. Search renders matching character cells directly; the browser only loads its family data when expanded. No extra family-row cards or fixed initial expansion.

**Group by (November design).** The Kanji tab now has one wall with two
orders: `#kanji-group` (JLPT level | Meaning), URL state as `/kanji?group=meaning`.
Meaning draws `familyTopics()` — the eighteen curriculum themes folded into ten
— through the same `renderKanjiBand` as the JLPT wall, so cells, states, chips
and "Practise the ones you haven't met" are shared. The old `#family-panel`
browser above is no longer shown (it stays in the markup for its tests); remove
it and `renderKanjiFamilies` together once nothing depends on them.

### Radio
`/radio`, reached from the Review home's 夜 Radio row (a `library-tool
two-line` row, the same as "Or practise another way"). `radio.js` owns the
night plan (`radioPlan`, `radioPhase`), the queue (`radioQueue`: reviewed at
least once, most recently reviewed first) and what each phase says
(`radioSteps`). `RadioPlayer` and `NoiseBed` (speech.js) play it; app.js only
draws the setup page and the `#radio-night` screen and holds the screen wake
lock. Deep-sleep cues are the sentence alone, never followed by its meaning
(`test/radio.test.js`). Phase copy lives in `RADIO_PHASE_COPY`.

## November primitives

Added for the November design pass (`docs/design/november/README.md`). Each
renders markup from escaped text; screens pass data and callbacks only.

### ToolShelf
`toolShelfHtml(tools)` / `toolShelf(host,tools,{onOpen})`: every tool beyond
the practice loop as a flat row of 52px glyph tiles (the tool row's glyph
tile, laid flat) with an 11px label under each. Tools are
`{id, glyph, label, name?}`; `name` is the accessible name when the label is a
short form. There is one shelf, in Library (`/library#tools`); Practice links
to it with one 話読本 row. Do not add a second list of tools elsewhere.

The desktop sidebar (≥1024px) shows the same tools as a list:
`toolListHtml(tools,{current})` / `toolList(host,tools,{onOpen,current})`
renders `.nav-tool` rows (glyph tile + full name) under a "Tools" overline in
`#nav-tools`, fed from the same `LIBRARY_TOOLS` plus Echo's notes (記). It is
the shelf in list form, not a second list: Library hides its shelf on desktop.
The sidebar also carries `#nav-search` ("Search everything", `/` shortcut),
which opens the same `/search` route as the header magnifier.

### HeaderSearch
`headerSearchHtml()` / `hydrateHeaderSearch(root,{onOpen})`: the magnifier
`.icon-button` in every tab header, named "Search everything". It opens
`/search`; the caller owns navigation.

### FilterButton
`renderFilterButton(button,summary)` / `wireFilterButton(button,dialog)`: one
quiet 34px control that names the current filter ("All · Newest") and opens a
`<dialog class="sheet-dialog">` holding the real controls. The button never
owns the filters; the sheet's selects do, and commit on `change`.

### AnchorStrip
`anchorStripHtml(items,{compact})`: the mora anchors of a reading, in order,
each a link to its Mora cell (`/mora?section=…#<kana>`). Items are
`{mora, image, mark, picture, href}` with `mark` `"giant"` (゛) or
`"balloon"` (゜). The full form shows kana, picture and image name with
arrows between; `compact` is the chip form for lists. The anchors come from
`moraMnemonicTokens` (core.js); the strip never chooses an anchor.

`cornerMarkHtml(mark)` is the one corner mark for giant (巨 on seal) and
balloon (a seal ring), shared by the strip and the Mora table.
`themedPictureHtml({light,dark})` holds both drawings; the active theme,
forced or system, shows one.

Mora cells and the AnchorStrip share `mora-pictures.js` (domain: which drawing,
which section, which cell) and `themedPictureHtml` / `cornerMarkHtml`
(presentation). A link to `a.anchor-cell` is handled once in app.js
(`openMoraCell`): it closes any sheet, opens the section and lands on the cell.

### ScanCode
`qrSvg(href,{ecc:"L",dark:"currentColor",light:null,label})` from the vendored
`link-core-qr.js`, placed in `<figure class="scan-code-figure"><div
class="scan-code">…</div><figcaption class="hint">…</figcaption></figure>`.
The plate uses `--scan-ground` / `--scan-ink`, which stay dark-on-paper in
every theme (many scanners do not read inverted codes). A QR carries a link
only, never an unlock code. Used by Link another device (`#link-qr`).

## N2 polish primitives (25 Nov)

From the "N2 exam prep polish" boards (`docs/design/n2/DESIGNER-HANDOFF.md`).

### CollapseRow (every disclosure)

`<details class="collapse-row"><summary><span class="collapse-title">…</span>
<span class="collapse-meta">…</span><svg class="collapse-chevron">…</svg></summary>`.
A 52 px row: the title, one line saying what is inside, and the chevron that
turns when open, with a hairline below. Never a bare `<details>` or a marker
glyph. The N2 hub's plan, AI-key section, coverage and workbooks use it.

`collapseRow({title, meta, open}, ...children)` (components.js) builds one
from script; static pages use the same markup and `collapseChevronSvg`.

### Heads and bottom bars

Heads: the title is one line with an ellipsis, the kind a second uppercase
`.overline`, the counter (`.drill-progress`) tabular and never wrapping, and
every button `flex-shrink: 0`. Bottom bars (`.review-actions`): 44×44 icon
buttons with `chevronLeftSvg` / `chevronRightSvg` / `replaySvg` and an
`aria-label`, never ‹ ⟲ › text. Disabled buttons carry `disabled` (hairline,
45% opacity). Toggles carry `aria-pressed`; ON is the seal idiom (seal-tint
ground, seal-deep text, seal-edge border) and a filled `flagSvg`.

### Status chips in rows

One `.status-chip` at a row's end says its state; the meta line keeps the
number. Kinds: `over` (seal fill: over the pass line), `below` (seal outline),
`due` (Resume), `muted` (Can't open). Never write the state into the line as
prose.

### N2 Next card and mock tiles

The hub's `.n2-next` holds the screen's one filled Start, above the open plan;
an over-budget day is one `.n2-budget` line whose Choose opens the choices.
`.n2-tiles` shows one tile per set with `data-state` over / below / live /
held / new (`mockTileState`, n2-study.js), with the legend under it.

### Transport (board 14, Quick round)

One way to play sound in Quick round and the screens it opens in its skin.
`components.js`: `TRANSPORT_GLYPHS`, `transportGlyph(name, size)`,
`setTransport(el, {glyph, state, label, progress})`, `mountTransport(root)`.
Markup marks a control with `data-tp` and `data-tp-glyph`; the class picks the
variant:

- `tp-start`: the 60 px start bar, ink ground, a 44 px disc holding play, a
  label and an optional 12 px sub-line (`<small>`). Disabled: `--rule` ground,
  dashed disc, and a `.tp-why` reason line under it, always.
- `tp-main` 64 px and `tp-side` 52 px discs in a `.tp-bar` (Day Radio's player).
- `tp-hero` 96 px (a listen card), `tp-night` 72 px (the Night player's stop).

States on `data-state`: `ready`, `playing` (a 3 px ring 5 px outside the disc
shows `progress`), `paused` (the ring holds), `finished` (outline disc with
replay, "Again" under it). Every disc carries an aria-label: its own
(`data-tp-label`) or the glyph's. Colour rule: playback is ink; seal is for
starting something scored; indigo for the answer, never a button fill. No
screen draws its own play, pause, stop or moon.

### Practice panel and album tiles (Quick round, v385)

`#game-drill` is the one screen of Say it, Mix-ups, Rule it out and One play
only: `drillPaint({n, of, kind, ask, mean, word, reading, ja, en, text, line,
choices, acts})` in n2-mock.js draws it whole each time, `drillOpen(title)`
starts one and returns its run number, `leaveDrill` stops its voice, clock and
mic. A new practice mode configures this panel; it never adds another. Choices
are `.qr-ch`, buttons `.qr-btn2`.

`.qr-tiles` / `.qr-tile` is the album grid: `data-blank` (a span, hidden from
readers), `data-known`, `data-weak`; the bar inside is its progress.
