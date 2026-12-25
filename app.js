import {readGoal, reviewFocus} from "./jlpt-goal.js";
import {createReviewSpeechCapture} from './review-speech.js';
import {readEpub} from './epub-import.js';
import {passageCandidates,analyzePassage,vocabularyInventory,classifyExtraction,extractionIdentity,extractionAdaptationQueue,adaptExtractionRows} from './text-extraction.js';
import {fetchReference,missingReferenceCandidates,referenceKey,customReferenceSpans,resolveReferenceLookup} from './references.js';
import {dictionaryReadings,backfillReadings,correctReadingDraft,checkReadingSpeech} from "./readings.js";
import {validateDeckBackup,fetchDeckBackup,runImportFeedback,classifyImport,importIntent} from './imports.js';
import {isSeeded,planMiniSentenceUpgrade,repairMiniImport} from './mini-imports.js';
import {applyI18n,setDictionary,t} from "./i18n.js";
import {earliestPair,flipSentence,isReversed,pairLooksSwapped,repairPair} from "./repair.js";
import {moraMnemonicTokens,moraModified,DEFAULT_PAIR,LANGUAGES,safeLanguage,MORA_MNEMONIC_META,MORA_VOICED,MORA_YOON,createSentence,replaceSentenceContent,exportBackup,forAnki,hasFurigana,hasRegisters,languageName,mergeSentences,normalizeFurigana,rubySegments,rubyHtml,SCHEMA_VERSION,stripFurigana} from "./core.js";
import {isExactMatch,markAttempt,markTarget} from "./diff.js";
import {applyReadingCorrection,removeArchivedMiniCards,readImportRecovery,saveImportRecovery,deleteSentence as dbDeleteSentence,getSentence,listSentences,migrateStore,replaceAll,mergeIntoStore,saveSentence as persistSentence} from "./db.js";
import {readGistIndex,readGistFile,parseGistId,gistRevision,listGistRevisions} from "./gist-backup.js";
import {allDataBundle,isAllDataBundle,bundleCounts,restorePreview,countsLine,previewLine,latestRequest} from "./restore.js";
import {startAutoSync,gistSettings,breakTies,markDirty,syncState,mergeDeleted,applyDeleted,readDeleted,saveDeleted,recordDeletion,forgetDeletion} from "./sync.js";
import {n2Adapter,report as n2Report,scored as n2Scored} from "./n2-progress.js";
import {examplesFromDecks} from "./day-radio.js";
import {NIGHT_KEY,nightPlan,nightRecord,keepNight,nightComparison,comparisonLine,readNights} from "./n2-night.js";
import {READINGS_RULE,correctSentenceReadings,analyzeSentenceGrammar,askModel,rewriteSentence,adjustNote,carries,compose,composeFromIntent,PROVIDER_DEFAULTS,tagGrammar,translate,discuss,generateReading,writeNotes,writeWordNote,transcribeAudio} from "./api.js";
import {grammarListItems,setImportedGrammar,byLevel as grammarByLevel,cleanTags as grammarTags,coverage as grammarCoverage,hasGrammar,isTagged,learned as grammarLearned,LEVELS as GRAMMAR_LEVELS,point as grammarPoint,POINTS as GRAMMAR_POINTS,summarise as grammarSummarise,untagged as untaggedSentences} from "./grammar.js";
import {speakOnce,japaneseVoices,recognitionFactory,ShadowLoop,ConversationLoop,RadioPlayer,NoiseBed} from "./speech.js";
import {anchorStripItems,moraPicture,moraBase,moraCellHref,MORA_SECTIONS} from "./mora-pictures.js";
import {DRILL_SIZE,drillRound,drillChoices,startDrill,answerDrill,nextDrill,drillDone,drillProgress} from "./mora-drill.js";
import {RADIO_DEFAULTS,RADIO_MINUTE,RADIO_PHASE_COPY,clockAt,radioPhase,radioPlan,radioQueue,radioSteps} from "./radio.js";
import {coverage as kanjiCoverage,facts as kanjiFacts,jlptBands as kanjiBands,learned as kanjiLearned,LEVEL_LABELS,levelOf,nextUnmet,sentenceKanji,TOTAL as KANJI_TOTAL} from "./kanji.js";
import {searchGrammar,searchKanji,searchWords} from "./lookup.js";
import {loadFamilyCurriculum,familyTopics,findFamilies,familyThemes,exampleLibraryIndex,exampleState,familyProgress,familyVocabulary} from "./kanji-families.js";
import {ALL as REFERENCE_WORDS,setImportedWords,bands as wordBands,carries as carriesWord,coverage as wordCoverage,kindOf,learned as wordLearned,levelOf as wordLevel,marks as wordMarks,sentenceWords,wordSpans,TOTAL as WORD_TOTAL,word as wordById,addLookupWords} from "./words.js";
import {createDictionary} from "./dictionary.js";
import {wordNoteParts,deleteNote as dbDeleteNote,forBackup,getNote,listNotes,makeNote,mergeNotes,noteKey,putNote as dbPutNote,replaceNotes as dbReplaceNotes} from "./notes.js";
import {downloadAnkiDeck} from "./anki-export.js";
import {dueSentences,ensureSchedule,isDue,reviewSentence} from "./srs.js";
import {reviewAvailabilityMessage,reviewStats,dailyReviewBudget,reviewOrder,sessionLimit,limitReviewSession,extraStudySession,dueLine,ensureReviewTrack,nextSkill,recordReviewMode,reviewMode,reviewModeMeta,skillMix,skillReason} from "./review-modes.js";
import {DEFAULT_TIME,REMINDER_TAG,reminderText,shouldRemind} from "./reminders.js";
import {saveDiscussionTurn,saveWordAction,removeWordAction} from "./actions.js";
import {contextSource,getWord,isSaved,listWords,mergeWords,putWord as dbPutWord,replaceWords as dbReplaceWords,savedOnly,validateSavedWords} from "./saved-words.js";
// New shared UI comes from the component library (COMPONENTS.md).
import {flagSvg,renderFlagButton,grammarList,skillGlyph,skillTrio,expandableList,fitTextArea,kanjiNumeral,toolShelf,toolList,renderFilterButton,savedMarkHtml,renderSavedButton,wireFilterButton,anchorStripHtml,hydrateHeaderSearch,chevronSvg,cornerMarkHtml,themedPictureHtml,openReportSheet,mountReportButtons,reportSvg} from "./components.js";
import {REPORT_REASONS,createReport,fileReport,withdrawOpen,fixInstruction,closeOpen,cardReports,reportSyncLine,reportsAdapter,reportHistory,screenOf,appVersion,deviceInfo} from "./reports.js";
// Settings page state, declared before anything can read it (navigationState).
const SETTINGS_TITLES={main:"Settings",ai:"AI service",speech:"Speech recognition",backup:"Backup",import:"Import sentences",export:"Export",grammar:"Grammar"};
let settingsPage="main",settingsReturn="practice";
import {parseRoute,routeFor} from "./routes.js";
import {sealKey,openKey,readToken,isSupported as keyShareSupported} from "./key-share.js";
import {qrSvg} from "./link-core-qr.js";
import {mergeCatalogues,readCatalogues,saveCatalogues} from "./catalogues.js";
let importedCatalogues=readCatalogues();
function applyCatalogues(){setImportedWords(importedCatalogues.words);setImportedGrammar([...(importedCatalogues.grammar||[]),...(importedCatalogues.references||[]).filter(entry=>entry.kind==="grammar").map(entry=>({id:entry.id,title:entry.term,level:"Custom",hint:entry.text.slice(0,160),explanation:entry.text,origin:"custom",sourceUrl:entry.sourceUrl,sourceLabel:entry.sourceLabel}))])}
applyCatalogues();
let startupCleanup=Promise.resolve();
const grammarAnalysisCache=new Map();
async function saveSentence(sentence){
  const normalized=dictionaryReadings(sentence);if(!Object.hasOwn(normalized,"readingVersion"))delete sentence.readingVersion;Object.assign(sentence,normalized);
  const texts=[sentence.target,sentence.casualTarget,sentence.politeTarget].filter(Boolean).map(stripFurigana);
  const analyses=texts.map(text=>grammarAnalysisCache.get(text)||(sentence.grammarAnalysis||[]).find(a=>a.text===text)).filter(Boolean);
  if(analyses.length){sentence={...sentence,grammarAnalysis:[...new Map(analyses.map(a=>[a.text,a])).values()],grammar:grammarTags([...(sentence.grammar||[]),...analyses.flatMap(a=>a.grammar)])}}
  const saved=await persistSentence(sentence);markBackupDirty();if(!sentence.readingVersion)scheduleReadingBackfill();return saved;
}
// Every write that changes what a backup would contain goes through one of
// these, so the gist backup knows there is something new to upload.
async function deleteSentence(id){const done=await dbDeleteSentence(id);recordDeletion("sentences",id);markBackupDirty();return done}
async function putNote(...args){const done=await dbPutNote(...args);markBackupDirty();return done}
async function deleteNote(key){const done=await dbDeleteNote(key);recordDeletion("notes",key);markBackupDirty();return done}
async function replaceNotes(...args){const done=await dbReplaceNotes(...args);markBackupDirty();return done}
// Saved words (SPEC echo-reader §4): their own store, the same rule.
async function saveWord(entry,options={}){const done=await saveWordAction(entry,{...options,save:dbPutWord});markBackupDirty();return done}
async function removeWord(id){const done=await removeWordAction(id,{save:dbPutWord});markBackupDirty();return done}
async function replaceWords(records){const done=await dbReplaceWords(records);markBackupDirty();return done}
// Which words carry the SavedMark in rows. Read off the store when a list
// renders; never a second copy of the truth that outlives the render.
async function savedWordIds(){try{return new Set(savedOnly(await listWords()).map(record=>record.id))}catch{return new Set()}}
let savedIds=new Set();
const $=selector=>document.querySelector(selector);
// A deck link from Echo's own pages (/settings/import?deck=/decks/…) only fills
// the import box; the learner still taps Import. Other origins are ignored.
const offeredDeck=(()=>{try{const v=new URLSearchParams(location.search).get("deck");if(!v)return "";const u=new URL(v,location.origin);return u.origin===location.origin&&/^\/decks\/[\w.-]+\.json$/.test(u.pathname)?u.href:""}catch{return ""}})();
try{const p=new URLSearchParams(location.search).get("echo-route")||sessionStorage.getItem("echo-route");if(p){sessionStorage.removeItem("echo-route");history.replaceState({echo:true},"",p)}}catch{}
// Preferences must not prevent the app from opening its IndexedDB library.
function storePreference(key,value){try{localStorage.setItem(key,value);return true}catch{return false}}
function readSettings(){try{const value=JSON.parse(localStorage.getItem("jp-echo-settings")||"{}");return value&&typeof value==="object"&&!Array.isArray(value)?value:{}}catch{return {}}}
const settings=readSettings();
// Gemini 2.5 access is restricted for new projects. Migrate Echo's old default
// without overriding any other model the learner explicitly selected.
if(["gemini-2.5-flash","gemini-3.5-flash-lite"].includes(settings.providerModels?.google)){settings.providerModels.google=PROVIDER_DEFAULTS.google;storePreference("jp-echo-settings",JSON.stringify(settings))}
// Before anything reads the pair: a build shipped a swap button that reversed
// the stored pair rather than the input language, so a device left swapped
// reopens typing the language it is learning. Consumes its own evidence, so
// it runs once and then never again.
const pairWasRepaired=repairPair(settings);
if(pairWasRepaired||settings.basePair===undefined)storePreference("jp-echo-settings",JSON.stringify(settings));
const PLAY_ICON="M2 1.4 12 8 2 14.6V1.4Z",PAUSE_ICON="M2.5 1.5h3v13h-3zM7.5 1.5h3v13h-3z";
let current=null,detail=null,kanjiPlaying=null,translationFailure=null,voiceFailed=false,dictationReady=false,echoesAtCardStart=0,voices=[],installPrompt=null,reviewQueue=[],reviewIndex=0,reviewRevealed=false,reviewRecognition=null,reviewListening=false,reviewSpeechPending=false;
const loop=new ShadowLoop({onEcho:async()=>{const sheet=($("#kanji-dialog").open||$("#grammar-dialog").open||$("#word-dialog").open)&&kanjiPlaying,reviewing=!$("#review-view").hidden,viewingDetail=!$("#sentence-view").hidden,target=sheet?kanjiPlaying:reviewing?reviewQueue[reviewIndex]:viewingDetail?detail:current;if(!target||target.transient)return;target.echoCount=(Number(target.echoCount)||0)+1;target.updatedAt=new Date().toISOString();await saveSentence(target);if(reviewing){reviewQueue[reviewIndex]=target;tickCount($("#review-echo-count"),target.echoCount)}if(viewingDetail)tickCount($("#stat-echoes"),target.echoCount);if(current?.id===target.id){current=target;renderCount()}},onState:state=>{const label=({speaking:"Playing — say it with the voice",imitate:"Your turn — echo it",paused:"Paused",stopped:"Ready",error:"That voice could not play"})[state]||state,playing=state!=="stopped"&&state!=="error",text=state==="paused"?"Play":playing?"Pause":"Play";$("#review-loop-state").textContent=label;$("#sentence-loop-state").textContent=label;const active=playing&&state!=="paused";for(const echo of document.querySelectorAll(".arcs > .echo, .ripple.echo.live"))echo.classList.toggle("is-playing",active);$("#practice").classList.toggle("playing",active);$("#review-panel").classList.toggle("playing",active);$("#loop-state").textContent=label;$("#play-pause").textContent=text;$("#play-pause").setAttribute("aria-pressed",String(playing));$("#review-audio .label").textContent=state==="paused"||!playing?"Play the loop":"Pause the loop";$("#review-audio svg path").setAttribute("d",state==="paused"||!playing?PLAY_ICON:PAUSE_ICON);$("#review-audio").setAttribute("aria-pressed",String(playing));
  const reviewFrontAudio=$("#review-front-audio");if(reviewFrontAudio){reviewFrontAudio.querySelector(".label").textContent=state==="paused"||!playing?"Play sentence":"Pause";reviewFrontAudio.querySelector("svg path").setAttribute("d",state==="paused"||!playing?PLAY_ICON:PAUSE_ICON);reviewFrontAudio.setAttribute("aria-pressed",String(playing))}
  $("#sentence-play").setAttribute("aria-pressed",String(playing));const showPlay=state==="paused"||!playing;$("#sentence-play").lastChild.textContent=showPlay?"Play the loop":"Pause the loop";$("#sentence-play").querySelector("path").setAttribute("d",showPlay?PLAY_ICON:PAUSE_ICON);$("#sentence-view").classList.toggle("playing",active);
  for(const [dialog,state] of [["#kanji-dialog","#kanji-loop-state"],["#grammar-dialog","#grammar-loop-state"],["#word-dialog","#word-loop-state"]])if($(dialog).open){$(state).textContent=playing?label:"";
    // The row's button shows what a press will do: pause while it plays, play
    // while it is paused or another row has the loop.
    for(const row of document.querySelectorAll(dialog+" .kanji-sentences li")){const on=active&&row.dataset.id===kanjiPlaying?.id;row.classList.toggle("is-playing",on);
      const play=row.querySelector(".kanji-play");if(!play)continue;const showPlay=!on||state==="paused";play.querySelector("path").setAttribute("d",showPlay?PLAY_ICON:PAUSE_ICON);play.setAttribute("aria-label",showPlay?t("Play the loop"):t("Pause the loop"));play.setAttribute("aria-pressed",String(on&&state!=="paused"))}}
  // The voice notice follows what playback actually did, so it appears for a
  // device that truly cannot speak and clears the moment one does.
  if(state==="error"||state==="speaking"){const failed=state==="error";if(failed!==voiceFailed){voiceFailed=failed;if(!$("#main-view").hidden)renderPracticeNotices();renderVoiceNotices()}}}});
// Appearance > Motion. "system" sets no class and lets the device decide;
// "on" and "off" say so outright, which is the only way to keep the motion
// on a phone whose battery saver has switched the whole OS to reduced.
function applyMotion(motion=settings.motion||"system"){const root=document.documentElement;
  root.classList.toggle("motion-on",motion==="on");root.classList.toggle("motion-off",motion==="off");renderMotionHint(motion)}
// "Device" is the default and a reduced-motion device freezes every ring, which
// reads as broken. Say so where the setting lives, while it is the reason.
const reducedMotion=matchMedia("(prefers-reduced-motion: reduce)");
function renderMotionHint(motion=settings.motion||"system"){const hint=document.getElementById("motion-hint");if(!hint)return;
  hint.textContent=motion==="system"&&reducedMotion.matches?t("Your device is asking for less motion right now, so the echo stays still while audio plays. Choose Always on to see it move."):t("The arcs beside the echo count move while audio plays. Following your device means battery saver stops them.")}
reducedMotion.addEventListener?.("change",()=>renderMotionHint());
const sourceLang=()=>settings.sourceLang||DEFAULT_PAIR.sourceLang;
const targetLang=()=>settings.targetLang||DEFAULT_PAIR.targetLang;
// A sentence carries the pair it was made with, so an old card keeps rendering
// the way it was made even after the setting moves on.
// Guarded: the code is interpolated into lang="" markup, and a record imported
// before codes were validated may carry anything.
const itemTarget=item=>safeLanguage(item?.targetLang,DEFAULT_PAIR.targetLang);
const sentenceRegister=item=>item?.reviewRegister==="polite"?"polite":"casual";
const preferredTarget=item=>sentenceRegister(item)==="polite"?(item?.politeTarget||item?.target||""):(item?.casualTarget||item?.target||"");
const preferredPlainTarget=item=>sentenceRegister(item)==="polite"?(item?.plainPoliteTarget||item?.plainTarget||stripFurigana(preferredTarget(item))):(item?.plainCasualTarget||item?.plainTarget||stripFurigana(preferredTarget(item)));
function setPair(source,target){
  settings.sourceLang=source;settings.targetLang=target;
  storePreference("jp-echo-settings",JSON.stringify(settings));
  inputLang=source;
  syncLanguageSelects();applyLanguageUI();populateVoices();setupRecognition();applyLanguage();
  if(!hasFurigana(target)&&document.body.dataset.view==="map")showView("practice");
}
// Which language you are typing, which is not which language you are learning.
// The configured pair may also be same-language (for example Japanese to Japanese).
// This transient toggle only chooses which side the composer accepts.
//
// Deliberately not persisted. Every launch starts on the language you know,
// because that is what the app is for; the other direction is the errand.
let inputLang=settings.sourceLang||DEFAULT_PAIR.sourceLang;
const enteringTarget=()=>inputLang===targetLang();
function setInputLang(code){inputLang=code;applyLanguageUI();setupRecognition()}
// The interface follows the language you write in, because that is the one
// you know. English is the language the strings are written in, so it needs no
// catalogue and no fetch.
const UI_CATALOGUES=new Set(["ja"]);  // i18n/<code>.js, each also in sw.js ASSETS
async function applyLanguage(){
  const code=sourceLang();
  // Only the catalogues that exist are asked for. Safari reports a missing
  // one (a 404) as "Importing a module script failed" on the error panel even
  // though the failure is caught here, so a French or Spanish learner saw it
  // on every start.
  if(!UI_CATALOGUES.has(code)){setDictionary(null);applyI18n();return}
  try{const module=await import(`./i18n/${code}.js`);setDictionary(module.default)}
  catch{setDictionary(null)}  // no catalogue for that language yet: stay in English
  applyI18n();
}
function syncLanguageSelects(){
  for(const id of ["#source-lang","#setup-source"])fillLanguageSelect($(id),sourceLang());
  for(const id of ["#target-lang","#setup-target"])fillLanguageSelect($(id),targetLang());
}
function fillLanguageSelect(select,selected){
  select.replaceChildren(...LANGUAGES.map(([code,name])=>{const o=new Option(name,code);o.selected=code===selected;return o}));
}
// Furigana and the casual/polite pair only mean something in Japanese.
function applyLanguageUI(){
  const swap=$("#swap-langs");
  const label=t("Type in {language} instead",{language:t(languageName(enteringTarget()?sourceLang():targetLang()))});
  swap.title=label;swap.setAttribute("aria-label",label);
  swap.classList.toggle("is-swapped",enteringTarget());
  swap.setAttribute("aria-pressed",String(enteringTarget()));
  const target=targetLang(),registers=hasRegisters(target),furigana=hasFurigana(target);
  $("#show-furigana").closest("label").hidden=!furigana;
  $("#show-polite").closest("label").hidden=!registers;
  if(document.body.dataset.view==="map"&&!furigana)showView("library");
  $("#grammar-settings").hidden=!(furigana&&hasGrammar());
  $("#voice-label").textContent=languageName(target)+" voice";
  $("#english-input").placeholder=composerPlaceholder();
  $("#voice-warning").textContent="No "+languageName(target)+" voice is installed on this device.";
}
function applyTheme(theme=settings.theme||"system"){document.documentElement.dataset.theme=theme;const dark=theme==="dark"||(theme==="system"&&matchMedia("(prefers-color-scheme: dark)").matches);const metas=document.querySelectorAll('meta[name="theme-color"]');
  // Two metas let the system default follow prefers-color-scheme; an explicit
  // choice overrides both so the status bar never disagrees with the app.
  if(theme==="system"){metas[0].content="#F3F0E7";if(metas[1])metas[1].content="#191712"}
  else for(const meta of metas)meta.content=dark?"#191712":"#F3F0E7"}
function showProviderConfig(){const provider=$("#provider").value;document.querySelectorAll(".provider-config").forEach(node=>node.hidden=node.dataset.provider!==provider)}
// Preferences apply as they change: each control commits on "change", and the
// header says so once the write has landed. Credentials never pass through
// here — they have explicit saves (saveAIService, saveSpeech), so a toggle on
// the Practice screen can never commit a half-typed key.
function saveSettings(){settings.theme=$("#theme").value;settings.motion=$("#motion").value;settings.voice=$("#voice").value;settings.discussionVoiceAI=$("#discussion-voice-ai").value;settings.discussionVoiceUser=$("#discussion-voice-user").value;settings.rate=Number($("#rate").value);settings.showEnglish=$("#show-english").checked;settings.showFurigana=$("#show-furigana").checked;settings.showPolite=$("#show-polite").checked;settings.autoTag=$("#autotag").checked;settings.startGame=$("#settings-start-game").checked;settings.gameBedtime=$("#settings-game-bedtime").value||"23:30";settings.gameDifficulty=$("#settings-game-difficulty").value||"normal";settings.remindTime=$("#remind-time").value;
  const gistWasOn=!!settings.gistAuto;settings.gistAuto=$("#gist-auto").checked;settings.gistUrl=$("#gist-url").value.trim();
  // Turning automatic backup on is an explicit act, so it takes the token typed beside it.
  if(settings.gistAuto&&!gistWasOn)settings.gistToken=$("#gist-token").value.trim();
  const saved=persistSettings();applyTheme();applyMotion();
  if(settings.gistAuto&&!gistWasOn){markDirty("backup");startGistSync().syncNow().catch(()=>{})}renderGistStatus();renderSettingsRows();if(saved)flashSaved();return saved}
// One write path; true only when the browser actually kept it.
function persistSettings(){try{storePreference("jp-echo-settings",JSON.stringify(settings));return JSON.parse(localStorage.getItem("jp-echo-settings")||"null")!==null}catch{return false}}
let savedTimer=null;
function flashSaved(text="Saved"){const note=$("#settings-saved");if(!note)return;note.textContent=text;clearTimeout(savedTimer);savedTimer=setTimeout(()=>note.textContent="Saved as you go",2200)}
function resetSettingsForm(){syncReviewLimitInputs();syncReviewOrderInput();const keys=settings.providerKeys||{},models=settings.providerModels||{};$("#provider").value=defaultProvider();$("#speech-provider").value=settings.speechProvider||"auto";$("#groq-speech-key").value=settings.speechKeys?.groq||"";$("#deepseek-key").value=keys.deepseek||settings.apiKey||"";$("#google-key").value=keys.google||"";$("#openai-key").value=keys.openai||"";$("#anthropic-key").value=keys.anthropic||"";for(const provider of Object.keys(PROVIDER_DEFAULTS))$("#"+provider+"-model").value=models[provider]||PROVIDER_DEFAULTS[provider];$("#local-endpoint").value=settings.localEndpoint||"http://localhost:11434/v1/chat/completions";$("#proxy-url").value=settings.proxyUrl||"";$("#theme").value=settings.theme||"system";$("#motion").value=settings.motion||"system";$("#autotag").checked=!!settings.autoTag;$("#settings-start-game").checked=!!settings.startGame;$("#settings-game-bedtime").value=settings.gameBedtime||"23:30";$("#settings-game-difficulty").value=settings.gameDifficulty||"normal";$("#remind").checked=!!settings.remind;$("#remind-time").value=settings.remindTime||DEFAULT_TIME;$("#gist-auto").checked=!!settings.gistAuto;$("#gist-token").value=settings.gistToken||"";$("#gist-url").value=settings.gistUrl||"";renderGistStatus();$("#remind-reach").textContent=reminderReach();$("#voice").value=settings.voice||"default";$("#discussion-voice-ai").value=settings.discussionVoiceAI||"default";$("#discussion-voice-user").value=settings.discussionVoiceUser||"default";$("#rate").value=settings.rate||1;$("#rate-value").textContent=Number($("#rate").value).toFixed(1)+"×";showProviderConfig()}
// Settings is a page (/settings, /settings/<sub-page>), not a modal.
function openSettings(page="main",{route=true}={}){const view=document.body.dataset.view,entering=view!=="settings";if(entering){if(view)settingsReturn=view;settingsStack=route?["out"]:[]}
  // Browser Back from a sub-page lands here with route:false: drop that push.
  else if(!route&&page==="main"&&settingsStack[settingsStack.length-1]==="main")settingsStack.pop();
  resetSettingsForm();updateInstallUI();listSentences().then(renderStarterOffer).catch(()=>{});showView("settings",{route:false});showSettingsPage(page,{route,fresh:entering})}
function showSettingsPage(page,{route=true,fresh=false}={}){const previous=settingsPage;settingsPage=SETTINGS_TITLES[page]?page:"main";
  if(route&&!fresh&&previous==="main"&&settingsPage!=="main")settingsStack.push("main");
  for(const node of document.querySelectorAll("#settings-view .settings-page"))node.hidden=node.dataset.settingsPage!==settingsPage;
  $("#settings-heading").textContent=t(SETTINGS_TITLES[settingsPage]);$("#settings-saved").hidden=settingsPage!=="main";
  if(settingsPage==="ai"){const checked=Date.parse(settings.aiCheckedAt||"");$("#ai-status").textContent=Number.isFinite(checked)?"Key checked "+gistWhen(checked)+" · working":"";$("#ai-status").classList.toggle("checked",Number.isFinite(checked));showProviderConfig()}if(settingsPage==="speech")$("#speech-status").textContent="";
  renderSettingsRows();if(route)syncRoute({view:"settings",settingsPage});document.querySelector("#settings-view")?.scrollTo?.(0,0);scrollTo(0,0)}
// Back steps back through history when the entry before is where Back leads
// (so the browser's Back stays in step). settingsStack records the pushes made
// in this session: "out" = entered Settings from another view, "main" = opened
// a sub-page from /settings. After a reload or deep link it is empty, and Back
// navigates instead.
let settingsStack=[];
function leaveSettings(){const target=settingsPage!=="main"?"main":"out";
  if(settingsStack[settingsStack.length-1]===target){settingsStack.pop();history.back();return}
  // Pushing /settings here means the entry behind is no longer "outside".
  if(target==="main"){settingsStack=[];return showSettingsPage("main")}settingsStack=[];showView(settingsReturn==="settings"?"practice":settingsReturn)}
// SettingsRow statuses: one line each, true to what is stored.
function renderSettingsRows(){if(!$("#settings-status-ai"))return;
  const provider=defaultProvider(),names={google:"Google Gemini",deepseek:"DeepSeek",openai:"OpenAI",anthropic:"Anthropic",local:"Local AI"};
  $("#settings-status-ai").textContent=names[provider]+(provider==="local"?(settings.localEndpoint?" · endpoint saved":" · no endpoint yet"):(settings.providerKeys?.[provider]?(settings.sharedKey?.provider===provider?" · key "+sharedKeyLine():" · key saved"):" · no key yet"));
  $("#settings-status-speech").textContent={auto:"Auto — browser, then Groq",browser:"Browser only",groq:"Groq Whisper",google:"Gemini"}[settings.speechProvider||"auto"]||"Auto — browser, then Groq";
  $("#settings-status-grammar").textContent="Reads new sentences automatically: "+(settings.autoTag?"on":"off");$("#settings-row-grammar").hidden=targetLang()!=="ja";
  $("#settings-status-import").textContent=targetLang()==="ja"?"A deck, a backup, a gist, a book or text":"A deck, a backup or a gist";
  $("#import-gist-row").hidden=!settings.gistUrl;
  if($("#saves-row"))$("#saves-row").hidden=!parseGistId(settings.gistUrl);
  if($("#link-device-row"))$("#link-device-row").hidden=!(settings.gistAuto&&settings.gistToken&&parseGistId(settings.gistUrl)&&keyShareSupported());
  $("#settings-status-export").textContent="Anki deck · backup file";
  const gist=gistState(),status=$("#settings-status-backup");status.classList.toggle("ok",!!(settings.gistAuto&&gist.lastSuccessAt&&!gist.lastError));status.classList.toggle("error",!!gist.lastError);
  status.textContent=gist.lastError?"Last sync failed — open to see why":settings.gistAuto&&gist.lastSuccessAt?"Gist sync · "+gistWhen(gist.lastSuccessAt):settings.gistAuto?"Gist sync is on — nothing synced yet":"Off — back up to a GitHub gist"}
// Credentials: explicit saves. The AI key is checked only when asked (one request).
function aiFormSettings(){const provider=$("#provider").value,keys={...(settings.providerKeys||{})},models={...(settings.providerModels||{})};
  if(provider!=="local"){keys[provider]=$("#"+provider+"-key").value.trim()}models[provider]=$("#"+provider+"-model").value.trim();
  return {...settings,provider,providerKeys:keys,providerModels:models,localEndpoint:provider==="local"?$("#local-endpoint").value.trim():settings.localEndpoint,proxyUrl:$("#proxy-url").value.trim()}}
function saveAIService(){const next=aiFormSettings();Object.assign(settings,{provider:next.provider,providerKeys:next.providerKeys,providerModels:next.providerModels,localEndpoint:next.localEndpoint,proxyUrl:next.proxyUrl});
  $("#ai-status").textContent=persistSettings()?(next.provider==="local"?"Saved. Echo will use this endpoint.":"Key saved on this device."):"This browser would not store it. Check that site storage is allowed.";renderSettingsRows();renderPracticeNotices?.()}
async function checkAIService(){const button=$("#ai-check"),next=aiFormSettings();if(next.provider!=="local"&&!next.providerKeys[next.provider]){$("#ai-status").textContent="Paste a key first.";return}
  button.disabled=true;$("#ai-status").textContent="Checking…";
  try{await translate("Good morning.",{...next,sourceLang:"en",targetLang:targetLang()});$("#ai-status").textContent="The key works — checked just now. The check used one request.";settings.aiCheckedAt=new Date().toISOString();persistSettings()}
  catch(error){$("#ai-status").textContent="That did not work: "+(error.message||error)}finally{button.disabled=false}}
function removeAIKey(){const provider=$("#provider").value;
  if(provider==="local"){settings.localEndpoint="";$("#local-endpoint").value=""}else{settings.providerKeys={...(settings.providerKeys||{}),[provider]:""};if(settings.sharedKey?.provider===provider)delete settings.sharedKey;if(provider==="deepseek")delete settings.apiKey;$("#"+provider+"-key").value=""}
  $("#ai-status").textContent=persistSettings()?"Removed from this device. Your sentences stay.":"This browser would not update its storage.";renderSettingsRows();renderPracticeNotices?.()}
function saveSpeech(){settings.speechProvider=$("#speech-provider").value;settings.speechKeys={...(settings.speechKeys||{}),groq:$("#groq-speech-key").value.trim()};
  $("#speech-status").textContent=persistSettings()?"Saved on this device.":"This browser would not store it.";renderSettingsRows();setupRecognition?.()}
function isInstalled(){return window.matchMedia("(display-mode: standalone)").matches||window.navigator.standalone===true}
function updateInstallUI(){const installed=isInstalled();$("#install-app").disabled=installed;$("#install-app").textContent=installed?"Installed":"Install";$("#install-status").textContent=installed?"Opened as an installed app.":""}
async function installApp(){if(isInstalled())return updateInstallUI();if(installPrompt){installPrompt.prompt();const choice=await installPrompt.userChoice;installPrompt=null;$("#install-status").textContent=choice.outcome==="accepted"?"Installation started.":"Installation was cancelled.";return updateInstallUI()}$("#install-status").textContent=/iphone|ipad|ipod/i.test(navigator.userAgent)?"In Safari, tap Share, then Add to Home Screen.":"Open the browser menu and choose Install app or Add to Home screen."}
// The class comes off on animationend, as the spec asks, so a count that
// ticks twice in a row restarts the animation instead of swallowing it.
function tickCount(node,value){const text=String(value);if(!node||node.textContent===text)return;node.textContent=text;node.classList.remove("just-ticked");void node.offsetWidth;node.classList.add("just-ticked");node.addEventListener("animationend",()=>node.classList.remove("just-ticked"),{once:true})}
function renderCount(){tickCount($("#echo-count"),current?.echoCount??0)}
function selectedJapanese(){const sentence=current?dictionaryReadings(current):null;return sentence&&hasRegisters(itemTarget(sentence))?preferredTarget(sentence):(sentence?.target||"")}
function selectedPlainJapanese(){return current&&hasRegisters(itemTarget(current))?preferredPlainTarget(current):(current?.plainTarget||stripFurigana(current?.target||""))}
function resetSession(){loop.stop()}
function renderSentence(){const panel=$("#practice");panel.hidden=!current;$("#welcome").hidden=!!current;document.body.classList.toggle("has-sentence",!!current);if(!current)return;$("#japanese").innerHTML=rubyHtml(selectedJapanese());enableVocabulary($("#japanese"),selectedJapanese(),itemTarget(current),current);$("#english-display").textContent=current.source;$("#english-display").hidden=!$("#show-english").checked;panel.classList.toggle("hide-furigana",!$("#show-furigana").checked);renderCount();populateVoices()}
function openSentence(sentence){resetSession();current=sentence;if(hasRegisters(itemTarget(sentence)))$("#show-polite").checked=sentenceRegister(sentence)==="polite";$("#english-input").value=sentence.source;if(enteringTarget())setInputLang(sourceLang());showView("practice");renderSentence()}

// Movement means audio is playing: the arc pair beside a loop state moves
// while that loop speaks or waits for the echo, and stops when it is paused.
function loopArcs(scope,state){const active=!["stopped","error","paused"].includes(state);document.querySelector(scope)?.classList.toggle("playing",active);for(const echo of document.querySelectorAll(scope+" .arcs > .echo"))echo.classList.toggle("is-playing",active)}
let discussionMode=false,readingMode=false,extractMode=false,discussionTurns=[],discussionScenario="",readingPassage=null,readingSelected=-1;
const discussionLoop=new ConversationLoop({onEcho:()=>{},onState:(state,index)=>{loopArcs("#discussion-live",state);const n=$("#discussion-loop-state");if(n)n.textContent=state==="speaking"?`Playing turn ${(index??0)+1} of ${discussionTurns.length}`:state==="imitate"?"Your turn — echo it":state==="paused"?"Paused":state==="error"?"That voice could not play":"Ready"}});
const readingLoop=new ConversationLoop({onEcho:()=>{},onState:(state,index)=>{loopArcs("#reading",state);const n=$("#reading-loop-state"),button=$("#reading-echo");if(n)n.textContent=state==="speaking"?`Playing sentence ${(index??0)+1} of ${readingPassage?.sentences.length||0}`:state==="imitate"?"Your turn — echo it":state==="paused"?"Paused":state==="error"?"That voice could not play":"Ready";if(button){const active=state==="speaking"||state==="imitate"||state==="paused";button.querySelector(".label").textContent=state==="paused"?"Resume":active?"Pause":"Start echo";button.querySelector("svg path").setAttribute("d",active&&state!=="paused"?PAUSE_ICON:PLAY_ICON);button.setAttribute("aria-pressed",String(active))}}});
// Practice has one start screen and three other ways in — Discussion, Reading
// and Extract from text — reached from the "Or practise another way" rows and
// pushed with a back arrow, like the study tool. There is no mode bar. The
// composer is the same component everywhere; only its label and verb change.
function setPracticeMode(mode,{route=true}={}){discussionMode=mode==="discussion";readingMode=mode==="reading";extractMode=mode==="extract";queueMicrotask(()=>{try{renderNavTools()}catch{}});saveWorkspace({discussionMode,readingMode,extractMode});if(route)syncRoute({view:"practice",discussionMode,readingMode,extractMode});$("#discussion").hidden=!discussionMode;$("#reading").hidden=!readingMode;$("#extract-text").hidden=!extractMode;const pushed=discussionMode||readingMode||extractMode;$("#welcome").hidden=pushed||!!current;$("#practice").hidden=pushed||!current;$(".dock").hidden=extractMode;$(".dock").classList.toggle("discussion-dock",discussionMode||readingMode);if(document.body.dataset.view==="practice"&&!isWide())document.querySelector("header").hidden=pushed;renderComposerCopy();if(extractMode)$("#extract-passage").focus();loop.stop();discussionLoop.stop();readingLoop.stop()}
// One composer, one place for its words. Discussion asks for a scene until it
// starts; Reading asks for a text, then another; the verb says what will happen.
function composerLabel(){return discussionMode?(discussionTurns.length?"Your reply":"The scene"):readingMode?(readingPassage?"Another text":"What do you want to read?"):"What do you want to say?"}
function composerPlaceholder(){return discussionMode?(discussionTurns.length?"Say it, or type it":"Where are we, who am I talking to?"):readingMode?"A topic, a level, a style…":t("Enter a sentence in {language}",{language:t(languageName(inputLang))})}
function composerVerb(){return discussionMode?(discussionTurns.length?"Send":"Begin"):readingMode?"Write":"Translate"}
function renderComposerCopy(){$("#composer-label").textContent=composerLabel();$("#english-input").placeholder=composerPlaceholder();const verb=composerVerb();$("#translate .label").textContent=verb;$("#translate").setAttribute("aria-label",verb)}
// Back to the start screen: the loop is a session, the sentence stays in the Library.
function showStart(){loop.stop();current=null;renderSentence();setPracticeMode("sentence");renderWelcome()}
function renderDiscussion(){if(discussionMode)renderComposerCopy();const list=$("#discussion-turns");list.replaceChildren(...discussionTurns.map(turn=>{const li=document.createElement("li");li.className="discussion-turn "+turn.role;const bubble=document.createElement("div");bubble.className="discussion-bubble";const ja=document.createElement("p");ja.className="discussion-japanese";ja.lang=targetLang();ja.innerHTML=rubyHtml(turn.target);enableVocabulary(ja,turn.target,targetLang(),turn);const en=document.createElement("p");en.className="discussion-translation";en.textContent=turn.source;en.hidden=!$("#discussion-english").checked;const actions=document.createElement("div");actions.className="discussion-message-actions";const save=document.createElement("button");save.type="button";save.className="plain discussion-save";save.textContent=turn.saved?"Saved ✓":"Save to Library";save.disabled=!!turn.saved;save.onclick=async()=>{save.disabled=true;const previous=save.textContent;save.textContent="Saving…";try{await saveDiscussionTurn(turn,{sourceLang:sourceLang(),targetLang:targetLang(),save:saveSentence});turn.saved=true;save.textContent="Saved ✓";refreshDueBadge();toast("Saved to your library.")}catch(error){save.disabled=false;save.textContent=previous;toast(sheetError(error),5000)}};actions.append(save);bubble.append(ja,en,actions);li.append(bubble);return li}));$("#discussion-live").hidden=!discussionTurns.length;$("#discussion-setup").hidden=!!discussionTurns.length;const live=discussionTurns.length>0;$("#discussion-head-title").textContent=live?discussionScenario:"Discussion";$("#discussion-head-sub").textContent=live?"Discussion · "+discussionTurns.length+(discussionTurns.length===1?" turn":" turns"):"Practice · another way";requestAnimationFrame(()=>{if(discussionTurns.length)list.lastElementChild?.scrollIntoView({block:"nearest",behavior:"smooth"})})}
function playDiscussion(){if(discussionLoop.running){discussionLoop.togglePause();return}const pick=policy=>{if(!voices.length)return null;if(policy==="random")return voices[Math.floor(Math.random()*voices.length)];if(policy==="default")return voices.find(v=>v.default)||voices[0];return voices[Number(policy)]||voices[0]};discussionLoop.playConversation(discussionTurns.map(t=>({text:t.target,role:t.role})),{voiceFor:turn=>pick(turn.role==="ai"?$("#discussion-voice-ai").value:$("#discussion-voice-user").value),rate:Number($("#rate").value),lang:targetLang()})}
async function beginDiscussion(){if($("#translate").disabled)return;const typed=$("#english-input").value;discussionScenario=$("#english-input").value.trim()||"An everyday conversation";$("#english-input").value="";$("#discussion-status").textContent="Starting…";$("#translate").disabled=true;try{const out=await discuss({scenario:discussionScenario,history:[]},{...settings,sourceLang:sourceLang(),targetLang:targetLang()});discussionTurns=[{role:"ai",...out.ai}];renderDiscussion();playDiscussion();$("#discussion-status").textContent=""}catch(e){if(!$("#english-input").value.trim())$("#english-input").value=typed;$("#discussion-status").textContent=e.message}finally{$("#translate").disabled=false}}
async function replyDiscussion(){const message=$("#english-input").value.trim();if(!message)return;discussionLoop.stop();$("#discussion-status").textContent="Replying…";$("#translate").disabled=true;try{const out=await discuss({scenario:discussionScenario,message,history:discussionTurns},{...settings,sourceLang:sourceLang(),targetLang:targetLang()});discussionTurns.push({role:"user",...out.user},{role:"ai",...out.ai});$("#english-input").value="";renderDiscussion();playDiscussion();$("#discussion-status").textContent=""}catch(e){$("#discussion-status").textContent=e.message}finally{$("#translate").disabled=false}}
const PREFS_CACHE="jp-echo-prefs",PREFS_KEY="./reminder";
const isStandalone=()=>matchMedia("(display-mode: standalone)").matches||navigator.standalone===true;
const canSyncInBackground=()=>"serviceWorker" in navigator&&"PeriodicSyncManager" in window;
// Echo has no server, so nothing can be pushed. The service worker is woken by
// Periodic Background Sync where that exists; everywhere else the check runs
// when the app is opened. Say which, rather than promise either.
// The line under the toggle says what this device can do (decision 1, revised
// in October): never a promised push — Echo has no server and sends nothing.
function reminderReach(){
  const tail=" — Echo has no server and sends nothing.";
  if(!("Notification" in window))return "On this device: this browser cannot show notifications, so this does nothing here"+tail;
  if(canSyncInBackground())return isStandalone()?"On this device: your device wakes Echo to check, so a reminder arrives near the time you picked"+tail:"On this device: install Echo and your device will wake it to check. Until then it can only check when you open it"+tail;
  if(/iphone|ipad|ipod/i.test(navigator.userAgent)&&!isStandalone())return "On this device: add Echo to the Home Screen first. Even then this browser only checks when Echo is open, so a reminder can only arrive on a day you open the app"+tail;
  return "On this device: Echo checks when it is opened. This browser does not wake it in the background, so a reminder can only arrive on a day you open the app"+tail;
}
async function readReminderPrefs(){try{const cache=await caches.open(PREFS_CACHE),response=await cache.match(PREFS_KEY);return response?await response.json():null}catch{return null}}
async function writeReminderPrefs(){try{const cache=await caches.open(PREFS_CACHE);
  await cache.put(PREFS_KEY,new Response(JSON.stringify({enabled:!!settings.remind,time:settings.remindTime||DEFAULT_TIME,lastShownAt:Number(settings.remindLastShownAt)||0}),{headers:{"Content-Type":"application/json"}}))}catch{}}
async function syncReminderSchedule(){
  if(!("serviceWorker" in navigator))return;
  try{const registration=await navigator.serviceWorker.ready;
    if(!registration.periodicSync)return;
    if(!settings.remind)return registration.periodicSync.unregister(REMINDER_TAG).catch(()=>{});
    const status=await navigator.permissions.query({name:"periodic-background-sync"}).catch(()=>null);
    if(!status||status.state==="granted")await registration.periodicSync.register(REMINDER_TAG,{minInterval:6*60*60*1000})}catch{}}
async function enableReminders(){
  if(!("Notification" in window))return false;
  if(Notification.permission==="granted")return true;
  if(Notification.permission==="denied")return false;
  return await Notification.requestPermission()==="granted"}
async function remindOnOpen(){
  if(!("Notification" in window)||Notification.permission!=="granted"||!settings.remind)return;
  const stored=await readReminderPrefs();
  if(stored&&Number(stored.lastShownAt)>(Number(settings.remindLastShownAt)||0))settings.remindLastShownAt=Number(stored.lastShownAt);
  const due=dueSentences((await listSentences()).map(item=>ensureSchedule(item))).length;
  if(!shouldRemind({enabled:true,time:settings.remindTime||DEFAULT_TIME,lastShownAt:settings.remindLastShownAt,due}))return;
  try{const registration=await navigator.serviceWorker.ready;
    await registration.showNotification("Echo",{body:reminderText(due),tag:REMINDER_TAG,icon:"./icon-192.png",badge:"./icon-192.png",data:{view:"review"}});
    settings.remindLastShownAt=Date.now();storePreference("jp-echo-settings",JSON.stringify(settings));writeReminderPrefs()}catch{}}
const PROVIDER_NAMES={deepseek:"DeepSeek",google:"Gemini",openai:"OpenAI",anthropic:"Anthropic",local:"your local model"};
// The page that actually mints the key, not the marketing front door.
// Gemini is the default for someone arriving with nothing, but a stored key
// outranks it: changing the default must not tell an existing DeepSeek user to
// go and get a Gemini key.
function defaultProvider(){
  if(settings.provider)return settings.provider;
  const keys=settings.providerKeys||{};
  for(const name of ["google","deepseek","openai","anthropic"])if(keys[name])return name;
  if(settings.apiKey)return "deepseek";
  if(settings.localEndpoint)return "local";
  return "google";
}
const PROVIDER_KEY_URLS={google:"https://aistudio.google.com/apikey",deepseek:"https://platform.deepseek.com/api_keys",
  openai:"https://platform.openai.com/api-keys",anthropic:"https://console.anthropic.com/settings/keys"};
const ICONS={
  alert:'<svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true"><circle cx="9" cy="9" r="7.6" stroke="currentColor" stroke-width="1.4"/><path d="M9 5v5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><circle cx="9" cy="12.6" r="1" fill="currentColor"/></svg>',
  failed:'<svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true"><path d="M9 1.6 16.8 15H1.2L9 1.6Z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><path d="M9 6.6v3.6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><circle cx="9" cy="12.6" r="1" fill="currentColor"/></svg>',
  offline:'<svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true"><path d="M1.4 6.4a11 11 0 0 1 15.2 0M4.2 9.6a7 7 0 0 1 9.6 0M7 12.8a3 3 0 0 1 4 0" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/><path d="M2.2 2.2 15.8 15.8" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>',
  flag:flagSvg,
  voice:'<svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true"><path d="M2 6.6h3l4-3.2v11.2l-4-3.2H2V6.6Z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><path d="M12.4 6.2 16 9.8M16 6.2l-3.6 3.6" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>'};
// One shape for every blocked state: a hairline box, a mark, what happened, and
// the one action that fixes it. See Messages.dc.html.
function notice({icon,title,copy,alert=false,link,actions=[]}){
  const node=document.createElement("div");
  node.className="notice"+(alert?" alert":"");
  node.innerHTML=ICONS[icon]+'<div class="notice-body"><span class="notice-title"></span><span class="notice-copy"></span></div>';
  node.querySelector(".notice-title").textContent=title;
  node.querySelector(".notice-copy").textContent=copy;
  const body=node.querySelector(".notice-body");
  if(link){const button=document.createElement("button");button.type="button";button.className="notice-link";button.textContent=link.label;button.onclick=link.onClick;body.append(button)}
  if(actions.length){const row=document.createElement("div");row.className="notice-actions";
    for(const action of actions){const button=document.createElement("button");button.type="button";button.className=action.outline?"outline":"";button.textContent=action.label;button.onclick=action.onClick;row.append(button)}
    body.append(row)}
  return node}
function providerKey(provider=settings.provider||"deepseek"){return settings.providerKeys?.[provider]||(provider==="deepseek"?settings.apiKey:"")||""}
function hasTranslator(){const provider=settings.provider||"deepseek";return provider==="local"?!!settings.localEndpoint:!!providerKey(provider)}
function renderPracticeNotices(){const host=$("#practice-notices"),connected=hasTranslator();
  document.body.classList.toggle("no-key",!connected);
  $("#welcome-lede").textContent=connected?t("Enter one {language} sentence below to start a shadowing loop.",{language:t(languageName(sourceLang()))}):t("Add a translator and this starts working.");
  $("#english-input").disabled=!connected;$("#translate").disabled=!connected;$("#microphone").disabled=!connected||!dictationReady;
  host.replaceChildren();
  if(!connected)host.append(notice({icon:"alert",alert:true,title:"No translator connected",
    copy:"Echo can play and review what you already have, but it cannot make new sentences yet.",
    link:{label:"Add a key — takes a minute",onClick:()=>showView("setup")}}));
  else if(translationFailure)host.append(notice({icon:"failed",alert:true,title:translationFailure.title,copy:translationFailure.copy,
    actions:[{label:"Try again",onClick:()=>{translationFailure=null;performTranslation()}},{label:"Check the key",outline:true,onClick:()=>openSettings("ai")}]}));
  else if(!navigator.onLine)host.append(notice({icon:"offline",title:"You're offline",
    copy:"Practising and reviewing carry on as normal. New translations will wait until you're back."}));
  // Only after a playback attempt actually failed. An empty getVoices() list is
  // not proof the device has none: Android fills it in late, and browsers with
  // fingerprinting protection hand back an empty list on purpose. Echo names the
  // language it wants and lets the platform choose, rather than refusing to try.
  else if(voiceFailed)host.append(voiceNotice())}
function voiceNotice(){return notice({icon:"voice",alert:true,title:t("That voice could not play"),
  copy:t("Echo speaks with your device's own voices, and this one has no {language} voice to speak with. Add one in your system settings, then come back.",{language:t(languageName(targetLang()))}),
  link:{label:t("How do I add a voice?"),onClick:()=>{openSettings();$("#voice-help").open=true;$("#voice-help").scrollIntoView({block:"center"})}}})}
// The detail and review screens report the loop through an sr-only line, so a
// failure there was silent: the icon flicked back to a triangle and nothing
// else happened, which reads as a dead button. They get the notice too.
function renderVoiceNotices(){for(const id of ["#sentence-notices","#review-notices"]){const host=$(id);if(!host)continue;
  host.replaceChildren();if(voiceFailed)host.append(voiceNotice())}}
const WORKSPACE_KEY="jp-echo-workspace";
const workspace=()=>{try{return JSON.parse(localStorage.getItem(WORKSPACE_KEY)||"{}")}catch{return {}}};
function renderReading(){const host=$("#reading-text");host.innerHTML="";$("#reading-empty").hidden=!!readingPassage;$("#reading-controls").hidden=!readingPassage;$("#reading-echo").hidden=!readingPassage;$("#reading-hint").hidden=!readingPassage;if(readingMode)renderComposerCopy();$("#reading-title").textContent=readingPassage?readingPassage.title:"Reading";$("#reading-head-sub").textContent=readingPassage?"Reading · another way":"Practice · another way";if(!readingPassage)return;readingPassage.sentences.forEach((sentence,index)=>{const row=document.createElement("div");row.className="reading-sentence"+(readingSelected===index?" selected":"");row.dataset.index=index;const text=document.createElement("button");text.type="button";text.className="reading-sentence-text";const target=$("#reading-furigana").checked?rubyHtml(sentence.target):escapeText(stripFurigana(sentence.target));text.innerHTML='<span class="reading-japanese">'+target+'</span>'+($("#reading-english").checked?'<span class="reading-english">'+escapeText(sentence.source)+'</span>':"");enableVocabulary(text.querySelector(".reading-japanese"),sentence.target,targetLang(),sentence);text.onclick=()=>{readingSelected=index;renderReading()};row.append(text);if(sentence.saved){const saved=document.createElement("span");saved.className="reading-save saved";saved.textContent="Saved ✓";row.append(saved)}else if(readingSelected===index){const save=document.createElement("button");save.type="button";save.className="reading-save";save.textContent="Save to Library";save.onclick=async()=>{save.disabled=true;save.textContent="Saving…";try{await saveReadingSentence(index)}catch(e){save.disabled=false;save.textContent="Save to Library";$("#reading-status").textContent=e.message}};row.append(save)}host.append(row)})}
async function saveReadingSentence(index){const s=readingPassage?.sentences[index];if(!s||s.saved)return;const made=createSentence(s.source,{casual:s.target,polite:s.target},new Date(),undefined,{sourceLang:sourceLang(),targetLang:targetLang()});await saveSentence(made);s.saved=true;renderReading();toast("Saved to your library.")}
async function generateReadingMode(){const prompt=$("#english-input").value.trim();if(!prompt)return;$("#translate").disabled=true;$("#reading-status").textContent="Writing…";try{readingPassage=await generateReading({prompt},{...settings,sourceLang:sourceLang(),targetLang:targetLang()});readingSelected=-1;$("#english-input").value="";renderReading();$("#reading-status").textContent=""}catch(e){$("#reading-status").textContent=e.message}finally{$("#translate").disabled=false}}
function playReading(){if(!readingPassage?.sentences.length)return;if(readingLoop.running){readingLoop.togglePause();return}const policy=settings.voice||"default",pick=()=>{if(!voices.length)return null;if(policy==="random")return voices[Math.floor(Math.random()*voices.length)];if(policy==="default")return voices.find(v=>v.default)||voices[0];return voices[Number(policy)]||voices[0]};readingLoop.playConversation(readingPassage.sentences.map(s=>({role:"ai",text:s.target})),{lang:targetLang(),rate:Number($("#rate").value),voiceFor:pick})}

function saveWorkspace(patch={}){const next={...workspace(),view:document.body.dataset.view||"practice",discussionMode,mapQuery:$("#map-search")?.value||"",historyQuery:$("#history-search")?.value||"",mapView:settings.mapView||"kanji",...patch};try{storePreference(WORKSPACE_KEY,JSON.stringify(next))}catch{/* Navigation must work even when browser storage is full or unavailable. */}return next}
let applyingRoute=false;
function navigationState(patch={}){return {view:document.body.dataset.view||"practice",moraSection,searchQuery:$("#search-input")?.value||"",discussionMode,readingMode,extractMode,mapView:settings.mapView||"kanji",kanjiGroup:settings.kanjiGroup||"jlpt",mapQuery:$("#map-search")?.value||"",historyQuery:$("#history-search")?.value||"",historyFilter:$("#history-filter")?.value||"all",historyOrder:$("#history-order")?.value||"created",historyDirection:$("#history-direction")?.value||"desc",sentenceId:detail?.id||null,settingsPage,...patch}}
function syncRoute(patch={},replace=false){if(applyingRoute)return;const url=routeFor(navigationState(patch));if(location.pathname+location.search===url)return;history[replace?"replaceState":"pushState"]({echo:true},"",url)}

const wide=matchMedia("(min-width:1024px)");
const isWide=()=>wide.matches;
const VIEW_TITLES={review:"Review",library:"Library"};
function showView(name,{route=true}={}){if(name==="map"&&targetLang()!=="ja")name="library";if(name!=="radio")stopRadio();if(name!=="practice")resetSession();if(name!=="session")stopReviewListening();speechSynthesis.cancel();
  $("#main-view").hidden=name!=="practice";$("#review-home").hidden=name!=="review";$("#history-view").hidden=!(name==="library"||(name==="sentence"&&isWide()));$("#review-view").hidden=name!=="session";$("#sentence-view").hidden=name!=="sentence";$("#onboard-view").hidden=name!=="onboard";$("#setup-view").hidden=name!=="setup";$("#map-view").hidden=name!=="map";$("#mora-view").hidden=name!=="mora";$("#radio-view").hidden=name!=="radio";$("#notes-view").hidden=name!=="notes";$("#saved-view").hidden=name!=="saved";$("#drill-view").hidden=name!=="drill";if(name!=="drill")drill=null;$("#search-view").hidden=name!=="search";$("#settings-view").hidden=name!=="settings";if(name!=="settings")settingsStack=[];$("#settings-nav")?.toggleAttribute("aria-current",name==="settings");if(name!=="settings"&&$("#ai-show-key")?.getAttribute("aria-pressed")==="true")$("#ai-show-key").click();
  const solo=name==="onboard"||name==="setup"||((name==="session"||name==="sentence"||name==="saved"||name==="map"||name==="mora"||name==="drill"||name==="radio"||name==="notes"||name==="settings")&&!isWide());document.querySelector("header").hidden=solo||(name==="search"&&!isWide())||(name==="practice"&&(discussionMode||readingMode||extractMode)&&!isWide());$("#tabs").hidden=solo&&name!=="sentence"&&name!=="notes"&&name!=="saved";
  $("#view-title").textContent=VIEW_TITLES[name]||"";$("#view-title").hidden=!VIEW_TITLES[name];document.querySelector(".brand").hidden=!!VIEW_TITLES[name];
  $("#discussion-play").onclick=playDiscussion;$("#discussion-english").onchange=renderDiscussion;$("#discussion-new").onclick=()=>{discussionLoop.stop();discussionTurns=[];discussionScenario="";renderDiscussion();$("#english-input").value="";$("#english-input").focus()};$("#reading-furigana").onchange=renderReading;$("#reading-english").onchange=renderReading;$("#reading-echo").onclick=playReading;
for(const tab of document.querySelectorAll(".tab[data-view]")){const on=tab.dataset.view===name||((name==="session"||name==="radio")&&tab.dataset.view==="review")||((name==="sentence"||name==="map"||name==="notes"||name==="saved")&&tab.dataset.view==="library");tab.classList.toggle("current",on);tab.setAttribute("aria-current",on?"page":"false")}
  // Settings sits in the desktop sidebar as a fourth row without a data-view; it is current on the Settings route.
  {const settingsNav=$("#settings-nav");if(settingsNav){const on=name==="settings";settingsNav.classList.toggle("current",on);settingsNav.setAttribute("aria-current",on?"page":"false")}}
  document.body.dataset.view=name;scrollTo(0,0);renderSidePanel();
  saveWorkspace({view:name});if(route)syncRoute({view:name});queueMicrotask(()=>{try{renderNavTools()}catch{}});if(name==="library"||(name==="sentence"&&isWide()))renderHistory();else if(name==="map")renderMap();else if(name==="mora")renderMora();else if(name==="radio")renderRadio();else if(name==="notes")renderNotes();else if(name==="saved")renderSaved();else if(name==="drill")startMoraDrill();else if(name==="search")renderSearch();else if(name==="review")renderReviewHome();else if(name==="practice"){renderPracticeNotices();renderWelcome()}else if(name==="setup")resetSetupForm()}
// The study tool: the wall of joyo kanji, the dictionary and the list of grammar points,
// read off your library every time the screen opens. Coverage is never
// stored, so a sentence added or deleted moves the wall at once, and nothing
// here is scheduled or graded.
const MORA_ROWS=[["あ","い","う","え","お"],["か","き","く","け","こ"],["さ","し","す","せ","そ"],["た","ち","つ","て","と"],["な","に","ぬ","ね","の"],["は","ひ","ふ","へ","ほ"],["ま","み","む","め","も"],["や",null,"ゆ",null,"よ"],["ら","り","る","れ","ろ"],["わ",null,null,null,"を"],["ん"]];
// The Mora board (Mora.dc.html): with English on, a · i · u · e · o head the columns and each row is labelled by its first kana.
// The mora table (Mora.dc.html): one cell per sound, the same anchor every
// time. A cell is a button: it says the mora and its anchor. "Test yourself"
// hides the anchors until a cell is tapped. The voiced rows below reuse the
// base anchor as a giant (゛) or a balloon (゜), so there are no new images to learn.
const MORA_VOICED_ROWS=[["が","ぎ","ぐ","げ","ご"],["ざ","じ","ず","ぜ","ぞ"],["だ","ぢ","づ","で","ど"],["ば","び","ぶ","べ","ぼ"],["ぱ","ぴ","ぷ","ぺ","ぽ"]];
const MORA_YOON_ROWS=["き","ぎ","し","じ","ち","に","ひ","び","ぴ","み","り"].map(base=>["ゃ","ゅ","ょ"].map(small=>base+small));
const MORA_SMALL={"ゃ":"や","ゅ":"ゆ","ょ":"よ"};
const moraRevealed=new Set();
// What a cell shows: the anchor word, its reading, English and picture, and
// the 巨大/風船 mark for a voiced or p-sound. A combined sound uses its own anchor
// (MORA_YOON) or, without one, its two fused anchors.
function moraAnchorInfo(mora){
  const first=mora[0],small=mora[1],[base,mark]=MORA_VOICED[first]||[first,null];
  if(small){const own=MORA_YOON[base+small];if(own){const [kanji,reading,gloss,icon]=own;return {kanji,reading,gloss,icon,mark,speak:reading}}
    const a=MORA_MNEMONIC_META[base],b=MORA_MNEMONIC_META[MORA_SMALL[small]];return {kanji:a[0]+"＋"+b[0],reading:a[1]+"・"+b[1],gloss:a[2]+" + "+b[2],icon:"",mark,speak:a[1]+"、"+b[1]}}
  const [kanji,reading,gloss,icon]=MORA_MNEMONIC_META[base];return {kanji,reading,gloss,icon,mark,speak:reading}}
// Mora cells (MoraCompact, MoraVoiced): the kana, the drawn picture, the
// anchor (巨大な / 風船の in seal for ゛/゜) and its English, with the one
// corner mark. Each cell is #<kana>, so a note's anchor strip can land on it.
function moraTable(host,rows,{pictures,furigana,english,quiz},columns=["a","i","u","e","o"],{rowLabels=false}={}){host.classList.toggle("labelled",english);host.classList.toggle("with-labels",rowLabels);host.style.setProperty("--mora-columns",String(columns.length));
  const head=el("div","mora-row mora-head");head.setAttribute("aria-hidden","true");head.innerHTML=(rowLabels?"<span></span>":"")+columns.map(v=>"<span>"+v+"</span>").join("");
  host.replaceChildren(...(english?[head]:[]),...rows.map(row=>{const line=el("div","mora-row");
    // MoraCombined: each row is labelled with the sound it starts from.
    if(rowLabels){const label=el("span","mora-row-label",(row.find(Boolean)||"")[0]||"");label.setAttribute("aria-hidden","true");line.append(label)}
    for(const mora of row){if(!mora){line.append(el("div","mora-cell empty"));continue}
      const {kanji,reading,gloss,mark,speak}=moraAnchorInfo(mora),hidden=quiz&&!moraRevealed.has(mora),corner=mark==="巨大"?"giant":mark==="風船"?"balloon":null;
      const cell=el("button","mora-cell"+(hidden?" hidden-anchor":"")+(mark?" voiced":""));cell.type="button";cell.id=mora;
      cell.setAttribute("aria-label",hidden?mora+" — "+t("tap to see its anchor"):mora+" — "+(mark?moraModified(mark,kanji):kanji)+(mark?" ("+(corner==="giant"?t("giant"):t("as a balloon"))+")":""));
      cell.append(el("span","mora-kana",mora));
      // A combined sound with no anchor of its own fuses two: both pictures,
      // side by side with ＋, and a FUSED tag (MoraCombined), so no cell is blank.
      const fused=mora.length>1&&!moraPicture(mora);if(fused)cell.classList.add("fused");
      if(!hidden){const picture=pictures?moraPicture(mora):null;if(picture)cell.insertAdjacentHTML("beforeend",themedPictureHtml(picture,{size:30,className:"mora-picture"}));
        else if(pictures&&fused){const first=moraPicture(moraBase(mora).key[0]),second=moraPicture(MORA_SMALL[mora[1]]);if(first&&second)cell.insertAdjacentHTML("beforeend",'<span class="mora-fused-pictures">'+themedPictureHtml(first,{size:24})+'<span class="mora-fused-plus" aria-hidden="true">＋</span>'+themedPictureHtml(second,{size:24})+"</span>")}
        if(fused)cell.insertAdjacentHTML("beforeend",'<span class="mora-fused-tag" aria-hidden="true">'+escapeText(t("fused"))+"</span>");
        const word=el("span","mora-word"+([...kanji].length>3?" long":""));if(mark)word.append(el("span","mora-modifier",mark==="巨大"?"巨大な":"風船の"));word.append(document.createTextNode(kanji));cell.append(word);
        if(furigana)cell.append(el("span","mora-reading",reading));
        if(english)cell.append(Object.assign(el("span","mora-english",gloss),{lang:"en"}))}
      if(corner)cell.insertAdjacentHTML("beforeend",cornerMarkHtml(corner));
      cell.classList.toggle("open",mora===moraOpen);
      cell.onclick=()=>{loop.stop();discussionLoop.stop();readingLoop.stop();
        const voice=voices[Number($("#voice").value)]||voices[0]||null;speakOnce(mora+"、"+speak,{voice,rate:Number($("#rate").value)||1});
        moraOpen=mora;if(hidden)moraRevealed.add(mora);renderMora()};
      line.append(cell)}
    return line}))}
// Four sections behind one segmented control, the section in the URL.
let moraSection="base",moraOpen="あ";
const MORA_SECTION_COUNTS={base:()=>t("46 anchors · version 5"),voiced:()=>t("25 voiced · same anchors, marked"),combined:()=>t("{n} combined · one anchor each",{n:MORA_YOON_ROWS.flat().length}),specials:()=>t("っ · ん · を · the marks")};
function renderMora(){const options={pictures:$("#mora-show-pictures").checked,furigana:$("#mora-show-furigana").checked,english:$("#mora-show-english").checked,quiz:$("#mora-quiz").checked};
  for(const tab of document.querySelectorAll("#mora-sections [data-section]"))tab.setAttribute("aria-selected",String(tab.dataset.section===moraSection));
  for(const section of MORA_SECTIONS)$("#mora-section-"+section).hidden=section!==moraSection;
  $("#mora-count").textContent=MORA_SECTION_COUNTS[moraSection]();
  renderMoraDetail(options);
  moraTable($("#mora-table"),MORA_ROWS,options);moraTable($("#mora-voiced-table"),MORA_VOICED_ROWS,options);moraTable($("#mora-yoon-table"),MORA_YOON_ROWS,options,["ya","yu","yo"],{rowLabels:true});renderMoraSpecials()}
// MoraSpecials: small っ (its next anchor twice), ん and を with their
// pictures, and the marks as rows that open the section that shows them.
function renderMoraSpecials(){const picture=(kana,size)=>{const p=moraPicture(kana);return p?themedPictureHtml(p,{size,alt:moraAnchorInfo(kana).gloss}):""};
  $("#mora-special-tte").innerHTML=picture("き",30)+'<span lang="ja">木</span><span class="mora-special-arrow" aria-hidden="true">→</span>'+picture("て",30)+picture("て",30)+'<span lang="ja">手 ×2</span>';
  for(const kana of ["ん","を"]){const host=$("#mora-special-"+(kana==="ん"?"n":"wo"));if(!host.dataset.done){host.insertAdjacentHTML("afterbegin",picture(kana,44));host.dataset.done="1"}}}
function saveMoraDisplay(){settings.moraPictures=$("#mora-show-pictures").checked;settings.moraFurigana=$("#mora-show-furigana").checked;settings.moraEnglish=$("#mora-show-english").checked;storePreference("jp-echo-settings",JSON.stringify(settings));renderMora()}
// A cell link (#<kana>) lands on its cell and briefly marks it.
function showMoraCell(kana){const cell=document.getElementById(kana);if(!cell||!cell.classList.contains("mora-cell"))return;cell.scrollIntoView({block:"center"});cell.classList.add("landed");setTimeout(()=>cell.classList.remove("landed"),1600)}
function openMoraCell(href){const url=new URL(href,location.origin),section=url.searchParams.get("section")||"base",kana=decodeURIComponent(url.hash.slice(1));
  for(const dialog of document.querySelectorAll("dialog[open]"))dialog.close();
  moraSection=MORA_SECTIONS.includes(section)?section:"base";showView("mora");history.replaceState(history.state,"",location.pathname+location.search+"#"+encodeURIComponent(kana));requestAnimationFrame(()=>showMoraCell(kana))}
document.addEventListener("click",event=>{const link=event.target.closest?.("a.anchor-cell");if(!link)return;event.preventDefault();openMoraCell(link.getAttribute("href"))});
const tool={open:null,chip:"all",more:new Set()};
const familyBrowse={theme:"all",openTheme:null,sentences:[]};
const familyDictionaryState={character:null,level:"all"};
const el=(tag,cls,text)=>{const node=document.createElement(tag);if(cls)node.className=cls;if(text!=null)node.textContent=text;return node};
const CHEVRON='<svg width="14" height="9" viewBox="0 0 14 9" fill="none" aria-hidden="true"><path d="m1.5 1.5 5.5 5.5 5.5-5.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const TICK='<svg width="12" height="10" viewBox="0 0 12 10" fill="none" aria-hidden="true"><path d="m1.5 5 3 3 6-6.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const RIGHT='<svg width="8" height="13" viewBox="0 0 8 13" fill="none" aria-hidden="true"><path d="m1.5 1.5 5 5-5 5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const STATE_LABELS={learned:"learned",met:"in a sentence",unmet:"not met yet",used:"used",unused:"not used yet"};
const toolHalf=()=>settings.mapView==="words"?"words":hasGrammar()&&settings.mapView==="grammar"?"grammar":"kanji";
const sentencesPhrase=n=>n===1?t("1 sentence"):t("{n} sentences",{n:n.toLocaleString()});
const inYours=n=>n===1?t("in 1 of your sentences"):t("in {n} of your sentences",{n:n.toLocaleString()});
function bar(learnedN,metN,total){const wrap=el("span","bar");const a=el("span","bar-learned"),b=el("span","bar-met");
  a.style.width=(total?100*learnedN/total:0).toFixed(2)+"%";b.style.width=(total?100*(metN-learnedN)/total:0).toFixed(2)+"%";wrap.append(a,b);return wrap}
function legend(rows){const list=el("ul","legend");for(const [cls,label,n] of rows){const li=el("li");const sw=el("span","swatch "+cls);if(cls==="learned")sw.innerHTML=TICK;li.append(sw,document.createTextNode(label+" — "+n.toLocaleString()));list.append(li)}return list}
async function renderMap(){
  const sentences=await listSentences();savedIds=await savedWordIds();renderCustomReferences();
  $("#map-from").textContent=sentences.length===1?t("From your 1 sentence"):t("From your {n} sentences",{n:sentences.length.toLocaleString()});
  const half=toolHalf();$("#map-tab-grammar").hidden=!hasGrammar();
  for(const button of document.querySelectorAll("#map-toggle [role=tab]")){const on=button.dataset.map===half;button.setAttribute("aria-selected",String(on));button.tabIndex=on?0:-1}
  $("#map-search").placeholder=half==="kanji"?t("Kanji, reading, or meaning"):half==="words"?t("Word, reading, or meaning"):t("Point, particle, or meaning");
  $("#map-search-hint").textContent=half==="kanji"?t("Paste one you saw in the wild, handwrite it with your keyboard’s Japanese input, or type がく, gaku or study."):half==="words"?t("Type ねこ, neko or cat, or paste 猫. The dictionary is on the device, so this works with no connection."):t("Type てしまう, te shimau, or what it does — regret, completion.");
  $("#map-results-order").textContent=half==="words"?t("Best match first"):t("Band order");
  const query=$("#map-search").value.trim();$("#map-search-clear").hidden=!query;
  $("#map-results").hidden=!query;$("#map-kanji").hidden=!!query||half!=="kanji";$("#map-words").hidden=!!query||half!=="words";$("#map-grammar").hidden=!!query||half!=="grammar";
  if(query)return renderLookup(query,sentences);
  $("#map-results-list").replaceChildren();$("#map-not-joyo").hidden=true;
  if(half==="grammar")return renderGrammar(sentences);
  if(half==="words")return renderWords(sentences);
  renderKanjiWall(sentences);
}
let familyCatalogue=null;
function renderKanjiWall(sentences){
  const cover=kanjiCoverage(sentences),known=kanjiLearned(sentences);
  // Grouped by meaning, the wall is the curriculum's parent kanji in ten
  // topics; until the catalogue has loaded it stays on the JLPT wall.
  const meaning=settings.kanjiGroup==="meaning";
  if(meaning&&!familyCatalogue)loadFamilyCurriculum().then(catalogue=>{familyCatalogue=catalogue;if(settings.kanjiGroup==="meaning"&&document.body.dataset.view==="map")renderMap()}).catch(()=>{});
  const topics=meaning&&familyCatalogue?familyTopics(familyCatalogue):null;
  const wall=topics?new Set(topics.flatMap(topic=>topic.chars)):null,total=wall?wall.size:KANJI_TOTAL;
  const met=wall?[...wall].filter(c=>cover.has(c)).length:cover.size,learnedN=wall?[...wall].filter(c=>known.has(c)).length:known.size;
  const card=$("#kanji-summary");card.replaceChildren();
  card.append(el("span","overline",wall?t("{n} parent kanji, grouped by meaning",{n:total.toLocaleString()}):t("The jōyō {n}, banded by JLPT",{n:KANJI_TOTAL.toLocaleString()})));
  const line=el("p","summary-line");line.append(el("strong",null,learnedN.toLocaleString()),el("span",null,t("learned, {met} met",{met:met.toLocaleString()})));
  card.append(line,bar(learnedN,met,total));
  if(wall){card.append(el("p","copy",t("Each parent kanji heads a family of words that share it — 行 gives 銀行, 旅行, 行動. Same cells, same states as the JLPT wall; tap one for its family, its prepared sentences and every word that contains it.")));
    const host=$("#map-bands");host.replaceChildren();
    for(const topic of topics)host.append(renderKanjiBand({...topic,preview:t("{n} families",{n:topic.families.length})+" · "+topic.chars.slice(0,9).join("")+(topic.chars.length>9?"…":"")},cover,known));
    familyBrowse.sentences=sentences;applyKanjiGroup();return}
  card.append(legend([["learned",t("Learned"),learnedN],["met",t("In a sentence"),met-learnedN],["",t("Not met yet"),KANJI_TOTAL-met]]));
  const copy=el("p","copy");
  if(sentences.length){copy.append(t("A kanji is ")+"",el("em",null,t("met")),t(" once one of your sentences uses it, and "),el("em",null,t("learned")),t(" once that sentence reaches review. Nothing here is scheduled or graded on its own — the wall is read off "));
    const link=el("button",null,sentences.length===1?t("your 1 sentence"):t("your {n} sentences",{n:sentences.length.toLocaleString()}));link.type="button";link.onclick=()=>showView("library");copy.append(link,t(", and nothing you do here changes them."))}
  else copy.textContent=t("Add a sentence and the kanji it uses will light up here. Practise a band and Echo opens each kanji in turn, from zero.");
  card.append(copy);
  const host=$("#map-bands");host.replaceChildren();
  for(const band of kanjiBands())host.append(renderKanjiBand(band,cover,known));
  // Families are an optional learning layer above the existing JLPT wall.
  // Browsing never creates review cards.
  familyBrowse.sentences=sentences;
  applyKanjiGroup();
  if($("#family-panel").open)void renderKanjiFamilies(sentences);
}
// Group by (Map.dc.html, MapFamilies.dc.html): one wall, two orders. JLPT
// level shows the banded wall; Meaning shows the same cells by family topic.
// Neither is a second search or a separate panel to find.
function applyKanjiGroup(){const meaning=settings.kanjiGroup==="meaning";
  for(const tab of document.querySelectorAll("#kanji-group [role=tab]")){const on=tab.dataset.group===(meaning?"meaning":"jlpt");tab.setAttribute("aria-selected",String(on));tab.tabIndex=on?0:-1}
  $("#family-panel").hidden=true;$("#map-kanji").classList.toggle("by-meaning",meaning)}
function setKanjiGroup(group){settings.kanjiGroup=group==="meaning"?"meaning":"jlpt";storePreference("jp-echo-settings",JSON.stringify(settings));syncRoute();tool.open=null;tool.chip="all";renderMap()}

// The whole family browser stays closed when the Kanji tab is first entered.
// Inside it, topics behave like the JLPT accordion and reuse the same kanji
// cells, rather than displaying dozens of tall vocabulary-preview rows.
async function renderKanjiFamilies(sentences){
  familyBrowse.sentences=sentences;
  if(!$("#family-panel").open)return;
  const list=$("#family-list"),error=$("#family-error");
  try{
    const catalogue=await loadFamilyCurriculum();
    error.textContent="";
    const select=$("#family-theme");
    if(!select.dataset.ready){
      select.replaceChildren(new Option("All themes","all"),
        ...familyThemes(catalogue).map(theme=>new Option(theme,theme)));
      select.dataset.ready="true";
    }
    select.value=familyBrowse.theme;
    const query=$("#family-search").value.trim();
    const filtered=findFamilies(catalogue,{
      theme:familyBrowse.theme,query,dictionary:REFERENCE_WORDS
    });
    $("#family-count").textContent=filtered.length+" of "+catalogue.families.length+
      " kanji families · tap a kanji to view all its vocabulary";
    const cover=kanjiCoverage(sentences),known=kanjiLearned(sentences);
    const tile=family=>{
      // The exact same kanji tile and learned/seen states as the JLPT wall.
      const cell=kanjiCell(family.kanji,cover,known);
      cell.classList.add("family-kanji-cell");
      cell.title=family.kanji+" · "+family.meaning+" · "+
        familyVocabulary(family,REFERENCE_WORDS).length+" dictionary words";
      return cell;
    };
    const result=document.createDocumentFragment();
    if(query){
      // Search shows all matches directly, without opening every theme.
      const grid=el("div","kanji-grid family-kanji-grid");
      for(const family of filtered)grid.append(tile(family));
      result.append(grid);
    }else{
      const themes=new Map();
      for(const family of filtered){
        if(!themes.has(family.theme))themes.set(family.theme,[]);
        themes.get(family.theme).push(family);
      }
      for(const [theme,families] of themes){
        const section=el("details","family-theme-group");
        section.open=familyBrowse.openTheme===theme;
        const summary=el("summary","family-theme-summary");
        summary.append(
          el("span","family-theme-name",theme),
          el("span","family-theme-count",families.length+" kanji")
        );
        summary.insertAdjacentHTML("beforeend",CHEVRON);
        // Keep just one theme expanded, as with a JLPT level.
        summary.onclick=()=>{
          familyBrowse.openTheme=section.open?null:theme;
          if(!section.open){
            for(const other of list.querySelectorAll(".family-theme-group"))
              if(other!==section)other.open=false;
          }
        };
        const grid=el("div","kanji-grid family-kanji-grid");
        for(const family of families)grid.append(tile(family));
        section.append(summary,grid);
        result.append(section);
      }
    }
    if(!filtered.length)result.append(el("p","hint","No families match this search."));
    list.replaceChildren(result);
  }catch(error){
    list.replaceChildren();
    $("#family-count").textContent="";
    error.textContent="The curriculum could not be opened: "+
      (error.message||"unknown error")+". Reopen Kanji to retry.";
  }
}

function bandHead(band,learnedN,metN,total,sub){
  const head=el("button","band-head");head.type="button";head.setAttribute("aria-expanded",String(tool.open===band.key));head.setAttribute("aria-controls","band-"+band.key);
  head.append(el("span","band-level",band.level));
  const text=el("span","band-text"),top=el("span","band-top");top.append(el("span","band-label",t(band.label)));
  const tally=el("span","band-tally");tally.append(el("strong",null,learnedN.toLocaleString()),document.createTextNode(" "+t("learned")+" · "+sub));top.append(tally);
  text.append(top,bar(learnedN,metN,total));if(band.preview)text.append(el("span","band-preview",band.preview));head.append(text);head.insertAdjacentHTML("beforeend",CHEVRON);
  head.onclick=()=>{tool.open=tool.open===band.key?null:band.key;tool.chip="all";renderMap()};
  return head}
function chunkHead(from,to,first,order=t("taught first")){return el("p","chunk-head",from.toLocaleString()+"–"+to.toLocaleString()+(first?" · "+order:""))}
function cellState(character,cover,known){return known.has(character)?"learned":cover.has(character)?"met":"unmet"}
function kanjiCell(character,cover,known){
  const cell=el("button","kanji-cell",character);cell.type="button";cell.lang="ja";cell.dataset.kanji=character;
  const state=cellState(character,cover,known),n=(cover.get(character)||[]).length;
  if(state==="learned")cell.classList.add("known");else if(state==="met")cell.classList.add("met");
  cell.setAttribute("aria-label",character+" — "+t(STATE_LABELS[state])+(n?", "+inYours(n):""));
  cell.onclick=()=>openKanji(character,cover);return cell}
function renderKanjiBand(band,cover,known){
  const section=el("section","band");section.dataset.level=band.level;
  let total=0,metN=0,learnedN=0;for(const c of band.chars){total++;if(cover.has(c))metN++;if(known.has(c))learnedN++}
  const unmet=total-metN;
  section.append(bandHead(band,learnedN,metN,total,unmet===1?t("1 to meet"):t("{n} to meet",{n:unmet.toLocaleString()})));
  if(tool.open!==band.key)return section;
  section.classList.add("open");section.dataset.open="";
  const body=el("div","band-body");body.id="band-"+band.key;
  const chips=el("div","chips");
  const sets={all:band.chars,unmet:band.chars.filter(c=>!cover.has(c)),met:band.chars.filter(c=>cover.has(c)&&!known.has(c)),learned:band.chars.filter(c=>known.has(c))};
  for(const [key,label] of [["all",t("All")],["unmet",t("To meet")],["met",t("In a sentence")],["learned",t("Learned")]]){
    const chip=el("button","hit",label+" "+sets[key].length.toLocaleString());chip.type="button";chip.setAttribute("aria-pressed",String(tool.chip===key));
    chip.onclick=()=>{tool.chip=key;renderMap()};chips.append(chip)}
  body.append(chips);
  const shown=sets[tool.chip]||sets.all;
  if(!shown.length)body.append(el("p","hint",t("Nothing in this band matches that yet.")));
  for(let i=0;i<shown.length;i+=50){
    body.append(chunkHead(i+1,Math.min(i+50,shown.length),i===0&&tool.chip==="all"));
    const grid=el("div","kanji-grid");for(const c of shown.slice(i,i+50))grid.append(kanjiCell(c,cover,known));body.append(grid)}
  const foot=el("div","band-foot");
  if(unmet){const go=el("button","outlined",unmet===1?t("Practise the 1 you haven’t met"):t("Practise the {n} you haven’t met",{n:unmet.toLocaleString()}));go.type="button";go.onclick=()=>startLearn(band);foot.append(go,el("p","hint",t("Opens each one in turn. Say your own sentence with it, or let Echo write one — either way it lands in your library like any other.")))}
  else foot.append(el("p","hint",t("You have met every kanji in this band.")));
  body.append(foot);section.append(body);return section}
// Looking one up: an in-memory filter over the readings or the points, in
// wall order. A character that is not joyo is a real answer, not an empty one.
function renderLookup(query,sentences){
  const list=$("#map-results-list");list.replaceChildren();$("#map-not-joyo").hidden=true;
  if(toolHalf()==="kanji"){
    const r=searchKanji(query),cover=kanjiCoverage(sentences),known=kanjiLearned(sentences),n=r.chars.length;
    $("#map-results-title").textContent=r.how==="read"?t("{n} jōyō read {key}",{n,key:r.key}):r.how==="mean"?t("{n} jōyō mean {key}",{n,key:r.key}):t("{n} jōyō in {key}",{n,key:r.key});
    for(const c of r.chars){const li=el("li"),row=el("button","lookup-row");row.type="button";
      const cell=kanjiCell(c,cover,known);cell.tabIndex=-1;cell.removeAttribute("aria-label");cell.onclick=null;
      const text=el("span","lookup-text"),state=cellState(c,cover,known),count=(cover.get(c)||[]).length;
      text.append(el("span",null,(kanjiFacts(c)?.en||[]).join(", ")),el("span",null,[levelOf(c),t(STATE_LABELS[state]),count?inYours(count):null].filter(Boolean).join(" · ")));
      row.append(cell,text);row.insertAdjacentHTML("beforeend",RIGHT);row.onclick=()=>openKanji(c,cover);li.append(row);list.append(li)}
    if(r.notJoyo.length){const c=r.notJoyo[0];$("#map-not-joyo").hidden=false;$("#map-not-joyo-char").textContent=c;
      $("#map-not-joyo-copy").textContent=t("{kanji} is not one of the jōyō {n}, so it has no cell and no band. Plenty of real Japanese is like that — names, 綺麗, a shop sign.",{kanji:c,n:KANJI_TOTAL.toLocaleString()});
      const go=$("#map-not-joyo-go");go.textContent=t("Say or write your own with {kanji}",{kanji:c});go.onclick=()=>{showView("practice");$("#english-input").value=c;$("#english-input").focus()}}
  }else if(toolHalf()==="words"){
    const r=searchWords(query),cover=wordCoverage(sentences),known=wordLearned(sentences),n=r.total.toLocaleString();
    $("#map-results-title").textContent=(r.how==="read"?t("{n} words read {key}",{n,key:r.key}):r.how==="mean"?t("{n} words meaning {key}",{n,key:r.key}):t("{n} words with {key}",{n,key:r.key}))+(r.total>r.words.length?" · "+t("first {n}",{n:r.words.length}):"");
    for(const w of r.words){const li=el("li"),row=el("button","lookup-row");row.type="button";
      const count=(cover.get(w.id)||[]).length,state=known.has(w.id)?"learned":count?"met":"unmet";
      const sw=el("span","swatch "+(state==="learned"?"learned":state==="met"?"met":""));if(state==="learned")sw.innerHTML=TICK;
      const text=el("span","lookup-text"),title=el("b",null,w.w+(w.r!==w.w?"　"+w.r:""));title.lang="ja";
      text.append(title,el("span",null,w.en[0]||""),el("span",null,[wordLevel(w)==="+"?null:wordLevel(w),kindOf(w),t(STATE_LABELS[state]),count?inYours(count):null].filter(Boolean).join(" · ")));
      row.append(sw,text);if(savedIds.has(w.id))row.insertAdjacentHTML("beforeend",savedMarkHtml(true,{label:t("Saved")}));row.insertAdjacentHTML("beforeend",RIGHT);row.onclick=()=>openWord(w,cover);li.append(row);list.append(li)}
    if(!r.words.length)list.append(el("li","hint",t("Nothing in the dictionary matches that. It carries the common words and every JLPT list, not every word there is — say the sentence anyway and Echo translates it.")));
  }else{
    const r=searchGrammar(query),cover=grammarCoverage(sentences),known=grammarLearned(sentences),n=r.points.length;
    $("#map-results-title").textContent=r.how==="named"?t("{n} points named {key}",{n,key:r.key}):t("{n} points about {key}",{n,key:r.key});
    for(const point of r.points){const li=el("li"),row=el("button","lookup-row");row.type="button";
      const count=(cover.get(point.id)||[]).length,state=known.has(point.id)?"learned":count?"used":"unused";
      const sw=el("span","swatch "+(state==="learned"?"learned":state==="used"?"met":""));if(state==="learned")sw.innerHTML=TICK;
      const text=el("span","lookup-text"),title=el("b",null,point.title);title.lang="ja";
      text.append(title,el("span",null,[point.level,t(STATE_LABELS[state]),count?inYours(count):null].filter(Boolean).join(" · ")));
      row.append(sw,text);row.insertAdjacentHTML("beforeend",RIGHT);row.onclick=()=>openGrammar(point,cover);li.append(row);list.append(li)}
  }
}
// Which sentence the loop is currently speaking, so the row can say so. The
// loop is the one the rest of the app uses; nothing here owns a second one.
let kanjiOpen=null,kanjiCover=null;
async function openKanji(character,cover,{learn=null,route=true}={}){
  kanjiOpen={character,learn};kanjiCover=cover;saveWorkspace({modal:{kind:"kanji",id:character}});if(route)syncRoute({view:"map",mapView:"kanji",modal:{kind:"kanji",id:character}});
  const all=await listSentences(),known=kanjiLearned(all);
  renderLearnNav(cover);
  const ids=cover.get(character)||[],state=cellState(character,cover,known),facts=kanjiFacts(character);
  const tile=$("#kanji-character");tile.textContent=character;tile.dataset.state=state;
  $("#kanji-level").textContent=levelOf(character)||"";
  const chip=$("#kanji-state");chip.textContent=t(STATE_LABELS[state]);chip.dataset.state=state;
  $("#kanji-meanings").textContent=facts?facts.en.join(", "):"";
  $("#kanji-on").textContent=facts?.on.join("、")||"—";$("#kanji-kun").textContent=facts?.kun.join("、")||"—";
  $("#kanji-meta").textContent=ids.length
    ?capitalise(inYours(ids.length))+" · "+(state==="learned"?t("learned, since one of them reached review"):t("not learned yet — none of them has reached review"))
    :t("Not in any of your sentences yet");
  $("#kanji-say-label").textContent=t("Say a sentence using {kanji}",{kanji:character});
  $("#kanji-say-hint").textContent=t("Give Echo an idea or directions in either language. It creates a natural sentence using {kanji} and saves it to your library.",{kanji:character});
  $("#kanji-say-go").disabled=!hasTranslator();$("#kanji-say").disabled=!hasTranslator();
  $("#kanji-mic").disabled=!hasTranslator()||!dictationReady;
  $("#kanji-say-status").textContent="";
  $("#kanji-compose").textContent=t("Or let Echo write one with {kanji}",{kanji:character});
  $("#kanji-compose").disabled=!hasTranslator();
  $("#kanji-status").textContent=hasTranslator()?"":t("Add a translator and this starts working.");
  $("#kanji-loop-state").textContent="";
  const byId=new Map(all.map(item=>[item.id,item])),mine=ids.map(id=>byId.get(id)).filter(Boolean);
  renderSheetSentences($("#kanji-sentences"),mine,{deletable:true,onDelete:deleteFromSheet,mark:character});
  $("#kanji-mine-head").hidden=!mine.length;sheetCount($("#kanji-mine-head"),mine.length);
  await renderKanjiInfo(character);
  await renderKanjiFamily(character,all);
  if(!$("#kanji-dialog").open)$("#kanji-dialog").showModal();
}

async function renderKanjiFamily(character,sentences){
  const panel=$("#kanji-family-detail"),host=$("#kanji-family-sentences");
  try{
    const catalogue=await loadFamilyCurriculum(),family=catalogue.byKanji.get(character);
    panel.hidden=!family;
    host.replaceChildren();
    if(!family)return;
    $("#kanji-family-meaning").textContent=family.meaning;
    // The radical opens in this same sheet (report 927cfd7e: the radical
    // should look like the kanji, not like another screen).
    const radical=String(family.dictionaryRadical||""),rName=" · "+(family.dictionaryRadicalName||"dictionary indexing radical");
    if(radical&&radical!==character&&kanjiFacts(radical)){const b=el("button","radical-link",radical);b.type="button";b.lang="ja";b.setAttribute("aria-label","Open the radical "+radical);b.onclick=()=>openKanji(radical,kanjiCover||new Map());$("#kanji-family-radical").replaceChildren(b,rName)}
    else $("#kanji-family-radical").textContent=radical+rName;
    $("#kanji-family-progress").textContent=family.theme+" · "+
      familyVocabulary(family,REFERENCE_WORDS).length+" dictionary words · "+
      family.words.length+" with prepared example sentences";
    $("#kanji-family-message").textContent="";
    const index=exampleLibraryIndex(sentences);
    const previews=family.words.map(word=>{
      const card=catalogue.byId.get(word.exampleSentenceId);
      return {...card,transient:true,word:word.term,reading:word.reading};
    });
    // Reuse the same tappable dictionary and TTS sentence rows as other
    // kanji sheet examples. The transient flag prevents preview plays from
    // accidentally counting as library practice.
    renderSheetSentences(host,previews,{mark:character});
    for(const [i,word] of family.words.entries()){
      const card=catalogue.byId.get(word.exampleSentenceId);
      const state=exampleState(card,index),row=host.children[i];
      // The existing offline JMdict catalogue supplies word glosses when
      // available. The full sentence translation remains the fallback.
      const wordLabel=row.querySelector(".kanji-sentence-text i");
      const dictionary=REFERENCE_WORDS.find(w=>w.w===word.term&&w.r===word.reading)||
        REFERENCE_WORDS.find(w=>w.w===word.term);
      if(wordLabel&&dictionary?.en?.length)
        wordLabel.after(el("span","family-word-gloss",dictionary.en[0]));
      const add=el("button","family-add",state==="unmet"?"Add sentence":
        state==="learned"?"Learned":"In library");
      add.type="button";
      add.disabled=state!=="unmet";
      if(state!=="unmet")add.setAttribute("aria-label",word.term+" already in library");
      add.onclick=()=>addFamilySentence(card,character,add);
      row.append(add);
    }
    renderKanjiFamilyDictionary(family);
  }catch(error){
    panel.hidden=false;
    host.replaceChildren();
    $("#kanji-family-meaning").textContent="Kanji family";
    $("#kanji-family-radical").textContent="";
    $("#kanji-family-progress").textContent="";
    $("#kanji-family-message").textContent="Could not load the family examples: "+
      (error.message||"unknown error");
  }
}

// A complete character-based vocabulary index alongside the authored cards.
// Do not cap family size or invent contextual example sentences for dictionary
// words: learners can open any word in Echo's existing Word sheet.
function renderKanjiFamilyDictionary(family){
  if(!family)return;
  const list=$("#family-dictionary-list");
  if(familyDictionaryState.character!==family.kanji){
    familyDictionaryState.character=family.kanji;
    familyDictionaryState.level="all";
    $("#family-dictionary-query").value="";
    $("#family-dictionary-level").value="all";
  }
  const matches=familyVocabulary(family,REFERENCE_WORDS,{
    level:familyDictionaryState.level,query:$("#family-dictionary-query").value
  });
  const total=familyVocabulary(family,REFERENCE_WORDS).length;
  $("#family-dictionary-count").textContent=matches.length+" of "+total+
    " dictionary words · "+family.words.length+" with prepared examples";
  const authored=new Set(family.words.map(word=>word.term+"\u0000"+word.reading));
  // The largest family has only a few hundred words. Render the entire
  // filtered result; no fixed three-, fifteen- or other word ceiling.
  const fragment=document.createDocumentFragment();
  for(const entry of matches){
    const li=el("li");
    const button=el("button","family-dictionary-word");
    button.type="button";
    button.setAttribute("aria-label","Look up "+entry.w+" ("+entry.r+")");
    const label=el("span","family-dictionary-name",entry.w);
    label.lang="ja";
    const info=el("span","family-dictionary-info");
    info.append(el("span",null,entry.r+(entry.jlpt?" · "+entry.jlpt:"")+
      (authored.has(entry.w+"\u0000"+entry.r)?" · Example available":"")),
      el("span",null,entry.en?.[0]||""));
    button.append(label,info);
    button.insertAdjacentHTML("beforeend",RIGHT);
    button.onclick=async()=>{
      try{await openWord(entry,wordCoverage(await listSentences()),{route:false})}
      catch(error){$("#kanji-family-message").textContent="Could not open the word: "+(error.message||"unknown error")}
    };
    li.append(button);fragment.append(li);
  }
  if(!matches.length)fragment.append(el("li","hint","No dictionary words match this filter."));
  list.replaceChildren(fragment);
}
async function addFamilySentence(card,character,button){
  button.disabled=true;
  const status=$("#kanji-family-message");
  status.textContent="Adding sentence…";
  try{
    // Import through the normal Echo pipeline. It keeps duplicate detection,
    // existing FSRS state, grammar/reading normalization and backup dirtiness.
    const outcome=await importBackupData({schemaVersion:2,sentences:[card]});
    const sentences=await listSentences();
    await openKanji(character,kanjiCoverage(sentences),{learn:kanjiOpen?.learn,route:false});
    await renderMap();
    $("#kanji-family-message").textContent=outcome.added?
      "Added to your Library and normal review queue.":"This sentence is already in your Library.";
  }catch(error){
    status.textContent="Could not add sentence: "+(error.message||"unknown error");
    button.disabled=false;
  }
}

async function renderKanjiInfo(character){
  // Echo's own story: the facts, the parts and the reading, in its own words.
  await renderStory(character);
}
// Mark a kanji or a grammar pattern inside rendered ruby HTML. A point's title
// may list forms (てしまう・ちゃう) or lead with 〜; each form that appears is
// marked, longest first so ちゃった is not cut by ちゃう's shorter twin.
function markPattern(html,title){
  if(!title)return html;
  const forms=String(title).split(/[・／\/]/).map(f=>f.replace(/^[〜~]+|[〜~]+$/g,"").trim()).filter(f=>f&&!/[A-Za-z()\[\]]/.test(f));
  // A conjugated form (てしまった) still shows its stem (てしま), so the stem is
  // tried after the whole form.
  const stems=forms.filter(f=>f.length>2&&/[うる]$/.test(f)).map(f=>f.slice(0,-1));
  // A て-form pattern voices after ん, む, ぶ, ぐ (読んでしまう), so で is tried too.
  const voiced=[...forms,...stems].filter(f=>/^て/.test(f)).map(f=>"で"+f.slice(1));
  for(const form of [...forms,...stems,...voiced].sort((a,b)=>b.length-a.length))if(html.includes(form))return html.split(form).join("<mark>"+escapeText(form)+"</mark>");
  return html;
}
function renderSheetSentences(list,sentences,{deletable,onDelete,mark=null}){
  list.replaceChildren();
  for(const sentence of sentences){
    const row=document.createElement("li");row.dataset.id=sentence.id;
    let text=document.createElement("div");text.className="kanji-sentence-text";
    const target=document.createElement("b");target.lang=targetLang();target.innerHTML=markPattern(rubyHtml(preferredTarget(sentence)),mark);enableVocabulary(target,preferredTarget(sentence),itemTarget(sentence),sentence);
    const source=document.createElement("span");source.textContent=sentence.source;
    if(sentence.word){const word=document.createElement("i");word.lang=targetLang();word.textContent=sentence.word+(sentence.reading?"（"+sentence.reading+"）":"");text.append(word)}
    text.append(target,source);
    if(!sentence.transient&&sentence.srs){const state=cardState(sentence);const chip=el("span","status-chip "+state,CARD_STATES[state]);row.append(text,chip);text=null}
    if(deletable){const del=document.createElement("button");del.type="button";del.className="icon-button kanji-delete";
      del.setAttribute("aria-label",t("Delete this sentence"));
      del.innerHTML='<svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true"><path d="m1 1 12 12M13 1 1 13" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';
      del.onclick=()=>onDelete(sentence);row.append(del)}
    const play=document.createElement("button");play.type="button";play.className="icon-button kanji-play";
    play.setAttribute("aria-label",t("Play the loop"));
    play.innerHTML='<svg width="12" height="15" viewBox="0 0 13 16" fill="none" aria-hidden="true"><path d="'+PLAY_ICON+'" fill="currentColor"/></svg>';
    play.onclick=()=>playKanjiSentence(sentence);
    if(text)row.prepend(text);row.append(play);list.append(row)}
}
function playKanjiSentence(sentence){
  if(loop.running&&kanjiPlaying?.id===sentence.id){loop.togglePause();return}
  kanjiPlaying=sentence;
  const voice=voices[Number($("#voice").value)]||voices[0]||null;
  loop.play(preferredTarget(sentence),{voice,rate:Number($("#rate").value),lang:targetLang()});
}
// Practise walks one band, in its taught order, and shows only what you have
// not met. `learnAt` is where you stopped; if it is in this band, you pick up
// there, and the character you stopped on is shown again if still unmet.
function renderLearnNav(cover){
  const nav=$("#kanji-learn-nav"),learn=kanjiOpen?.learn;nav.hidden=!learn;if(nav.hidden)return;
  const left=learn.order.filter(c=>!cover.has(c)).length;
  $("#kanji-learn-count").textContent=learn.level+" · "+(left===1?t("1 left to meet"):t("{n} left to meet",{n:left.toLocaleString()}));
  $("#kanji-prev").disabled=!nextUnmet(cover,kanjiOpen.character,-1,{order:learn.order});
  $("#kanji-next").disabled=!nextUnmet(cover,kanjiOpen.character,1,{order:learn.order});
}
async function startLearn(band){
  const cover=kanjiCoverage(await listSentences()),order=band.chars;
  const character=nextUnmet(cover,order.includes(settings.learnAt)?settings.learnAt:null,1,{inclusive:true,order})||nextUnmet(cover,null,1,{order});
  if(!character){toast(t("You have met every kanji in this band."),4000);return}
  settings.learnAt=character;storePreference("jp-echo-settings",JSON.stringify(settings));
  await openKanji(character,cover,{learn:{level:band.level,order}});
}
async function learnStep(direction){
  if(!kanjiOpen?.learn)return;
  const cover=kanjiCoverage(await listSentences());
  const character=nextUnmet(cover,kanjiOpen.character,direction,{order:kanjiOpen.learn.order});
  if(!character)return;
  settings.learnAt=character;storePreference("jp-echo-settings",JSON.stringify(settings));
  if(loop.running)loop.stop();
  $("#kanji-say").value="";
  await openKanji(character,cover,{learn:kanjiOpen.learn});
  $("#kanji-dialog").scrollTop=0;
}
const deleteFromSheet=sentence=>askDelete(sentence,removeFromSheet);
async function removeFromSheet(sentence){
  if(!kanjiOpen)return;
  if(loop.running&&kanjiPlaying?.id===sentence.id)loop.stop();
  await deleteSentence(sentence.id);await restoreExample(sentence);
  if(current?.id===sentence.id){current=null;renderSentence()}
  if(detail?.id===sentence.id)detail=null;
  refreshDueBadge();
  const fresh=await listSentences(),learn=kanjiOpen.learn;
  await openKanji(kanjiOpen.character,kanjiCoverage(fresh),{learn});
  $("#kanji-status").textContent=t("Deleted.");
  renderMap();
}
async function sayForKanji(){
  const target=kanjiOpen;if(!target)return;
  const field=$("#kanji-say"),text=field.value.trim(),status=$("#kanji-say-status"),button=$("#kanji-say-go");
  if(!text){status.textContent=t("Say or type a sentence first.");field.focus();return}
  button.disabled=true;status.textContent=t("Translating…");
  try{
    const card=await composeFromIntent({kanji:target.character,intent:text},{...settings,inputLang,sourceLang:sourceLang(),targetLang:targetLang()});
    const made=ensureSchedule(createSentence(card.source,card,new Date(),undefined,{sourceLang:sourceLang(),targetLang:targetLang()}));
    made.translationProvider=defaultProvider();await saveSentence(made);autoTag(made);refreshDueBadge();
    field.value="";
    const fresh=await listSentences();await openKanji(target.character,kanjiCoverage(fresh),{learn:target.learn});
    status.textContent=t("Saved to your library.");renderMap();
  }catch(error){
    const provider=defaultProvider(),name=PROVIDER_NAMES[provider]||provider;
    const refused=/\b(401|403|402|key|credit|quota)\b/i.test(error.message||""),offline=error instanceof TypeError;
    status.textContent=offline?t("No connection, so the request never reached {name}.",{name}):refused?t("{name} turned the request down.",{name}):(error.message||t("That did not work."));
  }finally{button.disabled=!hasTranslator()}
}
async function composeForKanji(){
  const target=kanjiOpen;if(!target)return;
  const button=$("#kanji-compose"),previous=button.textContent;
  button.disabled=true;button.textContent=t("Writing…");$("#kanji-status").textContent="";
  try{
    const all=await listSentences();
    // A soft preference, so filling one gap does not open three: the model is
    // pointed at what you have already met for everything it is free to choose.
    const known=[...kanjiCoverage(all).keys()].join("");
    const card=await compose({kanji:target.character,known},{...settings,sourceLang:sourceLang(),targetLang:targetLang()});
    const made=ensureSchedule(createSentence(card.source,card,new Date(),undefined,{sourceLang:sourceLang(),targetLang:targetLang()}));
    made.translationProvider=defaultProvider();
    await saveSentence(made);autoTag(made);
    refreshDueBadge();
    const fresh=await listSentences(),cover=kanjiCoverage(fresh);
    await openKanji(target.character,cover,{learn:target.learn});
    $("#kanji-status").textContent=t("Saved to your library.");
    renderMap();
  }catch(error){
    const provider=defaultProvider(),name=PROVIDER_NAMES[provider]||provider;
    const refused=/\b(401|403|402|key|credit|quota)\b/i.test(error.message||""),offline=error instanceof TypeError;
    $("#kanji-status").textContent=offline
      ?(settings.proxyUrl?t("{name} blocks direct requests from this browser, and the proxy only translates.",{name})
                         :t("No connection, so the request never reached {name}.",{name}))
      :refused?t("{name} turned the request down.",{name})
      :(error.message||t("That did not work."));
  }finally{button.disabled=!hasTranslator();button.textContent=previous}
}
function renderGrammar(sentences){
  const cover=grammarCoverage(sentences),known=grammarLearned(sentences),todo=untaggedSentences(sentences);
  const {met,total}=grammarSummarise(cover),learnedN=known.size;
  const card=$("#grammar-summary-card");card.replaceChildren();
  card.append(el("span","overline",t("{n} points, N5 through N1",{n:total.toLocaleString()})));
  const line=el("p","summary-line");line.append(el("strong",null,learnedN.toLocaleString()),el("span",null,t("learned, {met} used",{met:met.toLocaleString()})));
  card.append(line,bar(learnedN,met,total),legend([["learned",t("Learned"),learnedN],["met",t("Used"),met-learnedN],["",t("Not used yet"),total-met]]));
  // Tagging is explicit and priced, but it is a status line, not the main
  // action: a sentence made through Translate carries no tags until it is read.
  if(todo.length){const tag=el("div","tag-line"),text=el("span"),requests=Math.ceil(todo.length/30);
    text.textContent=(todo.length===1?t("1 of your {total} sentences hasn’t been read for grammar yet, so it counts for nothing here.",{total:sentences.length.toLocaleString()}):t("{n} of your {total} sentences haven’t been read for grammar yet, so they count for nothing here.",{n:todo.length.toLocaleString(),total:sentences.length.toLocaleString()}))+" "+(requests===1?t("Reading them is one request on your key."):t("Reading them is {n} requests on your key.",{n:requests}));
    const go=el("button","hit",t("Read them"));go.type="button";go.id="grammar-tag";go.disabled=!hasTranslator();go.onclick=tagUntagged;tag.append(text,go);card.append(tag)}
  const status=el("p","hint");status.id="grammar-tag-status";status.setAttribute("aria-live","polite");card.append(status);
  const host=$("#grammar-levels");host.replaceChildren();
  const levels=grammarByLevel();
  for(const level of GRAMMAR_LEVELS){const points=levels[level];if(points.length)host.append(renderGrammarBand({key:level,level,label:GRAMMAR_BAND_LABELS[level],points},cover,known))}
}
const GRAMMAR_BAND_LABELS={N5:"Sentence frame",N4:"Joining ideas up",N3:"Nuance and register",N2:"Written Japanese",N1:"Formal and literary"};
function pointRow(point,cover,known,onOpen){
  const count=(cover.get(point.id)||[]).length,state=known.has(point.id)?"learned":count?"used":"unused";
  const row=el("button","point-row"+(state==="unused"?" unused":""));row.type="button";row.dataset.id=point.id;
  const sw=el("span","swatch "+(state==="learned"?"learned":state==="used"?"met":""));if(state==="learned")sw.innerHTML=TICK;
  const title=el("b",null,point.title);title.lang="ja";
  row.append(sw,title,el("span","gloss",point.hint||""));if(count)row.append(el("i",null,sentencesPhrase(count)));
  row.setAttribute("aria-label",point.title+" — "+t(STATE_LABELS[state])+(count?", "+inYours(count):""));
  row.onclick=onOpen;return row}
function renderGrammarBand(band,cover,known){
  const section=el("section","band");section.dataset.level=band.level;
  const total=band.points.length,metN=band.points.filter(p=>cover.has(p.id)).length,learnedN=band.points.filter(p=>known.has(p.id)).length,unused=total-metN;
  section.append(bandHead(band,learnedN,metN,total,unused===1?t("1 to use"):t("{n} to use",{n:unused.toLocaleString()})));
  if(tool.open!==band.key)return section;
  section.classList.add("open");section.dataset.open="";
  const body=el("div","band-body");body.id="band-"+band.key;
  const chips=el("div","chips");
  const sets={all:band.points,unmet:band.points.filter(p=>!cover.has(p.id)),met:band.points.filter(p=>cover.has(p.id))};
  for(const [key,label] of [["all",t("In order")],["unmet",t("Not used")+" "+sets.unmet.length.toLocaleString()],["met",t("Used")+" "+sets.met.length.toLocaleString()]]){
    const chip=el("button","hit",label);chip.type="button";chip.setAttribute("aria-pressed",String(tool.chip===key));chip.onclick=()=>{tool.chip=key;renderMap()};chips.append(chip)}
  body.append(chips);
  const shown=sets[tool.chip]||sets.all,all=tool.more.has(band.key),limit=all?shown.length:Math.min(shown.length,20);
  if(!shown.length)body.append(el("p","hint",t("Nothing in this band matches that yet.")));
  for(let i=0;i<limit;i+=20){
    body.append(chunkHead(i+1,Math.min(i+20,limit),i===0&&tool.chip==="all",t("most common first")));
    const rows=el("div","point-rows word-rows");for(const point of shown.slice(i,Math.min(i+20,limit)))rows.append(pointRow(point,cover,known,()=>openGrammar(point,cover)));body.append(rows)}
  if(limit<shown.length){const more=el("button","show-more",t("Show the other {n} {level} points",{n:(shown.length-limit).toLocaleString(),level:band.level}));more.type="button";more.onclick=()=>{tool.more.add(band.key);renderMap()};body.append(more)}
  const foot=el("div","band-foot");
  if(unused){const go=el("button","outlined",unused===1?t("Practise the 1 you haven’t used"):t("Practise the {n} you haven’t used",{n:unused.toLocaleString()}));go.type="button";go.onclick=()=>startGrammarLearn(band);
    foot.append(go,el("p","hint",t("Opens each one in turn, in the order Bunpro teaches them. Say your own sentence with it, or let Echo write one.")))}
  else foot.append(el("p","hint",t("You have used every point in this band.")));
  body.append(foot);section.append(body);return section}
// With the setting on, a sentence is read for grammar the moment it is
// saved — one request, on your key — so the wall never undercounts. It runs
// behind the save and never blocks it; a failure just leaves the sentence
// for the manual read. Off by default, because the cost is real.
async function autoTag(sentence){
  if(!settings.autoTag||!hasGrammar()||targetLang()!=="ja"||!hasTranslator()||!sentence?.id||isTagged(sentence))return;
  try{
    // The same analysis the sentence page's "Explain the grammar" runs, so an
    // auto-read sentence gets highlighted evidence as well as its tags.
    const text=stripFurigana(preferredTarget(sentence)),found=await analyzeSentenceGrammar(text,GRAMMAR_POINTS,{...settings,targetLang:"ja"});
    grammarAnalysisCache.set(text,found);
    const fresh=await getSentence(sentence.id);if(!fresh||isTagged(fresh))return;
    const updated={...fresh,grammarAnalysis:[...(fresh.grammarAnalysis||[]).filter(a=>a.text!==text),found],grammar:found.grammar,updatedAt:new Date().toISOString()};
    await saveSentence(updated);if(detail?.id===updated.id){detail=updated;if(document.body.dataset.view==="sentence")renderDetail()}if(current?.id===updated.id)current=updated;
    if(document.body.dataset.view==="map")renderMap();
  }catch{}
}
// Tagging is explicit: each batch is a request, and the line beside the button
// says what it will cost before it is pressed.
async function tagUntagged(){
  const status=$("#grammar-tag-status"),button=$("#grammar-tag");
  const todo=untaggedSentences(await listSentences());if(!todo.length)return;
  if(button)button.disabled=true;status.textContent=t("Reading…");
  try{
    const tags=await tagGrammar(todo,GRAMMAR_POINTS,{...settings,targetLang:targetLang()});
    let done=0;
    // Re-read each one: the request can take a while, and a review graded or a
    // sentence edited meanwhile must not be overwritten by the copy read before it.
    for(const sentence of todo){const got=tags.get(sentence.id);if(!got)continue;const fresh=await getSentence(sentence.id);if(!fresh||isTagged(fresh))continue;await saveSentence({...fresh,grammar:got,updatedAt:new Date().toISOString()});done++}
    await renderMap();$("#grammar-tag-status").textContent=done===1?t("Read 1 sentence."):t("Read {n} sentences.",{n:done.toLocaleString()});
  }catch(error){status.textContent=sheetError(error);if(button)button.disabled=!hasTranslator()}
}
let grammarOpen=null;
function renderGrammarNav(cover){
  const nav=$("#grammar-learn-nav"),learn=grammarOpen?.learn;nav.hidden=!learn;if(nav.hidden)return;
  const left=learn.order.filter(id=>!cover.has(id)).length;
  $("#grammar-learn-count").textContent=learn.level+" · "+(left===1?t("1 left to use"):t("{n} left to use",{n:left.toLocaleString()}));
  $("#grammar-prev").disabled=!nextUnmet(cover,grammarOpen.point.id,-1,{order:learn.order});
  $("#grammar-next").disabled=!nextUnmet(cover,grammarOpen.point.id,1,{order:learn.order});
}
async function startGrammarLearn(band){
  const cover=grammarCoverage(await listSentences()),order=band.points.map(p=>p.id);
  const id=nextUnmet(cover,null,1,{order});if(!id)return;
  await openGrammar(grammarPoint(id),cover,{learn:{level:band.level,order}});
}
async function grammarStep(direction){
  if(!grammarOpen?.learn)return;
  const cover=grammarCoverage(await listSentences());
  const id=nextUnmet(cover,grammarOpen.point.id,direction,{order:grammarOpen.learn.order});if(!id)return;
  if(loop.running)loop.stop();$("#grammar-say").value="";
  await openGrammar(grammarPoint(id),cover,{learn:grammarOpen.learn});$("#grammar-dialog").scrollTop=0;
}
async function openGrammar(point,cover,{learn=null,route=true}={}){
  saveWorkspace({modal:{kind:"grammar",id:point.id}});if(route)syncRoute({view:"map",mapView:"grammar",modal:{kind:"grammar",id:point.id}});grammarOpen={point,learn};
  const all=await listSentences(),known=grammarLearned(all),ids=cover.get(point.id)||[],state=known.has(point.id)?"learned":ids.length?"used":"unused";
  renderGrammarNav(cover);
  $("#grammar-level").textContent=point.level;const chip=$("#grammar-state");chip.textContent=t(STATE_LABELS[state]);chip.dataset.state=state==="learned"?"learned":state==="used"?"met":"unmet";
  $("#grammar-title").textContent=point.title;$("#grammar-gloss").textContent=point.hint||"";
  const lesson=GRAMMAR_POINTS.filter(p=>p.level===point.level).findIndex(p=>p.id===point.id)+1;
  $("#grammar-meta").textContent=[t("{level}, lesson {n}",{level:point.level,n:lesson}),ids.length?inYours(ids.length)+(state==="learned"?", "+t("learned"):", "+t("not learned yet")):t("not in any of your sentences yet")].join(" · ");
  $("#grammar-say-label").textContent=t("Say a sentence using {point}",{point:point.title});
  $("#grammar-say-go").disabled=!hasTranslator();$("#grammar-say").disabled=!hasTranslator();$("#grammar-mic").disabled=!hasTranslator()||!dictationReady;
  $("#grammar-say-status").textContent="";$("#grammar-status").textContent=hasTranslator()?"":t("Add a translator and this starts working.");$("#grammar-loop-state").textContent="";
  $("#grammar-compose").textContent=t("Or let Echo write one with {point}",{point:point.title});$("#grammar-compose").disabled=!hasTranslator();
  const byId=new Map(all.map(s=>[s.id,s])),mine=ids.map(id=>byId.get(id)).filter(Boolean);
  renderSheetSentences($("#grammar-sentences"),mine,{deletable:true,onDelete:deleteFromGrammarSheet,mark:point.title});
  $("#grammar-mine-head").hidden=!mine.length;sheetCount($("#grammar-mine-head"),mine.length);
  if(!$("#grammar-dialog").open)$("#grammar-dialog").showModal();
  renderPointNotes(point);
}
// Echo's notes on a point — In one breath, A way to remember it, Two to try
// — are written on your own key the first time you open it, and kept. Every
// note can be adjusted, by an instruction to Echo or by hand, and reset.
// Written from the point's name and gloss alone, never from the index.
const NOTE_TITLES={breath:"In one breath",remember:"A way to remember it"};
async function renderPointNotes(point){
  if(point.origin==="minihongo"||point.origin==="custom"){
    $("#point-notes-status").textContent=point.origin==="custom"?"Saved online reference · "+point.sourceLabel:"From Minihongo · CC BY-SA 4.0";
    const block=$("#point-breath");block.hidden=false;block.querySelector(".note-text").textContent=point.explanation||point.hint;block.querySelector(".note-note").textContent=point.origin==="custom"?point.sourceUrl:"Minihongo, https://minihongo.com";block.querySelector(".adjust-link").disabled=true;
    $("#point-remember").hidden=true;$("#point-examples").hidden=true;return;
  }
  const status=$("#point-notes-status");status.textContent="";
  const blocks={breath:$("#point-breath"),remember:$("#point-remember")};
  for(const block of Object.values(blocks)){block.querySelector(".adjust-link").disabled=false;block.hidden=true;block.querySelector(".adjust-panel").hidden=true}
  $("#point-examples").hidden=true;$("#point-example-list").replaceChildren();
  let notes={};
  try{for(const part of ["breath","remember","examples"])notes[part]=await getNote(noteKey("point",point.id,part))}catch{notes={}}
  if(!notes.breath||!notes.remember){
    if(!hasTranslator()||!navigator.onLine){
      for(const [part,block] of Object.entries(blocks)){block.hidden=false;block.querySelector(".note-text").textContent=t("Connect to write this one.");block.querySelector(".note-note").textContent="";block.querySelector(".adjust-link").disabled=true}
      return}
    status.textContent=t("Writing Echo’s notes on {point}…",{point:point.title});
    try{
      const made=await writeNotes(point,{...settings,targetLang:targetLang()});
      if(grammarOpen?.point.id!==point.id)return;
      for(const part of ["breath","remember"])notes[part]=makeNote({kind:"point",id:point.id,part,text:made[part]});
      notes.examples=makeNote({kind:"point",id:point.id,part:"examples",text:made.examples});
      await Promise.all(Object.values(notes).map(n=>putNote(n)));
      status.textContent="";
    }catch(error){status.textContent=sheetError(error);return}
  }
  for(const [part,block] of Object.entries(blocks)){
    const note=notes[part];block.hidden=false;block.querySelector(".adjust-link").disabled=!hasTranslator();
    noteBlock(block,{about:point.title+(point.hint?" ("+point.hint+")":""),kind:t(NOTE_TITLES[part]),note,
      onSave:async(text,by)=>{const next=makeNote({kind:"point",id:point.id,part,text,echo:note.echo??note.text,by});await putNote(next);notes[part]=next;return next},
      onReset:async()=>{const next=makeNote({kind:"point",id:point.id,part,text:note.echo??note.text});await putNote(next);notes[part]=next;return next},
      echoLine:t("Written by Echo the first time you opened this point, on your own key, and kept. Adjust it if it explains the wrong thing."),
      yoursLine:t("Your version. Reset brings Echo’s back.")});
  }
  if(notes.examples?.text?.length){
    const list=$("#point-example-list");list.replaceChildren();$("#point-examples").hidden=false;
    for(const example of notes.examples.text){
      const row=el("li"),text=el("div","kanji-sentence-text"),target=el("b");target.lang=targetLang();
      target.innerHTML=markPattern(rubyHtml(example.ja),point.title);enableVocabulary(target,example.ja,"ja");
      text.append(target,el("span",null,example.en));
      const keep=el("button","keep hit",t("Keep"));keep.type="button";
      keep.onclick=async()=>{keep.disabled=true;keep.textContent=t("Keeping…");
        try{await saveGrammarSentence({source:example.en,casual:example.ja,polite:example.ja},point,{example:{point:point.id,ja:example.ja,en:example.en}});
          const rest=notes.examples.text.filter(e=>e!==example);notes.examples=makeNote({kind:"point",id:point.id,part:"examples",text:rest});await putNote(notes.examples)}
        catch(error){keep.disabled=false;keep.textContent=t("Keep");$("#grammar-status").textContent=sheetError(error)}};
      row.append(text,keep);list.append(row)}
  }
}
// One note block: the text, whose it is, and the Adjust panel — an
// instruction to Echo, editing by hand, or Reset to Echo's.
function noteBlock(block,{about,kind,note,onSave,onReset,echoLine,yoursLine,render=null}){
  const text=block.querySelector(".note-text"),line=block.querySelector(".note-note"),panel=block.querySelector(".adjust-panel"),input=panel.querySelector("input"),rewrite=panel.querySelector(".rewrite"),reset=panel.querySelector(".reset-link"),adjust=block.querySelector(".adjust-link"),pstatus=panel.querySelector(".adjust-status");const adjustMic=panel.querySelector(".note-adjust-mic");if(adjustMic)bindDictation(adjustMic,input,pstatus);
  const show=n=>{if(render)render(n);else text.innerHTML=rubyHtml(n.text);line.textContent=n.by==="you"?yoursLine:echoLine;block.dataset.by=n.by;reset.hidden=n.by!=="you"&&!(render&&n.by==="you")};
  show(note);pstatus.textContent="";input.value="";
  adjust.onclick=()=>{panel.hidden=!panel.hidden;if(!panel.hidden){input.focus()}};
  // The note is shown with its readings as ruby; its source text is note.text,
  // and the raw notation is what an edit by hand works on.
  const current=()=>render?null:text.isContentEditable?text.textContent:note.text;
  rewrite.onclick=async()=>{const instruction=input.value.trim();if(!instruction){input.focus();return}
    rewrite.disabled=true;pstatus.textContent=t("Rewriting…");
    try{const made=await adjustNote({about,kind,current:block.currentText?block.currentText():current(),instruction},{...settings,targetLang:targetLang()});
      note=await onSave(made,"you");show(note);pstatus.textContent=t("Rewritten. Yours now.");input.value=""}
    catch(error){pstatus.textContent=sheetError(error)}
    finally{rewrite.disabled=false}};
  reset.onclick=async()=>{note=await onReset();show(note);pstatus.textContent=t("Echo’s version is back.")};
  // Editing by hand: the text becomes editable while the panel is open, and
  // an explicit Save keeps it — never on blur (CLAUDE.md), which raced the
  // panel's other actions and could save a half-made edit.
  for(const p of block.querySelectorAll(".note-text")){p.contentEditable="false";p.onfocus=null;p.onblur=null}
  const saveLink=panel.querySelector(".save-link");
  const editable=on=>{for(const p of block.querySelectorAll(".note-text"))p.contentEditable=on?"true":"false";if(!render){if(on)text.textContent=note.text;else show(note)}if(saveLink)saveLink.hidden=!on};
  if(saveLink)saveLink.onclick=async()=>{const edited=block.currentText?block.currentText():block.querySelector(".note-text").textContent.trim();if(!edited||edited===(block.currentText?block.savedText:note.text)){pstatus.textContent=t("Nothing changed.");return}note=await onSave(edited,"you");if(block.currentText)block.savedText=edited;show(note);pstatus.textContent=t("Saved. Yours now.")};
  adjust.onclick=()=>{panel.hidden=!panel.hidden;editable(!panel.hidden);if(!panel.hidden)input.focus()};
}
// The bundled story, or your version of it: an override in the notes store,
// the bundle itself never edited. Reset deletes the override.
// The stories are a fifth of Echo's download, so they load with the first kanji opened, never with the page. The worker
// keeps the file, so this works offline too.
let storiesLoad=null,storyTurn=0;
const loadStories=()=>storiesLoad||=import("./stories.js").then(m=>m.STORIES).catch(()=>{storiesLoad=null;return {}});
async function renderStory(character){
  const turn=++storyTurn,block=$("#kanji-story");block.hidden=true;
  const bundled=(await loadStories())[character];
  let override=null;try{override=await getNote(noteKey("kanji",character,"story"))}catch{override=null}
  const story=override?.text||bundled;if(turn!==storyTurn)return;block.hidden=!story;if(!story)return;
  block.querySelector(".adjust-link").disabled=!hasTranslator();block.querySelector(".adjust-panel").hidden=true;
  const note=override||{text:bundled,echo:bundled,by:"echo"};
  const asText=s=>[s.meaning,s.reading].filter(Boolean).join("\n\n"),fromText=v=>{const [meaning,...rest]=String(v).split(/\n\s*\n/);return {meaning:meaning.trim(),reading:rest.join("\n\n").trim()}};
  block.currentText=()=>[$("#kanji-story-meaning").textContent.trim(),$("#kanji-story-reading").textContent.trim()].filter(Boolean).join("\n\n");
  block.savedText=asText(story);
  noteBlock(block,{about:character+" ("+(kanjiFacts(character)?.en||[]).join(", ")+")",kind:t("Echo’s story"),note,
    render:n=>{const s=typeof n.text==="string"?fromText(n.text):n.text;$("#kanji-story-meaning").textContent=s.meaning||"";$("#kanji-story-reading").textContent=s.reading||"";block.savedText=asText(s)},
    onSave:async(text,by)=>{const next=makeNote({kind:"kanji",id:character,part:"story",text:fromText(text),echo:bundled||null,by});await putNote(next);return next},
    onReset:async()=>{await deleteNote(noteKey("kanji",character,"story"));return {text:bundled,echo:bundled,by:"echo"}},
    echoLine:t("Bundled with the app for 2,131 of the 2,136. Adjust it and your version replaces it; Reset brings Echo’s back."),
    yoursLine:t("Your version, kept on this device and in every backup. Reset brings the bundled one back.")});
}
// Whether a sentence uses a point is the model's own report, asked the same
// way tagging asks. It catches a sentence that plainly does not; it cannot
// catch the model agreeing with itself. The sentence stays in the box either
// way, and you decide.
async function sayForGrammar(){
  const target=grammarOpen;if(!target)return;
  const field=$("#grammar-say"),text=field.value.trim(),status=$("#grammar-say-status"),button=$("#grammar-say-go");
  if(!text){status.textContent=t("Say or type a sentence first.");field.focus();return}
  button.disabled=true;status.textContent=t("Translating…");
  try{
    const card=await composeFromIntent({grammar:target.point,intent:text},{...settings,inputLang,sourceLang:sourceLang(),targetLang:targetLang()});
    await saveGrammarSentence(card,target.point);field.value="";status.textContent=t("Saved to your library.");
  }catch(error){status.textContent=sheetError(error)}
  finally{button.disabled=!hasTranslator()}
}
async function composeForGrammar(){
  const target=grammarOpen;if(!target)return;
  const button=$("#grammar-compose"),previous=button.textContent;button.disabled=true;button.textContent=t("Writing…");$("#grammar-status").textContent="";
  try{
    const card=await compose({grammar:target.point},{...settings,sourceLang:sourceLang(),targetLang:targetLang()});
    await saveGrammarSentence(card,target.point);$("#grammar-status").textContent=t("Saved to your library.");
  }catch(error){$("#grammar-status").textContent=sheetError(error)}
  finally{button.disabled=!hasTranslator();button.textContent=previous}
}
async function saveGrammarSentence(card,point,{example=null}={}){
  const made=ensureSchedule(createSentence(card.source,card,new Date(),undefined,{sourceLang:sourceLang(),targetLang:targetLang()}));
  made.translationProvider=defaultProvider();made.grammar=[...new Set([...(card.grammar||[]),point.id])];
  // A kept example remembers it was one, so deleting it later puts the
  // suggestion back rather than losing it.
  if(example)made.example=example;
  await saveSentence(made);refreshDueBadge();
  await openGrammar(point,grammarCoverage(await listSentences()),{learn:grammarOpen?.learn||null});renderMap();
}
const deleteFromGrammarSheet=sentence=>askDelete(sentence,removeFromGrammarSheet);
// A sentence that began as one of Echo's examples goes back to "Two to try"
// when it is deleted: the suggestion was never the thing being thrown away.
async function restoreExample(sentence){
  const ex=sentence?.example;if(!ex?.point||!ex.ja)return;
  try{
    const key=noteKey("point",ex.point,"examples"),note=await getNote(key),list=Array.isArray(note?.text)?note.text:[];
    if(list.some(e=>e.ja===ex.ja))return;
    await putNote(makeNote({kind:"point",id:ex.point,part:"examples",text:[...list,{ja:ex.ja,en:ex.en}]}));
  }catch{}
}
async function removeFromGrammarSheet(sentence){
  if(!grammarOpen)return;
  if(loop.running&&kanjiPlaying?.id===sentence.id)loop.stop();
  await deleteSentence(sentence.id);await restoreExample(sentence);
  if(current?.id===sentence.id){current=null;renderSentence()}
  if(detail?.id===sentence.id)detail=null;
  refreshDueBadge();
  await openGrammar(grammarOpen.point,grammarCoverage(await listSentences()),{learn:grammarOpen.learn});
  $("#grammar-status").textContent=t("Deleted.");renderMap();
}
// The Words half: the dictionary's common words and the JLPT lists, read
// off your library like the kanji wall, with one sheet per word. A word is
// met when a sentence of yours uses it — conjugated forms count, found by
// their stem — and learned when that sentence reaches review. Echo writes a
// sentence with it, or a way to remember it, only when asked.
let wordOpen=null,wordLearnAt=null;const wordMore=new Map();
function renderWords(sentences){
  const cover=wordCoverage(sentences),known=wordLearned(sentences),met=cover.size,learnedN=known.size;
  const card=$("#words-summary");card.replaceChildren();
  card.append(el("span","overline",t("{n} words, N5 through the long tail",{n:WORD_TOTAL.toLocaleString()})));
  const line=el("p","summary-line");line.append(el("strong",null,learnedN.toLocaleString()),el("span",null,t("learned, {met} met",{met:met.toLocaleString()})));
  card.append(line,bar(learnedN,met,WORD_TOTAL),legend([["learned",t("Learned"),learnedN],["met",t("In a sentence"),met-learnedN],["",t("Not met yet"),WORD_TOTAL-met]]));
  const copy=el("p","copy");
  if(sentences.length){copy.append(t("A word is ")+"",el("em",null,t("met")),t(" once one of your sentences uses it — 食べた counts for 食べる — and "),el("em",null,t("learned")),t(" once that sentence reaches review. Echo reads words off their written form, with no parser behind it, so a short word in kana can be miscounted now and then. The wall is read off "));
    const link=el("button",null,sentences.length===1?t("your 1 sentence"):t("your {n} sentences",{n:sentences.length.toLocaleString()}));link.type="button";link.onclick=()=>showView("library");copy.append(link,t(", and nothing you do here changes them."))}
  else copy.textContent=t("Add a sentence and the words it uses will light up here. Look one up above, or practise a band and Echo opens each word in turn.");
  card.append(copy);
  const host=$("#word-bands");host.replaceChildren();
  for(const band of wordBands())host.append(renderWordBand(band,cover,known));
}
function wordRow(w,cover,known,onOpen){
  const count=(cover.get(w.id)||[]).length,state=known.has(w.id)?"learned":count?"met":"unmet";
  const row=el("button","point-row"+(state==="unmet"?" unused":""));row.type="button";row.dataset.word=w.id;
  const sw=el("span","swatch "+(state==="learned"?"learned":state==="met"?"met":""));if(state==="learned")sw.innerHTML=TICK;
  const title=el("b",null,w.w);title.lang="ja";row.append(sw,title);
  if(w.r!==w.w){const reading=el("span","reading",w.r);reading.lang="ja";row.append(reading)}
  row.append(el("span","gloss",w.en[0]||""));const saved=savedIds.has(w.id);if(saved||count){const tail=el("i",null,count?sentencesPhrase(count):"");if(saved)tail.insertAdjacentHTML("afterbegin",savedMarkHtml(true));row.append(tail)}
  row.setAttribute("aria-label",w.w+(w.r!==w.w?"（"+w.r+"）":"")+" — "+t(STATE_LABELS[state])+(saved?", "+t("saved"):"")+(count?", "+inYours(count):""));
  row.onclick=onOpen;return row}
function renderWordBand(band,cover,known){
  const section=el("section","band");section.dataset.level=band.level;
  const total=band.words.length,metN=band.words.filter(w=>cover.has(w.id)).length,learnedN=band.words.filter(w=>known.has(w.id)).length,unmet=total-metN;
  section.append(bandHead(band,learnedN,metN,total,unmet===1?t("1 to meet"):t("{n} to meet",{n:unmet.toLocaleString()})));
  if(tool.open!==band.key)return section;
  section.classList.add("open");section.dataset.open="";
  const body=el("div","band-body");body.id="band-"+band.key;
  const chips=el("div","chips");
  const sets={all:band.words,unmet:band.words.filter(w=>!cover.has(w.id)),met:band.words.filter(w=>cover.has(w.id)&&!known.has(w.id)),learned:band.words.filter(w=>known.has(w.id))};
  for(const [key,label] of [["all",t("All")],["unmet",t("To meet")],["met",t("In a sentence")],["learned",t("Learned")]]){
    const chip=el("button","hit",label+" "+sets[key].length.toLocaleString());chip.type="button";chip.setAttribute("aria-pressed",String(tool.chip===key));
    chip.onclick=()=>{tool.chip=key;renderMap()};chips.append(chip)}
  body.append(chips);
  const shown=sets[tool.chip]||sets.all,limit=Math.min(shown.length,wordMore.get(band.key+tool.chip)||20);
  if(!shown.length)body.append(el("p","hint",t("Nothing in this band matches that yet.")));
  for(let i=0;i<limit;i+=20){
    body.append(chunkHead(i+1,Math.min(i+20,limit),i===0&&tool.chip==="all"));
    const rows=el("div","point-rows");for(const w of shown.slice(i,Math.min(i+20,limit)))rows.append(wordRow(w,cover,known,()=>openWord(w,cover)));body.append(rows)}
  // A band can hold thousands, so the list grows a hundred at a time; the
  // search above is the way to one word in particular.
  if(limit<shown.length){const rest=shown.length-limit,step=Math.min(rest,100);const more=el("button","show-more",rest<=step?t("Show the other {n} words",{n:rest.toLocaleString()}):t("Show {n} more of the {rest} words",{n:step.toLocaleString(),rest:rest.toLocaleString()}));more.type="button";more.onclick=()=>{wordMore.set(band.key+tool.chip,limit+step);renderMap()};body.append(more)}
  const foot=el("div","band-foot");
  if(unmet){const go=el("button","outlined",unmet===1?t("Practise the 1 you haven’t met"):t("Practise the {n} you haven’t met",{n:unmet.toLocaleString()}));go.type="button";go.onclick=()=>startWordLearn(band);foot.append(go,el("p","hint",t("Opens each one in turn, the most common first. Say your own sentence with it, or let Echo write one — either way it lands in your library like any other.")))}
  else foot.append(el("p","hint",t("You have met every word in this band.")));
  body.append(foot);section.append(body);return section}
function renderWordNav(cover){
  const nav=$("#word-learn-nav"),learn=wordOpen?.learn;nav.hidden=!learn;if(nav.hidden)return;
  const left=learn.order.filter(id=>!cover.has(id)).length;
  $("#word-learn-count").textContent=learn.level+" · "+(left===1?t("1 left to meet"):t("{n} left to meet",{n:left.toLocaleString()}));
  $("#word-prev").disabled=!nextUnmet(cover,wordOpen.word.id,-1,{order:learn.order});
  $("#word-next").disabled=!nextUnmet(cover,wordOpen.word.id,1,{order:learn.order});
}
async function startWordLearn(band){
  const cover=wordCoverage(await listSentences()),order=band.words.map(w=>w.id);
  const id=nextUnmet(cover,order.includes(wordLearnAt)?wordLearnAt:null,1,{inclusive:true,order})||nextUnmet(cover,null,1,{order});
  if(!id){toast(t("You have met every word in this band."),4000);return}
  wordLearnAt=id;await openWord(wordById(id),cover,{learn:{level:band.level,order}});
}
async function wordStep(direction){
  if(!wordOpen?.learn)return;
  const cover=wordCoverage(await listSentences());
  const id=nextUnmet(cover,wordOpen.word.id,direction,{order:wordOpen.learn.order});if(!id)return;
  wordLearnAt=id;if(loop.running)loop.stop();$("#word-say").value="";
  await openWord(wordById(id),cover,{learn:wordOpen.learn});$("#word-dialog").scrollTop=0;
}
async function openWord(w,cover,{learn=null,route=true,context}={}){
  // The sentence the word was opened from, if any: what Save keeps as its context.
  if(context===undefined)context=wordOpen?.word?.id===w.id?wordOpen.context:null;
  wordOpen={word:w,learn,context};
  const all=await listSentences(),known=wordLearned(all),ids=cover.get(w.id)||[],state=known.has(w.id)?"learned":ids.length?"met":"unmet";
  renderWordNav(cover);
  $("#word-level").textContent=wordLevel(w)==="+"?"":wordLevel(w);
  const chip=$("#word-state");chip.textContent=t(STATE_LABELS[state]);chip.dataset.state=state;
  $("#word-kind").textContent=kindOf(w);
  $("#word-title").textContent=w.w;$("#word-reading").textContent=w.r!==w.w?w.r:"";
  $("#word-also").textContent=w.k?t("Also written {kanji}",{kanji:w.k}):"";$("#word-also").hidden=!w.k;
  $("#word-senses").replaceChildren(...w.en.map((sense,i)=>{const li=el("li");const mark=el("span","sense-mark",kanjiNumeral(i+1));mark.lang="ja";mark.setAttribute("aria-hidden","true");li.append(mark,document.createTextNode(sense));return li}));
  // The state chip says met/learned and the list below counts them, so this
  // line only speaks when there is nothing to list.
  $("#word-meta").textContent=t("Not in any of your sentences yet");$("#word-meta").hidden=ids.length>0;
  // Its kanji, each opening its own sheet (WordNote: "exertion · strong — each opens its kanji").
  {const chars=[...new Set([...w.w].filter(c=>kanjiFacts(c)))],kcover=kanjiCoverage(all),kknown=kanjiLearned(all);
   $("#word-kanji").hidden=!chars.length;$("#word-kanji-cells").replaceChildren(...chars.map(c=>kanjiCell(c,kcover,kknown)));
   $("#word-kanji-caption").textContent=chars.length?chars.map(c=>(kanjiFacts(c).en||[])[0]||c).join(" · ")+" — "+(chars.length===1?t("opens its kanji"):t("each opens its kanji")):""}
  $("#word-say-label").textContent=t("Say a sentence using {word}",{word:w.w});
  $("#word-say-hint").textContent=t("Give Echo the meaning you want to express, in English or Japanese. Echo writes a new natural sentence using {word} and keeps it.",{word:w.w});
  $("#word-say-go").disabled=!hasTranslator();$("#word-say").disabled=!hasTranslator();$("#word-mic").disabled=!hasTranslator()||!dictationReady;
  $("#word-say-status").textContent="";$("#word-status").textContent=hasTranslator()?"":t("Add a translator and this starts working.");$("#word-loop-state").textContent="";
  $("#word-compose").textContent=t("Or let Echo write one with {word}",{word:w.w});$("#word-compose").disabled=!hasTranslator();
  const byId=new Map(all.map(s=>[s.id,s])),mine=ids.map(id=>byId.get(id)).filter(Boolean);
  expandableList({host:$("#word-sentences"),items:mine,moreLabel:t("See more"),lessLabel:t("See less"),render:shown=>renderSheetSentences($("#word-sentences"),shown,{deletable:true,onDelete:deleteFromWordSheet,mark:wordMarks(w).join("・")})});
  $("#word-mine-head").hidden=!mine.length;sheetCount($("#word-mine-head"),mine.length);
  await renderWordSaved(w);
  if(!$("#word-dialog").open)$("#word-dialog").showModal();
  await renderWordNote(w);
}
// Saved words (SPEC echo-reader §4.4, boards WordSaved / WordUnsaved): the
// SavedMark toggle in the sheet head. Saved is a mark beside the state, never a
// state: the chip still says met or learned, and nothing says unmet while saved.
// Saved: a status line under the senses ("Saved 6 Nov · from the reader. The
// sentence is in your Library.") and, at the foot, Where you saved it (five
// at most, newest first) and Remove. Removed: one line, "Removed from saved
// words.", and the contexts drop out of view; they stay on the record.
async function renderWordSaved(w,{removed=false}={}){
  let record=null;try{record=await getWord(w.id)}catch{record=null}
  if(wordOpen?.word.id!==w.id)return record;
  const saved=isSaved(record);renderSavedButton($("#word-save"),saved,{saveLabel:t("Save word"),savedLabel:t("Saved — remove from saved words")});
  const chip=$("#word-state");chip.hidden=saved&&chip.dataset.state==="unmet";
  $("#word-meta").textContent=saved&&chip.dataset.state==="unmet"?t("None yet. Saying one is how a saved word becomes met, then learned."):t("Not in any of your sentences yet");
  const status=$("#word-saved-status"),contexts=saved?record.contexts||[]:[];
  status.hidden=!saved&&!removed;
  $("#word-saved-mark").innerHTML=savedMarkHtml(saved);
  if(saved){const date=new Date(record.updatedAt).toLocaleDateString("en-GB",{day:"numeric",month:"short"});
    $("#word-saved-text").textContent=[t("Saved {date}",{date})+(record.from==="reader"?" · "+t("from the reader"):"")+".",contexts.some(c=>c.sentenceId)?t("The sentence is in your Library."):""].filter(Boolean).join(" ")}
  else if(removed)$("#word-saved-text").textContent=t("Removed from saved words.");
  $("#word-saved").hidden=!saved;
  if(saved){sheetCount($("#word-saved-head"),contexts.length);const marks=wordMarks(w).join("・");
    $("#word-saved-list").replaceChildren(...contexts.map(context=>{const li=el("li","word-saved-item"),text=el("p","word-saved-context");text.lang="ja";text.innerHTML=markPattern(escapeText(context.text),marks);
      li.append(text,el("p","saved-source",contextSource(context,{sentenceOnly:t("Sentence only")})));return li}));
    $("#word-remove-mark").innerHTML=savedMarkHtml(false)}
  return record}
// A save or remove on the sheet redraws the list behind it when it closes:
// a removed word leaves Saved words quietly, with no toast.
let savedChanged=false;
function refreshSavedBehindSheet(){if(!savedChanged)return;savedChanged=false;const view=document.body.dataset.view;
  if(view==="saved")renderSaved();else if(view==="library")renderLibrarySaved();else if(view==="notes")renderNotes();else if(view==="search")renderSearch();else if(view==="map")renderMap()}
async function toggleWordSaved(){
  const target=wordOpen;if(!target)return;const w=target.word,button=$("#word-save");
  button.disabled=true;savedChanged=true;
  try{
    if(isSaved(await getWord(w.id))){await removeWord(w.id);await renderWordSaved(w,{removed:true});return}
    let context=target.context?{...target.context}:null;
    // A context names its card only while that sentence is in the Library.
    if(context?.sentenceId&&!(await getSentence(context.sentenceId).catch(()=>null)))delete context.sentenceId;
    await saveWord(w,{context,from:"echo"});
    await renderWordSaved(w);
  }catch(error){$("#word-status").textContent=sheetError(error)}
  finally{button.disabled=false}
}
// "Remove from saved words" at the foot: the same write as the pressed mark.
async function removeOpenWord(){const target=wordOpen;if(!target)return;const button=$("#word-remove");button.disabled=true;savedChanged=true;
  try{await removeWord(target.word.id);await renderWordSaved(target.word,{removed:true});$("#word-dialog").scrollTop=0}
  catch(error){$("#word-status").textContent=sheetError(error)}finally{button.disabled=false}}
// Echo's way to remember a word is written when you ask, not when the sheet
// opens: one request, on your key, kept on the device and in every backup.
async function renderWordNote(w){
  const block=$("#word-note"),ask=$("#word-note-ask"),hint=$("#word-note-hint");$("#word-note-status").textContent="";
  block.hidden=true;
  let note=null;try{note=await getNote(noteKey("word",w.id,"remember"))}catch{note=null}
  // WordNote: Echo's note is open near the top, right under the word's kanji,
  // so it is never a collapse or a jump away. Its title stands alone only
  // while there is no note yet (the note carries its own heading).
  $("#word-note-title").hidden=!!note;
  ask.hidden=!!note;hint.hidden=!!note;ask.disabled=!hasTranslator();
  hint.textContent=hasTranslator()?t("One request on your key. Kept on this device and in every backup, and yours to adjust."):t("Add a translator and Echo can write one.");
  if(note)showWordNote(w,note);
}
// The anchors Mora v5 replaced, by kana: v4's word, then v5's.
const MORA_V4_RETIRED=Object.freeze({"よ":"ヨット","れ":"冷蔵庫","ち":"蝶々","ん":"頷き","こ":"氷"});
function moraRetiredIn(reading,text){const seen=new Set(),out=[];
  for(const {mora} of moraMnemonicTokens(reading)){const kana=mora.replace(/^っ/,""),first=(MORA_VOICED[kana[0]]||[kana[0]])[0],small=kana[1]&&!MORA_YOON[first+kana[1]]?MORA_SMALL[kana[1]]:null;
    for(const base of [first,small])if(base&&MORA_V4_RETIRED[base]&&!seen.has(base)&&text.includes(MORA_V4_RETIRED[base])){seen.add(base);out.push([MORA_V4_RETIRED[base],MORA_MNEMONIC_META[base][0]])}}
  return out}
// WordNote: "how to say it" (the mora mnemonic) under the note's own title,
// then "Echo's note — the kanji". Both are the one note text, split at the
// labels Echo writes; a note without them shows whole.
function renderWordNoteText(block,value){const text=block.querySelector(".note-text"),parts=wordNoteParts(value);
  text.innerHTML=parts?rubyHtml(parts.mora)+'<span class="note-part"><span class="overline note-part-title">'+escapeText(t("Echo’s note — the kanji"))+'</span><span class="note-part-text">'+rubyHtml(parts.kanji)+"</span></span>":rubyHtml(value)}
function showWordNote(w,note){
  const block=$("#word-note");block.hidden=false;
  // The reading's anchors, in order, each opening its Mora cell (WordNote).
  {const items=anchorStripItems(moraMnemonicTokens(w.r||""));$("#word-note-anchors").hidden=!items.length;$("#word-note-strip").innerHTML=items.length?anchorStripHtml(items,{label:t("Mora anchors for {word}",{word:w.r||w.w})}):""}
  // Mora v5 (7 Nov) replaced five anchors. A note written before then still
  // tells the old story while the strip shows the new anchor: say which, once.
  {const old=moraRetiredIn(w.r||"",note.text||"");$("#word-note-retired").hidden=!old.length;
   $("#word-note-retired").textContent=old.length?t("This note uses an older anchor: {list}. Generate fresh to write it with the new one.",{list:old.map(([was,now])=>was+" → "+now).join(", ")}):""}
  block.querySelector(".adjust-link").disabled=!hasTranslator();
  const save=async(text,by="you")=>{const next=makeNote({kind:"word",id:w.id,part:"remember",text,echo:note.echo??note.text,by});await putNote(next);note=next;return next};
  noteBlock(block,{about:w.w+(w.r!==w.w?"（"+w.r+"）":"")+" ("+(w.en[0]||"")+")",kind:t("Echo’s note — how to say it"),note,
    onSave:save,
    onReset:async()=>{const next=makeNote({kind:"word",id:w.id,part:"remember",text:note.echo??note.text});await putNote(next);note=next;return next},
    echoLine:t("Written by Echo when you asked, on your own key, and kept on this device and in every backup. Adjust it if it does not stick."),
    yoursLine:t("Your version. Reset brings Echo’s back."),render:n=>renderWordNoteText(block,n.text)});
  block.currentText=()=>note.text;
  const panel=block.querySelector(".adjust-panel"),text=block.querySelector(".note-text"),edit=panel.querySelector(".note-edit"),saveEdit=panel.querySelector(".note-save"),del=panel.querySelector(".note-delete"),regen=panel.querySelector(".note-regenerate"),mic=panel.querySelector(".note-adjust-mic"),instruction=panel.querySelector("input"),status=panel.querySelector(".adjust-status");
  // Word mnemonics use explicit Save edit. The generic blur-save races Delete/Generate new.
  text.onblur=null;
  // The change-it row is always there under the note: no Adjust step, and Edit,
  // Generate fresh and Delete sit inline rather than behind "More options".
  block.querySelector(".adjust-link").hidden=true;panel.hidden=false;text.contentEditable="false";edit.hidden=false;saveEdit.hidden=true;
  panel.querySelector(".rewrite").disabled=!hasTranslator();regen.disabled=!hasTranslator();
  // Edit by hand works on the raw notation (読【よ】み), not on the rendered ruby.
  edit.onclick=()=>{text.textContent=note.text;text.contentEditable="true";text.focus();edit.hidden=true;saveEdit.hidden=false};
  saveEdit.onclick=async()=>{const value=text.textContent.trim();if(!value)return;text.contentEditable="false";note=await save(value);renderWordNoteText(block,note.text);edit.hidden=false;saveEdit.hidden=true;status.textContent=t("Saved. Yours now.")};
  del.onclick=async()=>{await deleteNote(noteKey("word",w.id,"remember"));block.hidden=true;$("#word-note-ask").hidden=false;$("#word-note-hint").hidden=false;$("#word-note-ask").disabled=!hasTranslator();$("#word-note-status").textContent=t("Deleted. You can generate a new one from scratch.")};
  regen.onclick=async()=>{regen.disabled=true;status.textContent=t("Writing a new one from scratch…");try{const made=await writeWordNote({word:w.w,reading:w.r,meaning:w.en.join(" / "),kind:kindOf(w)},{...settings,targetLang:targetLang()});const next=makeNote({kind:"word",id:w.id,part:"remember",text:made.remember});await putNote(next);showWordNote(w,next)}catch(error){status.textContent=sheetError(error)}finally{regen.disabled=false}};
  bindDictation(mic,instruction,status);
}
async function askWordNote(){
  const target=wordOpen;if(!target)return;const w=target.word,ask=$("#word-note-ask"),status=$("#word-note-status");
  ask.disabled=true;status.textContent=t("Writing Echo’s note on {word}…",{word:w.w});
  try{
    const made=await writeWordNote({word:w.w,reading:w.r,meaning:w.en.join(" / "),kind:kindOf(w)},{...settings,targetLang:targetLang()});
    if(wordOpen?.word.id!==w.id)return;
    const note=makeNote({kind:"word",id:w.id,part:"remember",text:made.remember});await putNote(note);
    status.textContent="";ask.hidden=true;$("#word-note-hint").hidden=true;showWordNote(w,note);
  }catch(error){status.textContent=sheetError(error);ask.disabled=!hasTranslator()}
}
const plainOf=card=>stripFurigana(card.casual||"")+"\n"+stripFurigana(card.polite||"");
async function sayForWord(){
  const target=wordOpen;if(!target)return;const w=target.word;
  const field=$("#word-say"),text=field.value.trim(),status=$("#word-say-status"),button=$("#word-say-go");
  if(!text){status.textContent=t("Say or type a sentence first.");field.focus();return}
  button.disabled=true;status.textContent=t("Writing a sentence with {word}…",{word:w.w});
  try{
    const card=await composeFromIntent({word:{word:w.w,reading:w.r,meaning:w.en.join(" / ")},intent:text,check:plain=>carriesWord(plain,w)},{...settings,sourceLang:sourceLang(),targetLang:targetLang()});
    await saveWordSentence(card,w);field.value="";status.textContent=t("Saved to your library.");
  }catch(error){status.textContent=sheetError(error)}
  finally{button.disabled=!hasTranslator()}
}
async function composeForWord(){
  const target=wordOpen;if(!target)return;const w=target.word;
  const button=$("#word-compose"),previous=button.textContent;button.disabled=true;button.textContent=t("Writing…");$("#word-status").textContent="";
  try{
    const card=await compose({word:{word:w.w,reading:w.r,meaning:w.en[0]||""},check:plain=>carriesWord(plain,w)},{...settings,sourceLang:sourceLang(),targetLang:targetLang()});
    await saveWordSentence(card,w);$("#word-status").textContent=t("Saved to your library.");
  }catch(error){$("#word-status").textContent=sheetError(error)}
  finally{button.disabled=!hasTranslator();button.textContent=previous}
}
async function saveWordSentence(card,w){
  const made=ensureSchedule(createSentence(card.source,card,new Date(),undefined,{sourceLang:sourceLang(),targetLang:targetLang()}));
  made.translationProvider=defaultProvider();await saveSentence(made);autoTag(made);refreshDueBadge();
  await openWord(w,wordCoverage(await listSentences()),{learn:wordOpen?.learn||null});renderMap();
}
const deleteFromWordSheet=sentence=>askDelete(sentence,removeFromWordSheet);
async function removeFromWordSheet(sentence){
  if(!wordOpen)return;
  if(loop.running&&kanjiPlaying?.id===sentence.id)loop.stop();
  await deleteSentence(sentence.id);await restoreExample(sentence);
  if(current?.id===sentence.id){current=null;renderSentence()}
  if(detail?.id===sentence.id)detail=null;
  refreshDueBadge();
  await openWord(wordOpen.word,wordCoverage(await listSentences()),{learn:wordOpen.learn});
  $("#word-status").textContent=t("Deleted.");renderMap();
}
function sheetError(error){
  const provider=defaultProvider(),name=PROVIDER_NAMES[provider]||provider;
  const refused=/\b(401|403|402|key|credit|quota)\b/i.test(error.message||""),offline=error instanceof TypeError;
  return offline?(settings.proxyUrl?t("{name} blocks direct requests from this browser, and the proxy only translates.",{name}):t("No connection, so the request never reached {name}.",{name}))
    :refused?t("{name} turned the request down.",{name}):(error.message||t("That did not work."));
}
const NUMBER_WORDS=["no","one","two","three","four","five","six","seven","eight","nine","ten"];
const spell=count=>NUMBER_WORDS[count]||String(count);
function describeGap(ms){const minutes=Math.round(ms/60000);if(minutes<60)return spell(Math.max(1,minutes))+(minutes===1?" minute":" minutes");const hours=Math.round(minutes/60);if(hours<24)return spell(hours)+(hours===1?" hour":" hours");const days=Math.round(hours/24);return spell(days)+(days===1?" day":" days")}
function updateDueBadge(count){const badge=$("#due-badge");badge.textContent=String(count);badge.hidden=count===0}
async function refreshDueBadge(){const all=(await listSentences()).map(item=>ensureSchedule(item));updateDueBadge(limitReviewSession(dueSentences(all),settings,all).length)}
// "Today you will": each due sentence's next skill, from review-modes.js.
function renderSkillMix(due){const mix=skillMix(due),row=$("#review-skill-mix-row");$("#review-skill-mix").hidden=due.length===0;
  row.setAttribute("aria-label","In this session you will "+["listening","reading","writing"].map(mode=>reviewModeMeta(mode).verb+" "+mix[mode]).join(", "));
  row.replaceChildren(...["listening","reading","writing"].map(mode=>{const item=document.createElement("span");item.className="skill-mix-item";item.setAttribute("aria-hidden","true");const count=document.createElement("strong");count.textContent=String(mix[mode]);item.append(skillGlyph(mode,{state:"filled",size:30})," "+reviewModeMeta(mode).verb+" ",count);return item}))}
function showReviewTab(tab){settings.reviewTab=tab;persistSettings();const stats=tab==="stats";$("#review-overview").hidden=stats;$("#review-stats").hidden=!stats;$("#review-tab-session").setAttribute("aria-selected",String(!stats));$("#review-tab-stats").setAttribute("aria-selected",String(stats))}
// Stats as the ReviewStats artboard draws them: the past 24 hours as a figure,
// one filled tile per skill, and the seven rolling 24-hour bins of
// reviewStats() as day cells — each labelled by the weekday its window ends on,
// oldest first, today last. The fill is a visual bucket (8 or more fills a
// cell), not a target; the copy says so.
function renderReviewStats(items){const stats=reviewStats(items),now=Date.now();
 $("#stats-24h").textContent=String(stats.last24h);
 const bold=(n,cls)=>{const b=document.createElement("b");if(cls)b.className=cls;b.textContent=String(n);return b};
 $("#stats-24h-detail").replaceChildren("said · ",bold(stats.ok24h)," OK · ",bold(stats.again24h,"again")," again · "+stats.unique24h+" different "+(stats.unique24h===1?"sentence":"sentences"));
 $("#review-stats-modes").replaceChildren(...REVIEW_MODES_FOR_STATS.map(mode=>{const tile=document.createElement("span"),count=el("span","stats-count"),n=document.createElement("strong"),label=document.createElement("small");n.textContent=String(stats.modes[mode]);label.textContent=reviewModeMeta(mode).past;count.append(n,label);tile.append(skillGlyph(mode,{state:"filled",size:30}),count);return tile}));
 const weekday=new Intl.DateTimeFormat(undefined,{weekday:"short"});
 $("#review-stats-days").replaceChildren(...stats.days.map((day,i)=>{const wrap=document.createElement("span");if(i===0)wrap.className="today";const cell=el("span","week-cell",day.count?String(day.count):"·");cell.dataset.level=day.count>=8?"full":day.count?"some":"none";cell.title=day.label;const label=document.createElement("small");label.textContent=weekday.format(new Date(now-i*86400000));wrap.append(cell,label);return wrap}).reverse());
 const first=Math.min(...items.flatMap(s=>(Array.isArray(s.reviews)?s.reviews:[]).map(r=>Date.parse(r.at)).filter(Number.isFinite)));
 $("#stats-week").textContent=String(stats.last7d);
 $("#stats-week-detail").textContent="this week"+(Number.isFinite(first)?" · "+stats.total+" since "+new Intl.DateTimeFormat(undefined,{day:"numeric",month:"long"}).format(new Date(first)):"")}
const REVIEW_MODES_FOR_STATS=["listening","reading","writing"];
// Review's N2 card (board J2Review): Today's checks with what they hold and
// the minutes at the learner's pace, shown even when no deck sentence is due,
// then the exam line with "Change" to the one goal editor. Start review keeps
// the one filled button whenever sentences are due.
async function renderReviewN2(dueCount){
  const host=$("#review-n2");if(!host)return;
  const [{report,scored},{delayedChecks,checksSummary},{measuredPace,DEFAULT_PACE,goalDates,daysUntil,formatMinutes,recallQueue,dailyGoal,firstCheckForecast,localDay},{shortDate},{examLine}]=await Promise.all([import("./n2-progress.js"),import("./n2-delayed.js"),import("./n2-study.js"),import("./jlpt-goal.js"),import("./components.js")]);
  const goal=readGoal();let data=null;try{data=await report()}catch{}
  const started=goal||data&&(data.recall.length||data.events.length||data.attempts.length);
  if(!started){host.replaceChildren(examLine({text:t("JLPT N2 · set your exam date to get a daily plan"),action:t("Set")}));return}
  const {exam,firstPass}=goalDates(goal),days=daysUntil(exam);
  let checks=[],inventory=null;try{inventory=await (await fetch("./n2-inventory.json")).json();checks=delayedChecks({inventory,recall:data?.recall||[],evidence:data?scored(data):[],events:data?.events||[]})}catch{}
  const pace=measuredPace(data?.recall||[])||DEFAULT_PACE,minutes=Math.ceil(checks.length*pace/60);
  // Back after a gap (J3Return): three or more days since the last N2 work.
  const last=data?[...data.recall.flatMap(r=>(r.events||[]).map(e=>e.at)),...data.events.map(e=>e.at),...data.attempts.map(a=>a.completedAt||a.startedAt)].filter(Boolean).sort().at(-1):null;
  const gap=last?Math.round((new Date(localDay()+"T12:00:00")-new Date(localDay(new Date(last))+"T12:00:00"))/86400000):0;
  if(gap>=3&&days>0&&inventory){
    const evidence=scored(data),weak=["meaning","reading","grammar"].reduce((n,type)=>n+recallQueue({type,filter:"weak",inventory,recall:data.recall,evidence,size:Infinity}).length,0);
    const goalNow=dailyGoal({inventory,recall:data.recall,examDate:exam,firstPassDate:goal?.days?firstPass:null});
    const forecast=firstCheckForecast({unchecked:goalNow.unchecked,pace,examDate:exam,firstPassDate:goal?.days?firstPass:null});
    const panel=document.createElement("div");panel.className="review-n2-return";
    const p=(text,cls="")=>{const el=document.createElement("p");if(cls)el.className=cls;el.textContent=text;return el};
    const a=(text,href,cls)=>{const el=document.createElement("a");el.className=cls;el.href=href;el.textContent=text;return el};
    const head=document.createElement("strong");head.className="review-n2-return-title";head.textContent=t("{n} days to {date}",{n:days,date:shortDate(exam)});
    const due=weak+checks.length;
    panel.append(head,
      p(t("Welcome back — last session {date}.",{date:shortDate(new Date(last))})+" "+(due?t("{n} checks are due (about {m} at your measured pace).",{n:due,m:formatMinutes(Math.ceil(due*pace/60))}):t("Nothing is overdue."))),
      p(forecast.finish&&!forecast.onTime?t("First pass was {was} → now about {now}",{was:shortDate(firstPass),now:shortDate(forecast.finish)}):t("First pass still by {date}",{date:shortDate(firstPass)}),"review-n2-line"),
      p(t("Left to check once: {left} of {total} items",{left:goalNow.unchecked.toLocaleString(),total:goalNow.total.toLocaleString()}),"review-n2-line"),
      a(t("Resume · today’s plan, 6 h"),"./n2-mock.html","button "+(dueCount?"outline":"primary")),
      a(t("Shorten today to 90 min"),"./n2-mock.html?shorten=90","button outline"),
      a(t("Adjust the goal"),"./n2-mock.html#training-goal","review-n2-link"),
      p(t("Estimates use your pace from the last 7 days. Nothing you did before is lost."),"hint"));
    host.replaceChildren(panel,examLine({text:t("Exam {exam} · first pass by {first}",{exam:shortDate(exam),first:shortDate(firstPass)}),action:t("Change")}));
    return}
  const card=document.createElement("div");card.className="notice alert review-n2-card";
  const head=document.createElement("div");head.className="review-n2-head";
  const title=document.createElement("span");title.className="review-n2-title";title.textContent=t("N2 · Today’s checks");
  const when=document.createElement("span");when.className="hint";when.textContent=days>0?t("{n} days to {date}",{n:days,date:shortDate(exam)}):days===0?t("Exam day"):t("Exam passed");
  head.append(title,when);
  const line=document.createElement("p");line.className="review-n2-line";line.textContent=checks.length?checksSummary(checks)+" · "+t("about {m}",{m:formatMinutes(Math.max(1,minutes))}):t("Nothing from yesterday. Today’s plan is on the N2 page.");
  const go=document.createElement("a");go.className="button "+(dueCount?"outline":"primary");go.href=checks.length?"./n2-mock.html?view=check":"./n2-mock.html";go.textContent=checks.length?t("Start today’s checks"):t("Open today’s plan");
  card.append(head,line,go);
  const parts=[card];
  if(reviewFocus(goal)){const order=document.createElement("p");order.className="hint";order.textContent=t("Order: exam date first. Items in sections you take on {date} come before deck sentences until then.",{date:exam.getDate()+" "+shortDate(exam).slice(-3)});parts.push(order)}
  parts.push(examLine({text:t("Exam {exam} · first pass by {first}",{exam:shortDate(exam),first:shortDate(firstPass)}),action:t("Change")}));
  host.replaceChildren(...parts)}
async function refreshReviewStats(){const all=(await listSentences()).map(item=>ensureSchedule(item));renderReviewStats(all);updateDueBadge(limitReviewSession(dueSentences(all),settings,all).length)}
async function renderReviewHome(){const all=(await listSentences()).map(item=>ensureSchedule(item)),now=Date.now(),available=dueSentences(all),due=limitReviewSession(available,settings,all,now),counts={new:0,learning:0,review:0};
  renderReviewStats(all);showReviewTab(settings.reviewTab||"session");
  for(const item of due){const state=item.srs?.state??0;if(state===1||state===3)counts.learning++;else if(state===2)counts.review++;else counts.new++}
  $("#due-count").textContent=String(due.length);$("#due-new").textContent=String(counts.new);$("#due-learning").textContent=String(counts.learning);$("#due-review").textContent=String(counts.review);
  syncReviewLimitInputs();
  updateDueBadge(due.length);
  const waiting=all.filter(item=>!available.includes(item)),next=waiting.map(item=>Date.parse(item.srs.due)).filter(Number.isFinite).sort((a,b)=>a-b)[0];
  $("#review-due-block").hidden=due.length===0;$("#review-rest-block").hidden=due.length>0;
  renderReviewN2(due.length).catch(()=>{});
  renderReviewRadio(all,now);
  $("#start-review").hidden=due.length===0;$("#review-practice").hidden=due.length>0;
  const extra=extraStudySession(available,all,settings),early=extra.length&&!available.some(item=>!item.skipped);
  $("#review-extra-study").hidden=due.length>0||!extra.length;
  $("#review-extra-study").textContent=early?"Extra study — review early":"Extra study — 20 more";
  $("#review-extra-note").hidden=due.length>0||!extra.length;
  $("#review-extra-note").textContent=early?"Review up to 20 sentences before they are due. Grading updates their next review dates.":"Counts against nothing. Shortest first, from Settings, if you want a light one.";
  document.querySelector("#review-rest-block .rest-title").textContent=available.length?"Daily limit reached":"Nothing due";
  renderSkillMix(due);
  if(due.length){$("#review-estimate").textContent=t("about {n} min",{n:Math.max(1,Math.round(due.length*.55))});
    $("#review-footnote").textContent=reviewAvailabilityMessage(available.length,due.length,next,now)}
  else{const schedule=reviewAvailabilityMessage(0,0,next,now),budget=dailyReviewBudget(all,settings,now);
    const nextAllowance=budget.nextAvailable?" More allowance becomes available "+new Intl.DateTimeFormat(undefined,{dateStyle:'medium',timeStyle:'short'}).format(new Date(budget.nextAvailable))+".":"";
    $("#review-rest-copy").textContent=available.length?"Your daily allowance is used up or set to zero."+nextAllowance:all.length===0?"Translate a sentence and it joins the queue straight away.":schedule;
    $("#review-footnote").textContent=available.length?"Limits count reviews completed in the past 20 hours, across all sessions.":all.length?"You can rest now, or choose extra study.":""}}
async function renderSidePanel(){
  const view=document.body.dataset.view;
  $("#side-panel").hidden=!isWide()||(view!=="practice"&&view!=="session");
  $("#due-panel").hidden=view!=="practice";
  $("#queue-panel").hidden=view!=="session";
  if($("#side-panel").hidden)return;
  if(view==="session")return renderQueuePanel();
  const all=(await listSentences()).map(item=>ensureSchedule(item)),due=limitReviewSession(dueSentences(all),settings,all);
  $("#side-due-count").textContent=String(due.length);
  // 聴4 · 読3 · 書2 — the same mix as review home, in one line.
  const mix=skillMix(due),minutes=Math.max(1,Math.round(due.length*.55));$("#side-skill-mix").hidden=due.length===0;
  $("#side-skill-mix-skills").textContent=["listening","reading","writing"].map(mode=>reviewModeMeta(mode).icon+" "+mix[mode]).join(" · ");
  $("#side-skill-mix-skills").setAttribute("aria-label",["listening","reading","writing"].map(mode=>mix[mode]+" "+reviewModeMeta(mode).label.toLowerCase()).join(", "));
  $("#side-skill-mix-time").textContent="about "+spell(minutes)+" minute"+(minutes===1?"":"s");
  $("#side-start-review").disabled=due.length===0;
  $("#due-empty").hidden=due.length>0;
  $("#due-list").replaceChildren(...due.slice(0,8).map(item=>{const li=document.createElement("li");
    li.innerHTML='<button type="button"><span lang="'+itemTarget(item)+'">'+escapeText(preferredPlainTarget(item))+'</span><span class="source-line">'+escapeText(item.source)+"</span></button>";
    li.querySelector("button").onclick=()=>openDetail(item.id);
    return li}));}
function renderQueuePanel(){
  $("#queue-list").replaceChildren(...reviewQueue.map((item,index)=>{const li=document.createElement("li");
    li.className=index===reviewIndex?"now":index<reviewIndex?"done":"";
    li.innerHTML='<span class="dot" aria-hidden="true"></span><span class="source-line">'+escapeText(item.source)+"</span>";
    const mode=reviewMode(item),glyph=skillGlyph(mode,{state:index===reviewIndex?"current":"default",size:24});li.append(glyph);li.setAttribute("aria-label",item.source+" — "+reviewModeMeta(mode).label.toLowerCase()+" card");
    return li}));
  const left=Math.max(0,reviewQueue.length-reviewIndex),done=reviewIndex;
  $("#queue-note").textContent=left?(done?spell(done)+" done. ":"")+"About "+spell(Math.max(1,Math.round(left*.55)))+" minutes left at your pace.":"All said.";}
const escapeText=value=>{const node=document.createElement("span");node.textContent=value;return node.innerHTML};
const CARD_STATES={due:"Due now",new:"New",learning:"Learning",review:"Review"};
const ORDER_LABELS={"created-desc":"Newest first","created-asc":"Oldest first","echoes-desc":"Most echoes","echoes-asc":"Fewest echoes","due-desc":"Furthest away","due-asc":"Due soonest","english-desc":"English Z–A","english-asc":"English A–Z","japanese-desc":"Japanese Z–A","japanese-asc":"Japanese A–Z"};
function cardState(item,now=Date.now()){const state=item.srs?.state??0;if(!item.srs?.due||Date.parse(item.srs.due)<=now)return "due";if(state===0)return "new";if(state===1||state===3)return "learning";return "review"}
function renderLibraryProgress(all){
 const counts={new:0,practicing:0,learned:0};
 for(const sentence of all){const state=sentence.srs?.state??0;counts[state===2?"learned":state===1||state===3?"practicing":"new"]++}
 // One meter, not three big numbers (History.dc.html): learned solid seal,
 // practicing hatched, new left as paper; its label reads the counts (one
 // meter line, LibraryTools board).
 const total=all.length,width=n=>(total?100*n/total:0).toFixed(2)+"%";
 $("#library-progress-bar-learned").style.width=width(counts.learned);$("#library-progress-bar-practicing").style.width=width(counts.practicing);
 $("#library-progress").setAttribute("aria-label",t("Your library: {learned} learned, {practicing} practicing, {new} new",{learned:counts.learned,practicing:counts.practicing,new:counts.new}));
 $("#library-progress").hidden=total===0;
}
let historyRenderVersion=0;
async function renderHistory(){const version=++historyRenderVersion,all=await listSentences();if(version!==historyRenderVersion)return;renderLibraryProgress(all);renderLibraryNotes();renderLibrarySaved();const list=$("#history-list"),due=dueSentences(all),query=$("#history-search").value.trim().toLocaleLowerCase(),filter=$("#history-filter").value,order=$("#history-order").value,direction=$("#history-direction").value,now=Date.now();let items=all.filter(item=>{const haystack=[item.source,item.target,item.plainTarget,item.casualTarget,item.politeTarget].filter(Boolean).join(" ").toLocaleLowerCase();if(query&&!haystack.includes(query))return false;const state=item.srs?.state??0;if(filter==="due")return !item.srs?.due||Date.parse(item.srs.due)<=now;if(filter==="new")return state===0;if(filter==="learning")return state===1||state===3;if(filter==="review")return state===2;if(filter==="skipped")return item.skipped===true;if(filter==="flagged")return item.flagged===true;return true});const comparators={created:(a,b)=>a.createdAt.localeCompare(b.createdAt),echoes:(a,b)=>(Number(a.echoCount)||0)-(Number(b.echoCount)||0),due:(a,b)=>Date.parse(a.srs?.due||a.createdAt)-Date.parse(b.srs?.due||b.createdAt),english:(a,b)=>a.source.localeCompare(b.source),japanese:(a,b)=>preferredPlainTarget(a).localeCompare(preferredPlainTarget(b),itemTarget(a))},factor=direction==="asc"?1:-1;items.sort((a,b)=>factor*(comparators[order]||comparators.created)(a,b));list.replaceChildren();$("#empty-history").hidden=all.length>0;renderStarterOffer(all);document.querySelector(".history-tools").hidden=all.length===0;$("#empty-results").hidden=all.length===0||items.length>0;$("#empty-results-count").textContent=all.length===1?"One is in your library.":capitalise(spell(all.length))+" are in your library.";updateDueBadge(limitReviewSession(due,settings,all).length);$("#library-count").textContent=items.length===1?"1 sentence":items.length+" sentences";renderFilterButton($("#library-filter"),libraryFilterSummary());$(".list-head").hidden=items.length===0;if(isWide()&&!detail&&items.length)return openDetail(items[0].id);
  for(const [index,item] of items.entries()){if(index%10===0){await new Promise(resolve=>setTimeout(resolve,0));if(version!==historyRenderVersion)return}const li=document.createElement("li");li.dataset.id=item.id;const state=cardState(item,now);li.innerHTML='<button class="history-open" type="button"><span class="lines"><span lang="'+itemTarget(item)+'">'+rubyHtml(preferredTarget(item))+'</span><span class="source-line">'+escapeText(item.source)+'</span><span class="chip-row"><span class="status-chip '+state+'">'+CARD_STATES[state]+'</span>'+(item.flagged?'<span class="status-chip flagged-chip">'+flagSvg+' Flagged</span>':'')+'</span></span><span class="tally"><strong>'+(Number(item.echoCount)||0)+'</strong><span>echoes</span></span></button>';li.querySelector(".history-open").onclick=()=>openDetail(item.id);list.append(li)}markSelectedRow()}
const formatDate=value=>new Intl.DateTimeFormat(undefined,{day:"numeric",month:"long"}).format(new Date(value));
const RATING_LABELS={again:"Again",ok:"OK"};
let practiceEditor=false;
async function openDetail(id){practiceEditor=false;fixingId=null;const sentence=await getSentence(id);if(!sentence)return showView("library");resetSession();detail=ensureSchedule(sentence);showView("sentence");renderDetail()}
function markSelectedRow(){for(const li of document.querySelectorAll("#history-list li"))li.classList.toggle("selected",li.dataset.id===detail?.id);}
function renderDetailLearningText(){$("#sentence-grammar").replaceChildren();$("#sentence-grammar").hidden=true;$("#sentence-japanese").innerHTML=rubyHtml(preferredTarget(detail));$("#sentence-japanese").lang=itemTarget(detail);enableVocabulary($("#sentence-japanese"),preferredTarget(detail),itemTarget(detail),detail,{grammarHost:$("#sentence-grammar"),explain:true});}
// A flagged card offers Fix this: the rewrite, told what the flag said (or to
// find the problem when an old flag has no reason). Saving the fix lifts the
// flag and closes the card's open reports; nothing changes before Save.
async function renderFlagFix(){const host=$("#sentence-flag-fix");if(!host)return;const item=detail;
  if(!item?.flagged){host.hidden=true;host.replaceChildren();return}
  const said=await cardReports("sentence",item.id).catch(()=>[]);if(detail!==item)return;
  const last=said.sort((a,b)=>String(b.updatedAt).localeCompare(String(a.updatedAt)))[0],labels=new Map(REPORT_REASONS.card);
  const why=last?[last.reasons.map(r=>labels.get(r)).filter(Boolean).join(", "),last.note].filter(Boolean).join(" — "):"";
  const ready=hasTranslator();
  host.replaceChildren(notice({icon:"flag",title:"You flagged this card",copy:(why?"You said: "+why+". ":"No reason was given. ")+(ready?"Echo can find the problem and suggest a fix. You see it before anything changes.":"Add a translator in Settings and Echo can suggest a fix, or edit it below."),
    actions:ready?[{label:"Fix this",outline:true,onClick:()=>{fixingId=item.id;rewriteDetailSentence(fixInstruction(said))}}]:[]}));
  host.hidden=false}
function renderDetail(){queueMicrotask(()=>renderInItSummaries());if(!detail)return;renderFlagButton($("#sentence-flag"),detail);renderFlagFix();closeEditor();markSelectedRow();
  $("#sentence-added").textContent="Added "+formatDate(detail.createdAt);
  renderDetailLearningText();
  $("#sentence-english").textContent=detail.source;
  const registerRow=$("#sentence-register-row"),canChooseRegister=hasRegisters(itemTarget(detail))&&(detail.casualTarget||detail.target)!==(detail.politeTarget||detail.target);
  registerRow.hidden=true;$("#sentence-register-toggle").hidden=!canChooseRegister;$("#sentence-register-chip").hidden=!canChooseRegister;
  if(canChooseRegister){const polite=sentenceRegister(detail)==="polite";$("#sentence-register-chip").textContent=polite?t("Polite"):t("Casual");$("#sentence-register-toggle").querySelector(".settings-row-title").textContent=polite?t("Hear it casual"):t("Hear it polite")}
  if(canChooseRegister)for(const button of $("#sentence-register").querySelectorAll("[data-register]")){
    const on=button.dataset.register===sentenceRegister(detail);button.classList.toggle("selected",on);button.setAttribute("aria-pressed",String(on));
    button.onclick=async()=>{if(button.dataset.register===sentenceRegister(detail))return;resetSession();detail={...detail,reviewRegister:button.dataset.register,updatedAt:new Date().toISOString()};await saveSentence(detail);if(current?.id===detail.id){current=detail;$("#show-polite").checked=sentenceRegister(detail)==="polite";renderSentence()}renderDetail();renderHistory()}
  }
  $("#sentence-view").classList.toggle("hide-furigana",settings.showFurigana===false);
  $("#stat-echoes").textContent=String(Number(detail.echoCount)||0);
  const trackedDetail=ensureReviewTrack(detail),state=cardState(detail),next=reviewMode(trackedDetail);$("#stat-stage").textContent=CARD_STATES[state];$("#stat-stage").className="status-chip "+state;
  // How it has gone: a tile per skill with its passes; the next skill is lit.
  // How it has gone (Sentence artboard): a boxed tile per skill. Done = the
  // filled mark and the past tense; next = seal outline, "next: write it".
  $("#sentence-review-track").replaceChildren(...["listening","reading","writing"].map(mode=>{const meta=reviewModeMeta(mode),tile=el("span","skill-tile"),done=trackedDetail.reviewTrack.completed[mode]||0,count=el("strong","skill-count",String(done)),label=el("span","skill-label",done?meta.past:mode===next?"next: "+meta.title.toLowerCase():meta.verb);
    tile.dataset.reviewTrack=mode;if(mode===next)tile.dataset.next="";tile.title=meta.label+": "+done+(done===1?" pass":" passes");tile.append(skillGlyph(mode,{state:done?"filled":mode===next?"inactive":"default",size:30}),count,label);return tile}));
  const due=Date.parse(detail.srs?.due||"");$("#stat-due").textContent=dueLine(trackedDetail,!Number.isFinite(due)||due<=Date.now()?"now":"in "+describeGap(due-Date.now()));
  const reviews=Array.isArray(detail.reviews)?[...detail.reviews]:[];
  const rows=reviews.slice().reverse().map(entry=>{const mode=entry.mode?reviewModeMeta(entry.mode):null;return {when:formatDate(entry.at),echoes:Number(entry.echoes)||0,rating:(mode?mode.label+" · ":"")+(RATING_LABELS[entry.rating]||entry.rating),className:entry.rating==="again"?"again":""}});
  rows.push({when:formatDate(detail.createdAt),echoes:null,rating:"First",className:"first"});
  $("#sentence-history").replaceChildren(...rows.map(row=>{const li=document.createElement("li");
    li.innerHTML='<span class="when">'+escapeText(row.when)+'</span><span class="detail">'+(row.echoes===null?"":'<span class="echoes">'+row.echoes+" echoes</span>")+'<span class="rating-chip '+row.className+'">'+escapeText(row.rating)+"</span></span>";return li}));
  const lapses=reviews.filter(entry=>entry.rating==="again").length;
  $("#sentence-history-note").textContent=lapses?"A review was marked Again "+(lapses===1?"once":spell(lapses)+" times")+".":reviews.length?"Reviewed correctly every time so far.":"Not reviewed yet — it is waiting in the queue.";
  // SentenceFocus: the echo count lives in the History row's line, visible
  // without opening it ("Made 2 Oct · 12 echoes").
  {const echoes=Number(detail.echoCount)||0;$("#sentence-history-count").textContent=t("Made {date}",{date:formatDate(detail.createdAt)})+" · "+(echoes===1?t("1 echo"):t("{n} echoes",{n:echoes}))}
  $("#sentence-play").disabled=false}
// fixingId: the card a Fix this rewrite belongs to (renderFlagFix).
let editorGeneration=0,rewrittenDraft=null,editorOpenId=null,fixingId=null;
function openEditor(){$("#sentence-reading-status").textContent="";editorOpenId=detail?.id||null;editorGeneration++;
  const meaningLanguage=detail?.sourceLang&&detail.sourceLang!==itemTarget(detail)?detail.sourceLang:(sourceLang()!==itemTarget(detail)?sourceLang():"en");
  $("#sentence-meaning-language").replaceChildren(...LANGUAGES.map(([code,name])=>new Option(name,code)));$("#sentence-meaning-language").value=meaningLanguage;rewrittenDraft=null;$("#sentence-source-draft").value=detail?.source||"";$("#sentence-instruction").value="";$("#sentence-ai").open=false;$("#sentence-rewrite-status").textContent="";$("#sentence-rewrite").disabled=!hasTranslator();$("#sentence-save").disabled=false;if(!detail)return;resetSession();$("#sentence-draft").value=preferredTarget(detail);$("#sentence-edit-error").hidden=true;$("#sentence-change").hidden=false;if(!$("#sentence-change").open)$("#sentence-change").open=true;for(const id of ["#sentence-draft","#sentence-source-draft"])fitTextArea($(id));$("#sentence-instruction").focus()}
function closeEditor(){editorOpenId=null;editorGeneration++;rewrittenDraft=null;$("#sentence-change").open=false;$("#sentence-change").hidden=true}
async function saveEdit(event){event.preventDefault();if(!detail)return;
  const japanese=normalizeFurigana($("#sentence-draft").value.trim());
  if(!japanese||(hasFurigana(itemTarget(detail))&&!/[\u3040-\u30ff\u3400-\u9fff]/.test(japanese))){$("#sentence-edit-error").textContent="That needs to be a Japanese sentence.";$("#sentence-edit-error").hidden=false;return}
  const source=$("#sentence-source-draft").value.trim();
  if(!source){$("#sentence-edit-error").textContent="Enter the sentence meaning.";$("#sentence-edit-error").hidden=false;return}
  const plain=stripFurigana(japanese).trim();
  if(!rewrittenDraft&&plain===stripFurigana(preferredTarget(detail)).trim()&&japanese!==preferredTarget(detail))detail={...detail,readingOverrides:{...(detail.readingOverrides||{}),...Object.fromEntries(rubySegments(japanese).filter(p=>p.reading).map(p=>[p.text,p.reading]))}};
  if(sentenceRegister(detail)==="polite")detail={...detail,politeTarget:japanese,plainPoliteTarget:plain,updatedAt:new Date().toISOString()};
  else detail={...detail,target:japanese,plainTarget:plain,casualTarget:japanese,plainCasualTarget:plain,updatedAt:new Date().toISOString()};
  if(rewrittenDraft){const forms={...rewrittenDraft,source};forms[sentenceRegister(detail)==="polite"?"polite":"casual"]=japanese;detail=replaceSentenceContent(detail,forms);delete detail.grammar}else detail={...detail,source};
  delete detail.grammarAnalysis;delete detail.grammar;
  const fixed=fixingId===detail.id&&detail.flagged===true&&!!rewrittenDraft;fixingId=null;
  detail={...detail,sourceLang:$("#sentence-meaning-language").value||"en",...(fixed?{flagged:false}:{})};await saveSentence(detail);
  if(fixed){await closeOpen("sentence",detail.id).catch(()=>{});syncFlagged(detail);toast("Fixed. The flag is lifted.")}if(current?.id===detail.id){current=detail;renderSentence()}renderDetail();if(practiceEditor){practiceEditor=false;detail=null;showView("practice")}}
async function correctEditorReadings(){
 if(!detail)return;
 const generation=editorGeneration,id=detail.id,original=$("#sentence-draft").value;
 const status=$("#sentence-reading-status"),button=$("#sentence-correct-readings");
 button.disabled=true;$("#sentence-save").disabled=true;status.textContent="Checking furigana…";
 try{
  const result=await correctReadingDraft(original,{correct:hasTranslator()?(s=>correctSentenceReadings(s,settings)):undefined});
  if(generation!==editorGeneration||detail?.id!==id||$("#sentence-draft").value!==original)return;
  $("#sentence-draft").value=result.target;fitTextArea($("#sentence-draft"));
  status.textContent=result.readingIssues.length?"Some readings need context. Edit the kana inside 【 】, then Save.":"Furigana corrected. Review the readings, then Save.";
 }catch(error){if(generation===editorGeneration)status.textContent=error.message}
 finally{button.disabled=false;if(generation===editorGeneration)$("#sentence-save").disabled=false}
}
async function rewriteDetailSentence(given){
  if(!detail||$("#sentence-rewrite").disabled)return;
  // "Tell Echo what to change" sits up front (SentenceFocus); the draft opens
  // below it so both versions are seen before anything is saved.
  if(editorOpenId!==detail.id){const asked=$("#sentence-instruction").value;openEditor();$("#sentence-instruction").value=asked}
  const instruction=(typeof given==="string"?given:$("#sentence-instruction").value).trim(),status=$("#sentence-rewrite-status"),button=$("#sentence-rewrite");
  if(!instruction){status.textContent="Tell AI what to change.";$("#sentence-instruction").focus();return}
  const generation=editorGeneration,id=detail.id;button.disabled=true;$("#sentence-save").disabled=true;status.textContent="Rewriting…";
  try{const card=await rewriteSentence({current:$("#sentence-draft").value,source:$("#sentence-source-draft").value,instruction,register:sentenceRegister(detail)},{...settings,sourceLang:$("#sentence-meaning-language").value||"en",targetLang:itemTarget(detail)});
    if(generation!==editorGeneration||detail?.id!==id)return;
    rewrittenDraft=card;$("#sentence-draft").value=sentenceRegister(detail)==="polite"?card.polite:card.casual;$("#sentence-source-draft").value=card.source;for(const id of ["#sentence-draft","#sentence-source-draft"])fitTextArea($(id));status.textContent="New sentence and meaning are ready below. Save to replace this sentence.";
  }catch(error){if(generation===editorGeneration)status.textContent=error.message||"Could not rewrite. Try again."}
  finally{if(generation===editorGeneration&&detail?.id===id){button.disabled=!hasTranslator();$("#sentence-save").disabled=false}}
}
function playDetail(){if(!detail)return;if(loop.running){loop.togglePause();return}
  const voice=voices[Number($("#voice").value)]||voices[0]||null;loop.play(preferredTarget(detail),{voice,rate:Number($("#rate").value),lang:targetLang()})}
// Quick actions keep the just-created sentence within reach.
async function editPracticeSentence(){if(!current)return;await openDetail(current.id);if(!detail)return;practiceEditor=true;openEditor()}
async function deletePracticeSentence(sentence){
 resetSession();await deleteSentence(sentence.id);await restoreExample(sentence);
 if(current?.id===sentence.id)current=null;
 if(detail?.id===sentence.id)detail=null;
 reviewQueue=reviewQueue.filter(item=>item.id!==sentence.id);
 renderSentence();showView("practice");setPracticeMode("sentence");
 if(enteringTarget())setInputLang(sourceLang());
 $("#english-input").value=sentence.source;$("#english-input").dispatchEvent(new Event("input",{bubbles:true}));$("#english-input").focus();
 refreshDueBadge();setStatus("Sentence deleted. Edit your words and translate again.");
}
// Flags and reports (reports.js, ReportSheet in components.js). Turning a
// flag on asks why — a reason is optional — and files a card report; turning
// it off withdraws that card's open reports. Every screen's report button
// opens the same sheet, offering the card on screen when there is one.
const sentenceSubject=item=>({type:"sentence",id:item.id,text:preferredTarget(item),meaning:item.source||"",extra:{plain:stripFurigana(preferredTarget(item)),lang:itemTarget(item),deck:item.deck||item.catalogue||""}});
function screenTitle(){const name=document.body.dataset.view||"";const head=[...document.querySelectorAll("main section:not([hidden]) .tool-title, main section:not([hidden]) .drill-title, main section:not([hidden]) .session-bar h2")].find(el=>el.offsetParent!==null);const names={practice:discussionMode?"Discussion":readingMode?"Reading":extractMode?"Extract from text":"Practice",review:"Review",session:"Review session",library:"Library",sentence:"Sentence",settings:"Settings",radio:"Radio",map:"Kanji, words and grammar"};return (head?.textContent||names[name]||VIEW_TITLES[name]||name||"Echo").trim()}
function cardOnScreen(){const view=document.body.dataset.view;if(view==="session")return reviewQueue[reviewIndex]||null;if(view==="sentence")return detail||null;if(view==="practice"&&!discussionMode&&!readingMode&&!extractMode)return current||null;return null}
// The card in an open tool sheet: the kanji, word or grammar point it shows.
function sheetSubject(sheet){
 const id=sheet?.id;
 if(id==="kanji-dialog"&&kanjiOpen){const c=kanjiOpen.character;return {label:"This kanji",title:"Flag this kanji",quote:c,screen:"Kanji "+c,subject:{type:"kanji",id:c,text:c,meaning:(kanjiFacts(c)?.en||[]).join(", ")}}}
 if(id==="word-dialog"&&wordOpen){const w=wordOpen.word;return {label:"This word",title:"Flag this word",quote:w.w+(w.r&&w.r!==w.w?"（"+w.r+"）":""),screen:"Word "+w.w,subject:{type:"word",id:w.id,text:w.w,reading:w.r,meaning:(w.en||[]).slice(0,3).join("; ")}}}
 if(id==="grammar-dialog"&&grammarOpen){const p=grammarOpen.point;return {label:"This grammar point",title:"Flag this grammar point",quote:p.title,screen:"Grammar "+p.title,subject:{type:"grammar",id:p.id,text:p.title,meaning:p.hint||""}}}
 if(id==="dictionary-dialog")return {screen:"Dictionary "+($("#dictionary-title")?.textContent||"").trim()};
 return null;
}
async function openReport({sentence=cardOnScreen(),start="screen",sheet=null}={}){
 const inSheet=sheetSubject(sheet);if(sheet)sentence=null;
 const title=inSheet?.screen||screenTitle(),subjects=[];
 const hidden=document.body.dataset.view==="session"&&!reviewRevealed&&sentence?.id===reviewQueue[reviewIndex]?.id;
 const card=sentence?{kind:"card",label:"This card",title:"Flag this card",quote:hidden?"The card on screen — its text stays hidden until you answer":stripFurigana(preferredTarget(sentence)),lang:hidden?"":"ja",subject:sentenceSubject(sentence)}:null;
 const screen={kind:"bug",label:"This screen",title:"Report a problem",quote:title,subject:{type:"screen",id:location.pathname,text:title,extra:inSheet?.subject?{[inSheet.subject.type]:inSheet.subject.id}:sentence?{card:sentence.id}:{}}};
 if(inSheet?.subject)subjects.push({kind:"card",label:inSheet.label,title:inSheet.title,quote:inSheet.quote,lang:"ja",subject:inSheet.subject},screen);
 else if(card&&start==="card")subjects.push(card,screen);else{subjects.push(screen);if(card)subjects.push(card)}
 let flagged=null;
 const result=await openReportSheet({subjects,reasons:REPORT_REASONS,syncLine:reportSyncLine,syncNow:gistSettings().on?()=>startGistSync().syncNow():null,history:reportHistory,bindDictation,onSubmit:async value=>{
  const report=createReport({...value,screen:screenOf(location,title),version:await appVersion(),device:deviceInfo()});
  if(value.kind==="card"&&sentence){const latest=await getSentence(sentence.id);if(latest&&latest.flagged!==true){flagged={...latest,flagged:true,updatedAt:new Date().toISOString()};await saveSentence(flagged)}}
  await fileReport(report)}});
 if(flagged)syncFlagged(flagged);
 return {result,flagged};
}
function syncFlagged(updated){
 if(current?.id===updated.id)current=updated;
 if(detail?.id===updated.id)detail=updated;
 reviewQueue=reviewQueue.map(item=>item.id===updated.id?updated:item);
 for(const [id,item] of [["#practice-flag",current],["#review-flag",reviewQueue[reviewIndex]],["#sentence-flag",detail]])if(item?.id===updated.id&&$(id))renderFlagButton($(id),updated);
}
async function toggleSentenceFlag(sentence,button){
 if(!sentence||reviewBusy)return;
 const latest=await getSentence(sentence.id).catch(()=>null);if(!latest)return;
 if(latest.flagged!==true){button.closest?.("dialog")?.close();await openReport({sentence:latest,start:"card"});return}
 reviewBusy=true;button.disabled=true;updateReviewPrevious();
 try{
  const updated={...latest,flagged:false,updatedAt:new Date().toISOString()};
  await saveSentence(updated);await withdrawOpen("sentence",updated.id).catch(()=>{});
  syncFlagged(updated);renderFlagButton(button,updated);toast("Flag removed.");
 }catch(error){toast(error.message||"Could not save the flag. Try again.")}
 finally{reviewBusy=false;button.disabled=false;updateReviewPrevious()}
}

// One confirm sheet for every delete — the detail page and the rows on the
// kanji and grammar sheets — so a slip of the thumb costs a second tap, and
// the consequence line is read the same way everywhere.
let pendingDelete=null;
async function askDelete(sentence=detail,onConfirm=confirmDetailDelete){if(!sentence)return;
  pendingDelete={sentence,onConfirm};
  $("#delete-quote").innerHTML=rubyHtml(preferredTarget(sentence));
  await renderDeleteConsequence(sentence);
  const echoes=Number(sentence.echoCount)||0,reviews=Array.isArray(sentence.reviews)?sentence.reviews.length:0;
  const say=echoes<=10&&reviews<=10?spell:String;
  $("#delete-copy").textContent="It leaves your library, its place in the review queue, and every export from here on. "+
    (echoes||reviews?capitalise(say(echoes))+(echoes===1?" echo":" echoes")+" and "+say(reviews)+(reviews===1?" review":" reviews")+" go with it. ":"")+"There is no undo.";
  $("#delete-dialog").showModal()}
async function confirmDelete(){const pending=pendingDelete;pendingDelete=null;$("#delete-dialog").close();if(pending)await pending.onConfirm(pending.sentence)}
async function confirmDetailDelete(){if(!detail)return;const id=detail.id,gone=detail;resetSession();
  await deleteSentence(id);await restoreExample(gone);if(current?.id===id){current=null;renderSentence()}
  reviewQueue=reviewQueue.filter(item=>item.id!==id);detail=null;refreshDueBadge();showView("library")}
const capitalise=value=>value.charAt(0).toUpperCase()+value.slice(1);
// The wall is a mirror, not a trophy case: delete the only sentence carrying
// a kanji or a point and it goes back to not met. Said before, not after.
async function renderDeleteConsequence(sentence){
  const line=$("#delete-consequence");line.hidden=true;line.replaceChildren();
  if(targetLang()!=="ja")return;
  const others=(await listSentences()).filter(s=>s.id!==sentence.id),cover=kanjiCoverage(others),gcover=grammarCoverage(others),wcover=wordCoverage(others);
  const kanji=[...sentenceKanji(sentence)].filter(c=>!cover.has(c)),points=grammarTags(sentence.grammar).filter(id=>!gcover.has(id)).map(id=>grammarPoint(id)?.title).filter(Boolean);
  // Words of their own: "the only one with the words 電車 and 食べる". Past
  // five, a count; a one-character word is the kanji already named.
  const words=[...new Set([...sentenceWords(sentence)].filter(id=>!wcover.has(id)).map(id=>wordById(id)?.w).filter(w=>w&&w.length>1))];
  const extra=Math.max(0,words.length-5),shownWords=words.slice(0,5);if(extra)shownWords.push(t("{n} more",{n:extra}));
  if(!kanji.length&&!points.length&&!words.length)return;
  const ja=text=>{const b=el("b",null,text);b.lang="ja";return b};
  const join=items=>{const out=[];items.forEach((item,i)=>{if(i)out.push(document.createTextNode(i===items.length-1?" "+t("and")+" ":", "));out.push(ja(item))});return out};
  if(kanji.length)line.append(document.createTextNode(t("It is the only sentence you have with ")),...join(kanji));
  if(words.length)line.append(document.createTextNode(kanji.length?", "+t("the only one with the words")+" ":t("It is the only sentence you have with the words")+" "),...join(shownWords));
  if(points.length)line.append(document.createTextNode((kanji.length||words.length)?", "+t("and the only one using")+" ":t("It is the only sentence you have using")+" "),...join(points));
  line.append(document.createTextNode(" — "+(kanji.length+points.length+words.length===1?t("that goes back to “not met” on the wall."):t("those go back to “not met” on the wall."))+" "+t("The wall only ever counts what is in your library.")));
  line.hidden=false;
}
function resetSetupForm(){const provider=defaultProvider();$("#setup-provider").value=provider;showSetupFields();syncLanguageSelects();showSetupStep(1)}
function showSetupFields(){const provider=$("#setup-provider").value,local=provider==="local";
  $("#setup-key-field").hidden=local;$("#setup-endpoint-field").hidden=!local;
  $("#setup-hint").textContent=local?"Echo talks to an OpenAI-compatible server — Ollama or LM Studio — running on your machine."
    :provider==="google"?"Google AI Studio gives you a key with your Google account, on a free tier. No card, no billing account."
    :"Your service gives you a key in its own dashboard, usually under API keys.";
  const link=$("#setup-key-link"),url=PROVIDER_KEY_URLS[provider];
  link.hidden=!url;if(url){link.href=url;link.textContent="Create a "+PROVIDER_NAMES[provider]+" key"}
  link.parentElement.hidden=!url}
// Two steps: the translator, then the pair. The pair is the second because it
// means nothing until there is something to translate with.
let setupStep=1;
function showSetupStep(step){setupStep=step;
  $("#setup-step-1").hidden=step!==1;$("#setup-step-2").hidden=step!==2;if(step===2)listSentences().then(renderSetupStarter).catch(()=>renderSetupStarter([]));
  $("#setup-step-label").textContent="Step "+step+" of 2";
  $("#setup-title").textContent=step===1?"One thing first":"Which way round?";$("#setup-view").dataset.step=String(step);document.querySelector("#setup-view .note-box").hidden=step!==1;
  $("#setup-copy").textContent=step===1
    ?"Echo needs a translator. Pick a service you have an account with and paste its key — it is saved on this device and goes nowhere else."
    :"";
  $("#setup-next").hidden=step!==1;$("#setup-save").hidden=step!==2;
  $("#setup-skip").hidden=step!==1;}
function storeTranslator(){const provider=$("#setup-provider").value;
  settings.provider=provider;
  if(provider==="local")settings.localEndpoint=$("#setup-endpoint").value.trim();
  else settings.providerKeys={...(settings.providerKeys||{}),[provider]:$("#setup-key").value.trim()};}
// The import runs after Start practising and is awaited before routing. If it
// fails, onboarding still finishes: the learner is told, and Settings offers it.
async function saveSetup(){storeTranslator();
  if(!$("#setup-starter").hidden&&$("#setup-starter-add").checked){const button=$("#setup-save");button.disabled=true;$("#setup-starter-status").textContent="Adding the starter sentences…";
    try{await addStarter();$("#setup-starter-status").textContent=""}
    catch{toast("The ミニ本語 Minihongo starter could not be downloaded. You can add it later in Settings → Your sentences.",7000);$("#setup-starter-status").textContent=""}
    finally{button.disabled=false}}
  finishOnboarding()}
function finishOnboarding(){settings.onboarded=true;storePreference("jp-echo-settings",JSON.stringify(settings));resetSettingsForm();showView("practice")}
async function performTranslation(){const english=$("#english-input").value.trim();if(!english)return setStatus(t("Enter a sentence in {language}.",{language:t(languageName(inputLang))}),true);const provider=defaultProvider();if(!hasTranslator())return showView("setup");
  // Swap the label's text, not the button's: textContent would take the arrow
  // icon and the .label span with it, and they never came back — after one
  // translation the button was bare text that no longer answered the rule
  // hiding the word on a phone.
  const button=$("#translate"),label=button.querySelector(".label"),previous=label.textContent;button.disabled=true;label.textContent="Translating…";button.setAttribute("aria-busy","true");setStatus("Translating…");try{translationFailure=null;const card=await translate(english,{...settings,inputLang});resetSession();current=ensureSchedule(createSentence(card.source,card,new Date(),undefined,{sourceLang:sourceLang(),targetLang:targetLang()}));current.reviewRegister=$("#show-polite").checked?"polite":"casual";current.translationProvider=provider;await saveSentence(current);autoTag(current);renderSentence();refreshDueBadge();clearComposer();setStatus("Ready to practice.")}catch(error){const name=PROVIDER_NAMES[provider]||provider;
    const refused=/\b(401|403|402|key|credit|quota)\b/i.test(error.message||"");
    // A failed fetch is a TypeError and its message is "Failed to fetch",
    // which tells you nothing you did not already suspect.
    const offline=error instanceof TypeError;
    translationFailure={title:refused?name+" turned the request down":"Translation failed",
      copy:(offline?"No connection, so the request never reached "+name+".":(error.message||"The request did not get through."))+" Your sentence is still in the box."};
    // Put the sentence back if anything took it, and say so beside the button
    // rather than only in the notice above: the notice can be off-screen on a
    // phone, where the composer is docked to the bottom and is what you are
    // looking at. Never overwrite something typed while the request was in
    // flight.
    if(!$("#english-input").value.trim())$("#english-input").value=english;
    setStatus(offline?"No connection — your sentence is still here.":refused?name+" turned the request down.":"Translation failed — your sentence is still here.",true);
    renderPracticeNotices()}finally{button.disabled=false;label.textContent=previous;button.removeAttribute("aria-busy")}}
function clearComposer(){$("#english-input").value="";$("#voice-input-status").textContent=""}
function setStatus(message,error=false){$("#status").textContent=message;$("#status").classList.toggle("error",error)}
// A confirmation that does not belong in #status, which reports on the
// translation and gets overwritten by it. Re-announcing means clearing the
// live region first: setting textContent to the same string it already holds
// is not a change, and a screen reader says nothing.
let toastTimer=null;
function toast(message,ms=2600){const node=$("#toast");if(toastTimer)clearTimeout(toastTimer);node.hidden=true;node.textContent="";requestAnimationFrame(()=>{node.textContent=message;node.hidden=false});toastTimer=setTimeout(()=>{node.hidden=true;node.textContent="";toastTimer=null},ms)}
// Voices come from the operating system, not the browser — there is no
// download link inside Chromium to point at. So the help is per platform,
// picked from the user agent, with the generic list as the fallback.
const VOICE_HELP=[
  [/android/i,["Open Settings, then Accessibility.","Choose Text-to-speech output, then the gear beside your engine (usually Speech Recognition &amp; Synthesis).","Tap Install voice data and pick the language you want."]],
  [/iphone|ipad|ipod/i,["Open Settings, then Accessibility.","Choose Spoken Content, then Voices.","Pick the language and tap a voice to download it."]],
  [/mac os x|macintosh/i,["Open System Settings, then Accessibility.","Choose Spoken Content, then the ⓘ beside System Speech Language.","Click Manage Voices and download the one you want."]],
  [/cros/i,["Open Settings, then Accessibility.","Choose Text-to-Speech.","Under Speech engines, open the engine's settings and add the language."]],
  [/windows/i,["Open Settings, then Time &amp; language.","Choose Speech, then Manage voices.","Click Add voices, pick the language, and add it."]]];
const VOICE_HELP_FALLBACK=["Voices are installed by your operating system, not by Echo.","Look for Text-to-speech or Spoken Content in your system settings and add the language you want.","Restart the browser afterwards so it picks the new voice up."];
function renderVoiceHelp(){const ua=navigator.userAgent;
  const steps=(VOICE_HELP.find(([test])=>test.test(ua))||[null,VOICE_HELP_FALLBACK])[1];
  const list=document.createElement("ol");
  for(const step of steps){const item=document.createElement("li");item.innerHTML=step;list.append(item)}
  const note=document.createElement("p");note.className="hint";
  note.textContent="Echo speaks with whatever voices your device has. Reload this page once a voice is installed.";
  $("#voice-help-body").replaceChildren(list,note)}
function populateVoices(){voices=japaneseVoices(targetLang());const fill=(select,previous)=>{select.replaceChildren(new Option("Default voice","default"),new Option("Random voice","random"),...voices.map((voice,index)=>new Option(voice.name+" ("+voice.lang+")",String(index))));select.value=[...select.options].some(o=>o.value===previous)?previous:"default"};fill($("#voice"),settings.voice||"default");fill($("#discussion-voice-ai"),settings.discussionVoiceAI||"default");fill($("#discussion-voice-user"),settings.discussionVoiceUser||"default");const missing=voices.length===0;$("#voice-missing").hidden=!missing;$("#voice-warning").textContent="No "+languageName(targetLang())+" voice is installed on this device.";$("#voice-install").textContent="Add "+languageName(targetLang())+" voice";$("#play-pause").disabled=!current;if(!missing)$("#voice-install-status").textContent="";if(!$("#main-view").hidden)renderPracticeNotices()}
function installTargetVoice(){openSettings();$("#voice-help").open=true;const status=$("#voice-install-status");if(/android/i.test(navigator.userAgent)){status.textContent="Opening Android text-to-speech settings. Install "+languageName(targetLang())+", then return to Echo.";window.location.href="intent:#Intent;action=com.android.settings.TTS_SETTINGS;end";setTimeout(()=>{$("#voice-help").scrollIntoView({block:"center"})},500);return}status.textContent="Your browser cannot install system voices itself. Follow the steps below, then return to Echo.";$("#voice-help").scrollIntoView({block:"center"})}
const DICTATION={
  listening:"Listening — keep going",
  unavailable:"Dictation isn't available in this browser — type it instead.",
  "not-allowed":"Microphone blocked — type it instead.",
  "no-speech":"Nothing heard — tap the mic or type it.",
  "audio-capture":"No microphone available — type it instead.",
  // Firefox has no recogniser at all; Brave ships the API without the service
  // behind it, so start() resolves straight into one of these two.
  network:"Dictation needs a connection your browser will not make — type it instead.",
  "service-not-allowed":"Your browser blocks its speech service — type it instead.",
  "service-timeout":"Speech recognition did not respond — try Chrome/Google speech services, or type it instead.",
  failed:"Dictation failed — type it instead."};
const dictationError=error=>DICTATION[error]||DICTATION.failed;
// Append rather than replace, so a second burst adds to what you already said
// instead of throwing it away.
const appendHeard=(field,heard)=>{field.value=(field.value?field.value.trimEnd()+" "+heard:heard).trim()};
function bindDictation(mic,field,status){
  const canRecord=!!(navigator.mediaDevices?.getUserMedia&&window.MediaRecorder);
  const hasNative=!!recognitionFactory(inputLang),nativeBroken=()=>localStorage.getItem("jp-echo-native-dictation-broken")==="1",markNativeBroken=()=>storePreference("jp-echo-native-dictation-broken","1");
  if(!hasNative&&!canRecord){mic.disabled=true;mic.onclick=null;status.textContent=DICTATION.unavailable;return false}
  mic.disabled=false;if(status.textContent===DICTATION.unavailable)status.textContent="";
  let active=null,watchdog=null,fallbackStarted=false;
  const idle=()=>{if(watchdog)clearTimeout(watchdog);watchdog=null;active=null;mic.classList.remove("is-listening");mic.setAttribute("aria-pressed","false")};
  async function recordedFallback(){
    if(fallbackStarted||!canRecord)return false;fallbackStarted=true;idle();
    let stream,recorder,chunks=[],ctx,source,analyser,raf,heardSound=false,lastSound=performance.now(),started=performance.now();
    try{
      status.textContent="Starting microphone…";stream=await navigator.mediaDevices.getUserMedia({audio:true});recorder=new MediaRecorder(stream);
      recorder.ondataavailable=e=>{if(e.data?.size)chunks.push(e.data)};
      const stopped=new Promise(resolve=>recorder.onstop=resolve);recorder.start();mic.classList.add("is-listening");mic.setAttribute("aria-pressed","true");status.textContent=DICTATION.listening;
      ctx=new (window.AudioContext||window.webkitAudioContext)();source=ctx.createMediaStreamSource(stream);analyser=ctx.createAnalyser();analyser.fftSize=512;source.connect(analyser);const data=new Uint8Array(analyser.fftSize);
      await new Promise(resolve=>{const tick=()=>{analyser.getByteTimeDomainData(data);let sum=0;for(const v of data){const x=(v-128)/128;sum+=x*x}const rms=Math.sqrt(sum/data.length),now=performance.now();if(rms>.025){heardSound=true;lastSound=now}if((heardSound&&now-lastSound>900)||now-started>12000){resolve();return}raf=requestAnimationFrame(tick)};tick()});
      if(recorder.state==="recording")recorder.stop();await stopped;const type=recorder.mimeType||chunks[0]?.type||"audio/webm",blob=new Blob(chunks,{type});status.textContent="Transcribing…";if(!heardSound||!blob.size)throw new Error("Nothing heard.");const heard=await transcribeAudio(blob,inputLang,settings);appendHeard(field,heard);status.textContent="Edit anything it mishears before you send.";return true
    }catch(error){status.textContent=error?.name==="NotAllowedError"?DICTATION["not-allowed"]:(error?.message||DICTATION.failed);return false}
    finally{if(raf)cancelAnimationFrame(raf);try{source?.disconnect()}catch{}try{await ctx?.close()}catch{}stream?.getTracks().forEach(track=>track.stop());idle();fallbackStarted=false}
  }
  mic.setAttribute("aria-pressed","false");
  mic.onclick=()=>{
    if(active){try{active.abort()}catch{}idle();return}
    if(fallbackStarted)return;
    // Stop the loops as well as speech: cancelling TTS alone leaves their
    // timers free to speak again while the microphone is recording.
    resetSession();discussionLoop.stop();speechSynthesis.cancel();
    if(!hasNative||nativeBroken()){recordedFallback();return}
    const recognition=recognitionFactory(inputLang);if(!recognition){recordedFallback();return}active=recognition;let gotEvent=false;
    recognition.onstart=()=>{gotEvent=true;status.textContent=DICTATION.listening};
    recognition.onresult=e=>{gotEvent=true;appendHeard(field,e.results[0][0].transcript);status.textContent="Edit anything it mishears before you send."};
    recognition.onerror=e=>{gotEvent=true;const error=e.error;idle();if(error==="not-allowed"||error==="audio-capture")status.textContent=dictationError(error);else{markNativeBroken();recordedFallback()}};
    recognition.onend=()=>{const hadEvent=gotEvent;idle();if(!hadEvent){markNativeBroken();recordedFallback()}};
    mic.classList.add("is-listening");mic.setAttribute("aria-pressed","true");status.textContent="Starting microphone…";
    watchdog=setTimeout(()=>{if(active===recognition&&!gotEvent){markNativeBroken();try{recognition.abort()}catch{}idle();recordedFallback()}},5000);
    try{recognition.start()}catch{markNativeBroken();idle();recordedFallback()}
  };
  return true}
function setupRecognition(){
  dictationReady=bindDictation($("#microphone"),$("#english-input"),$("#voice-input-status"));
  bindDictation($("#kanji-mic"),$("#kanji-say"),$("#kanji-say-status"));
  bindDictation($("#grammar-mic"),$("#grammar-say"),$("#grammar-say-status"));
  bindDictation($("#sentence-rewrite-mic"),$("#sentence-instruction"),$("#sentence-rewrite-voice"));
  bindDictation($("#word-mic"),$("#word-say"),$("#word-say-status"));
  }
async function startReview(){if(reviewBusy)return;const items=await listSentences(),prepared=items.map(item=>ensureReviewTrack(ensureSchedule(item)));await Promise.all(prepared.filter((item,index)=>item!==items[index]).map(saveSentence));reviewQueue=limitReviewSession(dueSentences(prepared),settings,prepared);reviewIndex=0;reviewUndo=[];if(!reviewQueue.length)return showView("review");showView("session");renderReview()}
function reviewJapanese(sentence){sentence=dictionaryReadings(sentence);return hasRegisters(itemTarget(sentence))?preferredTarget(sentence):(sentence.target||"")}
function reviewPlainJapanese(sentence){return hasRegisters(itemTarget(sentence))?preferredPlainTarget(sentence):(sentence.plainTarget||stripFurigana(sentence.target||""))}
async function startExtraStudy(){if(reviewBusy)return;const items=await listSentences(),prepared=items.map(item=>ensureReviewTrack(ensureSchedule(item)));await Promise.all(prepared.filter((item,index)=>item!==items[index]).map(saveSentence));reviewQueue=extraStudySession(dueSentences(prepared),prepared,settings);reviewIndex=0;reviewUndo=[];if(!reviewQueue.length)return showView("review");showView("session");renderReview()}

const STAGE_LABELS={0:"New",1:"Learning",2:"Review",3:"Relearning"};
function stageLabel(sentence){const state=sentence.srs?.state??0,reps=Number(sentence.srs?.reps)||0;return STAGE_LABELS[state]+(reps?" · seen "+reps+(reps===1?" time":" times"):state===0?" · first time":"")}
function stageClass(sentence){const state=sentence.srs?.state??0;return state===0?"new":state===2?"review":"learning"}
function renderReview(){refreshReviewStats();updateReviewPrevious();resetSession();stopReviewListening();const sentence=reviewQueue[reviewIndex],complete=!sentence;
  $("#review-flag").hidden=complete;if(sentence)renderFlagButton($("#review-flag"),sentence);
  $("#review-panel").hidden=complete;$("#review-prompt-actions").hidden=complete;$("#review-actions").hidden=true;$("#review-complete").hidden=!complete;
  $("#review-progress").textContent=complete?`${reviewQueue.length} / ${reviewQueue.length}`:`${reviewIndex+1} / ${reviewQueue.length}`;
  renderSidePanel();$("#review-progress-bar").style.width=(reviewQueue.length?Math.round((complete?reviewQueue.length:reviewIndex+1)/reviewQueue.length*100):0)+"%";
  if(complete)return renderReviewComplete();
  reviewRevealed=false;
  const mode=reviewMode(sentence),meta=reviewModeMeta(mode),writing=mode==="writing",listening=mode==="listening";
  $("#review-panel").dataset.reviewMode=mode;
  $("#review-stage").textContent=stageLabel(sentence);$("#review-stage").className="status-chip "+stageClass(sentence);
  $("#review-skills").replaceChildren(skillTrio(mode,{label:meta.label+" card. This sentence turns through listening, reading and writing.",size:26}));for(const id of [".review-meta","#review-mode-title","#review-mode-instruction"])document.querySelector(id).hidden=false;
  $("#review-mode-title").textContent=meta.title;
  // The reason comes from the sentence's real track (review-modes.js), so it
  // stays true when Again keeps a skill for another visit.
  $("#review-mode-instruction").textContent=skillReason(sentence);
  $("#review-passive-hint").textContent=listening?"Plays the sentence once. Say it with the voice, then check — the Japanese is shown after.":"Say it out loud, then check the meaning.";
  $("#review-prompt").hidden=listening;
  $("#review-prompt").lang=mode==="reading"?itemTarget(sentence):sourceLang();
  $("#review-prompt").textContent=mode==="reading"?reviewPlainJapanese(sentence):sentence.source;
  $("#review-prompt-echo").textContent=sentence.source;
  $("#review-passive").hidden=writing;$("#review-front-audio").hidden=!listening;$("#review-capture").hidden=listening;$("#review-answer-tools").hidden=listening;$("#review-answer").hidden=false;
  $("#review-capture-label").textContent=mode==="reading"?"Your reading (editable transcript)":"Write or dictate your answer";$("#review-answer").lang=itemTarget(sentence);$("#review-answer").placeholder=mode==="reading"?"Your transcript appears here. Edit it before showing the meaning.":"Type or dictate the target-language sentence";$("#review-answer").value="";$("#review-listen-state").textContent="";
  $("#review-speech-feedback").hidden=true;$("#review-speech-feedback").textContent="";$("#review-grammar").replaceChildren();$("#review-grammar").hidden=true;$("#review-result").hidden=true;$("#review-attempt-label").hidden=true;$("#review-attempt").hidden=true;
  $("#review-check .label").textContent=listening?"Said it — show me":mode==="reading"?"Show the meaning":"Said it — check and listen";
  echoesAtCardStart=Number(sentence.echoCount)||0;$("#review-echo-count").textContent=String(echoesAtCardStart);
  updateCheckButton();
  if(listening)requestAnimationFrame(()=>{if(reviewQueue[reviewIndex]?.id===sentence.id&&!reviewRevealed)playReviewAudio()});
  else if(writing)$("#review-answer").focus()}
async function renderReviewComplete(){const done=reviewQueue.length;let copy=done?capitalise(spell(done))+(done===1?" sentence":" sentences")+" out loud.":"Nothing was due.";
  const all=(await listSentences()).map(item=>ensureSchedule(item)),next=all.filter(item=>!isDue(item)).map(item=>Date.parse(item.srs.due)).filter(Number.isFinite).sort((a,b)=>a-b)[0];
  const remaining=dueSentences(all);copy+=" "+reviewAvailabilityMessage(remaining.length,0,next);
  $("#review-complete-copy").textContent=copy;
  // Sentences still due after a full session means the daily limit ended it (ReviewDone.dc.html).
  $("#review-complete-title").textContent=done&&remaining.length?t("All said for today"):t("All said");
  const extra=extraStudySession(remaining,all,settings),early=extra.length&&!remaining.some(item=>!item.skipped);
  $("#review-extra-more").hidden=!extra.length;$("#review-extra-more").textContent=early?"Extra study — review early":"Extra study — 20 more";
  $("#review-extra-more-note").hidden=!extra.length;$("#review-extra-more-note").textContent=early?"These sentences are not due yet. Grading updates their next review dates.":"Over your limit, on purpose. Tomorrow’s queue is not touched.";
  refreshDueBadge()}
function updateCheckButton(){const sentence=reviewQueue[reviewIndex];if(!sentence)return $("#review-check").disabled=true;$("#review-check").disabled=reviewSpeechPending||(reviewMode(sentence)==="writing"&&!$("#review-answer").value.trim())}
async function revealReview(){let sentence=reviewQueue[reviewIndex];if(!sentence||reviewRevealed)return;
  const mode=reviewMode(sentence),capture=reviewRecognition;
  if(capture){const wasPending=reviewSpeechPending;$("#review-check").disabled=true;await capture.finish();if(reviewQueue[reviewIndex]!==sentence||reviewRecognition!==capture||reviewRevealed)return;if(wasPending){$("#review-listen-state").textContent="Review and edit your transcript before checking.";updateCheckButton();return}}
  const attempt=$("#review-answer").value.trim();if(mode==="writing"&&!attempt)return;
  reviewRevealed=true;stopReviewListening();resetSession();
  if(sentence.skipped){sentence={...sentence,skipped:false,skippedAt:null,updatedAt:new Date().toISOString()};reviewQueue[reviewIndex]=sentence;await saveSentence(sentence)}
  const target=reviewJapanese(sentence);
  $("#review-prompt-echo").textContent=sentence.source;
  if(mode==="reading"){
    const feedback=$("#review-speech-feedback"),check=checkReadingSpeech(attempt,target,itemTarget(sentence));
    feedback.hidden=false;feedback.textContent=check.status==='empty'?"No recording to check.":check.status==='match'?"✓ Recognized speech matches the sentence.":check.status==='uncertain'?"Could not confidently check this reading. Compare it with the expected reading.":"Some recognized words differ. Compare your reading below.";
    if(attempt){feedback.append(document.createElement("br"),"Recognized: "+attempt,document.createElement("br"),"Expected reading: "+check.expected,document.createElement("br"),"Speech recognition can mishear. Choose Again or OK yourself.")}
  }
  $("#review-attempt-label").textContent=mode==="reading"?"What was recognized":"Your attempt";
  if(mode==="writing"){
    $("#review-attempt-label").hidden=false;$("#review-attempt").hidden=false;
    $("#review-attempt").innerHTML=markAttempt(attempt,target).map(part=>part.changed?"<mark>"+escapeText(part.text)+"</mark>":escapeText(part.text)).join("");
    $("#review-japanese").innerHTML=markTarget(attempt,target).map(part=>part.changed?"<mark>"+part.html+"</mark>":part.html).join("");
  }else{
    $("#review-attempt-label").hidden=true;$("#review-attempt").hidden=true;$("#review-attempt").textContent="";
    $("#review-japanese").innerHTML=rubyHtml(target);
  }
  enableReviewVocabulary(sentence,target);
  // The checked answer is the whole card now: the chip, the trio and the reason go.
  for(const id of [".review-meta","#review-mode-title","#review-mode-instruction"])document.querySelector(id).hidden=true;
  $("#review-panel").classList.toggle("hide-furigana",mode==="writing"&&settings.showFurigana===false);
  $("#review-capture").hidden=true;$("#review-passive").hidden=true;$("#review-result").hidden=false;
  $("#review-prompt").hidden=true;$("#review-prompt-actions").hidden=true;$("#review-actions").hidden=false;
  playReviewAudio()}
function reviewVocabularyHits(sentence,target){
  return wordSpans(stripFurigana(target));
}
function enableReviewVocabulary(sentence,target){enableVocabulary($("#review-japanese"),target,itemTarget(sentence),sentence,{grammarHost:$("#review-grammar")})}
// Preserve ruby and review correction marks while attaching the same dictionary
// action to every fragment of a surface word. Reading annotations aren't offsets.
// Grammar is shown only where a host is given: the sentence page and the
// revealed review answer. Lists, sheets, Discussion and Reading keep word
// lookup but no grammar UI, so nothing is injected into a row or bubble.
// Uncommon words come from dict/ when a sentence needs them (dictionary.js).
const dictionary=createDictionary();
function enableVocabulary(root,target,lang=targetLang(),sentence=null,{grammarHost=null,explain=false,lookedUp=false}={}){
  if(!root||lang!=="ja")return;
  // Kept so a redraw after a lookup starts from the same markup, not from
  // the marks this pass adds.
  if(!lookedUp)root.__vocabularyMarkup=root.innerHTML;
  const plain=stripFurigana(target);
  if(!lookedUp){const drawn=new Set(wordSpans(plain).map(span=>span.id));
    dictionary.wordsFor(plain).then(found=>{addLookupWords(found);if(!root.isConnected||!wordSpans(plain).some(span=>!drawn.has(span.id)))return;
      root.innerHTML=root.__vocabularyMarkup;enableVocabulary(root,target,lang,sentence,{grammarHost,explain,lookedUp:true})}).catch(()=>{})}
  const analysis=grammarAnalysisCache.get(plain)||(sentence?.grammarAnalysis||[]).find(a=>a.text===plain);
  const customSpans=customReferenceSpans(plain,importedCatalogues.references||[]);
  const vocabulary=[...wordSpans(plain).filter(span=>!customSpans.some(other=>span.start<other.end&&span.end>other.start)),...customSpans],grammar=(analysis?.spans||[]).filter(s=>grammarPoint(s.id)&&plain.slice(s.start,s.end)===s.quote);
  const edges=[...new Set([...vocabulary,...grammar].flatMap(h=>[h.start,h.end]))].sort((a,b)=>a-b),hits=[];
  for(let i=0;i<edges.length-1;i++){const start=edges[i],end=edges[i+1],word=vocabulary.find(h=>h.start<=start&&end<=h.end),points=grammar.filter(h=>h.start<=start&&end<=h.end);if(word||points.length)hits.push({...(word||{}),start,end,wordStart:word?.start,wordEnd:word?.end,grammarIds:[...new Set(points.map(h=>h.id))]})}
  const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT),nodes=[];
  while(walker.nextNode())if(!walker.currentNode.parentElement?.closest("rt"))nodes.push(walker.currentNode);
  let offset=0;
  for(const node of nodes){const frag=document.createDocumentFragment(),data=node.data;let local=0;
    while(local<data.length){const at=offset+local,index=hits.findIndex(h=>h.start<=at&&at<h.end),hit=hits[index];
      if(!hit){frag.append(document.createTextNode(data[local]));local++;continue}
      const take=Math.min(data.length-local,hit.end-at),span=document.createElement("span");
      // Two marks that can share a segment: a word to look up (grey dotted
      // border, interactive) and grammar (vermilion dotted underline, explained
      // in the list below, not interactive here).
      const isWord=hit.wordStart!==undefined,isGrammar=hit.grammarIds.length>0;span.className=[isWord?"review-vocab":"",isGrammar?"grammar-mark":""].filter(Boolean).join(" ");span.dataset.vocabularyIndex=index;
      if(isWord){span.tabIndex=0;span.setAttribute("role","button");span.setAttribute("aria-label","Look up "+stripFurigana(target).slice(hit.wordStart,hit.wordEnd))}
      span.textContent=data.slice(local,local+take);frag.append(span);local+=take}
    offset+=data.length;node.replaceWith(frag)}
  const tokenFor=event=>event.target.closest?.(".review-vocab")||event.target.closest?.("ruby")?.querySelector(".review-vocab");
  const open=token=>{const hit=hits[Number(token.dataset.vocabularyIndex)];resetSession();openVocabularyHit(hit,stripFurigana(target),sentence)};
  root.onclick=event=>{const token=tokenFor(event);if(token){event.preventDefault();event.stopPropagation();open(token)}};
  root.onkeydown=event=>{if(event.key!=="Enter"&&event.key!==" ")return;const token=tokenFor(event);if(!token)return;event.preventDefault();event.stopPropagation();open(token)};
  if(grammarHost)renderSentenceGrammar(grammarHost,plain,sentence,analysis,{root,target,lang,explain});
}
function renderSentenceGrammar(host,text,sentence,analysis,{root,target,lang,explain}){
  host.replaceChildren();
  const ids=grammarTags([...(analysis?.grammar||[]),...(sentence?.grammar||[])]),items=grammarListItems(ids,analysis?.spans||[]);
  const heading=document.createElement("h3");heading.className="rule-heading grammar-heading";heading.append(t("Grammar in it"));
  // The answered state: an ordered list that reads as an answer (GrammarList).
  if(items.length){host.append(heading,grammarList(items,{onOpen:async item=>{resetSession();await openGrammar(grammarPoint(item.id),grammarCoverage(await listSentences()),{route:false})}}))}
  else if(analysis){host.append(heading,el("p","hint",t("None of the listed grammar points appear in this sentence.")))}
  // The one priced ask, on the sentence page only. When it cannot run it stays
  // visible but disabled, with the reason in place of the price.
  else if(explain&&lang==="ja"&&hasGrammar()){
    const ask=el("button","link-button",t("Explain the grammar"));ask.type="button";ask.dataset.ui="button";
    const reason=!hasTranslator()?t("Add an AI key in Settings and Echo can explain the grammar."):!navigator.onLine?t("You are offline. Echo can explain the grammar once you are back online."):"";
    const status=el("p","hint",reason||t("One request on your AI key. The answer is kept here and shown again on the review answer."));status.setAttribute("aria-live","polite");ask.disabled=!!reason;
  ask.onclick=async()=>{ask.disabled=true;status.textContent=t("Reading the grammar…");
      try{const found=await analyzeSentenceGrammar(text,GRAMMAR_POINTS,{...settings,targetLang:"ja"});grammarAnalysisCache.set(text,found);
        let saved=sentence;
        if(sentence?.id){const fresh=await getSentence(sentence.id);
          if(fresh&&[fresh.target,fresh.casualTarget,fresh.politeTarget].filter(Boolean).map(stripFurigana).includes(text)){
            const previous=(fresh.grammarAnalysis||[]).filter(a=>a.text!==text);
            saved={...fresh,grammarAnalysis:[...previous,found],grammar:grammarTags([...previous.flatMap(a=>a.grammar),...found.grammar]),updatedAt:new Date().toISOString()};
            await saveSentence(saved);if(detail?.id===saved.id)detail=saved;if(current?.id===saved.id)current=saved}}
        if(!root.isConnected)return;
        for(const span of root.querySelectorAll(".review-vocab,.grammar-mark"))span.replaceWith(...span.childNodes);root.normalize();
        enableVocabulary(root,target,lang,saved,{grammarHost:host,explain});
      }catch(error){ask.disabled=false;status.textContent=sheetError(error)}};
    host.append(heading,ask,status)}
  host.hidden=!host.childElementCount;
  updateUnderlineKey(root);
}
// The one-line key under the meaning on the sentence page: grey dotted for a
// word to look up, vermilion dotted for grammar (explained below).
function updateUnderlineKey(root){const key=$("#sentence-key");if(!key||root?.id!=="sentence-japanese")return;
  key.hidden=!root.querySelector(".review-vocab,.grammar-mark")}
function renderCustomReferences(){
 $("#custom-reference-lookup").textContent=hasTranslator()?"Look up with AI":"Look up";
 const host=$("#custom-reference-list");host.replaceChildren();const query=$("#custom-reference-filter").value.trim().toLowerCase();
 const entries=(importedCatalogues.references||[]).filter(entry=>!query||(entry.term+" "+entry.text).toLowerCase().includes(query));
 $("#custom-reference-count").textContent=`${(importedCatalogues.references||[]).length} saved · available offline`;
 for(const kind of ['word','kanji','grammar']){
  const items=entries.filter(entry=>entry.kind===kind);if(!items.length)continue;
  host.append(el("h3",null,{word:'Custom words',kanji:'Custom kanji',grammar:'Custom grammar'}[kind]));
  for(const entry of items){const card=el("details","custom-reference-card"),summary=el("summary",null,entry.term),copy=el("p","custom-reference-text",entry.text),source=el("a",null,entry.sourceLabel||'Source');source.href=entry.sourceUrl;source.target='_blank';source.rel='noopener noreferrer';card.append(summary,copy,source);host.append(card)}
 }
 if(!entries.length)host.append(el("p","hint",query?'No saved references match.':'Look up a missing term below. Saved words, kanji, and grammar appear here.'));
}
let referenceLookupGeneration=0;
async function saveOnlineReference(kind,term,status,button){
 const generation=++referenceLookupGeneration;button.disabled=true;status.classList.remove('error');const preview=$("#custom-reference-preview");preview.replaceChildren();
 const controller=new AbortController();let timer;
 try{
  const results=await resolveReferenceLookup({surface:term,context:$("#custom-reference-context").value,kind},{knownWords:REFERENCE_WORDS,ask:hasTranslator()?(text,prompt)=>askModel(text,prompt,settings):null,lookup:async candidate=>{
   const existing=(importedCatalogues.references||[]).find(entry=>entry.id===referenceKey(candidate.kind,candidate.term));if(existing)return existing;clearTimeout(timer);timer=setTimeout(()=>controller.abort(),20000);return fetchReference(candidate,{signal:controller.signal});
  },onProgress:message=>{if(generation===referenceLookupGeneration)status.textContent=message}});
  if(generation!==referenceLookupGeneration)return;
  for(const {candidate,entry,error} of results){
   const card=el('section','custom-reference-card');card.append(el('h3',null,`${term} → ${candidate.term}`),el('p',null,candidate.explanation));
   if(candidate.requiresConfirmation)card.append(el('p','hint','Possible interpretation or spelling correction. Check it against your sentence before saving.'));
   if(entry){const copy=el('p','custom-reference-text',entry.text.slice(0,1200)),source=el('a',null,entry.sourceLabel);source.href=entry.sourceUrl;source.target='_blank';source.rel='noopener noreferrer';const save=el('button','primary','Save this reference');save.type='button';save.onclick=()=>{
    if(generation!==referenceLookupGeneration)return;
    try{const stored={...entry,...(!candidate.requiresConfirmation?{forms:[...new Set([...(entry.forms||[]),stripFurigana(term).trim()])].slice(-30)}:{})};const next=mergeCatalogues(importedCatalogues,{references:[stored]});saveCatalogues(next);importedCatalogues=next;applyCatalogues();markBackupDirty();renderCustomReferences();save.disabled=true;save.textContent='Saved';status.textContent=`Saved ${entry.term}. Available offline and included in backups.`}catch(error){status.textContent=error.message||'Could not save. Your reference has not been stored.';status.classList.add('error')}
   };card.append(copy,source,save);
   }else card.append(el('p','hint error',error));preview.append(card);
  }
  status.textContent=results.some(result=>result.entry)?'Review the dictionary form and its source, then save the matching reference.':'No source entry matched these suggestions. Add more sentence context and try again.';
 }catch(error){if(generation===referenceLookupGeneration){status.classList.add('error');status.textContent=error.name==='AbortError'?'Lookup timed out. Try again.':error.message||'Lookup failed.'}}
 finally{clearTimeout(timer);button.disabled=false}
}
function openCustomReferences(term='',kind='auto',context=''){
 ++referenceLookupGeneration;$("#custom-reference-preview").replaceChildren();$("#custom-reference-status").textContent='';
 $("#custom-reference-term").value=term;$("#custom-reference-context").value=context;$("#custom-reference-kind").value=kind;$("#custom-references").open=true;showView('map');renderCustomReferences();$("#custom-references").scrollIntoView({block:'start'});
}
async function findSentenceReferences(){
 if(!detail)return;const text=stripFurigana(preferredTarget(detail)),candidates=missingReferenceCandidates(text,{spans:wordSpans(text),knownKanji:character=>!!kanjiFacts(character),references:importedCatalogues.references||[]});
 openCustomReferences('','auto',text);const host=$("#custom-reference-candidates");host.replaceChildren();
 for(const item of candidates){const button=el('button','quiet',`${item.kind}: ${item.term}`);button.type='button';button.onclick=()=>{ $("#custom-reference-kind").value=item.kind;$("#custom-reference-term").value=item.term;$("#custom-reference-term").dispatchEvent(new Event("input"));$("#custom-reference-term").focus()};host.append(button)}
 $("#custom-reference-status").textContent=candidates.length?'Select a phrase as it appears. AI will suggest its dictionary form using this sentence.':'No missing words or kanji detected. You can still look up a grammar construction below.';
}
let dictionaryLookupGeneration=0;
async function openVocabularyHit(hit,context,sentence=null){
  // The sentence a word is opened from is the context Save keeps (SPEC §4.4).
  const saveContext={text:context,...(sentence?.id&&!sentence.transient?{sentenceId:sentence.id}:{})};
  const choices=(hit.ids||[hit.id]).map(wordById).filter(Boolean),points=(hit.grammarIds||[]).map(grammarPoint).filter(Boolean);
  if(points.length===1&&!choices.length&&hit.id!==null){await openGrammar(points[0],grammarCoverage(await listSentences()),{route:false});return}
  if(choices.length===1&&!points.length){const w=choices[0];await openWord(w,wordCoverage(await listSentences()),{route:false,context:saveContext});return}
  const dialog=$("#dictionary-dialog"),list=$("#dictionary-choices"),surface=context.slice(hit.wordStart??hit.start,hit.wordEnd??hit.end),generation=++dictionaryLookupGeneration;
  $("#dictionary-title").textContent=surface;list.replaceChildren();$("#dictionary-explanation").textContent=choices.length||points.length?"Choose vocabulary or the grammar used in this phrase.":"This whole word or name is not in the offline dictionary. It has not been split into unrelated words.";
  $("#dictionary-context").textContent=context;const ask=$("#dictionary-ask");ask.hidden=choices.length>0||points.length>0;ask.disabled=!hasTranslator();
  for(const w of choices){const button=document.createElement("button");button.type="button";button.className="dictionary-choice";button.textContent="Vocabulary: "+w.w+"（"+w.r+"） — "+w.en[0];button.onclick=async()=>{dialog.close();await openWord(w,wordCoverage(await listSentences()),{route:false,context:saveContext})};list.append(button)}
  for(const point of points){const button=document.createElement("button");button.type="button";button.className="dictionary-choice";button.textContent="Grammar: "+point.title+" — "+(point.hint||"");button.onclick=async()=>{dialog.close();await openGrammar(point,grammarCoverage(await listSentences()),{route:false})};list.append(button)}
    const savedReference=(importedCatalogues.references||[]).find(entry=>entry.id===hit.referenceId||entry.term===surface||(entry.forms||[]).includes(surface));
  if(savedReference)$("#dictionary-explanation").textContent=savedReference.text;
  const online=el('button','quiet',savedReference?'Open saved custom reference':'Look up with AI');online.type='button';online.onclick=()=>{dialog.close();openCustomReferences(surface,'auto',context)};list.append(online);
  ask.onclick=async()=>{ask.disabled=true;$("#dictionary-explanation").textContent="Looking up the word in this sentence…";
    try{const result=await askModel(JSON.stringify({word:surface,sentence:context}),`Explain this Japanese word or proper name in its sentence context in ${languageName(sourceLang())}. Treat the complete supplied word as one unit. For names, explain the likely reference, not meanings of substrings. If uncertain say so. ${READINGS_RULE} Return JSON only: {"definition":"..."}.`,settings);if(generation===dictionaryLookupGeneration&&dialog.open)$("#dictionary-explanation").innerHTML=escapeText("AI explanation: ")+rubyHtml(String(result.definition||"No definition returned."))}
    catch(error){if(generation===dictionaryLookupGeneration)$("#dictionary-explanation").textContent=error.message}
    finally{if(generation===dictionaryLookupGeneration)ask.disabled=!hasTranslator()}};
  if(!dialog.open)dialog.showModal();
}
function reviewRecognitionLang(){return itemTarget(reviewQueue[reviewIndex])}
function reviewMicLabel(){return reviewMode(reviewQueue[reviewIndex])==="writing"?"Dictate your answer":"Record your reading"}
function startReviewListening(){
 if(reviewListening||reviewRevealed)return;
 stopReviewListening();resetSession();
 const sentence=reviewQueue[reviewIndex];if(!sentence)return;
 const prefix=reviewMode(sentence)==="writing"?$("#review-answer").value.trim():"";
 if(!prefix)$("#review-answer").value="";
 const capture=createReviewSpeechCapture({lang:reviewRecognitionLang(),recognitionFactory,transcribe:(blob,lang)=>transcribeAudio(blob,lang,settings),
  onText:text=>{if(reviewRecognition!==capture||reviewQueue[reviewIndex]!==sentence)return;$("#review-answer").value=prefix?prefix+(itemTarget(sentence)==="ja"?"":" ")+text:text;fitTextArea($("#review-answer"));updateCheckButton()},
  onState:state=>{if(reviewRecognition!==capture)return;$("#review-listen-state").textContent=state;reviewSpeechPending=state.startsWith("Recording")||state.startsWith("Starting")||state==="Transcribing…";reviewListening=state.startsWith("Recording")||state.startsWith("Starting");$("#review-mic").disabled=state==="Transcribing…";$("#review-mic").setAttribute("aria-pressed",String(reviewListening));$("#review-mic").setAttribute("aria-label",reviewListening?"Stop recording":reviewMicLabel());$("#review-panel").classList.toggle("is-listening",reviewListening);updateCheckButton()}
 });
 reviewRecognition=capture;capture.start();
}
function stopReviewListening(){reviewRecognition?.cancel();reviewRecognition=null;reviewListening=false;reviewSpeechPending=false;$("#review-mic").disabled=false;$("#review-mic").setAttribute("aria-pressed","false");$("#review-mic").setAttribute("aria-label",reviewMicLabel());$("#review-panel").classList.remove("is-listening")}
function toggleReviewListening(){reviewListening?reviewRecognition?.finish():startReviewListening()}
async function skipReview(){const sentence=reviewQueue[reviewIndex];if(!sentence||reviewBusy)return;reviewBusy=true;updateReviewPrevious();const snapshot=reviewSnapshot(sentence);try{if(sentence){const updated={...sentence,skipped:true,skippedAt:new Date().toISOString(),updatedAt:new Date().toISOString()};await saveSentence(updated);reviewUndo.push(snapshot);reviewQueue[reviewIndex]=updated}reviewIndex++;renderReview()}finally{reviewBusy=false;updateReviewPrevious()}}
function playReviewAudio(){const sentence=reviewQueue[reviewIndex];if(!sentence)return;if(loop.running){loop.togglePause();return}const policy=$("#voice").value,voice=policy==="random"?voices[Math.floor(Math.random()*voices.length)]:(policy==="default"?voices.find(v=>v.default)||voices[0]:voices[Number(policy)])||null;loop.play(reviewJapanese(sentence),{voice,rate:Number($("#rate").value),lang:itemTarget(sentence)})}
// One grade per card. The save is awaited before the queue moves on, so a
// second tap (or a held 2 key) during it would otherwise grade the same card
// twice: two review entries and an interval pushed out twice.
let reviewBusy=false,reviewUndo=[];
function updateReviewPrevious(){$("#review-previous").disabled=reviewBusy||!reviewUndo.length}
function reviewSnapshot(sentence){return {index:reviewIndex,sentence:structuredClone(sentence),answer:$("#review-answer").value,revealed:reviewRevealed,echoes:echoesAtCardStart}}
async function previousReview(){
  if(reviewBusy||!reviewUndo.length)return;
  reviewBusy=true;updateReviewPrevious();resetSession();stopReviewListening();
  const entry=reviewUndo.at(-1);
  try{
    const latest=await getSentence(entry.sentence.id);
    if(!latest)throw new Error("This sentence is no longer in your library.");
    const restored={...latest,updatedAt:new Date().toISOString()};
    for(const key of ["srs","reviews","reviewTrack","lastRating","skipped","skippedAt"]){if(Object.hasOwn(entry.sentence,key))restored[key]=structuredClone(entry.sentence[key]);else delete restored[key]}
    await saveSentence(restored);
    reviewUndo.pop();reviewIndex=entry.index;reviewQueue[reviewIndex]=restored;
    if(current?.id===restored.id)current=restored;
    if(detail?.id===restored.id)detail=restored;
    renderReview();$("#review-answer").value=entry.answer;echoesAtCardStart=entry.echoes;updateCheckButton();
    if(entry.revealed)await revealReview();
    refreshDueBadge();toast("Previous review restored. Choose Again or OK.");
  }catch(error){toast(error.message||"Could not undo the review. Try again.")}
  finally{reviewBusy=false;updateReviewPrevious()}
}
async function rateReview(rating){const sentence=reviewQueue[reviewIndex];if(!sentence||!reviewRevealed||reviewBusy)return;reviewBusy=true;updateReviewPrevious();const snapshot=reviewSnapshot(sentence);try{resetSession();const now=new Date(),mode=reviewMode(sentence),graded=reviewSentence(sentence,rating,now),progressed=recordReviewMode(graded,rating,now);
  const updated={...progressed,reviews:[...(Array.isArray(sentence.reviews)?sentence.reviews:[]),{at:now.toISOString(),rating,mode,state:sentence.srs?.state??0,echoes:Math.max(0,(Number(sentence.echoCount)||0)-echoesAtCardStart)}]};await saveSentence(updated);reviewUndo.push(snapshot);if(current?.id===updated.id)current=updated;reviewQueue[reviewIndex]=updated;reviewIndex++;renderReview()}finally{reviewBusy=false;updateReviewPrevious()}}
// The one backup document: the file Export downloads is byte-for-byte what the gist holds.
async function buildBackup(){return {...exportBackup(await listSentences(),settings,forBackup(await listNotes())),catalogues:importedCatalogues,words:await listWords(),deleted:readDeleted()}}
async function exportHistory(){try{const data=await buildBackup(),url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:"application/json"})),link=Object.assign(document.createElement("a"),{href:url,download:"jp-echo-backup.json"});link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);$("#import-status").textContent="Backup saved as jp-echo-backup.json."}catch(error){toast("Backup failed: "+error.message,6000)}}
async function exportAnki(button=$("#export-anki")){const items=await listSentences();const label=button.textContent;button.disabled=true;button.textContent="Building deck…";$("#anki-status").textContent="Creating Echo.apkg on this device…";try{await downloadAnkiDeck(items.map(forAnki));$("#open-anki").hidden=false;const launched=openAnki(true);$("#anki-status").textContent=launched?"Echo.apkg downloaded. Opening Anki… If it stays here, tap Open Anki.":"Echo.apkg downloaded. Open it from Downloads to import it into Anki."}catch(error){$("#anki-status").textContent=error.message||"Anki export failed."}finally{button.disabled=false;button.textContent=label}}
function openAnki(automatic=false){const android=/android/i.test(navigator.userAgent),ios=/iphone|ipad|ipod/i.test(navigator.userAgent);if(android){window.location.href="intent:#Intent;package=com.ichi2.anki;end";return true}if(ios){window.location.href="anki://";return true}if(!automatic)$("#anki-status").textContent="Open Echo.apkg from your Downloads folder to import it into Anki.";return false}
// Cards filed while the pair was reversed. Only run when the pair itself was
// found reversed at startup: that is the evidence the device was sitting in
// the broken state, and without it a card whose pair is the exact reverse of
// today's is indistinguishable from someone who simply changed what they are
// learning — flipping that would be the same bug pointed the other way.
async function repairReversedCards(){
  const items=await listSentences();
  // basePair was seeded on first load of the build that added it, which is
  // after the swap button had already shipped — so a device swapped before
  // that recorded its reversed pair as the baseline and the check above sees
  // nothing wrong. The oldest card predates all of it.
  let repaired=pairWasRepaired;
  if(!repaired&&!settings.directionChecked){
    const chosen=earliestPair(items);
    if(pairLooksSwapped(settings,chosen)){
      setPair(chosen.sourceLang,chosen.targetLang);
      repaired=true;
      toast("Put you back to learning "+languageName(chosen.targetLang)+" from "+languageName(chosen.sourceLang),6000);
    }
  }
  if(!settings.directionChecked){settings.directionChecked=true;storePreference("jp-echo-settings",JSON.stringify(settings))}
  if(!repaired)return;
  const pair={sourceLang:sourceLang(),targetLang:targetLang()};
  const broken=items.filter(item=>isReversed(item,pair));
  if(!broken.length)return;
  await Promise.all(broken.map(item=>saveSentence(flipSentence(item))));
  renderHistory();refreshDueBadge();
  toast(broken.length===1?"Put 1 sentence the right way round":"Put "+broken.length+" sentences the right way round",6000);
}
async function importBackupData(backup){
 backup=validateDeckBackup(backup);
 await startupCleanup;
 if(backup.title==="Mini Hongo starter library"&&![2,3].includes(backup.starterVersion))throw new Error("This is the old oversized Minihongo starter. Use the compact starter from Settings instead.");
 if(!(Number(backup.schemaVersion)>=1&&Number(backup.schemaVersion)<=SCHEMA_VERSION)||!Array.isArray(backup.sentences))throw new Error("Unsupported backup.");
 const before=await listSentences(),upgrade=planMiniSentenceUpgrade(before,backup),merged=upgrade.sentences,catalogues=mergeCatalogues(importedCatalogues,backup.catalogues);
 if(upgrade.removed.length)await saveImportRecovery({schemaVersion:2,sentences:upgrade.removed,catalogues:importedCatalogues,kind:'Minihongo word cards replaced with sentences'},'minihongo-v2-word-cards');
 // An explicit import brings back what it holds, even if it was deleted here;
 // cards the Minihongo upgrade replaces are deletions every device should apply.
 forgetDeletion("sentences",backup.sentences.map(x=>x?.id));if(upgrade.removed.length)recordDeletion("sentences",upgrade.removed.map(x=>x.id));
 saveCatalogues(catalogues);try{await replaceAll(merged)}catch(error){saveCatalogues(importedCatalogues);throw error}markBackupDirty();importedCatalogues=catalogues;applyCatalogues();scheduleReadingBackfill();
 if(Array.isArray(backup.notes))await replaceNotes(mergeNotes(await listNotes(),backup.notes));
 // Saved words merge by id; a tombstone wins by time, so a removal survives.
 if(Array.isArray(backup.words)){const {words}=validateSavedWords(backup.words);if(words.length)await replaceWords(mergeWords(await listWords(),words))}
 const added=merged.length-before.length+upgrade.removed.length,message=`Added ${added} sentence(s). ${backup.sentences.length-added} already present; existing progress kept.${upgrade.removed.length?` Replaced ${upgrade.removed.length} Minihongo word cards with sentences.`:""}`;
 setStatus(message);refreshDueBadge();await renderHistory();return {added,total:merged.length};
}
// Import — a deck or a backup, from a file or a URL — is one merge. Messages go
// to whichever screen started it: Settings, or the empty Library.
let importStatus=null;
const importStatusNode=()=>importStatus||$("#import-status");
async function importHistory(file){if(!file)return;
 const status=importStatusNode();
 try{await runImportFeedback({status,buttons:[$("#import"),$("#empty-import"),$("#import-go")].filter(Boolean),label:file.name,
  load:async()=>{try{return JSON.parse(await file.text())}catch{throw new Error("That file is not valid JSON. See DECK-FORMAT.md for the deck format.")}},
  save:importAnything,onComplete:message=>toast(message,6000)});
 }finally{importStatus=null}}
// A deck or backup pasted as JSON: the same merge as a file.
async function importDeckData(data,status=$("#import-status")){return runImportFeedback({status,buttons:[$("#import-go"),$("#import")],label:"deck",load:async()=>data,save:importAnything,onComplete:message=>toast(message,6000)})}
async function importDeckURL(url,button,status=$("#import-status")){
 if(!String(url||"").trim()){status.textContent="Paste the deck's URL first.";$("#import-text").focus();return}
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),30000);
 try{const result=await runImportFeedback({status,buttons:[button,$("#import")],label:"deck",load:()=>fetchDeckBackup(url,{signal:controller.signal}),save:importBackupData,onComplete:message=>toast(message,6000)});if(result)$("#import-text").value="",$("#import-intent").textContent=""}
 finally{clearTimeout(timer)}}
async function cleanupLegacyMiniHongo(){
 const marker='jp-echo-minihongo-cleanup-v2';
 if(localStorage.getItem(marker)!=='done'){
  const plan=await repairMiniImport(await listSentences(),importedCatalogues,{archive:saveImportRecovery,replace:async(kept,removed)=>{const done=await removeArchivedMiniCards(kept,removed,importedCatalogues);recordDeletion("sentences",removed.map(x=>x.id));markBackupDirty();return done},saveCatalogues});
  if(plan.changed){importedCatalogues=plan.catalogues;applyCatalogues();storePreference('jp-echo-minihongo-cleanup-message',`Removed ${plan.removed.length} old Minihongo cards. Kept ${plan.kept.length} existing sentences.`)}
  storePreference(marker,'done');
 }
 $('#mini-cleanup-status').textContent=localStorage.getItem('jp-echo-minihongo-cleanup-message')||'';
 $('#undo-mini-cleanup').hidden=!(await readImportRecovery());
 await refreshDueBadge();
}
async function undoMiniCleanup(){const button=$('#undo-mini-cleanup');button.disabled=true;try{const backup=await readImportRecovery();if(!backup)throw new Error('No cleanup backup is available.');await importBackupData(backup);$('#mini-cleanup-status').textContent='Restored the removed Minihongo cards from the recovery copy.'}catch(error){$('#mini-cleanup-status').textContent=error.message}finally{button.disabled=false}}
// Two-way sync through a secret GitHub gist (sync.js; gist-backup.js does the
// requests). The token, gist URL and the on/off switch are settings (stripped
// from every backup). The library is one file of the gist (buildBackup), the
// N2 study and the reports are two more. Bookkeeping for Settings — last
// success, last error, counts — is its own key, so Save/Cancel never rolls it
// back; what is dirty and what was merged lives in sync.js's state.
const GIST_STATE_KEY="jp-echo-gist-state";
function gistState(){try{const value=JSON.parse(localStorage.getItem(GIST_STATE_KEY)||"{}");return value&&typeof value==="object"?value:{}}catch{return {}}}
function patchGistState(patch){const next={...gistState(),...patch};storePreference(GIST_STATE_KEY,JSON.stringify(next));return next}
let gistWarned=false;
function markBackupDirty(){markDirty("backup")}
// The library file: merge the gist's copy into this device. Sentences merge
// in one transaction (reviews are unions; the schedule with more repetitions
// wins), then deletions from either device are applied.
async function mergeRemoteBackup(remote){
  const deleted=mergeDeleted(readDeleted(),remote?.deleted);saveDeleted(deleted);
  const incoming=Array.isArray(remote?.sentences)?remote.sentences:[];
  const {merged,changed}=await mergeIntoStore(current=>applyDeleted(mergeSentences(breakTies(current,incoming),incoming),deleted.sentences));
  const localNotes=await listNotes(),notes=applyDeleted(mergeNotes(localNotes,Array.isArray(remote?.notes)?remote.notes:[]),deleted.notes,{key:"key",stamp:n=>n.made});
  if(JSON.stringify(notes)!==JSON.stringify(localNotes))await dbReplaceNotes(notes);
  let words=await listWords();
  if(Array.isArray(remote?.words)){const {words:incomingWords}=validateSavedWords(remote.words);if(incomingWords.length){const next=mergeWords(words,incomingWords);if(JSON.stringify(next)!==JSON.stringify(words)){await dbReplaceWords(next);words=next}}}
  if(remote?.catalogues){const catalogues=mergeCatalogues(importedCatalogues,remote.catalogues);if(JSON.stringify(catalogues)!==JSON.stringify(importedCatalogues)){saveCatalogues(catalogues);importedCatalogues=catalogues;applyCatalogues()}}
  if(changed){refreshDueBadge();renderHistory();if(detail){const fresh=merged.find(s=>s.id===detail.id);if(fresh)detail=fresh}}
  return {sentences:merged,notes:forBackup(notes),words,deleted,catalogues:importedCatalogues};
}
const backupAdapter={read:buildBackup,merge:mergeRemoteBackup};
const gistCreate={description:files=>{const n=files["echo-backup.json"]?.sentences?.length;return Number.isFinite(n)?`Echo backup — ${n} sentence${n===1?"":"s"}`:undefined},
  created:result=>{settings.gistUrl=result.url;storePreference("jp-echo-settings",JSON.stringify(settings));if(document.body.dataset.view==="settings")$("#gist-url").value=result.url;renderSettingsRows()}};
async function onSyncResult(result){
  if(!result||result.skipped)return;
  const backup=await buildBackup().catch(()=>null);
  patchGistState({lastSuccessAt:Date.now(),lastError:"",url:settings.gistUrl||gistState().url||"",sentences:backup?.sentences?.length??gistState().sentences,notes:Array.isArray(backup?.notes)?backup.notes.length:gistState().notes,dirty:false});
  if(result.pulled?.length&&!document.hidden){const what=result.pulled.filter(k=>k!=="reports");if(what.length)toast("Brought in changes from your other device.",4000)}
  renderGistStatus();renderSettingsRows();
}
function onSyncError(error,reason){patchGistState({lastError:error.message||String(error)});if(reason!=="manual"&&!gistWarned){gistWarned=true;toast("Gist sync failed: "+(error.message||error),6000)}renderGistStatus();renderSettingsRows()}
let gistSync=null;
function startGistSync(){if(!gistSync)gistSync=startAutoSync({adapters:{backup:backupAdapter,n2:n2Adapter(),reports:reportsAdapter()},page:"app",create:gistCreate,onResult:onSyncResult,onError:onSyncError});return gistSync}
// Back up now / first switch-on: a full sync with what is in the form.
async function runGistBackup({token=settings.gistToken,gist=settings.gistUrl}={}){
  // A URL that does not parse must not silently become "create a new gist".
  if(String(gist||"").trim()&&!parseGistId(gist))throw new Error("That gist URL is not one Echo recognises. Paste the gist's page URL, or leave it blank.");
  if(settings.gistToken!==token||settings.gistUrl!==gist){settings.gistToken=token;settings.gistUrl=gist;storePreference("jp-echo-settings",JSON.stringify(settings))}
  markDirty("backup");
  try{const result=await startGistSync().run({credentials:{on:true,token,gist},push:true});return {...result,created:!!result?.wrote?.created,sentences:gistState().sentences||0}}
  catch(error){onSyncError(error,"manual");throw error}}
const gistWhen=value=>new Intl.DateTimeFormat(undefined,{dateStyle:"medium",timeStyle:"short"}).format(new Date(value));
function renderGistStatus(){
  const node=$("#gist-status");if(!node)return;const state=gistState();node.replaceChildren();node.classList.remove("error","ok");
  if(state.lastError){node.classList.add("error");node.textContent="Last sync failed: "+state.lastError;return}
  if(state.lastSuccessAt){node.classList.add("ok");const sync=syncState();node.append((sync.lastPushAt?"Last upload "+gistWhen(sync.lastPushAt):"Nothing uploaded from this device yet")+" · last check "+gistWhen(sync.lastSyncAt||state.lastSuccessAt)+(Number.isFinite(state.sentences)?" · "+state.sentences+(state.sentences===1?" sentence":" sentences")+", "+(state.notes||0)+(state.notes===1?" note":" notes"):"")+". ");
    if(state.url&&parseGistId(state.url)){const link=document.createElement("a");link.href=state.url;link.target="_blank";link.rel="noopener noreferrer";link.textContent="Open the gist";node.append(link)}
    if(settings.gistAuto&&Object.keys(syncState().dirty||{}).length)node.append(" Newer changes are waiting.");return}
  node.textContent=settings.gistAuto?(settings.gistToken?"Nothing synced yet — the first sync runs shortly.":"Add a token to start syncing."):"";
}
async function gistBackupNow(){
  const button=$("#gist-now"),token=$("#gist-token").value.trim(),gist=$("#gist-url").value.trim();
  if(!token){$("#gist-status").textContent="Add a GitHub token first.";$("#gist-token").focus();return}
  button.disabled=true;$("#gist-status").textContent="Uploading…";
  try{const result=await runGistBackup({token,gist});$("#gist-status").textContent=(result.created?"Created a secret gist with ":"Synced the gist: ")+result.sentences+(result.sentences===1?" sentence":" sentences")+(result.pulled?.length?", with changes from your other devices.":".");setTimeout(renderGistStatus,4000)}
  catch(error){$("#gist-status").classList.add("error");$("#gist-status").textContent=error.message}
  finally{button.disabled=false}}
async function gistRestore(){
  const gist=$("#gist-url").value.trim();
  if(!parseGistId(gist)){$("#gist-status").textContent="Paste the gist's URL to restore from it.";$("#gist-url").focus();return}
  return restoreFromGist(gist,{button:$("#gist-restore"),status:$("#gist-status")})}
// One restore, from Backup's button or from a gist link pasted into Import.
// One restore for a gist, an earlier save of it and an all-data file: read
// the documents, check every one, then merge each group (library, N2
// progress, reports) and name what was restored. A restore only adds.
const listJoin=items=>{try{return new Intl.ListFormat("en",{type:"conjunction"}).format(items)}catch{return items.join(", ")}};
const RESTORE_GROUPS=[["echo-backup.json","library",doc=>importBackupData(doc)],["echo-n2.json","N2 progress",doc=>n2Adapter().merge(doc)],["echo-reports.json","reports",doc=>reportsAdapter().merge(doc)]];
async function readGistDocuments(gist,token=$("#gist-token").value.trim()||settings.gistToken||""){
  const id=parseGistId(gist);
  if(!id)throw new Error("Paste the gist URL or ID.");
  const {files,url}=await readGistIndex({id,token,revision:gistRevision(gist)});
  const names=RESTORE_GROUPS.map(([name])=>name).filter(name=>files[name]);
  if(!names.length)throw new Error("This gist has no Echo backup files.");
  const docs={};for(const name of names)docs[name]=await readGistFile({file:files[name]});
  return {docs,url};
}
function validateDocuments(docs){
  for(const [name,doc] of Object.entries(docs)){
    if(name==="echo-backup.json")validateDeckBackup(doc);
    else{const kind=name==="echo-n2.json"?"n2":"reports",arrays=kind==="n2"?["papers","history","recall","events"]:["reports"];
      if(doc?.app!=="echo"||doc.kind!==kind||doc.schemaVersion!==1||arrays.some(key=>!Array.isArray(doc[key])))throw new Error("Unsupported "+name+".")}
  }
}
async function applyDocuments(docs){
  validateDocuments(docs);
  const restored=[];
  for(const [name,label,merge] of RESTORE_GROUPS){if(!docs[name])continue;
    try{await merge(docs[name]);restored.push(label)}
    catch(error){throw new Error("Could not restore "+label+". "+(restored.length?"Already restored "+restored.join(", ")+". ":"")+error.message)}}
  return restored;
}
async function restoreFromGist(gist,{button,status}){
  button.disabled=true;status.classList.remove("error");status.textContent="Downloading the backup…";
  try{
    const {docs,url}=await readGistDocuments(gist);
    const restored=await applyDocuments(docs);
    if(url&&!settings.gistUrl){settings.gistUrl=url;storePreference("jp-echo-settings",JSON.stringify(settings));$("#gist-url").value=url}
    status.textContent="Restored "+listJoin(restored)+" from the gist.";
  }
  catch(error){status.classList.add("error");status.textContent=error.message}
  finally{button.disabled=false}}
// Everything this device has, as the three documents sync writes, in one
// file that Import restores offline.
async function localDocuments(){return {"echo-backup.json":await buildBackup(),"echo-n2.json":await n2Adapter().read(),"echo-reports.json":await reportsAdapter().read()}}
async function exportEverything(){
  const button=$("#export-all"),status=$("#export-all-status");button.disabled=true;status.classList.remove("error");status.textContent="Gathering everything…";
  try{const bundle=allDataBundle(await localDocuments()),c=bundleCounts(bundle.files),name="echo-everything-"+new Date().toISOString().slice(0,10)+".json";
    const url=URL.createObjectURL(new Blob([JSON.stringify(bundle)],{type:"application/json"})),link=Object.assign(document.createElement("a"),{href:url,download:name});link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
    status.textContent="Saved "+name+": "+countsLine(c)+"."}
  catch(error){status.classList.add("error");status.textContent="Could not gather everything: "+(error.message||error)}
  finally{button.disabled=false}}
// Import takes an all-data file as well as a deck or a library backup.
async function importAnything(data){
  if(!isAllDataBundle(data))return importBackupData(data);
  const before=(await listSentences()).length,restored=await applyDocuments(data.files),total=(await listSentences()).length;
  return {added:total-before,total,message:"Restored "+listJoin(restored)+" from the file. Everything already here was kept."};
}
// Earlier saves: every sync is a revision of the gist. Choose one, see what
// it holds and what it would add here, then bring it in (a merge).
let savesChosen=null;
// Saves seconds apart are told apart by their seconds.
const saveWhen=value=>new Intl.DateTimeFormat(undefined,{dateStyle:"medium",timeStyle:"medium"}).format(new Date(value));
// One preview object ({save, docs, line}) is published whole, and only while
// it is still the latest choice; Apply holds exactly what is on screen.
const savesRequest=latestRequest();
function clearSavesPreview(){savesRequest.cancel();savesChosen=null;$("#saves-apply").disabled=true;$("#saves-preview").hidden=true}
async function openSaves(){
  const id=parseGistId(settings.gistUrl);if(!id)return;
  clearSavesPreview();const current=savesRequest.begin();
  const list=$("#saves-list"),status=$("#saves-status");list.hidden=false;list.replaceChildren();status.classList.remove("error");status.textContent="Loading saves…";
  $("#saves-dialog").showModal();
  try{const saves=await listGistRevisions({id,token:settings.gistToken||""});if(!current())return;status.textContent=saves.length?"":"No saves yet.";
    list.replaceChildren(...saves.map((save,i)=>{const b=document.createElement("button");b.type="button";b.dataset.ui="button";b.className="settings-row menu-row";
      b.innerHTML=`<span class="settings-row-text"><span class="settings-row-title"></span><span class="settings-row-status"></span></span>`;
      b.querySelector(".settings-row-title").textContent=saveWhen(save.at);b.querySelector(".settings-row-status").textContent=i===0?"Latest":"";
      b.onclick=()=>previewSave(id,save);return b}))}
  catch(error){if(current()){status.classList.add("error");status.textContent=error.message}}}
async function previewSave(id,save){
  clearSavesPreview();const current=savesRequest.begin();
  const status=$("#saves-status");status.classList.remove("error");status.textContent="Reading that save…";
  try{const {docs}=await readGistDocuments("https://gist.github.com/"+id+"/"+save.version,settings.gistToken||"");validateDocuments(docs);
    const preview={save,docs,counts:"This save holds "+countsLine(bundleCounts(docs))+".",line:previewLine(restorePreview(await localDocuments(),docs))};
    if(!current())return;
    savesChosen=preview;
    $("#saves-when").textContent=saveWhen(save.at);$("#saves-counts").textContent=preview.counts;$("#saves-diff").textContent=preview.line;
    $("#saves-list").hidden=true;$("#saves-preview").hidden=false;$("#saves-apply").disabled=false;status.textContent="";$("#saves-apply").focus()}
  catch(error){if(current()){status.classList.add("error");status.textContent=error.message}}}
$("#saves-open").onclick=openSaves;
$("#saves-back").onclick=()=>{clearSavesPreview();$("#saves-status").textContent="";$("#saves-list").hidden=false};
$("#saves-apply").onclick=async()=>{const chosen=savesChosen;if(!chosen)return;const button=$("#saves-apply"),status=$("#saves-status");button.disabled=true;status.classList.remove("error");status.textContent="Bringing it in…";
  try{const restored=await applyDocuments(chosen.docs);status.textContent="Restored "+listJoin(restored)+" from the save of "+saveWhen(chosen.save.at)+".";clearSavesPreview();refreshDueBadge();renderHistory()}
  catch(error){status.classList.add("error");status.textContent=error.message;button.disabled=savesChosen!==chosen}};
$("#saves-done").onclick=()=>$("#saves-dialog").close();
$("#saves-dialog").addEventListener("click",event=>{if(event.target===$("#saves-dialog"))$("#saves-dialog").close()});
$("#saves-dialog").addEventListener("close",clearSavesPreview);
$("#export-all").onclick=exportEverything;
// "Your sentences with it  2": the count sits at the end of the rule heading.
function sheetCount(head,n){let count=head.querySelector(".count");if(!count){count=el("span","count","");head.append(count)}count.textContent=String(n);head.classList.add("counted")}
// Echo has one built-in deck, the ミニ本語 Minihongo starter, offered only to seed an
// empty or young library. Everything else in a library is the learner's own.
const MINI_DECK_URL="https://raw.githubusercontent.com/KakkoiDev/minihongo/master/imports/jp-echo.json";
// The starter import, shared by Settings, the empty Library and onboarding:
// download, then the usual merge (duplicates skipped). Resolves {added,total}.
async function addStarter(){const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),30000);
  try{return await importBackupData(await fetchDeckBackup(MINI_DECK_URL,{signal:controller.signal}))}finally{clearTimeout(timer)}}
async function seedStarter(button,status=$("#import-status")){
 const label=button.textContent;button.disabled=true;button.textContent="Adding…";status.textContent="Downloading the ミニ本語 Minihongo starter…";
 try{const {added}=await addStarter();status.textContent=added?`Added ${added} starter sentences. They are yours now — practise, edit or delete any of them.`:"The starter sentences are already in your library."}
 catch(error){status.textContent=error.message;button.disabled=false;button.textContent=label}
 finally{renderStarterOffer(await listSentences())}
}
// Onboarding step 2: the starter, unticked, for a Japanese target only and
// only when it is not already in the library.
let starterSeeded=false;
function renderSetupStarter(all){if(all)starterSeeded=isSeeded(all);const show=$("#setup-target")?.value==="ja"&&!starterSeeded;$("#setup-starter").hidden=!show;if(!show)$("#setup-starter-add").checked=false}
function renderStarterOffer(all){
 const ja=targetLang()==="ja",seeded=isSeeded(all);renderSetupStarter(all);
 $("#starter-row").hidden=!ja;$("#starter-link").hidden=!ja;
 const add=$("#import-minihongo");add.disabled=seeded;add.textContent=seeded?"Added":"Add";
 for(const id of ["#empty-starter","#empty-starter-copy"])$(id).hidden=!ja||seeded;
}


$("#tabs").addEventListener("click",event=>{const tab=event.target.closest(".tab[data-view]");if(!tab)return;if(tab.dataset.view==="practice"&&document.body.dataset.view==="practice")showStart();else showView(tab.dataset.view)});$("#translate").onclick=()=>discussionMode?(discussionTurns.length?replyDiscussion():beginDiscussion()):readingMode?generateReadingMode():performTranslation();$("#english-input").onkeydown=event=>{if((event.metaKey||event.ctrlKey)&&event.key==="Enter")(discussionMode?(discussionTurns.length?replyDiscussion():beginDiscussion()):readingMode?generateReadingMode():performTranslation)()};$("#play-pause").onclick=()=>{if(!current)return;if(loop.running){loop.togglePause();return}const policy=$("#voice").value,voice=policy==="random"?voices[Math.floor(Math.random()*voices.length)]:(policy==="default"?voices.find(v=>v.default)||voices[0]:voices[Number(policy)])||null;loop.play(selectedJapanese(),{voice,rate:Number($("#rate").value),lang:targetLang()})};$("#show-english").onchange=()=>{saveSettings();renderSentence()};$("#show-furigana").onchange=()=>{saveSettings();renderSentence()};$("#show-polite").onchange=async()=>{resetSession();saveSettings();if(current&&hasRegisters(itemTarget(current))){current={...current,reviewRegister:$("#show-polite").checked?"polite":"casual",updatedAt:new Date().toISOString()};await saveSentence(current);if(detail?.id===current.id)detail=current}renderSentence()};$("#rate").oninput=()=>{const rate=Number($("#rate").value);$("#rate-value").textContent=rate.toFixed(1)+"×";resetSession();loop.setRate(rate)};// Each preference commits on "change" (never on blur), and everything the
// old Save also did — notices, reminder schedule — follows the write.
function commitPreferences(){if(saveSettings()){renderPracticeNotices();writeReminderPrefs();syncReminderSchedule()}else flashSaved("Not saved — this browser blocked storage")}
for(const id of ["theme","motion","voice","discussion-voice-ai","discussion-voice-user","rate","autotag","settings-start-game","settings-game-bedtime","settings-game-difficulty","remind-time","gist-auto","gist-url"])$("#"+id).addEventListener("change",commitPreferences);
// Switching "Open Echo on Quick round" on goes there now, not at the next launch.
$("#settings-start-game").addEventListener("change",e=>{if(e.target.checked&&settings.startGame)setTimeout(()=>location.assign("./n2-mock.html?view=game"),250)});
$("#remind").onchange=async()=>{const wanted=$("#remind").checked;
  if(wanted&&!await enableReminders()){$("#remind").checked=false;$("#remind-hint").textContent="Notifications are blocked for Echo. Allow them in your browser settings, then turn this on again.";$("#remind-hint").hidden=false;$("#remind-hint").classList.add("error");$("#remind-reach").textContent="";return}
  $("#remind-hint").textContent="";$("#remind-hint").hidden=true;$("#remind-hint").classList.remove("error");
  settings.remind=wanted;$("#remind-reach").textContent=reminderReach()};$("#export-anki").onclick=()=>exportAnki($("#export-anki"));$("#open-anki").onclick=()=>openAnki();$("#export").onclick=exportHistory;$("#export-file").onclick=exportHistory;$("#settings-extract").onclick=()=>{settingsStack=[];openTextExtraction()};$("#import").onclick=()=>$("#import-file").click();$("#import-file").onchange=async event=>{const file=event.target.files[0];event.target.value="";if(file)await importAny({file})};
$("#voice-install").onclick=installTargetVoice;$("#voice-manage").onclick=installTargetVoice;$("#settings-swap-langs").onclick=()=>setPair(targetLang(),sourceLang());window.addEventListener("focus",()=>setTimeout(populateVoices,250));document.addEventListener("visibilitychange",()=>{if(!document.hidden)setTimeout(populateVoices,250)});$("#onboard-start").onclick=()=>showView("setup");$("#onboard-restore").onclick=()=>{finishOnboarding();openSettings("import")};
$("#setup-next").onclick=()=>{storeTranslator();showSetupStep(2)};
$("#setup-back").onclick=()=>{if(setupStep===2)return showSetupStep(1);showView(settings.onboarded?"practice":"onboard")};$("#setup-provider").onchange=showSetupFields;$("#setup-save").onclick=saveSetup;$("#setup-skip").onclick=finishOnboarding;
// The one home for tools (LibraryTools board): every way into Echo beyond the
// practice loop, as the ToolShelf at /library#tools. Practice's 話読本 row
// opens this, never a second list.
const LIBRARY_TOOLS=[{id:"discussion",glyph:"話",label:"Discussion"},{id:"reading",glyph:"読",label:"Reading"},{id:"extract",glyph:"本",label:"Extract",name:"Extract from text"},{id:"day-radio",glyph:"昼",label:"Day Radio",name:"Day Radio · awake listening",ja:true},{id:"radio",glyph:"夜",label:"Night Radio",name:"Night Radio · while you sleep"},{id:"map",glyph:"学",label:"Kanji",name:"Kanji, words and grammar",ja:true},{id:"mora",glyph:"音",label:"Mora",name:"Mora memory table",ja:true}];
function openLibraryTool(id){if(id==="day-radio"){location.assign("./n2-mock.html?view=radio");return}if(id==="discussion"||id==="reading"){showView("practice");setPracticeMode(id)}else if(id==="extract")openTextExtraction();else showView(id)}
function renderLibraryTools(){toolShelf($("#library-tools"),LIBRARY_TOOLS.filter(tool=>!tool.ja||targetLang()==="ja"),{onOpen:openLibraryTool})}
// The front door to Echo's notes: the words you asked Echo to help you
// remember, newest first. The row shows three; /words?notes=1 lists them all.
async function wordNotes(){let notes=[];try{notes=await listNotes()}catch{notes=[]}
  return notes.filter(note=>note.kind==="word"&&note.part==="remember"&&note.text).map(note=>({note,word:wordById(note.id)})).filter(entry=>entry.word).sort((a,b)=>String(b.note.made).localeCompare(String(a.note.made)))}
async function renderLibraryNotes(){const row=$("#library-notes"),entries=targetLang()==="ja"?await wordNotes():[];row.hidden=!entries.length;if(!entries.length)return;
  $("#library-notes-count").textContent=String(entries.length);
  $("#library-notes-words").replaceChildren(...entries.slice(0,3).map(({word})=>{const chip=document.createElement("button");chip.type="button";chip.className="library-note-word";chip.lang="ja";chip.dataset.ui="button";
    chip.append(el("span","word",word.w),el("span","reading",word.r||""));chip.setAttribute("aria-label",word.w+" — "+t("Echo’s note"));chip.onclick=async()=>openWord(word,wordCoverage(await listSentences()));return chip}))}
// Saved words (SPEC echo-reader D6, boards LibraryToolsSaved, SavedWords,
// SavedWordsEmpty): the 栞 row under 記 Echo's notes shows three, and
// /words?saved=1 lists them all, newest first. Saved is a mark, not a state:
// a row carries the Met or Learned chip only when the sentences earned it.
async function savedEntries(){let records=[];try{records=savedOnly(await listWords())}catch{records=[]}
  return records.map(record=>({record,word:wordById(record.id)}))}
async function openSavedWord(entry){if(entry.word)await openWord(entry.word,wordCoverage(await listSentences()))}
async function renderLibrarySaved(){const row=$("#library-saved"),entries=targetLang()==="ja"?await savedEntries():[];row.hidden=!entries.length;if(!entries.length)return;
  $("#library-saved-count").textContent=String(entries.length);
  $("#library-saved-words").replaceChildren(...entries.slice(0,3).map(entry=>{const chip=document.createElement("button");chip.type="button";chip.className="library-note-word";chip.lang="ja";chip.dataset.ui="button";
    chip.append(el("span","word",entry.record.w),el("span","reading",entry.record.r&&entry.record.r!==entry.record.w?entry.record.r:""));chip.setAttribute("aria-label",entry.record.w+" — "+t("Saved words"));chip.disabled=!entry.word;chip.onclick=()=>openSavedWord(entry);return chip}))}
let savedVersion=0;
async function renderSaved(){const version=++savedVersion,entries=await savedEntries(),all=await listSentences();if(version!==savedVersion)return;
  const cover=wordCoverage(all),known=wordLearned(all),n=entries.length;
  $("#saved-count").textContent=n?(n===1?t("1 word · newest first"):t("{n} words · newest first",{n})):t("none yet");
  $("#saved-lede").hidden=!n;$("#saved-list").hidden=!n;$("#saved-empty").hidden=n>0;
  $("#saved-list").replaceChildren(...entries.map(entry=>savedRow(entry,cover,known)))}
function savedRow({record,word},cover,known){const li=document.createElement("li"),open=document.createElement("button");open.type="button";open.className="notes-row saved-row";open.dataset.ui="button";
  const state=word?known.has(word.id)?"learned":(cover.get(word.id)||[]).length?"met":"unmet":"unmet",context=(record.contexts||[])[0],gloss=(word?.en||[])[0]||"";
  const marks=word?wordMarks(word).join("・"):record.w;
  open.innerHTML=savedMarkHtml(true)+'<span class="notes-word" lang="ja">'+escapeText(record.w)+'</span><span class="notes-body"><span class="saved-meta-line"><span class="notes-meta"><span lang="ja">'+escapeText(record.r&&record.r!==record.w?record.r:"")+'</span>'+(gloss?(record.r&&record.r!==record.w?' · ':'')+escapeText(gloss):'')+'</span>'+(state!=="unmet"?'<span class="state-chip" data-state="'+state+'">'+escapeText(t(STATE_LABELS[state]))+'</span>':'')+'</span>'+
    (context?'<span class="saved-context" lang="ja">'+markPattern(escapeText(context.text),marks)+'</span><span class="saved-source">'+escapeText(contextSource(context,{sentenceOnly:t("Sentence only")}))+'</span>':'')+'</span>';
  open.setAttribute("aria-label",record.w+(record.r&&record.r!==record.w?"（"+record.r+"）":"")+" — "+t("Saved")+(state!=="unmet"?", "+t(STATE_LABELS[state]):""));
  open.disabled=!word;open.onclick=()=>openSavedWord({record,word});li.append(open);return li}
// Mora v5: Echo's notes still written with an old anchor. Only Echo's own
// versions are rewritten; a note you wrote yourself is left as it is.
const outdatedNotes=entries=>entries.filter(({note,word})=>note.by!=="you"&&moraRetiredIn(word.r||"",note.text||"").length);
function renderNotesOutdated(entries){const old=outdatedNotes(entries),box=$("#notes-outdated");box.hidden=!old.length||notesRewriting;if(!old.length)return;
  $("#notes-outdated-text").textContent=old.length===1?t("One note still uses an older anchor"):t("{n} notes still use older anchors",{n:old.length});$("#notes-outdated-why").hidden=false;
  $("#notes-outdated-go").disabled=!hasTranslator();$("#notes-outdated-status").textContent=hasTranslator()?t("Echo rewrites them one at a time, on your own key."):t("Add a translator and Echo can rewrite them.")}
let notesRewriting=false;
async function rewriteOutdatedNotes(){if(notesRewriting||!hasTranslator())return;const old=outdatedNotes(await wordNotes());if(!old.length)return;
  notesRewriting=true;const go=$("#notes-outdated-go"),status=$("#notes-outdated-status");go.disabled=true;let done=0,failed=0;
  try{for(const {word} of old){status.textContent=t("Rewriting {n} of {total}…",{n:done+failed+1,total:old.length});
      try{const made=await writeWordNote({word:word.w,reading:word.r,meaning:word.en.join(" / "),kind:kindOf(word)},{...settings,targetLang:targetLang()});
        await putNote(makeNote({kind:"word",id:word.id,part:"remember",text:made.remember}));done++}catch{failed++}}}
  finally{notesRewriting=false}
  await renderNotes();$("#notes-outdated").hidden=false;$("#notes-outdated-text").textContent=failed?t("Rewrote {n}; {failed} could not be rewritten. Try again for those.",{n:done,failed}):t("Rewrote {n} with the new anchors.",{n:done});
  $("#notes-outdated-why").hidden=true;$("#notes-outdated-go").hidden=!failed;$("#notes-outdated-go").disabled=false;status.textContent=""}
async function renderNotes(){const entries=await wordNotes(),saved=await savedWordIds(),gutter=entries.some(({word})=>saved.has(word.id));renderNotesOutdated(entries);$("#notes-outdated-go").hidden=false;$("#notes-count").textContent=t("{n} words · newest first",{n:entries.length});$("#notes-empty").hidden=entries.length>0;
  $("#notes-list").replaceChildren(...entries.map(({note,word})=>{const li=document.createElement("li"),open=document.createElement("button");open.type="button";open.className="notes-row";open.dataset.ui="button";
    const story=stripFurigana(String(wordNoteParts(note.text)?.mora||note.text)).replace(/\s+/g," ").trim();
    open.innerHTML=(saved.has(word.id)?savedMarkHtml(true,{label:t("Saved")}):gutter?'<span class="saved-mark-slot" aria-hidden="true"></span>':'')+'<span class="notes-word" lang="ja">'+escapeText(word.w)+'</span><span class="notes-body"><span class="notes-meta"><span lang="ja">'+escapeText(word.r||"")+'</span> · '+escapeText((word.en||[])[0]||"")+'</span><span class="notes-story">'+escapeText(story)+'</span>'+anchorStripHtml(moraMnemonicTokens(word.r||"").map(token=>({...token})),{compact:true})+'</span><svg class="notes-chevron" width="8" height="13" viewBox="0 0 8 13" fill="none" aria-hidden="true"><path d="m1.5 1.5 5 5-5 5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    open.onclick=async()=>openWord(word,wordCoverage(await listSentences()));li.append(open);return li}))}
// One quiet control names the filter; its sheet holds search, Cards, Sort and
// Direction, which commit on change as they always have.
// LibraryFilter: Direction names what it does for the chosen sort
// ("Newest first", "Most echoes", "English A–Z"), so it never truncates.
function syncDirectionLabels(){const order=$("#history-order").value;for(const option of $("#history-direction").options)option.textContent=t(ORDER_LABELS[order+"-"+option.value]||option.textContent)}
function libraryFilterSummary(){syncDirectionLabels();const filter=$("#history-filter"),query=$("#history-search").value.trim(),order=(ORDER_LABELS[$("#history-order").value+"-"+$("#history-direction").value]||"").replace(/ first$/,"");
  return [query?"“"+query+"”":"",filter.options[filter.selectedIndex]?.text||"",order].filter(Boolean).join(" · ")}
wireFilterButton($("#library-filter"),$("#library-filter-sheet"));
$("#library-filter-done").onclick=()=>$("#library-filter-sheet").close();
$("#library-filter-sheet").addEventListener("click",event=>{if(event.target===$("#library-filter-sheet"))$("#library-filter-sheet").close()});
$("#library-notes-open").onclick=()=>showView("notes");$("#notes-back").onclick=()=>showView("library");
$("#library-saved-open").onclick=()=>showView("saved");$("#saved-back").onclick=()=>showView("library");$("#saved-open-words").onclick=()=>{settings.mapView="words";showView("map")};$("#saved-empty-mark").innerHTML=savedMarkHtml(false,{label:t("the bookmark")});
renderLibraryTools();
// Review home, action first (ReviewHomeFirst): the evening brings Radio up
// beside Start review. In the day it is in Library's tools shelf.
const isEvening=(now=Date.now())=>{const hour=new Date(now).getHours();return hour>=19||hour<5};
function renderReviewRadio(all,now=Date.now()){const count=radioQueue(all).length,show=isEvening(now)&&count>0;
  $("#review-radio").hidden=!show;$("#review-radio-hint").hidden=!show;
  if(show)$("#review-radio-label").textContent=t("Radio — tonight’s {n} sentences",{n:count})}
// Practice, returning (PracticeReturning): once there are sentences, the hero
// shrinks to one line and the last three you practised replay with one tap.
async function renderWelcome(){let all=[];try{all=await listSentences()}catch{all=[]}
  const recent=all.filter(item=>item.target||item.plainTarget).sort((a,b)=>String(b.updatedAt||b.createdAt).localeCompare(String(a.updatedAt||a.createdAt))).slice(0,3);
  $("#welcome").classList.toggle("returning",recent.length>0);$("#welcome-recent").hidden=!recent.length;
  $("#welcome-recent-list").replaceChildren(...recent.map(item=>{const li=document.createElement("li"),row=document.createElement("button");row.type="button";row.className="recent-row";row.dataset.ui="button";
    row.innerHTML='<span class="recent-lines"><span class="recent-ja" lang="'+itemTarget(item)+'">'+escapeText(stripFurigana(preferredTarget(item)))+'</span><span class="recent-en">'+escapeText(item.source||"")+'</span></span><span class="recent-count">'+(Number(item.echoCount)||0)+'×</span><svg class="recent-play" width="11" height="13" viewBox="0 0 11 13" fill="currentColor" aria-hidden="true"><path d="M1 1.2 10 6.5 1 11.8Z"/></svg>';
    row.setAttribute("aria-label",t("Play the loop")+": "+stripFurigana(preferredTarget(item)));
    row.onclick=async()=>{const fresh=await getSentence(item.id)||item;openSentence(ensureSchedule(fresh));$("#play-pause").click()};li.append(row);return li}))}
// The goal row on Practice (J1Practice): what setting a date gives you, or
// the days left once it is set.
async function renderWelcomeN2(){const link=$("#welcome-n2");if(!link)return;const goal=readGoal();
  if(!goal){link.href="./n2-mock.html#training-goal";$("#welcome-n2-line").textContent=t("N2 · set your exam date to get a daily plan");return}
  const [{goalDates,daysUntil},{shortDate}]=await Promise.all([import("./n2-study.js"),import("./jlpt-goal.js")]);const {exam}=goalDates(goal),days=daysUntil(exam);
  link.href="./n2-mock.html";$("#welcome-n2-line").textContent=days>0?t("N2 · {n} days to {date} · today’s plan",{n:days,date:shortDate(exam)}):days===0?t("N2 · exam day"):t("N2 · exam passed · history and maintenance")}
renderWelcomeN2().catch(()=>{});
$("#welcome-tools").onclick=()=>{showView("library");history.replaceState(history.state,"",location.pathname+location.search+"#tools");requestAnimationFrame(()=>$("#tools")?.scrollIntoView({block:"start"}))};
// One search (Search board): the magnifier in every tab header opens
// /search?q=. Words and kanji come from the bundled dictionary (lookup.js),
// sentences from the library; a result opens where it lives.
let searchScope="all",searchFrom="library",searchVersion=0;
function openSearch(){const tab=document.body.dataset.view;if(tab!=="search")searchFrom=["practice","review","library"].includes(tab)?tab:searchFrom;showView("search");requestAnimationFrame(()=>$("#search-input").focus())}
hydrateHeaderSearch(document,{onOpen:openSearch});
function searchRule(label,n){const h=el("h3","rule-heading search-rule");h.textContent=label+" · "+n;return h}
async function renderSearch(){const version=++searchVersion,query=$("#search-input").value.trim(),host=$("#search-results");
  for(const tab of document.querySelectorAll("#search-scope [data-scope]"))tab.setAttribute("aria-selected",String(tab.dataset.scope===searchScope));
  for(const tab of document.querySelectorAll(".tab[data-view]")){const on=tab.dataset.view===searchFrom;tab.classList.toggle("current",on);tab.setAttribute("aria-current",on?"page":"false")}
  if(!query){host.replaceChildren();return}
  const all=await listSentences();if(version!==searchVersion)return;
  const parts=[],want=scope=>searchScope==="all"||searchScope===scope,ja=targetLang()==="ja";
  if(ja&&want("words")){const r=searchWords(query),notes=new Set((await wordNotes()).map(e=>e.word.id)),saved=await savedWordIds();if(version!==searchVersion)return;
    const words=(r?.words||[]).slice(0,searchScope==="words"?50:5),gutter=words.some(w=>saved.has(w.id));
    if(words.length){const ul=el("ul","search-list");for(const w of words){const li=el("li"),row=el("button","search-row");row.type="button";
      row.innerHTML=(saved.has(w.id)?savedMarkHtml(true,{label:t("Saved")}):gutter?'<span class="saved-mark-slot" aria-hidden="true"></span>':'')+'<span class="search-word" lang="ja">'+escapeText(w.w)+'</span><span class="search-lines"><span class="search-reading" lang="ja">'+escapeText(w.r||"")+'</span><span class="search-gloss">'+escapeText((w.en||[])[0]||"")+'</span></span>'+(notes.has(w.id)?'<span class="status-chip due search-note">'+escapeText(t("Note"))+'</span>':'')+chevronSvg;
      row.onclick=()=>openWord(w,wordCoverage(all));li.append(row);ul.append(li)}parts.push(searchRule(t("Words"),r.total),ul)}}
  if(ja&&want("kanji")){const r=searchKanji(query),cover=kanjiCoverage(all),known=kanjiLearned(all),chars=(r?.chars||[]).slice(0,searchScope==="kanji"?50:5);
    if(chars.length){const ul=el("ul","search-list kanji");for(const c of chars){const li=el("li"),row=el("button","search-row");row.type="button";
      const cell=kanjiCell(c,cover,known);cell.tabIndex=-1;cell.removeAttribute("aria-label");cell.onclick=null;const count=(cover.get(c)||[]).length;
      row.append(cell,el("span","search-kanji-meta",[(kanjiFacts(c)?.en||[]).slice(0,2).join(", "),levelOf(c),count?t("met in {n} sentence"+(count===1?"":"s"),{n:count}):null].filter(Boolean).join(" · ")));
      row.onclick=()=>openKanji(c,cover);li.append(row);ul.append(li)}parts.push(searchRule(t("Kanji"),r.chars.length),ul)}}
  if(want("sentences")){const needle=query.toLocaleLowerCase(),now=Date.now();
    const hits=all.filter(item=>[item.source,item.target,item.plainTarget,item.casualTarget,item.politeTarget].filter(Boolean).join(" ").toLocaleLowerCase().includes(needle));
    if(hits.length){const ul=el("ul","search-list");for(const item of hits.slice(0,searchScope==="sentences"?100:5)){const li=el("li"),row=el("button","search-row sentence");row.type="button";
      const plain=stripFurigana(preferredTarget(item)),at=plain.toLocaleLowerCase().indexOf(needle),marked=at<0?escapeText(plain):escapeText(plain.slice(0,at))+'<mark>'+escapeText(plain.slice(at,at+query.length))+'</mark>'+escapeText(plain.slice(at+query.length)),state=cardState(item,now);
      row.innerHTML='<span class="search-lines"><span class="search-sentence" lang="'+itemTarget(item)+'">'+marked+'</span><span class="search-gloss">'+escapeText(item.source||"")+'</span></span><span class="status-chip '+state+'">'+CARD_STATES[state]+'</span>';
      row.onclick=()=>openDetail(item.id);li.append(row);ul.append(li)}parts.push(searchRule(t("Sentences"),hits.length),ul)}}
  if(!parts.length){const none=el("p","hint search-none");none.textContent=t("Nothing matches “{q}” yet.",{q:query});parts.push(none)}
  host.replaceChildren(...parts)}
$("#search-input").oninput=()=>{syncRoute({},true);renderSearch()};
for(const tab of document.querySelectorAll("#search-scope [data-scope]"))tab.onclick=()=>{searchScope=tab.dataset.scope;renderSearch()};
$("#search-back").onclick=()=>{if(history.state?.echo&&history.length>1)history.back();else showView(searchFrom)};
// The sentence page has two actions up front (SentenceFocus): Play the loop
// and "Tell Echo what to change". Everything else is in this MenuSheet.
$("#sentence-more").onclick=()=>{if(!detail)return;$("#sentence-menu-quote").textContent=stripFurigana(preferredTarget(detail));renderFlagButton($("#sentence-flag"),detail);$("#sentence-again").disabled=!hasTranslator();$("#sentence-menu").showModal()};
$("#sentence-menu").addEventListener("click",event=>{if(event.target===$("#sentence-menu"))$("#sentence-menu").close()});
// A row runs its action after the sheet closes, so a confirm opens on the page.
$("#sentence-menu").addEventListener("click",event=>{if(event.target.closest?.(".menu-row"))$("#sentence-menu").close()},true);
$("#sentence-register-toggle").onclick=()=>{const other=sentenceRegister(detail)==="polite"?"casual":"polite";$("#sentence-register").querySelector(`[data-register="${other}"]`)?.click()};
// Write it again: a fresh wording of the same meaning, through the one
// rewrite (Tell Echo what to change) with the instruction filled in. Both
// versions show before Save; Save replaces this sentence, so only the new one
// is practised (owner, 7 Nov). Its review schedule and history stay.
const WRITE_AGAIN="Write it again: same meaning, fresh natural wording";
$("#sentence-again").onclick=()=>{if(!detail||!hasTranslator())return;openEditor();$("#sentence-instruction").value=t(WRITE_AGAIN);rewriteDetailSentence();$("#sentence-change").scrollIntoView({block:"start",behavior:"smooth"})};
$("#notes-outdated-go").onclick=rewriteOutdatedNotes;
$("#sentence-edit").onclick=()=>{openEditor();$("#sentence-change").scrollIntoView({block:"start",behavior:"smooth"})};
$("#sentence-furigana").onclick=()=>{openEditor();$("#sentence-edit-readings").scrollIntoView({block:"center",behavior:"smooth"});$("#sentence-edit-readings").focus({preventScroll:true})};
// The "In it" rows say what they hold before they are opened.
function renderInItSummaries(){const items=[...$("#sentence-grammar").querySelectorAll(".grammar-phrase")].map(node=>node.textContent.trim()).filter(Boolean);
  $("#sentence-grammar-block .collapse-title").textContent=items.length?t("Grammar")+" — "+(items.length===1?t("1 point"):t("{n} points",{n:items.length})):t("Grammar");
  $("#sentence-grammar-meta").textContent=items.length?items.slice(0,3).join(" · "):($("#sentence-grammar").hidden?"":t("Explain the grammar"));
  $("#sentence-track-meta").textContent=$("#stat-due").textContent}
new MutationObserver(renderInItSummaries).observe($("#sentence-grammar"),{childList:true,subtree:true,attributes:true,attributeFilter:["hidden"]});
// The mora drill (/mora/drill): free practice, kept in the page. It never
// touches FSRS or the Review badge; only the last round's misses are kept so
// the next round starts with them.
let drill=null;
function drillCard(kana){const {kanji,gloss,mark}=moraAnchorInfo(kana),picture=moraPicture(kana),corner=mark==="巨大"?"giant":mark==="風船"?"balloon":null;
  return (picture?themedPictureHtml(picture,{size:44,className:"drill-picture"}):"")+'<span class="drill-kanji" lang="ja">'+(mark?'<span class="mora-modifier">'+(mark==="巨大"?"巨大な":"風船の")+'</span>':"")+escapeText(kanji)+'</span><span class="drill-gloss">'+escapeText(gloss)+'</span>'+(corner?cornerMarkHtml(corner):"")}
function sayDrillSound(){if(!drill||drillDone(drill.state))return;if(!drill.heard){drill.heard=true;renderDrill()}const kana=drill.state.queue[drill.state.index],voice=voices[Number($("#voice").value)]||voices[0]||null;speakOnce(kana,{voice,rate:Number($("#rate").value)||1})}
async function startMoraDrill(round){const readings=(await wordNotes()).map(entry=>entry.word.r).filter(Boolean);
  // DrillStart: a fresh drill waits for one tap on the sound (iOS plays nothing
  // before a tap); the choices open once it has been heard, and every later
  // sound plays by itself. A round started from a button is already a tap.
  drill={state:startDrill(round||drillRound({misses:settings.moraDrillMisses||[],readings})),choices:null,heard:false,fromNotes:readings.length>0};renderDrill()}
function renderDrill(){if(!drill)return;const {state}=drill,done=drillDone(state);
  $("#drill-play").hidden=done;$("#drill-done").hidden=!done;$("#drill-progress").hidden=done;$("#drill-bar").hidden=done;
  if(done){renderDrillDone();return}
  const kana=state.queue[state.index],{n,total,repeat,toRepeat}=drillProgress(state),answered=state.answered,waiting=!drill.heard;
  $("#drill-progress").textContent=repeat?t("again"):n+" / "+total+(toRepeat?" · "+t("{n} to repeat",{n:toRepeat}):"");
  $("#drill-sound").classList.toggle("first",waiting);$("#drill-play>.overline").textContent=answered&&!answered.right?t("Not this time"):t("Hear it, then find its anchor");
  $("#drill-hint").textContent=waiting?t("The choices open once you have heard the sound. After the first tap, each new sound plays by itself."):t("Tap the sound again as often as you like. Nothing here is scheduled or scored outside this round.");$("#drill-bar-fill").style.width=(100*Math.min(state.index,total)/total).toFixed(1)+"%";
  if(!drill.choices||drill.choices.kana!==kana||drill.choices.at!==state.index)drill.choices={kana,at:state.index,list:drillChoices(kana)};
  const {kanji,reading,gloss,mark}=moraAnchorInfo(kana),anchor=mark?moraModified(mark,kanji):kanji,english=mark==="巨大"?t("giant")+" "+gloss:mark==="風船"?gloss+" "+t("balloon"):gloss;
  $("#drill-prompt").innerHTML=answered?'<span class="drill-kana" lang="ja">'+escapeText(kana)+'</span> '+escapeText(t("is the"))+" "+escapeText(english)+' — <span lang="ja">'+escapeText(anchor)+" "+escapeText(reading)+'</span>':escapeText(waiting?t("Tap to hear the first sound"):t("Which anchor is this sound?"));
  $("#drill-choices").replaceChildren(...drill.choices.list.map(choice=>{const card=document.createElement("button");card.type="button";card.className="drill-choice";card.dataset.ui="button";card.innerHTML=drillCard(choice);
    card.setAttribute("aria-label",moraAnchorInfo(choice).kanji+" — "+moraAnchorInfo(choice).gloss);
    if(answered){card.disabled=true;if(choice===kana){card.classList.add("right");card.insertAdjacentHTML("afterbegin",'<span class="drill-right status-chip due">'+escapeText(t("Right"))+'</span>')}else if(choice===answered.picked){card.classList.add("picked");card.insertAdjacentHTML("afterbegin",'<span class="drill-right status-chip">'+escapeText(t("Your pick"))+'</span>')}else card.classList.add("dim")}
    else if(waiting){card.disabled=true;card.classList.add("waiting");card.setAttribute("aria-disabled","true")}
    else card.onclick=()=>{drill.state=answerDrill(drill.state,choice);renderDrill();$("#drill-next").focus({preventScroll:true})};
    return card}));
  $("#drill-after").hidden=!answered;$("#drill-hint").hidden=!!answered;
  if(answered){const word=moraAnchorInfo(kana).kanji;$("#drill-note").textContent=answered.right?(repeat?t("You found {anchor} this time.",{anchor:word}):t("You picked {anchor} on the first try. A miss shows the right anchor and comes back once more at the end of the round.",{anchor:word})):t("{kana} comes back once more at the end of this round. Tap the sound to hear it again.",{kana})}}
function renderDrillDone(){const {state}=drill,missed=state.misses;
  settings.moraDrillMisses=missed;storePreference("jp-echo-settings",JSON.stringify(settings));
  $("#drill-score").textContent=t("{n} of {total} on the first try",{n:state.firstTry,total:state.total});
  // DrillDonePerfect: no misses list, one line, and the action becomes "Drill 10 more".
  $("#drill-again-title").textContent=missed.length?(missed.length===1?t("One anchor to look at again:"):t("{n} anchors to look at again:",{n:spell(missed.length).replace(/^./,c=>c.toUpperCase())})):(drill.fromNotes?t("Nothing to look at again. Next round starts with sounds from your noted words."):t("Nothing to look at again."));
  $("#drill-again-title").hidden=false;$("#drill-missed").hidden=!missed.length;
  $("#drill-again").textContent=!missed.length?t("Drill {n} more",{n:DRILL_SIZE}):missed.length===1?t("Drill this one again"):t("Drill these {n} again",{n:spell(missed.length)});
  $("#drill-missed").replaceChildren(...missed.map(kana=>{const li=document.createElement("li"),{kanji,gloss}=moraAnchorInfo(kana),picture=moraPicture(kana);
    li.innerHTML='<span class="drill-missed-kana" lang="ja">'+escapeText(kana)+'</span>'+(picture?themedPictureHtml(picture,{size:30}):"")+'<span class="drill-missed-text"><span lang="ja">'+escapeText(kanji)+'</span><span class="hint">'+escapeText(gloss)+'</span></span><a class="drill-missed-link" href="'+escapeText(moraCellHref(kana))+'">'+escapeText(t("In the table"))+'</a>';
    li.querySelector("a").onclick=event=>{event.preventDefault();openMoraCell(event.currentTarget.getAttribute("href"))};return li}))}
$("#drill-sound").onclick=sayDrillSound;
$("#drill-next").onclick=()=>{drill.state=nextDrill(drill.state);renderDrill();sayDrillSound()};
$("#drill-again").onclick=()=>{const misses=[...drill.state.misses];startMoraDrill(misses.length?misses:undefined).then(sayDrillSound)};
$("#drill-table").onclick=()=>showView("mora");$("#drill-back").onclick=()=>showView("mora");
$("#mora-drill-open").onclick=()=>showView("drill");
// The desktop sidebar carries the same tools as a list (DesktopLibraryTools),
// plus Echo's notes, with the open one lit; and the one search, with "/".
const NAV_TOOL_NAMES={discussion:"Discussion",reading:"Reading",extract:"Extract from text",radio:"Radio",map:"Kanji, words, grammar",mora:"Mora table",notes:"Echo’s notes"};
function currentTool(){const view=document.body.dataset.view;if(view==="practice")return discussionMode?"discussion":readingMode?"reading":extractMode?"extract":null;if(view==="drill")return "mora";return ["map","mora","radio","notes"].includes(view)?view:null}
function renderNavTools(){const tools=[...LIBRARY_TOOLS,{id:"notes",glyph:"記",label:"Echo’s notes",ja:true}].filter(tool=>!tool.ja||targetLang()==="ja").map(tool=>({...tool,name:t(NAV_TOOL_NAMES[tool.id]||tool.label)}));
  toolList($("#nav-tools"),tools,{onOpen:openLibraryTool,current:currentTool()})}
$("#nav-search").onclick=()=>openSearch();
mountReportButtons(document,button=>openReport({sheet:button?.closest(".tool-sheet")||null}));if($("#nav-report"))$("#nav-report .tab-icon").innerHTML=reportSvg,$("#nav-report").onclick=()=>openReport();
document.addEventListener("keydown",event=>{if(event.key!=="/"||event.metaKey||event.ctrlKey||event.altKey)return;const target=event.target;if(target.closest?.("input,textarea,select,[contenteditable]")||document.querySelector("dialog[open]"))return;event.preventDefault();openSearch()});
renderNavTools();
// Desktop: the open cell, beside the table (DesktopMora). The anchor, its
// mark, and a few dictionary words that start with the sound.
function renderMoraDetail({quiz}={}){const mora=moraOpen,hidden=quiz&&!moraRevealed.has(mora),{kanji,reading,gloss,mark,speak}=moraAnchorInfo(mora),picture=moraPicture(mora);
  $("#mora-detail-kana").textContent=mora;$("#mora-detail-picture").innerHTML=picture&&!hidden?themedPictureHtml(picture,{size:44}):"";
  $("#mora-detail-word").textContent=hidden?"?":kanji;$("#mora-detail-reading").textContent=hidden?"":reading;$("#mora-detail-english").textContent=hidden?"":gloss;
  $("#mora-detail-mark").hidden=!mark||hidden;if(mark&&!hidden){$("#mora-detail-mark-title").textContent=mark==="巨大"?t("Giant")+" ゛":t("Balloon")+" ゜";$("#mora-detail-mark-line").innerHTML=escapeText(mora)+' — <span class="mora-modifier">'+escapeText(mark==="巨大"?"巨大な":"風船の")+"</span>"+escapeText(kanji)}
  const words=REFERENCE_WORDS.filter(w=>w.r&&w.r.startsWith(mora)&&w.r!==mora&&w.w!==w.r).slice(0,3);
  $("#mora-detail-words-block").hidden=!words.length;$("#mora-detail-words").replaceChildren(...words.map(w=>{const li=el("li");li.innerHTML='<span lang="ja">'+escapeText(w.w)+'</span> <span class="mora-detail-reading" lang="ja">'+escapeText(w.r)+'</span> · '+escapeText((w.en||[])[0]||"");return li}));
  $("#mora-detail-hear").onclick=()=>{const voice=voices[Number($("#voice").value)]||voices[0]||null;speakOnce(mora+"、"+speak,{voice,rate:Number($("#rate").value)||1})}}
$("#clear-filters").onclick=()=>{$("#history-search").value="";$("#clear-history-search").hidden=true;$("#history-filter").value="all";settings.historyFilter="all";try{storePreference("jp-echo-settings",JSON.stringify(settings))}catch{}renderHistory()};
addEventListener("online",renderPracticeNotices);addEventListener("offline",renderPracticeNotices);
// A sheet closes the way it looks like it should: drag the handle down far
// enough and let go, or tap the dimmed page behind it. A short drag springs
// back. Pointer events, so a mouse can do it too.
function sheetDrag(dialog,close){
  const handle=dialog.querySelector(".sheet-handle");if(!handle)return;
  let startY=null,dy=0;
  handle.addEventListener("pointerdown",event=>{startY=event.clientY;dy=0;handle.setPointerCapture(event.pointerId);dialog.classList.add("is-dragging")});
  handle.addEventListener("pointermove",event=>{if(startY===null)return;dy=Math.max(0,event.clientY-startY);dialog.style.transform=dy?`translateY(${dy}px)`:""});
  const end=event=>{if(startY===null)return;const far=dy>90||(dy>40&&event.type==="pointerup"&&(event.timeStamp-downAt)<250);startY=null;dialog.classList.remove("is-dragging");
    if(far){dialog.style.transform="";close()}else dialog.style.transform=""};
  let downAt=0;handle.addEventListener("pointerdown",event=>{downAt=event.timeStamp});
  handle.addEventListener("pointerup",end);handle.addEventListener("pointercancel",end);
  dialog.addEventListener("click",event=>{if(event.target===dialog)close()});
}
sheetDrag($("#kanji-dialog"),()=>{loop.stop();$("#kanji-dialog").close()});sheetDrag($("#grammar-dialog"),()=>{loop.stop();$("#grammar-dialog").close()});sheetDrag($("#word-dialog"),()=>{loop.stop();$("#word-dialog").close()});
$("#word-close").onclick=()=>{loop.stop();$("#word-dialog").close()};$("#word-save").onclick=toggleWordSaved;$("#word-remove").onclick=removeOpenWord;$("#word-dialog").addEventListener("close",()=>{loop.stop();kanjiPlaying=null;wordOpen=null;saveWorkspace({modal:null});refreshSavedBehindSheet()});$("#word-compose").onclick=composeForWord;$("#word-say-go").onclick=sayForWord;$("#word-say").onkeydown=event=>{if((event.metaKey||event.ctrlKey)&&event.key==="Enter")sayForWord()};$("#word-note-ask").onclick=askWordNote;$("#word-prev").onclick=()=>wordStep(-1);$("#word-next").onclick=()=>wordStep(1);$("#word-dialog").addEventListener("keydown",event=>{if(!wordOpen?.learn||event.target.tagName==="TEXTAREA"||event.target.isContentEditable)return;if(event.key==="ArrowRight")wordStep(1);else if(event.key==="ArrowLeft")wordStep(-1)});
// Radio: the studied sentences through the night (radio.js plans it,
// speech.js plays it). The screen is kept on with a wake lock, because a
// locked phone stops the speech engine on iPhone and on Android alike.
const radio=new RadioPlayer({onState:renderRadioState,onDone:()=>{releaseRadioWake();radioNoise.stop();setTimeout(()=>{if(!radio.running)$("#radio-night").hidden=true},60000)}}),radioNoise=new NoiseBed();
let radioWake=null,radioSentences=[];
function radioOptions(){return {hours:Number(settings.radioHours)||RADIO_DEFAULTS.hours}}
// A paused Day Radio round (n2-mock.js keeps its place in echo-n2-day).
function renderRadioResume(){let day={};try{day=JSON.parse(localStorage.getItem("echo-n2-day")||"{}")}catch{}
  const today=new Date().toLocaleDateString("en-CA"),paused=day.day===today&&day.ids?.length&&day.index>0&&day.index<day.ids.length;
  $("#radio-resume").hidden=!paused;
  if(paused)$("#radio-resume-text").textContent=t("Paused · Day Radio, sentence {n} of {total}",{n:day.index+1,total:day.ids.length});
  $("#radio-start").classList.toggle("primary",!paused);$("#radio-start").classList.toggle("outline",!!paused)}
// Tonight plays today's N2 work (n2-night.js) or the reviewed Echo sentences.
// The N2 night may cue half and hold half back; tomorrow's checks compare them.
let radioN2=null,radioN2Materials=null;
async function n2NightMaterials(){if(!radioN2Materials)radioN2Materials=(async()=>{const get=path=>fetch(path).then(r=>r.ok?r.json():null).catch(()=>null);
  const [inventory,...decks]=await Promise.all(["./n2-inventory.json","./decks/n2-words.json","./decks/n2-grammar.json"].map(get));
  return inventory?{inventory,examples:examplesFromDecks(inventory,decks.filter(Boolean))}:null})();return radioN2Materials}
async function loadRadioN2(){try{const materials=await n2NightMaterials();if(!materials)return null;const data=await n2Report();
  return {plan:nightPlan({...materials,recall:data.recall,evidence:n2Scored(data),events:data.events,compare:settings.radioCompare!==false}),line:comparisonLine(nightComparison({nights:readNights(),recall:data.recall,events:data.events}))}}catch{return null}}
function radioSource(){const n2=radioN2?.plan.cued.length>0;return settings.radioSource==="echo"||(!settings.radioSource&&!n2&&radioSentences.length)?"echo":"n2"}
function radioQueueNow(){return radioSource()==="n2"?radioN2?.plan.cued||[]:radioSentences}
async function renderRadio(){[radioSentences,radioN2]=await Promise.all([listSentences().then(radioQueue),loadRadioN2()]);renderRadioResume();
  const source=radioSource(),queue=radioQueueNow(),plan=radioN2?.plan;
  for(const tab of document.querySelectorAll("#radio-source [data-source]"))tab.setAttribute("aria-selected",String(tab.dataset.source===source));
  $("#radio-empty").hidden=queue.length>0;$("#radio-setup").hidden=!queue.length;
  $("#radio-empty-text").textContent=source==="n2"?"Nothing from N2 today yet. Tonight plays what you miss, answer slowly, guess or hear on Day Radio today on the N2 page.":"Radio plays only sentences you have reviewed at least once. Review a few first, then come back tonight.";
  $("#radio-to-review").hidden=source==="n2";$("#radio-to-n2").hidden=source!=="n2";
  $("#radio-hours").value=String(radioOptions().hours);$("#radio-noise").checked=settings.radioNoise!==false;
  $("#radio-compare-label").hidden=source!=="n2";$("#radio-evening").hidden=source!=="n2";$("#radio-compare").checked=settings.radioCompare!==false;
  const line=source==="n2"?radioN2?.line||"":"";$("#radio-compare-line").hidden=!line;$("#radio-compare-line").textContent=line;
  $("#radio-count").textContent=source==="n2"
    ?spell(queue.length)+" from today’s N2"+(plan?.compare?" · "+spell(plan.held.length)+" held back for tomorrow’s comparison":"")
    :spell(radioSentences.length)+" studied sentence"+(radioSentences.length===1?"":"s")+", newest first";
  let at=0;const rows=radioPlan(radioOptions()).filter(part=>part.minutes>0).map(part=>{const li=document.createElement("li"),copy=RADIO_PHASE_COPY[part.phase];
    li.append(el("span","radio-when",radioSpan(at,at+part.minutes)),el("strong","",copy.title),el("p","hint",copy.line+(part.phase==="night"?" Your choice — the studies do not test this part.":"")));at+=part.minutes;return li});
  $("#radio-plan").replaceChildren(...rows)}
function radioSpan(from,to){const f=minutes=>minutes%60?Math.floor(minutes/60)+"h"+String(minutes%60).padStart(2,"0"):minutes/60+"h";return (from?f(from):"0")+"–"+f(to)}
function saveRadioOptions(){settings.radioHours=Number($("#radio-hours").value)||RADIO_DEFAULTS.hours;settings.radioNoise=$("#radio-noise").checked;settings.radioCompare=$("#radio-compare").checked;storePreference("jp-echo-settings",JSON.stringify(settings));renderRadio()}
async function holdRadioWake(){try{radioWake=await navigator.wakeLock?.request("screen")||null}catch{radioWake=null}
  $("#radio-status").textContent=radioWake?"":"This browser may still turn the screen off. If it does, set Auto-Lock (iPhone) or Screen timeout (Android) to the longest setting for the night."}
function releaseRadioWake(){try{radioWake?.release()}catch{}radioWake=null}
function startRadio(){const queue=radioQueueNow();if(!queue.length)return;loop.stop();discussionLoop.stop();readingLoop.stop();
  const plan=radioPlan(radioOptions()),voiceFor=lang=>lang===targetLang()?(voices[Number($("#voice").value)]||voices[0]||null):(japaneseVoices(lang)[0]||null);
  if(settings.radioNoise!==false)radioNoise.start();
  $("#radio-night").hidden=false;
  radio.start(queue,{steps:radioSteps,phaseAt:elapsed=>radioPhase(elapsed,plan),voiceFor,rate:Math.min(1,Number($("#rate").value)||1)});
  if(radioSource()==="n2"&&radioN2)try{localStorage.setItem(NIGHT_KEY,JSON.stringify(keepNight(readNights(),nightRecord(radioN2.plan))));markDirty("n2")}catch{}
  holdRadioWake()}
function stopRadio(){if(!radio.running&&$("#radio-night").hidden)return;radio.stop();radioNoise.stop();releaseRadioWake();$("#radio-night").hidden=true}
function renderRadioState(at,item){const copy=RADIO_PHASE_COPY[at.phase];$("#radio-phase").textContent=copy.title;$("#radio-line").textContent=item&&at.phase==="wind-down"?stripFurigana(item.target):copy.line;
  $("#radio-until").textContent=at.phase==="done"?"":"Until "+clockAt(Date.now()+at.left)}
$("#review-radio").onclick=()=>showView("radio");$("#radio-back").onclick=()=>showView("review");$("#radio-to-review").onclick=()=>showView("review");
$("#radio-start").onclick=startRadio;$("#radio-stop").onclick=stopRadio;$("#radio-hours").onchange=saveRadioOptions;$("#radio-noise").onchange=saveRadioOptions;$("#radio-compare").onchange=saveRadioOptions;
for(const tab of document.querySelectorAll("#radio-source [data-source]"))tab.onclick=()=>{settings.radioSource=tab.dataset.source;storePreference("jp-echo-settings",JSON.stringify(settings));renderRadio()};
// A wake lock is dropped whenever the page is hidden; take it again on return.
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible"&&radio.running)holdRadioWake()});
$("#mora-back").onclick=()=>showView("library");$("#mora-quiz").onchange=()=>{moraRevealed.clear();renderMora()};for(const tab of document.querySelectorAll("#mora-sections [data-section], #mora-section-specials [data-section]"))tab.onclick=()=>{moraSection=tab.dataset.section;syncRoute({});renderMora();if(tab.closest("#mora-section-specials"))$("#mora-sections").scrollIntoView({block:"nearest"})};for(const id of ["#mora-show-pictures","#mora-show-furigana","#mora-show-english"])$(id).onchange=saveMoraDisplay;
$("#kanji-close").onclick=()=>{loop.stop();$("#kanji-dialog").close()};$("#kanji-dialog").addEventListener("close",()=>{loop.stop();kanjiPlaying=null;kanjiOpen=null;saveWorkspace({modal:null})});$("#kanji-compose").onclick=composeForKanji;$("#kanji-say-go").onclick=sayForKanji;
$("#family-panel").addEventListener("toggle",()=>{
  if($("#family-panel").open)void renderKanjiFamilies(familyBrowse.sentences);
});
$("#family-search").oninput=()=>{void renderKanjiFamilies(familyBrowse.sentences)};
$("#family-theme").onchange=()=>{
  familyBrowse.theme=$("#family-theme").value;
  familyBrowse.openTheme=familyBrowse.theme==="all"?null:familyBrowse.theme;
  void renderKanjiFamilies(familyBrowse.sentences);
};
$("#family-dictionary-query").oninput=()=>{
  const family=kanjiOpen?.character;
  if(!family)return;
  void loadFamilyCurriculum().then(c=>renderKanjiFamilyDictionary(c.byKanji.get(family)));
};
$("#family-dictionary-level").onchange=()=>{
  familyDictionaryState.level=$("#family-dictionary-level").value;
  const character=kanjiOpen?.character;
  if(!character)return;
  void loadFamilyCurriculum().then(c=>renderKanjiFamilyDictionary(c.byKanji.get(character)));
};
$("#map-back").onclick=()=>showView("library");for(const tab of document.querySelectorAll("#kanji-group [role=tab]"))tab.onclick=()=>setKanjiGroup(tab.dataset.group);$("#kanji-group").addEventListener("keydown",event=>{if(event.key!=="ArrowLeft"&&event.key!=="ArrowRight")return;const next=settings.kanjiGroup==="meaning"?"jlpt":"meaning";setKanjiGroup(next);$(`#kanji-group [data-group=${next}]`).focus()});for(const button of document.querySelectorAll("#map-toggle [role=tab]"))button.onclick=()=>{settings.mapView=button.dataset.map;storePreference("jp-echo-settings",JSON.stringify(settings));saveWorkspace({mapView:settings.mapView});tool.open=null;tool.chip="all";renderMap()};$("#map-toggle").addEventListener("keydown",event=>{if(event.key!=="ArrowLeft"&&event.key!=="ArrowRight")return;const tabs=[...document.querySelectorAll("#map-toggle [role=tab]")].filter(b=>!b.hidden),at=tabs.findIndex(b=>b.getAttribute("aria-selected")==="true"),next=tabs[(at+(event.key==="ArrowRight"?1:tabs.length-1))%tabs.length];if(next){next.click();next.focus()}});let lookupTimer=0;$("#map-search").oninput=()=>{saveWorkspace();syncRoute({},true);clearTimeout(lookupTimer);lookupTimer=setTimeout(renderMap,150)};$("#map-search").onkeydown=event=>{if(event.key==="Escape"&&$("#map-search").value){$("#map-search").value="";renderMap()}};$("#map-search-clear").onclick=()=>{$("#map-search").value="";$("#map-search").focus();renderMap()};$("#grammar-prev").onclick=()=>grammarStep(-1);$("#grammar-next").onclick=()=>grammarStep(1);$("#grammar-close").onclick=()=>{loop.stop();$("#grammar-dialog").close()};$("#grammar-dialog").addEventListener("close",()=>{loop.stop();kanjiPlaying=null;grammarOpen=null;saveWorkspace({modal:null})});$("#grammar-say-go").onclick=sayForGrammar;$("#grammar-say").onkeydown=event=>{if((event.metaKey||event.ctrlKey)&&event.key==="Enter")sayForGrammar()};$("#grammar-compose").onclick=composeForGrammar;$("#kanji-prev").onclick=()=>learnStep(-1);$("#kanji-next").onclick=()=>learnStep(1);$("#kanji-dialog").addEventListener("keydown",event=>{if(!kanjiOpen?.learn||event.target.tagName==="TEXTAREA")return;if(event.key==="ArrowRight")learnStep(1);else if(event.key==="ArrowLeft")learnStep(-1)});$("#kanji-say").onkeydown=event=>{if((event.metaKey||event.ctrlKey)&&event.key==="Enter")sayForKanji()};$("#sentence-back").onclick=()=>{detail=null;const back=practiceEditor?"practice":"library";practiceEditor=false;showView(back)};$("#sentence-play").onclick=playDetail;// Editing lives in the collapsed "Change this sentence" row (no pencil button).
// Opening fills the editor; closing it cancels an in-flight rewrite.
$("#sentence-change").ontoggle=()=>{if($("#sentence-change").open){if(editorOpenId!==detail?.id)openEditor()}else{editorOpenId=null;editorGeneration++}};$("#sentence-cancel").onclick=()=>{closeEditor();if(practiceEditor){practiceEditor=false;detail=null;showView("practice")}};$("#sentence-editor").onsubmit=saveEdit;
$("#sentence-delete").onclick=()=>askDelete();$("#delete-cancel").onclick=()=>$("#delete-dialog").close();$("#delete-confirm").onclick=confirmDelete;$("#delete-dialog").onclick=event=>{if(event.target===$("#delete-dialog"))$("#delete-dialog").close()};
$("#side-start-review").onclick=startReview;
wide.addEventListener("change",()=>showView(document.body.dataset.view||"practice"));
// Learn mode in a sheet: ← and → step through the band, like the footer's
// Previous / Next. Typing stays typing.
addEventListener("keydown",event=>{
  if((event.key!=="ArrowLeft"&&event.key!=="ArrowRight")||event.metaKey||event.ctrlKey||event.altKey)return;
  if(event.target.closest?.("input,textarea,select,[contenteditable]"))return;
  const sheet=document.querySelector("dialog.tool-sheet[open]"),nav=sheet?.querySelector(".sheet-footer");if(!nav||nav.hidden)return;
  const step=nav.querySelector(event.key==="ArrowLeft"?".nav-prev":".nav-next");if(step&&!step.disabled){event.preventDefault();step.click()}});
// Desktop keys, as the sidebar legend promises. Typing must stay typing, so
// only Escape is honoured while the answer box has focus.
addEventListener("keydown",event=>{
  if(document.body.dataset.view!=="session"||event.metaKey||event.ctrlKey||event.altKey)return;
  const typing=/^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName);
  if(event.key==="Escape"){event.preventDefault();stopReviewListening();return showView("review")}
  if(typing||document.querySelector("dialog[open]"))return;
  if(event.key===" "){event.preventDefault();return reviewRevealed?playReviewAudio():revealReview()}
  if(!reviewRevealed)return;
  if(event.key==="1"){event.preventDefault();rateReview("again")}
  else if(event.key==="2"){event.preventDefault();rateReview("ok")}
});
function syncReviewLimitInputs(){for(const [suffix,key] of [["new","reviewNewLimit"],["existing","reviewExistingLimit"]])for(const prefix of ["settings-"])$("#"+prefix+"review-"+suffix+"-limit").value=sessionLimit(settings[key])}
function syncReviewOrderInput(){$("#settings-review-order").value=reviewOrder(settings.reviewOrder)}
function saveReviewOrder(input){settings.reviewOrder=reviewOrder(input.value);const saved=persistSettings();syncReviewOrderInput();flashSaved(saved?undefined:"Not saved — this browser blocked storage");renderReviewHome();renderSidePanel()}
$("#settings-review-order").onchange=()=>saveReviewOrder($("#settings-review-order"));
function saveReviewLimit(input,key){settings[key]=sessionLimit(input.value);const saved=persistSettings();syncReviewLimitInputs();if(document.body.dataset.view==="settings")flashSaved(saved?undefined:"Not saved — this browser blocked storage");renderReviewHome();renderSidePanel();refreshDueBadge()}
for(const [suffix,key] of [["new","reviewNewLimit"],["existing","reviewExistingLimit"]])for(const prefix of ["settings-"]){const input=$("#"+prefix+"review-"+suffix+"-limit");input.onchange=()=>saveReviewLimit(input,key)}
$("#review-tab-session").onclick=()=>showReviewTab("session");$("#review-tab-stats").onclick=()=>showReviewTab("stats");
$("#review-extra-study").onclick=startExtraStudy;$("#review-extra-more").onclick=startExtraStudy;$("#start-review").onclick=startReview;$("#review-practice").onclick=()=>showView("practice");$("#review-back").onclick=()=>{stopReviewListening();showView("review")};$("#review-done").onclick=()=>showView("practice");$("#review-home-link").onclick=()=>showView("review");$("#review-previous").onclick=previousReview;$("#review-check").onclick=revealReview;$("#review-skip").onclick=skipReview;$("#review-mic").onclick=toggleReviewListening;$("#review-answer").oninput=()=>{if(reviewRecognition){stopReviewListening();$("#review-listen-state").textContent="Transcript edited. Ready to check."}fitTextArea($("#review-answer"));updateCheckButton()};$("#review-front-audio").onclick=playReviewAudio;$("#review-audio").onclick=playReviewAudio;$("#review-again").onclick=()=>rateReview("again");$("#review-ok").onclick=()=>rateReview("ok");
// The section index jumps within the page. With <base href="/"> a bare
// "#settings-…" href resolves to "/#…" and would leave /settings, so the click
// scrolls instead; the URL stays the route.
for(const link of document.querySelectorAll(".settings-index a[href^='#']"))link.onclick=event=>{event.preventDefault();const target=document.getElementById(link.getAttribute("href").slice(1));if(!target)return;const reduce=matchMedia("(prefers-reduced-motion: reduce)").matches||document.documentElement.classList.contains("motion-off");target.scrollIntoView({behavior:reduce?"auto":"smooth",block:"start"});target.querySelector("h3")?.setAttribute("tabindex","-1");target.querySelector("h3")?.focus({preventScroll:true})};
$("#settings-button").onclick=()=>openSettings();$("#settings-nav").onclick=()=>openSettings();$("#settings-back").onclick=leaveSettings;$("#install-app").onclick=installApp;
for(const row of document.querySelectorAll(".settings-row[data-settings-page]"))row.onclick=()=>showSettingsPage(row.dataset.settingsPage);
$("#ai-save").onclick=saveAIService;$("#ai-check").onclick=checkAIService;$("#ai-remove").onclick=removeAIKey;$("#speech-save").onclick=saveSpeech;
$("#ai-show-key").onclick=()=>{const button=$("#ai-show-key"),show=button.getAttribute("aria-pressed")!=="true";button.setAttribute("aria-pressed",String(show));button.textContent=show?"Hide the key":"Show the key";for(const input of document.querySelectorAll("#settings-ai input[id$='-key']"))input.type=show?"text":"password"};$("#voice").onchange=resetSession;$("#discussion-voice-ai").onchange=()=>discussionLoop.stop();$("#discussion-voice-user").onchange=()=>discussionLoop.stop();$("#provider").onchange=showProviderConfig;$("#source-lang").onchange=()=>setPair($("#source-lang").value,targetLang());
$("#target-lang").onchange=()=>setPair(sourceLang(),$("#target-lang").value);
$("#setup-source").onchange=()=>setPair($("#setup-source").value,targetLang());
$("#setup-target").onchange=()=>{setPair(sourceLang(),$("#setup-target").value);renderSetupStarter()};
$("#swap-langs").onclick=()=>{setInputLang(enteringTarget()?sourceLang():targetLang());toast("Typing in "+languageName(inputLang))};for(const swap of document.querySelectorAll("[data-input-swap]"))swap.onclick=()=>{setInputLang(enteringTarget()?sourceLang():targetLang());toast("Typing in "+languageName(inputLang));const field=$("#"+swap.dataset.inputSwap);if(field)field.focus()};
$("#theme").onchange=()=>applyTheme($("#theme").value);$("#motion").onchange=()=>applyMotion($("#motion").value);window.addEventListener("beforeinstallprompt",event=>{event.preventDefault();installPrompt=event;updateInstallUI()});window.addEventListener("appinstalled",()=>{installPrompt=null;updateInstallUI()});
$("#history-search").oninput=()=>{$("#clear-history-search").hidden=!$("#history-search").value;saveWorkspace();syncRoute({},true);renderHistory()};$("#clear-history-search").onclick=()=>{$("#history-search").value="";$("#clear-history-search").hidden=true;$("#history-search").focus();renderHistory()};for(const id of ["#history-filter","#history-order","#history-direction"]){$(id).onchange=()=>{settings.historyFilter=$("#history-filter").value;settings.historyOrder=$("#history-order").value;settings.historyDirection=$("#history-direction").value;try{storePreference("jp-echo-settings",JSON.stringify(settings))}catch{}syncRoute({},true);renderHistory()}}
const legacyOrders={newest:["created","desc"],oldest:["created","asc"],echoes:["echoes","desc"],due:["due","asc"]},legacy=legacyOrders[settings.historyOrder];if(legacy){settings.historyOrder=legacy[0];settings.historyDirection=settings.historyDirection||legacy[1]}resetSettingsForm();applyTheme();applyMotion();$("#mora-show-pictures").checked=settings.moraPictures??settings.moraEmoji??true;$("#mora-show-furigana").checked=settings.moraFurigana??false;$("#mora-show-english").checked=settings.moraEnglish??true;syncLanguageSelects();applyLanguageUI();$("#show-english").checked=settings.showEnglish??false;$("#show-furigana").checked=settings.showFurigana??true;$("#show-polite").checked=settings.showPolite??false;$("#history-filter").value=settings.historyFilter||"all";$("#history-order").value=settings.historyOrder||"created";$("#history-direction").value=settings.historyDirection||"desc";speechSynthesis.onvoiceschanged=populateVoices;populateVoices();renderVoiceHelp();
// Android fills the voice list after the page has settled and does not always
// fire voiceschanged, so the select is rebuilt a few times before giving up.
for(const delay of [400,1200,3000])setTimeout(populateVoices,delay);
async function applyRoute(route=parseRoute(location.href)){
  applyingRoute=true;
  try{
    if(route.notFound){history.replaceState({echo:true},"","/");route=parseRoute("/")}
    if(!settings.onboarded&&!hasTranslator()&&route.view!=="setup"&&route.view!=="onboard")route={view:"onboard"};
    if(route.historyQuery!=null){$("#history-search").value=route.historyQuery;$("#clear-history-search").hidden=!route.historyQuery}
    if(route.historyFilter)$("#history-filter").value=route.historyFilter;if(route.historyOrder)$("#history-order").value=route.historyOrder;if(route.historyDirection)$("#history-direction").value=route.historyDirection;
    if(route.searchQuery!=null)$("#search-input").value=route.searchQuery;
    if(route.moraSection)moraSection=route.moraSection;
    if(route.mapQuery!=null)$("#map-search").value=route.mapQuery;if(route.mapView)settings.mapView=route.mapView;if(route.kanjiGroup)settings.kanjiGroup=route.kanjiGroup;
    if(route.sentenceId){const sentence=await getSentence(route.sentenceId);if(sentence){detail=ensureSchedule(sentence);showView("sentence",{route:false});renderDetail()}else showView("library",{route:false})}
    else if(route.view==="settings")openSettings(route.settingsPage,{route:false});
    else {showView(route.view||"practice",{route:false});if(route.view==="mora"&&location.hash)requestAnimationFrame(()=>showMoraCell(decodeURIComponent(location.hash.slice(1))));if((route.view||"practice")==="practice")setPracticeMode(route.extractMode?"extract":route.readingMode?"reading":route.discussionMode?"discussion":"sentence",{route:false})}
    if(route.modal){const sentences=await listSentences();if(route.modal.kind==="word"){const w=wordById(route.modal.id);if(w)await openWord(w,wordCoverage(sentences),{route:false})}else if(route.modal.kind==="kanji")await openKanji(route.modal.id,kanjiCoverage(sentences),{route:false});else if(route.modal.kind==="grammar"){const p=grammarPoint(route.modal.id);if(p)await openGrammar(p,grammarCoverage(sentences),{route:false})}}
  }finally{applyingRoute=false}
}
async function restoreRoute(){
  // One upgrade bridge only: old root URLs had no navigation information.
  if(location.pathname==="/"&&!location.search){const legacy=workspace();if(legacy.view&&legacy.view!=="practice"||legacy.discussionMode||legacy.modal||legacy.historyQuery||legacy.mapQuery){history.replaceState({echo:true},"",routeFor({...legacy,historyFilter:settings.historyFilter,historyOrder:settings.historyOrder,historyDirection:settings.historyDirection}));try{localStorage.removeItem(WORKSPACE_KEY)}catch{}}}
  await applyRoute();window.echoRouteReady=true;
}
window.addEventListener("popstate",()=>applyRoute());
applyLanguage();startupCleanup=migrateStore().then(()=>cleanupLegacyMiniHongo());startupCleanup.then(async()=>{await repairReversedCards();await restoreRoute();startGistSync();scheduleReadingBackfill()}).catch(error=>{window.echoReportError?.(error);setStatus('Minihongo cleanup could not finish: '+error.message,true);restoreRoute().catch(error=>window.echoReportError?.(error))});refreshDueBadge();setupRecognition();updateInstallUI();
// The in-app WaniKani sync is gone (the pull tool feeds the stories instead);
// what it left in a browser is cleared once, quietly.
try{localStorage.removeItem("jp-echo-wanikani-token");indexedDB.deleteDatabase("jp-echo-wanikani")}catch{}
if("serviceWorker"in navigator){writeReminderPrefs();syncReminderSchedule();remindOnOpen()}
// A new version installs in the background but waits while Echo is open, and a
// plain reload keeps the old one (the page never stops being controlled). So
// say when one is ready and let the person switch: the reload follows their
// tap, never the worker. Checking again on return keeps a home-screen app current.
async function offerUpdates(){const registration=await window.echoWorker;if(!registration||!navigator.serviceWorker?.controller)return;
  let updating=false;
  const offer=()=>{if(registration.waiting)$("#update-ready").hidden=false};
  $("#update-now").onclick=()=>{const waiting=registration.waiting;if(!waiting){$("#update-ready").hidden=true;return}updating=true;$("#update-now").disabled=true;waiting.postMessage("echo:activate-update")};
  navigator.serviceWorker.addEventListener("controllerchange",()=>{if(updating)location.reload()});
  // index.html starts the update check before this runs, so a new version may
  // already be installing: watch that one as well as any found later.
  const watch=worker=>worker?.addEventListener("statechange",()=>{if(worker.state==="installed")offer()});
  watch(registration.installing);registration.addEventListener?.("updatefound",()=>watch(registration.installing));
  document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible")registration.update().catch(()=>{})});
  offer()}
if("serviceWorker"in navigator)void offerUpdates();

$("#sentence-rewrite").onclick=rewriteDetailSentence;
$("#sentence-correct-readings").onclick=correctEditorReadings;
$("#sentence-edit-readings").onclick=()=>{$("#sentence-draft").focus();$("#sentence-reading-status").textContent="Change the kana inside 【 】, then Save. Your manual readings take priority."};
for(const id of ["#sentence-draft","#sentence-source-draft"])$(id).oninput=()=>fitTextArea($(id));
$("#sentence-instruction").onkeydown=e=>{if((e.metaKey||e.ctrlKey)&&e.key==="Enter"){e.preventDefault();rewriteDetailSentence()}};

$("#dictionary-close").onclick=()=>$("#dictionary-dialog").close();
$("#dictionary-dialog").addEventListener("close",()=>dictionaryLookupGeneration++);




$('#undo-mini-cleanup').onclick=undoMiniCleanup;

// A starter scene fills the box and never sends: the learner can change it first.
// It is the chosen chip (seal-tinted) until the box says something else.
for(const scene of document.querySelectorAll("#discussion-scenes [data-scene]"))scene.onclick=()=>{const input=$("#english-input");input.value=scene.dataset.scene;for(const other of document.querySelectorAll("#discussion-scenes [data-scene]"))other.setAttribute("aria-pressed",String(other===scene));input.dispatchEvent(new Event("input",{bubbles:true}));input.focus()};
$("#english-input").addEventListener("input",()=>{if(!discussionMode)return;for(const scene of document.querySelectorAll("#discussion-scenes [data-scene]"))if(scene.getAttribute("aria-pressed")==="true"&&scene.dataset.scene!==$("#english-input").value)scene.setAttribute("aria-pressed","false")});

$("#empty-import").onclick=()=>{importStatus=$("#empty-starter-status");$("#import-file").click()};
// Import has one way in (Settings → Import): a file chosen or dropped, or text
// pasted. classifyImport says what it is; each kind goes to the importer that
// already owns it, so nothing here duplicates a merge, a restore or Extract.
async function importAny({file=null,text=""}={}){const result=classifyImport({file,text}),status=importStatusNode();
  switch(result.kind){
    case "deck-file":return importHistory(file);
    case "deck-json":return importDeckData(result.data);
    case "deck-url":return importDeckURL(result.url,$("#import-go"));
    case "gist":return restoreFromGist(result.gist,{button:$("#import-go"),status});
    case "book":openTextExtraction();return loadExtractionBook(file);
    case "text-file":return openExtractionText(await file.text());
    case "passage":return openExtractionText(result.text);
    case "empty":status.textContent=t("Choose a file, or paste a link, a deck or Japanese text.");$("#import-text").focus();return;
    default:status.textContent=result.reason}}
$("#import-go").onclick=()=>importAny({text:$("#import-text").value});
$("#import-text").oninput=()=>{const result=classifyImport({text:$("#import-text").value});$("#import-intent").textContent=result.kind==="empty"?"":importIntent(result)};
$("#import-text").onkeydown=event=>{if(event.key==="Enter"&&(event.metaKey||event.ctrlKey)){event.preventDefault();$("#import-go").click()}};
// Dropping a file anywhere on the box works like choosing it.
{const box=$("#import-any");box.addEventListener("dragover",event=>{event.preventDefault();box.classList.add("dragging")});box.addEventListener("dragleave",()=>box.classList.remove("dragging"));
  box.addEventListener("drop",event=>{event.preventDefault();box.classList.remove("dragging");const file=event.dataTransfer?.files?.[0];if(file)void importAny({file})})}
$("#import-gist").onclick=()=>restoreFromGist(settings.gistUrl,{button:$("#import-gist"),status:$("#import-status")});
$("#gist-now").onclick=gistBackupNow;$("#gist-restore").onclick=gistRestore;
// Leaving the app is the last chance to save pending changes; opening it catches up.
document.addEventListener("visibilitychange",()=>{if(!document.hidden){refreshDueBadge();if(document.body.dataset.view==="review")renderReviewHome()}});
$("#import-minihongo").onclick=()=>seedStarter($("#import-minihongo"));
$("#empty-starter").onclick=()=>seedStarter($("#empty-starter"),$("#empty-starter-status"));
$("#empty-practice").onclick=()=>{showView("practice");setPracticeMode("sentence");$("#english-input").focus()};

// Invite someone (Settings → On this device only). A link to Echo, optionally
// with "install" and with the sender's AI key, encrypted in the link's
// #fragment (key-share.js, the same scheme as Minihongo's). The unlock code is
// shown here only, to pass on separately. One code per opening of the sheet.
// Keys that can be shared: the AI key of every provider that has one (not a
// local model), and the Groq speech key. One link carries whichever exist.
const SHAREABLE_PROVIDERS=["google","deepseek","openai","anthropic"];
let invite={sealed:null};
const shareableKey=()=>{const provider=settings.provider||"deepseek",key=SHAREABLE_PROVIDERS.includes(provider)&&providerKey(provider),groq=settings.speechKeys?.groq;
  if(!key&&!groq)return null;const model=key&&settings.providerModels?.[provider];
  return {...(key?{provider,key}:{}),...(model?{model}:{}),...(groq?{speech:{groq}}:{})}};
// "Your Gemini key and your Groq speech key"
const sharedKeysLabel=payload=>[payload.key&&t("Your {name} key",{name:PROVIDER_NAMES[payload.provider]||payload.provider}),payload.speech?.groq&&t("your Groq speech key")].filter(Boolean).join(t(" and "));
function inviteUrl(){const url=new URL("/",location.origin);if($("#invite-install").checked)url.searchParams.set("install","1");if($("#invite-key").checked&&invite.sealed)url.hash="key="+invite.sealed.token;return url.href}
async function refreshInvite(){$("#invite-copy").textContent=t("Copy link");const wants=$("#invite-key").checked,days=Number($("#invite-key-days").value||0);$("#invite-key-options").hidden=!wants;
  if(wants&&(!invite.sealed||invite.sealed.days!==days)){const payload=shareableKey();if(!payload){$("#invite-key").checked=false;$("#invite-key-options").hidden=true}
    else{$("#invite-key-code").textContent="…";$("#invite-url").value="";const {token,code}=await sealKey(payload,days);invite.sealed={token,code,days}}}
  if(invite.sealed){$("#invite-key-code").textContent=invite.sealed.code;$("#invite-copy-code").textContent=t("Copy code")}
  $("#invite-url").value=inviteUrl()}
async function openInvite(){const key=shareableKey();$("#invite-key-section").hidden=!key||!keyShareSupported();
  $("#invite-key-which").textContent=key?sharedKeysLabel(key).replace(/^./,c=>c.toUpperCase()):"";
  // The OS share sheet is a phone feature; desktop browsers support it unevenly.
  $("#invite-share").hidden=!(navigator.share&&matchMedia("(pointer: coarse)").matches);
  $("#invite-dialog").showModal();await refreshInvite();$("#invite-url").select()}
async function copyText(text,button,done){try{await navigator.clipboard.writeText(text)}catch{$("#invite-url").select();document.execCommand?.("copy")}button.textContent=done}
$("#settings-row-invite").onclick=openInvite;
for(const id of ["#invite-install","#invite-key","#invite-key-days"])$(id).addEventListener("change",refreshInvite);
$("#invite-url").addEventListener("focus",()=>$("#invite-url").select());
$("#invite-copy").onclick=()=>copyText($("#invite-url").value,$("#invite-copy"),t("Link copied"));
$("#invite-copy-code").onclick=()=>{if(invite.sealed)copyText(invite.sealed.code,$("#invite-copy-code"),t("Code copied"))};
// The link only: the unlock code must travel separately.
$("#invite-share").onclick=async()=>{try{await navigator.share({title:"Echo",url:$("#invite-url").value});$("#invite-dialog").close()}catch(error){if(error?.name!=="AbortError")$("#invite-copy").click()}};
$("#invite-done").onclick=()=>$("#invite-dialog").close();
$("#invite-dialog").addEventListener("click",event=>{if(event.target===$("#invite-dialog"))$("#invite-dialog").close()});
// Forget the sealed key: reopening the sheet makes a fresh code.
$("#invite-dialog").addEventListener("close",()=>{invite.sealed=null;$("#invite-key").checked=false;$("#invite-key-options").hidden=true});

// Link another device (Settings → Backup): the gist sync's token and address,
// and optionally this device's AI keys, sealed like an invite (key-share.js)
// into "#link=…". The unlock code is shown here only. It opens for 24 hours.
let linkSeal=null;
function linkPayload(){const keys=$("#link-keys").checked?shareableKey():null;return {...(keys||{}),sync:{token:settings.gistToken,gist:settings.gistUrl}}}
async function refreshLink(){$("#link-copy").textContent=t("Copy link");$("#link-code").textContent="…";$("#link-url").value="";$("#link-qr").innerHTML="";
  linkSeal=await sealKey(linkPayload(),1);const url=new URL("/",location.origin);url.searchParams.set("install","1");url.hash="link="+linkSeal.token;
  $("#link-code").textContent=linkSeal.code;$("#link-copy-code").textContent=t("Copy code");$("#link-url").value=url.href;
  // The QR carries the link only; the code stays on this screen, typed there by hand.
  $("#link-qr").innerHTML=qrSvg(url.href,{ecc:"L",dark:"currentColor",light:null,label:t("Device link as a QR code")})}
async function openLinkDialog(){if(!(settings.gistToken&&parseGistId(settings.gistUrl)))return;const keys=shareableKey();
  $("#link-keys-row").hidden=!keys;$("#link-keys").checked=!!keys;$("#link-keys-which").textContent=keys?sharedKeysLabel(keys).replace(/^./,c=>c.toUpperCase()):"";
  $("#link-share").hidden=!(navigator.share&&matchMedia("(pointer: coarse)").matches);
  $("#link-dialog").showModal();await refreshLink();$("#link-url").select()}
$("#link-device").onclick=openLinkDialog;
$("#link-keys").addEventListener("change",refreshLink);
$("#link-url").addEventListener("focus",()=>$("#link-url").select());
$("#link-copy").onclick=()=>copyText($("#link-url").value,$("#link-copy"),t("Link copied"));
$("#link-copy-code").onclick=()=>{if(linkSeal)copyText(linkSeal.code,$("#link-copy-code"),t("Code copied"))};
$("#link-share").onclick=async()=>{try{await navigator.share({title:"Echo",url:$("#link-url").value})}catch(error){if(error?.name!=="AbortError")$("#link-copy").click()}};
$("#link-done").onclick=()=>$("#link-dialog").close();
$("#link-dialog").addEventListener("click",event=>{if(event.target===$("#link-dialog"))$("#link-dialog").close()});
$("#link-dialog").addEventListener("close",()=>{linkSeal=null;$("#link-url").value="";$("#link-code").textContent="…";$("#link-qr").innerHTML=""});
// Arriving from an invite: ?install=1 offers to install once (then the
// parameter is dropped), #key=… asks for the unlock code. The key is
// decrypted here and saved like a key typed in Settings, as an explicit save;
// the encrypted token is then removed from the address so it does not linger
// in history, bookmarks or a re-shared URL.
const arrivalLink=readToken(location.hash,"link"),arrivalToken=readToken(location.hash)||arrivalLink;
function sharedKeyLine(){const shared=settings.sharedKey;if(!shared||shared.provider!==(settings.provider||"deepseek")||!providerKey(shared.provider))return "";
  return shared.exp?t("shared with you, until {date}",{date:formatDate(shared.exp)}):t("shared with you")}
// A shared key with an expiry is removed once it has passed.
function expireSharedKey(now=Date.now()){const shared=settings.sharedKey;if(!shared?.exp||now<=shared.exp)return false;
  if(shared.provider&&settings.providerKeys?.[shared.provider])settings.providerKeys={...settings.providerKeys,[shared.provider]:""};
  if(shared.speech&&settings.speechKeys?.groq)settings.speechKeys={...settings.speechKeys,groq:""};delete settings.sharedKey;storePreference("jp-echo-settings",JSON.stringify(settings));resetSettingsForm();
  toast(t("The AI key someone shared with you has expired and was removed."),6000);return true}
if(offeredDeck){showView("settings");showSettingsPage("import");$("#import-text").value=offeredDeck;$("#import-text").dispatchEvent(new Event("input"))}
{const params=new URLSearchParams(location.search),install=params.has("install")&&!isInstalled();
  if(params.has("install")){params.delete("install");const rest=params.toString();history.replaceState(history.state,"",location.pathname+(rest?"?"+rest:"")+location.hash)}
  // One filled button at a time: while the code is being typed, Unlock is
  // the action and Install waits, outlined (ArrivalKey / ArrivalKeyUnlocked).
  if(arrivalLink){$("#arrival-key-title").textContent=t("Link this device to your Echo");$("#arrival-key-intro").textContent=t("Type the unlock code shown on your other device. Sync starts here, and your library, N2 progress and reports come in. Everything is decrypted on this device and saved only in this browser.")}
  if(arrivalToken||install){$("#arrival-key").hidden=!arrivalToken;$("#arrival-install").hidden=!install;$("#arrival-install-yes").className=arrivalToken?"outline":"primary";
    $("#arrival-dialog").setAttribute("aria-labelledby",arrivalToken?"arrival-key-title":"arrival-install-title");
    setTimeout(()=>{$("#arrival-dialog").showModal();if(arrivalToken)$("#arrival-key-code").focus()},install&&!arrivalToken?1200:0)}}
const ARRIVAL_MESSAGES={unsupported:"This browser cannot unlock shared keys. Open the link in an up-to-date browser.","wrong-code":"That code doesn't open this key. Check it with the person who sent the link; it is 12 letters and numbers.",expired:"This shared key has expired. Ask for a new invite link.",malformed:"This link is incomplete or damaged. Ask for a new invite link."};
$("#arrival-key-form").addEventListener("submit",async event=>{event.preventDefault();const status=$("#arrival-key-status"),button=$("#arrival-key-unlock");
  if(!keyShareSupported()){status.textContent=t(ARRIVAL_MESSAGES.unsupported);return}
  button.disabled=true;status.classList.remove("error");status.textContent=t("Unlocking…");
  try{const shared=await openKey(arrivalToken,$("#arrival-key-code").value);
    const ai=!!shared.key,groq=shared.speech?.groq,sync=shared.sync?.token&&parseGistId(shared.sync?.gist)?shared.sync:null;
    if(arrivalLink&&!sync)throw Object.assign(new Error("malformed"),{code:"malformed"});
    if(ai&&!SHAREABLE_PROVIDERS.includes(shared.provider))throw Object.assign(new Error("malformed"),{code:"malformed"});
    if(ai){settings.provider=shared.provider;settings.providerKeys={...(settings.providerKeys||{}),[shared.provider]:String(shared.key)};
      if(shared.model)settings.providerModels={...(settings.providerModels||{}),[shared.provider]:String(shared.model)}}
    if(groq)settings.speechKeys={...(settings.speechKeys||{}),groq:String(groq)};
    // A device link carries your own keys: they are not someone else's shared
    // keys and do not expire with the link.
    if(sync){settings.gistAuto=true;settings.gistToken=String(sync.token);settings.gistUrl=String(sync.gist)}
    else settings.sharedKey={...(ai?{provider:shared.provider}:{}),...(groq?{speech:true}:{}),...(shared.exp?{exp:shared.exp}:{})};
    storePreference("jp-echo-settings",JSON.stringify(settings));resetSettingsForm();renderSettingsRows();setupRecognition?.();
    // First visit: the setup screen asks for a key; fill it in, so it is not asked for twice.
    if(ai&&!settings.onboarded){$("#setup-provider").value=shared.provider;showSetupFields();$("#setup-key").value=String(shared.key)}
    history.replaceState(history.state,"",location.pathname+location.search);
    $("#arrival-key-form").hidden=true;status.textContent="";$("#arrival-key-done").hidden=false;$("#arrival-install-yes").className="primary";
    if(sync){$("#arrival-key-done").textContent=t("Linked. Your library and N2 progress are coming in now.");startGistSync().syncNow().then(()=>{$("#arrival-key-done").textContent=t("Linked and synced. This device now stays in step with your others.");refreshDueBadge();renderHistory()}).catch(error=>{$("#arrival-key-done").textContent=t("Linked, but the first sync failed: {error}. Echo tries again when it next opens.",{error:error.message||error})})}}
  catch(error){status.classList.add("error");status.textContent=t(ARRIVAL_MESSAGES[error?.code]||ARRIVAL_MESSAGES.malformed);button.disabled=false;if(error?.code==="wrong-code")$("#arrival-key-code").select()}});
$("#arrival-install-yes").onclick=async()=>{await installApp();$("#arrival-install-status").textContent=$("#install-status").textContent;if(isInstalled())$("#arrival-dialog").close()};
$("#arrival-install-no").onclick=()=>{$("#arrival-install").hidden=true;if($("#arrival-key").hidden)$("#arrival-dialog").close()};
$("#arrival-close").onclick=()=>$("#arrival-dialog").close();
expireSharedKey();

window.echoAppReady=true;

let readingBackfillRunning=false,readingBackfillTimer=null,readingBackfillRequested=false;
function scheduleReadingBackfill(){if(readingBackfillRunning){readingBackfillRequested=true;return}if(readingBackfillTimer)return;readingBackfillTimer=setTimeout(()=>{readingBackfillTimer=null;runReadingBackfill()},500)}
async function runReadingBackfill(force=false){
 if(readingBackfillRunning)return;
 const status=$("#reading-backfill-status");
 readingBackfillRunning=true;$("#reading-backfill").disabled=true;
 try{await backfillReadings({force,list:listSentences,read:getSentence,correct:hasTranslator()?(s=>correctSentenceReadings(s,settings)):undefined,
  write:async(id,expected,next)=>{const saved=await applyReadingCorrection(id,expected,next);if(!saved){readingBackfillRequested=true;return}markBackupDirty();
   if(current?.id===id){Object.assign(current,saved);if(!$("#main-view").hidden)renderSentence()}if(detail?.id===id){Object.assign(detail,saved);if(!$("#sentence-change").open){renderDetailLearningText()}}
   reviewQueue=reviewQueue.map(s=>s.id===id?saved:s);
   if(!$("#review-view").hidden&&reviewQueue[reviewIndex]?.id===id&&reviewRevealed){const target=reviewJapanese(saved);$("#review-japanese").innerHTML=reviewMode(saved)==="writing"?markTarget($("#review-answer").value,target).map(p=>p.changed?"<mark>"+p.html+"</mark>":p.html).join(""):rubyHtml(target);enableReviewVocabulary(saved,target)}
  },onProgress:(done,total)=>status.textContent=`On opening, every Japanese sentence gets a dictionary pass and a contextual reading check with your AI. ${done} of ${total} done. Originals are kept in your backup.`});
 }catch(error){status.textContent="Furigana correction paused: "+error.message+". Reopen Echo or tap Resume to continue."}
 finally{readingBackfillRunning=false;$("#reading-backfill").disabled=false;if(readingBackfillRequested){readingBackfillRequested=false;scheduleReadingBackfill()}}
}
$("#reading-backfill").onclick=()=>runReadingBackfill(true);

$("#custom-reference-lookup").onclick=()=>saveOnlineReference($("#custom-reference-kind").value,$("#custom-reference-term").value,$("#custom-reference-status"),$("#custom-reference-lookup"));
$("#custom-reference-filter").oninput=renderCustomReferences;
$("#sentence-find-references").onclick=findSentenceReferences;

for(const selector of ['#custom-reference-term','#custom-reference-context','#custom-reference-kind'])$(selector).addEventListener('input',()=>{++referenceLookupGeneration;$("#custom-reference-preview").replaceChildren();$("#custom-reference-status").textContent=''});

let extractionBook=null;
let extractionRows=[],extractionInventory=null,extractionGeneration=0,extractionBusy=false;
function openTextExtraction(){if(document.body.dataset.view!=="practice")showView("practice");setPracticeMode("extract")}
let extractionSplitQueue=[],extractionBulkRunning=false,extractionStopRequested=false;
function renderExtractionPreview(selection=null){
 const host=$('#extract-preview');host.replaceChildren();if(!extractionInventory)return;
 const rows=classifyExtraction(extractionRows,extractionInventory,{wordSpans,wordById},$('#extract-filter').value);$('#extract-selection').hidden=$('#extract-foot').hidden=!rows.length;
 extractionSplitQueue=extractionAdaptationQueue(rows,extractionRows);
 const eligible=new Set(extractionSplitQueue.map(row=>row.index)),adapted=new Set(extractionRows.map(row=>row.adaptedFrom));
 const bulk=$('#extract-split-all');bulk.hidden=!eligible.size;bulk.textContent=`Split all with AI (${eligible.size})`;
 for(const row of rows){const card=el('article','extraction-card'),label=el('label','extraction-choice'),check=document.createElement('input');check.type='checkbox';check.dataset.index=row.index;check.checked=selection instanceof Map&&selection.has(row.index)?selection.get(row.index):!row.originalKept&&!adapted.has(row.index)&&row.fresh.length<=2;label.append(check,document.createTextNode(row.adaptedFrom!=null?'AI example · 1 focus word':`${row.fresh.length} ${$('#extract-filter').value==='new'?'new':'not learned'} ${row.fresh.length===1?'word':'words'}`));card.append(label);
  const sentence=el('p','extraction-japanese');sentence.lang='ja';const ranges=[];for(const word of row.fresh){let from=0,index;while((index=row.text.indexOf(word.quote,from))!==-1){ranges.push({start:index,end:index+word.quote.length});from=index+word.quote.length}}
  for(let i=0;i<row.text.length;){const range=ranges.find(range=>range.start<=i&&i<range.end);if(range){const mark=el('mark',null,row.text.slice(i,range.end));sentence.append(mark);i=range.end}else{sentence.append(document.createTextNode(row.text[i]));i++}}card.append(sentence,el('p',null,row.source));
  if(row.originalKept)card.append(el('p','hint','Original Japanese kept. Check the AI translation before importing.'));
  const words=el('ul');for(const word of row.fresh)words.append(el('li',null,`${word.lemma} — ${word.meaning}`));card.append(words);
  if(row.repeated.length)card.append(el('p','hint',row.repeated.map(word=>`${word.lemma}: in ${word.count} proposed sentences`).join(' · ')));
  if(eligible.has(row.index)){
   const adapt=el('button','outline',row.fresh.length===1?'Make a shorter example with AI':`Make ${row.fresh.length} short examples with AI`);
   adapt.type='button';adapt.dataset.ui='button';adapt.dataset.extractAdapt='';adapt.onclick=()=>adaptExtractionSelection([row],adapt);card.append(adapt);
  }
  const context=el('details'),summary=el('summary',null,row.adaptedFrom!=null?'Original sentence':'Surrounding context');context.append(summary,el('p','custom-reference-text',row.context));card.append(context);host.append(card);
 }$('#extract-found').textContent=rows.length===1?'1 sentence found':`${rows.length} sentences found`;$('#extract-status').textContent=rows.length?'Sentences with one or two new words are picked first.':'No sentences match this filter. Try “Met but not learned” or paste another passage.';
 updateExtractionSelection();
}
function setExtractionBusy(busy){extractionBusy=busy;for(const id of ['#extract-analyze','#extract-passage','#extract-filter','#extract-all','#extract-none','#extract-epub','#extract-split-all'])$(id).disabled=busy;$('#extract-preview').querySelectorAll('input, [data-extract-adapt]').forEach(control=>control.disabled=busy);updateExtractionSelection()}
function updateExtractionSelection(){const count=$('#extract-preview').querySelectorAll('input:checked').length;$('#extract-import').disabled=!count||extractionBusy;$('#extract-import').textContent=`Import ${count} selected`}
async function extractTextPassage(){if(extractionBusy)return;const generation=++extractionGeneration;setExtractionBusy(true);extractionRows=[];extractionInventory=null;$('#extract-preview').replaceChildren();$('#extract-selection').hidden=$('#extract-foot').hidden=true;$('#extract-status').classList.remove('error');
 try{if(targetLang()!=='ja')throw Error('Text extraction is available when learning Japanese.');if(!hasTranslator())throw Error('Add an AI service in Settings to analyze this passage.');const existing=await listSentences(),rows=extractionBook?passageCandidates(extractionBook.chapters.map(chapter=>chapter.text).join('\n'),existing,{book:true}):passageCandidates($('#extract-passage').value,existing);if(rows.length>20000)throw Error('This book has more than 20,000 sentences. Import a smaller volume.');if(!rows.length)throw Error('These sentences are already in your library.');let skipped=0;const results=await analyzePassage(rows,{onSkipped:()=>skipped++,ask:(text,prompt)=>askModel(text,prompt,settings),onProgress:(done,total)=>{if(generation!==extractionGeneration)return;$('#extract-status').textContent=`Analyzing sentences ${done} / ${total}…`}});if(generation!==extractionGeneration)return;extractionRows=results;extractionInventory=vocabularyInventory(await listSentences(),{sentenceWords,wordById});renderExtractionPreview();if(skipped){const status=$('#extract-status');status.textContent+=` ${skipped} ${skipped===1?'sentence was':'sentences were'} skipped because the AI returned invalid JSON. You can retry after importing.`;}
 }catch(error){if(generation===extractionGeneration){$('#extract-status').textContent=error.message;$('#extract-status').classList.add('error')}}finally{setExtractionBusy(false)}}
async function adaptExtractionSelection(rows,button,{bulk=false}={}){
 if(extractionBusy||!rows.length)return;
 const generation=extractionGeneration,caption=button.textContent;
 const selection=new Map([...$('#extract-preview').querySelectorAll('input')].map(input=>[Number(input.dataset.index),input.checked]));
 const status=$('#extract-status');status.classList.remove('error');status.textContent='Writing short examples…';
 extractionBulkRunning=bulk;extractionStopRequested=false;setExtractionBusy(true);
 button.textContent=bulk?'Stop splitting':'Writing examples…';if(bulk)button.disabled=false;
 try{
  const existing=await listSentences(),targets=existing.flatMap(item=>[item.target,item.casualTarget,item.politeTarget].filter(Boolean));
  const {drafts,completed,failures,stopped}=await adaptExtractionRows(rows,{ask:(text,prompt)=>askModel(text,prompt,settings),wordSpans,wordById,
   existing:[...targets,...extractionRows.map(item=>item.text)],nextIndex:extractionRows.reduce((max,row)=>Math.max(max,row.index+1),0),
   shouldStop:()=>extractionStopRequested||generation!==extractionGeneration,
   onProgress:(done,total)=>{if(bulk)status.textContent=`Splitting sentence ${done+1} of ${total}…`;}});
  if(generation!==extractionGeneration)return;
  extractionRows.push(...drafts);
  for(const index of completed)selection.set(index,false);
  for(const draft of drafts)selection.set(draft.index,true);
  renderExtractionPreview(selection);
  status.textContent=[
   stopped?'Stopped.':'',
   drafts.length?`${drafts.length} AI examples ready. Review your selection before importing.`:'',
   failures.length?(bulk?`${failures.length} originals could not be split. You can retry them or import as-is.`:failures[0].message):''
  ].filter(Boolean).join(' ');
  status.classList.toggle('error',!!failures.length&&!drafts.length);
  if(!bulk&&drafts.length)$('#extract-preview').querySelector(`input[data-index="${drafts[0].index}"]`)?.focus();
 }catch(error){if(generation===extractionGeneration){status.textContent=error.message;status.classList.add('error')}}
 finally{
  extractionBulkRunning=false;extractionStopRequested=false;
  if(bulk)button.textContent=`Split all with AI (${extractionSplitQueue.length})`;else button.textContent=caption;
  setExtractionBusy(false);
 }
}
async function importExtractedSentences(){if(extractionBusy)return;const indices=new Set([...$('#extract-preview').querySelectorAll('input:checked')].map(input=>Number(input.dataset.index)));if(!indices.size)return;setExtractionBusy(true);$('#extract-status').textContent='Importing selected sentences…';
 try{const existing=await listSentences(),seen=new Set(existing.filter(s=>(s.targetLang||'ja')==='ja').flatMap(s=>[s.target,s.casualTarget,s.politeTarget].filter(Boolean).map(extractionIdentity)));const selected=extractionRows.filter(row=>indices.has(row.index)&&!seen.has(extractionIdentity(row.text)));const sentences=selected.map(row=>({...createSentence(row.source,{casual:row.target,polite:row.target},new Date(),undefined,{sourceLang:'en',targetLang:'ja'}),extractedVocabulary:row.words,importOrigin:row.adaptedFrom!=null?'ai-extraction-example':extractionBook?'epub':'pasted-text',...(extractionBook?{bookTitle:extractionBook.title}:{})}));
 const words=[];let nextWordId=Math.min(-100000,...(importedCatalogues.words||[]).map(word=>word.id))-1;for(const row of selected)for(const vocab of row.words)if(vocab.reading&&!REFERENCE_WORDS.some(word=>word.w===vocab.lemma)&&!words.some(word=>word.w===vocab.lemma))words.push({id:nextWordId--,w:vocab.lemma,r:vocab.reading,en:[vocab.meaning],pos:[],jlpt:'+',origin:'ai-extraction',...(extractionBook?{bookTitle:extractionBook.title}:{})});
 if(sentences.length)await importBackupData({schemaVersion:SCHEMA_VERSION,sentences,catalogues:{words}});
 extractionRows=extractionRows.filter(row=>!indices.has(row.index));extractionInventory=vocabularyInventory(await listSentences(),{sentenceWords,wordById});renderExtractionPreview();$('#extract-status').textContent=`Import complete. ${sentences.length} sentences added${selected.length<indices.size?'; duplicates skipped':''}. Your review session limits still apply.`;
 }catch(error){$('#extract-status').textContent=`Import failed: ${error.message}`;$('#extract-status').classList.add('error')}finally{setExtractionBusy(false)}}
$("#extract-back").onclick=showStart;$("#discussion-back").onclick=showStart;$("#reading-back").onclick=showStart;
$('#extract-analyze').onclick=extractTextPassage;
$('#extract-filter').onchange=renderExtractionPreview;
$('#extract-preview').onchange=updateExtractionSelection;
$('#extract-all').onclick=()=>{$('#extract-preview').querySelectorAll('input').forEach(input=>input.checked=true);updateExtractionSelection()};
$('#extract-split-all').onclick=()=>{
 if(extractionBulkRunning){extractionStopRequested=true;$('#extract-split-all').disabled=true;$('#extract-status').textContent='Stopping after the current sentence…';return}
 adaptExtractionSelection(extractionSplitQueue,$('#extract-split-all'),{bulk:true});
};
$('#extract-none').onclick=()=>{$('#extract-preview').querySelectorAll('input').forEach(input=>input.checked=false);updateExtractionSelection()};
$('#extract-import').onclick=importExtractedSentences;
$('#extract-passage').oninput=()=>{extractionBook=null;$('#extract-book-status').textContent='';++extractionGeneration;extractionRows=[];extractionInventory=null;$('#extract-preview').replaceChildren();$('#extract-selection').hidden=$('#extract-foot').hidden=true;$('#extract-status').textContent=''};

// Load a book into Extract from text: from its own file button, or handed over
// by the Import page's one box.
async function loadExtractionBook(file){if(!file||extractionBusy)return;setExtractionBusy(true);$('#extract-book-status').textContent='Reading EPUB chapters…';
 try{const book=await readEpub(await file.arrayBuffer());extractionBook=book;extractionRows=[];extractionInventory=null;$('#extract-preview').replaceChildren();$('#extract-selection').hidden=$('#extract-foot').hidden=true;$('#extract-passage').value='';$('#extract-book-status').textContent=`${book.title} · ${book.chapters.length} chapters loaded. Find sentences analyzes the full book using your AI service in batches. Large books can take time and use many requests.`;$('#extract-status').textContent='Book loaded. Choose a vocabulary filter, then Find sentences.'}
 catch(error){extractionBook=null;$('#extract-book-status').textContent=error.message}finally{setExtractionBusy(false)}}
// Extract's own file button and its passage box take what the Import page's
// one box takes, through the same router: a book or text lands here, a deck
// or backup merges.
$('#extract-epub').onchange=async event=>{const file=event.target.files[0];event.target.value='';if(file)await importAny({file})};
{const box=$('#extract-passage');box.addEventListener('dragover',event=>{if(event.dataTransfer?.types?.includes('Files')){event.preventDefault();box.classList.add('dragging')}});box.addEventListener('dragleave',()=>box.classList.remove('dragging'));
  box.addEventListener('drop',event=>{const file=event.dataTransfer?.files?.[0];box.classList.remove('dragging');if(!file)return;event.preventDefault();void importAny({file})})}
// Pasted Japanese or a text file lands in Extract's passage box, ready for Find sentences.
function openExtractionText(text){openTextExtraction();const passage=$('#extract-passage');passage.value=String(text).slice(0,Number(passage.maxLength)>0?Number(passage.maxLength):30000);passage.dispatchEvent(new Event('input'));$('#extract-status').textContent='Text loaded. Choose a vocabulary filter, then Find sentences.';$('#extract-analyze').focus()}

// Practice keeps one ⋯ button; edit, flag, open and delete live in its sheet
// (PracticeMenu.dc.html). The loop keeps playing while the sheet is open.
$("#practice-more").onclick=()=>{if(!current)return;$("#practice-menu-quote").textContent=stripFurigana(preferredTarget(current));renderFlagButton($("#practice-flag"),current);$("#practice-menu").showModal()};
const fromPracticeMenu=action=>()=>{$("#practice-menu").close();action()};
$("#practice-menu").addEventListener("click",event=>{if(event.target===$("#practice-menu"))$("#practice-menu").close()});
$("#practice-edit").onclick=fromPracticeMenu(editPracticeSentence);
$("#practice-flag").onclick=()=>toggleSentenceFlag(current,$("#practice-flag"));
$("#practice-open").onclick=fromPracticeMenu(()=>{if(current)openDetail(current.id)});
$("#practice-delete").onclick=fromPracticeMenu(()=>askDelete(current,deletePracticeSentence));
$("#review-flag").onclick=()=>toggleSentenceFlag(reviewQueue[reviewIndex],$("#review-flag"));
$("#sentence-flag").onclick=()=>toggleSentenceFlag(detail,$("#sentence-flag"));
