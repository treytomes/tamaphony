#!/usr/bin/env node
// Expressive pet emotions regression tests for Issue #55.
//
// Run from the repository root:
//   node files/tamaphony/test_pet_emotions.js

"use strict";
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { createGame, makeStorage, RULES, MANIFEST, SAVE_KEY } = require("./game_harness.js");
const Sim = require("./simulation.js");
const RI = require("./replay_interface.js");

const FACTS = RULES.facts;
const EMOTES = FACTS.petEmotions;
const PREFS = FACTS.petPreferences;
const ROOT = path.join(__dirname, "..", "..");
const HTML_PATH = path.join(__dirname, "lcd-demo.html");
const HTML = fs.readFileSync(HTML_PATH, "utf8");
const SIM_SOURCE = fs.readFileSync(path.join(__dirname, "simulation.js"), "utf8");
const SW_PATH = path.join(__dirname, "sw.js");
const RULES_MD = path.join(__dirname, "RULES.md");
const README_MD = path.join(ROOT, "README.md");
const BACKLOG_MD = path.join(__dirname, "BACKLOG.md");
const WORKFLOW = path.join(ROOT, ".github", "workflows", "web.yml");
const DAY = 1700000000000;

function assertTrue(value, label) {
  if (!value) throw new Error(label);
}

function assertEqual(actual, expected, label) {
  if (actual !== expected) {
    throw new Error(label + ": expected " + JSON.stringify(expected) + ", got " + JSON.stringify(actual));
  }
}

function prefs(love) {
  return { v: PREFS.version, love: Object.assign({}, love) };
}

const FEED_FAV = prefs({ feed: 2, play: 0, ball: 0, paint: 0, toy: 0 });
const PLAY_FAV = prefs({ feed: 2, play: 3, ball: 0, paint: 0, toy: 0 });
const BALL_FAV = prefs({ feed: 2, play: 0, ball: 3, paint: 0, toy: 0 });
const TOY_FAV = prefs({ feed: 2, play: 0, ball: 0, paint: 0, toy: 3 });
const MOSS_PLAY_FAV = prefs({ feed: 0, play: 2, ball: 0, paint: 0, toy: 0 });

function baseSave(overrides) {
  return Object.assign({
    v: FACTS.save.version,
    egg: "egg-dawn",
    petId: "pet-test",
    name: "Dawn",
    stage: "baby",
    timer: FACTS.stages.baby.playSeconds,
    path: [],
    care: FACTS.gauges.care.playStart,
    joy: FACTS.gauges.joy.playStart,
    careSum: 0,
    careTime: 0,
    zeroTime: 0,
    dirty: false,
    feedCount: 0,
    messAwakeTime: 0,
    callReason: "",
    callTime: 0,
    callCooldown: 0,
    fullness: 0,
    stuffyTimer: 0,
    playCooldown: 0,
    asleep: false,
    sleepTimer: 0,
    sleepiness: 0,
    stagePlayed: false,
    shyBonus: false,
    giftTimer: 0,
    checkpoints: { feed: false, play: false, fullCare: false, clean: false },
    age: 20,
    memorial: null,
  }, overrides || {});
}

function childSave(overrides) {
  return baseSave(Object.assign({
    name: "Sprout", petId: "pet-sprout", stage: "child", path: ["mixed"], timer: 50,
    care: 60, joy: 60, age: 60,
  }, overrides || {}));
}

function pet(overrides) {
  return childSave(Object.assign({ lineage: "dawn", preferences: FEED_FAV, care: 60, joy: 60 }, overrides || {}));
}

function infer(overrides, care, joy) {
  const p = pet(overrides);
  return Sim.inferEmotion({ pet: p, care: care === undefined ? p.care : care, joy: joy === undefined ? p.joy : joy }, FACTS);
}

function makeGame(options) {
  options = options || {};
  const storage = options.storage || makeStorage();
  if (options.save) storage.setItem(SAVE_KEY, JSON.stringify(options.save));
  return createGame({
    storage: storage,
    clock: { ms: options.now === undefined ? DAY : options.now },
    seed: options.seed === undefined ? 55 : options.seed,
    reducedMotion: options.reducedMotion === true,
  });
}

function moodOn(game) {
  return {
    emotion: game.el("gamePetWrap").dataset.emotion || "",
    hidden: game.el("gameEmotion").hidden,
    word: game.text("gameEmotionWord"),
    classes: game.el("gamePetWrap").className,
  };
}

// ---- scenarios -----------------------------------------------------------

function factsRuleCacheAndWiring() {
  assertEqual(EMOTES.issue, 55, "petEmotions records Issue #55");
  assertEqual(EMOTES.version, 1, "petEmotions version is 1");
  assertEqual(EMOTES.derivedOnly, true, "emotions are derived only");
  assertEqual(EMOTES.saved, false, "emotions are never saved");
  assertEqual(EMOTES.offlineFirst, true, "emotions stay offline-first");
  assertEqual(EMOTES.plainJavaScript, true, "emotions use plain JavaScript");
  assertEqual(EMOTES.showsScores, false, "emotions never show scores");
  assertEqual(EMOTES.changesGrades, false, "emotions never change grades");
  assertEqual(EMOTES.masksUrgentCues, false, "emotions never mask urgent cues");
  assertEqual(EMOTES.emotions.join(","), "excited,curious,content", "three derived emotions");
  assertEqual(EMOTES.activeFavoriteActivities.join(","), "play,ball", "play and ball are active favorites");
  assertEqual(EMOTES.curiousFavoriteActivities.join(","), "toy", "the plant is the curious favorite");
  assertEqual(EMOTES.excitedMinJoy, 60, "excitedMinJoy is 60");
  assertEqual(EMOTES.curiousMinJoy, 30, "curiousMinJoy is 30");
  assertEqual(EMOTES.poses.excited, "bounce", "excited pose is a gentle bounce");
  assertEqual(EMOTES.poses.curious, "tilt", "curious pose is a gentle tilt");
  assertEqual(EMOTES.poses.content, "cozy", "content pose is a cozy sway");
  assertEqual(EMOTES.words.excited, "Yay!", "excited word is short and kind");
  assertEqual(EMOTES.words.curious, "Ooh?", "curious word is short and kind");
  assertEqual(EMOTES.words.content, "Nice.", "content word is short and kind");
  assertEqual(EMOTES.precedence.join(","),
    "egg,angel,daycare,sick,asleep,hungry,mess,bored,excited,curious,content",
    "documented precedence lists cues before emotions");
  assertEqual(EMOTES.suppressedReasons.join(","), "egg,angel,daycare,sick,asleep,hungry,mess,bored",
    "quiet and urgent reasons are documented");
  for (const key of EMOTES.emotions) {
    assertTrue(/^[A-Za-z]+[.!?]$/.test(EMOTES.words[key]), key + " word is a short optional word");
    assertTrue(!/\d/.test(EMOTES.words[key]), key + " word has no numbers");
  }
  const copy = Object.values(EMOTES.words).concat([EMOTES.tip, EMOTES.note]).join(" ").toLowerCase();
  for (const bad of ["sad", "angry", "upset", "cry", "naughty", "bad pet", "shame", "guilt", "lazy", "hate", "distress", "neglect"]) {
    assertTrue(!copy.includes(bad), "emotion copy has no blame or distress wording: " + bad);
  }
  assertTrue(EMOTES.tip.includes("cues always come first"), "Guide tip says cues come first");
  assertTrue(EMOTES.tip.includes("no mood is saved"), "Guide tip says no mood is saved");
  assertTrue(EMOTES.note.toLowerCase().includes("no new care meter"), "note says there is no new care meter");
  assertTrue(EMOTES.note.includes("tamaphony-v59") && EMOTES.note.includes("126 sprites") &&
    EMOTES.note.includes("Yay!, Ooh?, Nice."), "note records cache, sprites and words");

  const rule = RULES.rules.find((item) => item.id === "R67-PET-EMOTIONS");
  assertTrue(!!rule, "R67-PET-EMOTIONS rule exists");
  assertEqual(rule.scope, "play", "R67 scope");
  const ruleText = JSON.stringify(rule).toLowerCase();
  for (const token of ["issue #55", "inferemotion()", "pure plain javascript", "excited, curious or content",
    "no new care meter, save field, timer, network or player information", "precedence: egg, angel, daycare, sick, asleep, hungry, mess, bored, then excited, curious, content",
    "urgent cues (sick, hungry, mess, bored) stay first", "excitedminjoy (60)", "curiousminjoy (30)",
    "yay!, ooh?, nice.", "no sound", "reduced motion", "never saved", "older saves", "existing pets",
    "replay", "fallback is clean", "offline-first", "126 sprites", "sprite demo unchanged",
    "tamaphony-v59", "test_pet_emotions.js"]) {
    assertTrue(ruleText.includes(token), "R67 must state: " + token);
  }

  assertEqual(typeof Sim.inferEmotion, "function", "simulation.js exports inferEmotion()");
  for (const token of ["function emotionFacts(facts)", "function inferEmotion(state, facts, context)",
    'rule: "R67-PET-EMOTIONS"', "inferEmotion: inferEmotion", "preferredActivity(pet.preferences, facts, lineage)",
    "saved: false", "gradesChanged: false", "gaugesChanged: false"]) {
    assertTrue(SIM_SOURCE.includes(token), "simulation.js contains " + token);
  }
  assertTrue(!SIM_SOURCE.includes("fetch(") && !SIM_SOURCE.includes("localStorage"),
    "emotion helper uses no network or browser storage");

  for (const token of ["const EMOTIONS = F.petEmotions || {", "function currentEmotion()",
    "Sim.inferEmotion({ pet: g, care: care, joy: joy }, F)", "emotion-", "gameEmotion",
    "gameEmotionWord", "EMOTIONS.tip", "g-mood-excited", "g-mood-curious", "g-mood-content",
    "prefers-reduced-motion", "EMOTIONS.emotions"]) {
    assertTrue(HTML.includes(token), "lcd-demo.html contains " + token);
  }
  assertTrue(HTML.includes('id="gameEmotion" aria-hidden="true" hidden'), "the optional word is hidden and decorative");
  assertTrue(!HTML.includes('id="petMood"') && !HTML.includes('id="emotionPanel"'),
    "the page adds no mood panel or meter");
  assertTrue(HTML.includes(EMOTES.tip), "generated Guide shows the pet emotions tip");
  const spritesSource = fs.readFileSync(path.join(__dirname, "build_sprites.py"), "utf8");
  assertTrue(spritesSource.includes("pet_emotions") && spritesSource.includes('pet_emotions["tip"]'),
    "build_sprites.py includes the petEmotions tip in the Guide");

  const sw = fs.readFileSync(SW_PATH, "utf8");
  assertTrue(sw.includes("tamaphony-v63"), "service worker cache is v62");
  assertTrue(!sw.includes("tamaphony-v58"), "service worker cache moved past v58");
  const workflow = fs.readFileSync(WORKFLOW, "utf8");
  assertTrue(workflow.includes("node files/tamaphony/test_pet_emotions.js"), "CI runs the pet emotions test");
  assertEqual(MANIFEST.sprites.length, 126, "no new sprites were added for emotions (126 sprites)");
}

function pureDerivationPrecedenceAndBoundaries() {
  assert.throws(() => Sim.inferEmotion({}, FACTS), /needs a pet/, "inferEmotion needs a pet");
  assert.throws(() => Sim.inferEmotion({ pet: pet() }, {}), /need rule facts/, "inferEmotion needs rule facts");

  // Calm awake healthy clean pets show content, curious or excited from their
  // learned favorite and current needs; boundaries are exact.
  const calm = infer({}, 60, 60);
  assertEqual(calm.emotion, "content", "a calm clean pet is content");
  assertEqual(calm.word, "Nice.", "content pairs with its optional word");
  assertEqual(calm.pose, "cozy", "content pairs with its pose");
  assertEqual(calm.active, true, "content is an expressive emotion");

  const base30 = infer({ preferences: FEED_FAV }, 30, 30);
  assertEqual(base30.emotion, "content", "Care 30 and Joy 30 are not hungry or bored, so the pet is content");
  assertEqual(infer({ care: 29.9, joy: 60 }).suppressed, "hungry", "Care under 30 is hungry");
  assertEqual(infer({ care: 60, joy: 29.9 }).suppressed, "bored", "Joy under 30 is bored");
  assertEqual(infer({ care: 60, joy: 59.9, preferences: PLAY_FAV }).emotion, "content",
    "play favorite just under excitedMinJoy stays content");
  assertEqual(infer({ care: 60, joy: 60, preferences: PLAY_FAV }).emotion, "excited",
    "play favorite at exactly excitedMinJoy is excited");
  assertEqual(infer({ care: 60, joy: 80, preferences: PLAY_FAV }).word, "Yay!", "excited word");
  assertEqual(infer({ care: 60, joy: 80, preferences: PLAY_FAV }).pose, "bounce", "excited pose");
  assertEqual(infer({ care: 60, joy: 80, preferences: BALL_FAV }).emotion, "excited",
    "Ball favorite with high Joy is excited");
  assertEqual(infer({ care: 60, joy: 80, preferences: FEED_FAV }).emotion, "content",
    "a feed favorite stays content at high Joy");
  assertEqual(infer({ care: 60, joy: 80, preferences: TOY_FAV }).emotion, "curious",
    "a plant favorite with Joy at or above curiousMinJoy is curious");
  assertEqual(infer({ care: 60, joy: 80, preferences: TOY_FAV }).word, "Ooh?", "curious word");
  assertEqual(infer({ care: 60, joy: 80, preferences: TOY_FAV }).pose, "tilt", "curious pose");
  assertEqual(infer({ preferences: TOY_FAV }, 30, 30).emotion, "curious",
    "Joy at exactly curiousMinJoy still reaches curious");
  assertEqual(infer({ preferences: TOY_FAV, joy: 29.9 }, 30, 29.9).suppressed, "bored",
    "Joy under 30 keeps the bored cue instead of curious");

  // Simultaneous triggers follow documented precedence.
  const allBad = { care: 0, joy: 0, dirty: true, asleep: true, preferences: PLAY_FAV };
  const sickAll = infer(allBad, 0, 0);
  assertEqual(sickAll.suppressed, "sick", "sickness wins over hunger, mess, boredom and sleep");
  assertEqual(sickAll.emotion, "", "no expressive emotion while sick");
  assertEqual(sickAll.urgent, true, "sickness is urgent");
  assertEqual(infer({ daycare: true }, 0, 0).suppressed, "daycare", "daycare wins over sick");
  assertEqual(infer({ stage: "angel", daycare: true }, 0, 0).suppressed, "angel", "angel wins over daycare");
  assertEqual(infer({ stage: "egg", daycare: true }, 0, 0).suppressed, "egg", "egg shows no emotion");
  assertEqual(infer({ asleep: true, dirty: true }, 60, 10).suppressed, "asleep", "sleep wins over mess and boredom");
  assertEqual(infer({ dirty: true, preferences: PLAY_FAV }, 20, 10).suppressed, "hungry",
    "hunger wins over mess and boredom");
  assertEqual(infer({ dirty: true, preferences: PLAY_FAV }, 60, 10).suppressed, "mess",
    "mess wins over boredom and an otherwise excited favorite");
  assertEqual(infer({ dirty: true, preferences: PLAY_FAV }, 60, 80).suppressed, "mess",
    "a mess hides even a high-Joy excited favorite");
  assertEqual(infer({ preferences: PLAY_FAV }, 60, 20).suppressed, "bored",
    "boredom wins over an excited favorite with low Joy");
  assertEqual(infer({ preferences: PLAY_FAV }, 60, 80).urgent, false, "excited is not urgent");
  assertEqual(infer({}, 60, 60).urgent, false, "content is not urgent");

  // Lineage starts from preferences work as experience input.
  const moss = Sim.inferEmotion({ pet: pet({ lineage: "moss", egg: "egg-moss", preferences: undefined }), care: 60, joy: 70 }, FACTS);
  assertEqual(moss.favorite, "play", "a Moss pet with no saved preferences starts from play");
  assertEqual(moss.emotion, "excited", "a Moss pet at Joy 70 is excited");
  const star = Sim.inferEmotion({ pet: pet({ lineage: "star", egg: "egg-star", preferences: undefined }), care: 60, joy: 70 }, FACTS);
  assertEqual(star.emotion, "excited", "a Star pet at Joy 70 is excited");
  const dawn = Sim.inferEmotion({ pet: pet({ lineage: "dawn", egg: "egg-dawn", preferences: undefined }), care: 60, joy: 70 }, FACTS);
  assertEqual(dawn.emotion, "content", "a Dawn pet with its feed favorite is content");
}

function stableDeterministicNonMutatingAndFallback() {
  const state = { pet: pet({ preferences: TOY_FAV }), care: 60, joy: 55 };
  const stateCopy = JSON.stringify(state);
  const first = Sim.inferEmotion(state, FACTS);
  assertEqual(JSON.stringify(state), stateCopy, "inferEmotion never changes the state or preferences");
  for (let i = 0; i < 20; i += 1) {
    assert.deepStrictEqual(Sim.inferEmotion(state, FACTS), first, "the same state always gives the same emotion");
  }
  assertEqual(first.emotion, "curious", "toy favorite at Joy 55 is curious");
  assertEqual(first.suppressed, "", "no cue is suppressed in a calm state");
  assertEqual(first.saved, false, "the result reports the emotion is never saved");
  assertEqual(first.gradesChanged, false, "the result reports no grade change");
  assertEqual(first.gaugesChanged, false, "the result reports no gauge change");

  // Stable transitions: the emotion changes only when the state crosses a
  // documented boundary, and returns when the state returns.
  const seq = [80, 60, 59.9, 30, 29.9, 30, 60, 80].map((joy) =>
    infer({ preferences: PLAY_FAV }, 60, joy).emotion || "cue");
  assert.deepStrictEqual(seq, ["excited", "excited", "content", "content", "cue", "content", "excited", "excited"],
    "transitions follow the documented boundaries and return to the same emotion");

  // Trace is opt-in and names R67 only when asked.
  const trace = Sim.createTrace({ limit: 10 });
  const traced = Sim.inferEmotion(state, FACTS, { trace: trace, time: 9 });
  assertEqual(trace.entries.length, 1, "inferEmotion adds an opt-in trace entry");
  const entry = trace.entries[0];
  assertEqual(entry.rule, "R67-PET-EMOTIONS", "trace names R67-PET-EMOTIONS");
  assertEqual(entry.phase, "pet-emotions", "trace phase is pet-emotions");
  assertEqual(entry.changes.emotion, "curious", "trace records the derived emotion");
  assertEqual(entry.changes.saved, false, "trace records that no mood is saved");
  assertEqual(entry.changes.gradesChanged, false, "trace records no grade change");
  assertEqual(entry.changes.gaugesChanged, false, "trace records no gauge change");
  assertEqual(traced.emotion, "curious", "trace does not change the result");

  // Fallback and bad input stay safe and deterministic.
  const noPrefs = Sim.inferEmotion({ pet: pet({ lineage: "", egg: "egg-moss", preferences: null }), care: 60, joy: 70 }, FACTS);
  assertEqual(noPrefs.favorite, "play", "fallback finds the lineage favorite from the egg");
  assertEqual(noPrefs.emotion, "excited", "fallback still derives an emotion");
  const noLineage = Sim.inferEmotion({ pet: pet({ lineage: "", egg: "egg-unknown", preferences: null }), care: 60, joy: 60 }, FACTS);
  assertEqual(noLineage.favorite, "feed", "an unknown lineage falls back to the fixed activity order");
  assertEqual(noLineage.emotion, "content", "an unknown lineage still gives content");
  const badPrefs = Sim.inferEmotion({ pet: pet({ preferences: "nope" }), care: 60, joy: 60 }, FACTS);
  assertEqual(badPrefs.emotion, "content", "bad saved preferences fall back cleanly");
  const unknownStage = Sim.inferEmotion({ pet: pet({ stage: "mystery" }), care: 60, joy: 60 }, FACTS);
  assertEqual(unknownStage.emotion, "content", "an unknown stage falls back cleanly");
  const badNumbers = Sim.inferEmotion({ pet: pet(), care: NaN, joy: NaN }, FACTS);
  assertEqual(badNumbers.suppressed, "sick", "bad numbers fall back to a safe urgent state");
  const missingNumbers = Sim.inferEmotion({ pet: pet() }, FACTS);
  assertEqual(missingNumbers.suppressed, "sick", "missing numbers fall back to a safe urgent state");

  // Same inputs with different preferences give different emotions.
  assertEqual(infer({ preferences: FEED_FAV }, 60, 80).emotion, "content",
    "the same needs with a feed favorite give content");
  assertEqual(infer({ preferences: PLAY_FAV }, 60, 80).emotion, "excited",
    "the same needs with a play favorite give excited");
  assertEqual(infer({ preferences: TOY_FAV }, 60, 80).emotion, "curious",
    "the same needs with a toy favorite give curious");
}

function pageShowsEmotionsAndNeverMasksCues() {
  // Excited: play favorite at high Joy shows the pose class and optional word.
  const excited = makeGame({
    save: childSave({ egg: "egg-moss", name: "Moss", petId: "pet-moss", lineage: "moss", care: 80, joy: 80, preferences: MOSS_PLAY_FAV }),
    seed: 5511,
  });
  let mood = moodOn(excited);
  assertEqual(mood.emotion, "excited", "Play shows the excited emotion for a play favorite at high Joy");
  assertTrue(mood.classes.includes("emotion-excited"), "the excited pose class is on the pet");
  assertEqual(mood.hidden, false, "the optional word bubble shows");
  assertEqual(mood.word, "Yay!", "the excited word is shown");

  // Curious: a learned plant favorite shows curious with its word.
  const curious = makeGame({
    save: childSave({ care: 70, joy: 70, preferences: TOY_FAV }),
    seed: 5512,
  });
  mood = moodOn(curious);
  assertEqual(mood.emotion, "curious", "a plant favorite shows curious");
  assertTrue(mood.classes.includes("emotion-curious"), "the curious pose class is on the pet");
  assertEqual(mood.word, "Ooh?", "the curious word is shown");

  // Content: the default calm state shows content with its word.
  const content = makeGame({ save: childSave({ care: 70, joy: 70 }), seed: 5513 });
  mood = moodOn(content);
  assertEqual(mood.emotion, "content", "a calm pet shows content");
  assertTrue(mood.classes.includes("emotion-content"), "the content pose class is on the pet");
  assertEqual(mood.word, "Nice.", "the content word is shown");

  // Urgent cues stay first and show no expressive pose or word.
  const hungry = makeGame({ save: childSave({ care: 20, joy: 80 }), seed: 5514 });
  mood = moodOn(hungry);
  assertEqual(mood.emotion, "", "a hungry pet shows no expressive emotion");
  assertEqual(mood.hidden, true, "the word bubble is hidden while hungry");
  assertEqual(mood.word, "", "no word is left while hungry");
  assertTrue(!/emotion-/.test(mood.classes), "no pose class is left while hungry");
  assertTrue(hungry.text("gameStatus").toLowerCase().includes("hungry"), "the hungry cue stays visible");

  const sick = makeGame({ save: childSave({ care: 0, joy: 80, zeroTime: 0 }), seed: 5515 });
  mood = moodOn(sick);
  assertEqual(mood.emotion, "", "a sick pet shows no expressive emotion");
  assertEqual(mood.hidden, true, "the word bubble is hidden while sick");
  assertTrue(sick.text("gameStatus").includes("Care is 0"), "the sick cue stays visible");
  assertTrue(sick.el("gameLive").textContent === "SICK", "the sick pill stays visible");

  const messy = makeGame({ save: childSave({ dirty: true, care: 70, joy: 80 }), seed: 5516 });
  mood = moodOn(messy);
  assertEqual(mood.emotion, "", "a messy pet shows no expressive emotion");
  assertEqual(mood.hidden, true, "the word bubble is hidden while messy");
  assertTrue(messy.text("gameStatus").includes("Clean the mess"), "the cleaning cue stays visible");
  assertEqual(messy.el("gameMess").hidden, false, "the mess pile stays visible");

  const bored = makeGame({ save: childSave({ egg: "egg-moss", name: "Moss", petId: "pet-moss", lineage: "moss", care: 70, joy: 20, preferences: MOSS_PLAY_FAV }), seed: 5517 });
  mood = moodOn(bored);
  assertEqual(mood.emotion, "", "a bored pet shows no expressive emotion even with a play favorite");
  assertEqual(mood.hidden, true, "the word bubble is hidden while bored");
  assertTrue(bored.text("gameStatus").toLowerCase().includes("bored"), "the bored cue stays visible");

  const asleep = makeGame({ save: childSave({ asleep: true, sleepTimer: 20, care: 70, joy: 80 }), seed: 5518 });
  mood = moodOn(asleep);
  assertEqual(mood.emotion, "", "a sleeping pet shows no expressive emotion");
  assertEqual(mood.hidden, true, "the word bubble is hidden while asleep");
  assertTrue(asleep.text("gameStatus").toLowerCase().includes("asleep"), "the sleep cue stays visible");

  const resting = makeGame({ save: childSave({ care: 70, joy: 80 }), seed: 5519 });
  resting.click("gameDaycareBtn");
  mood = moodOn(resting);
  assertEqual(mood.emotion, "", "a pet at daycare shows no expressive emotion");
  assertEqual(mood.hidden, true, "the word bubble is hidden at daycare");
  assertTrue(resting.text("gameStatus").toLowerCase().includes("daycare"), "the daycare cue stays visible");
}

function posesAndWordsAreOptionalMutedAndReducedMotion() {
  // The optional word is decorative, cannot be tapped and adds no sound.
  assertTrue(HTML.includes('aria-hidden="true" hidden><span id="gameEmotionWord">'),
    "the optional word is aria-hidden and has no live region");
  assertTrue(HTML.includes(".g-emotion {") && HTML.includes("pointer-events: none;"),
    "the optional word never blocks taps");
  assertTrue(!HTML.includes('sfx("emotion') && !HTML.includes('sfx("mood"'),
    "the emotion display adds no sound effect");
  assertTrue(HTML.includes("@media (prefers-reduced-motion: reduce) {\n    .game-pet.emotion-excited img,"),
    "reduced motion turns the expressive poses off");
  const reducedBlock = HTML.slice(HTML.indexOf("@media (prefers-reduced-motion: reduce) {\n    .game-pet.emotion-excited img,"));
  assertTrue(reducedBlock.slice(0, 240).includes("animation: none"), "the emotion pose block disables animation");

  // Muted play: the pet renders and steps with an emotion and no new sounds.
  const muted = makeGame({ save: childSave({ egg: "egg-moss", name: "Moss", petId: "pet-moss", lineage: "moss", care: 80, joy: 80, preferences: MOSS_PLAY_FAV }), seed: 5521 });
  const before = moodOn(muted);
  assertEqual(before.emotion, "excited", "muted play still shows the observable pose");
  assertEqual(muted.el("gameEmotion").hidden, false, "muted play still shows the optional word");
  const soundCount = muted.sfxCalls.length;
  muted.advance(1.5);
  assertEqual(muted.sfxCalls.length, soundCount, "emotion display and stepping add no sound");

  // Reduced motion: the pose class is marked for CSS off, and the simple word
  // stays readable; no failure or hidden state.
  const calmMotion = makeGame({
    save: childSave({ egg: "egg-moss", name: "Moss", petId: "pet-moss", lineage: "moss", care: 80, joy: 80, preferences: MOSS_PLAY_FAV }),
    seed: 5522,
    reducedMotion: true,
  });
  const reducedMood = moodOn(calmMotion);
  assertEqual(reducedMood.emotion, "excited", "reduced motion keeps the derived emotion");
  assertTrue(reducedMood.classes.includes("emotion-excited"), "reduced motion keeps the pose class that CSS turns off");
  assertEqual(reducedMood.hidden, false, "reduced motion keeps the optional word readable");
  assertEqual(reducedMood.word, "Yay!", "reduced motion keeps the short word");
  calmMotion.advance(1);
  assertEqual(moodOn(calmMotion).emotion, "excited", "reduced motion play stays stable");
}

function replayOfflineAndOldSavesStayCompatible() {
  const game = makeGame({ save: childSave({ care: 85, joy: 80, preferences: TOY_FAV }), seed: 5531 });
  assertEqual(moodOn(game).emotion, "curious", "the pet starts curious");
  game.advance(0.6);
  game.click("gamePlant");
  const snapshot = game.snapshot();
  const liveState = { pet: snapshot, care: snapshot.care, joy: snapshot.joy };
  const direct = Sim.inferEmotion(liveState, FACTS);
  assertEqual(direct.emotion, moodOn(game).emotion, "the page and the pure helper agree on the live state");
  assertTrue(!Object.prototype.hasOwnProperty.call(snapshot, "emotion") &&
    !Object.prototype.hasOwnProperty.call(snapshot, "mood"), "no emotion or mood is stored in the live snapshot");

  // Replay: the validated snapshot derives the same emotion.
  const stored = game.flush();
  assertTrue(!Object.prototype.hasOwnProperty.call(stored, "emotion") &&
    !Object.prototype.hasOwnProperty.call(stored, "mood"), "no emotion or mood is saved in the pet save");
  const validated = RI.validateSnapshot(stored, FACTS);
  assertTrue(!Object.prototype.hasOwnProperty.call(validated, "emotion"), "replay validation adds no emotion field");
  const prepared = RI.prepareSnapshot(stored, FACTS);
  assertEqual(Sim.inferEmotion(prepared, FACTS).emotion, direct.emotion,
    "replay and live derivation agree");
  assert.deepStrictEqual(Sim.inferEmotion(prepared, FACTS), Sim.inferEmotion(prepared, FACTS),
    "replayed derivation is deterministic");

  // Reload and offline catch-up recompute the emotion from the new state.
  const reopened = makeGame({ storage: game.storage, now: game.clock.ms + 1500, seed: 5532 });
  const reopenedSnapshot = reopened.snapshot();
  const reopenedMood = Sim.inferEmotion({ pet: reopenedSnapshot, care: reopenedSnapshot.care, joy: reopenedSnapshot.joy }, FACTS);
  assertEqual(moodOn(reopened).emotion, reopenedMood.emotion,
    "after reload and offline catch-up the page matches the pure helper");
  assertTrue(!Object.prototype.hasOwnProperty.call(reopened.flush(), "emotion"),
    "reload still saves no emotion field");

  // Old pets without preferences or emotions keep playing with a clean fallback.
  const oldSave = childSave({ name: "Old", petId: "pet-old", egg: "egg-dawn", care: 70, joy: 70 });
  assertEqual(oldSave.preferences, undefined, "the older save has no preferences field");
  assertEqual(oldSave.emotion, undefined, "the older save has no emotion field");
  const oldGame = makeGame({ save: oldSave, seed: 5533 });
  assertEqual(moodOn(oldGame).emotion, "content", "an older Dawn pet shows content from its lineage favorite");
  assertEqual(oldGame.snapshot().stage, "child", "the older pet stays playable");
  const mossOld = makeGame({
    save: childSave({ name: "Old Moss", petId: "pet-old-moss", egg: "egg-moss", care: 70, joy: 70 }),
    seed: 5534,
  });
  assertEqual(moodOn(mossOld).emotion, "excited", "an older Moss pet at Joy 70 shows excited from its lineage favorite");
  mossOld.click("gameFeed");
  assertEqual(moodOn(mossOld).emotion, "excited", "ordinary play keeps the derived emotion working");

  // Core play stays offline-first in plain JavaScript with the same assets.
  const sw = fs.readFileSync(SW_PATH, "utf8");
  for (const asset of ['"./"', '"./lcd-demo.html"', '"./rules.js"', '"./simulation.js"', '"./save_files.js"',
    '"./android.html"', '"./manifest.webmanifest"']) {
    assertTrue(sw.includes(asset), "the service worker still caches " + asset);
  }
  assertEqual(MANIFEST.sprites.length, 126, "the sprite count stays 126");
}

// ---- runner --------------------------------------------------------------

const scenarios = [
  factsRuleCacheAndWiring,
  pureDerivationPrecedenceAndBoundaries,
  stableDeterministicNonMutatingAndFallback,
  pageShowsEmotionsAndNeverMasksCues,
  posesAndWordsAreOptionalMutedAndReducedMotion,
  replayOfflineAndOldSavesStayCompatible,
];

(async () => {
  let failed = 0;
  for (const fn of scenarios) {
    try {
      await fn();
      console.log("ok - " + fn.name);
    } catch (error) {
      failed += 1;
      console.error("not ok - " + fn.name);
      console.error(error && error.stack ? error.stack : error);
    }
  }
  const docs = [
    [RULES_MD, ["R67-PET-EMOTIONS", "petEmotions", "Issue #55", "inferEmotion()", "excited", "curious",
      "content", "Precedence", "egg, angel, daycare, sick, asleep, hungry, mess", "excitedMinJoy (60)",
      "curiousMinJoy (30)", "Yay!", "Ooh?", "Nice.", "never saved", "older saves", "existing pets", "replay",
      "fallback", "grades", "cue", "reduced motion", "no sound", "offline-first", "plain JavaScript", "126",
      "Sprite demo", "test_pet_emotions.js", "tamaphony-v59"]],
    [README_MD, ["R67-PET-EMOTIONS", "petEmotions", "Issue #55", "inferEmotion()", "excited", "curious",
      "content", "Precedence", "egg, angel, daycare, sick, asleep, hungry, mess", "excitedMinJoy (60)",
      "curiousMinJoy (30)", "Yay!", "Ooh?", "Nice.", "never saved", "older saves", "existing pets", "replay",
      "fallback", "grades", "cue", "reduced motion", "no sound", "offline-first", "plain JavaScript", "126",
      "Sprite demo", "test_pet_emotions.js", "tamaphony-v59"]],
    [BACKLOG_MD, ["#55", "R67-PET-EMOTIONS", "petEmotions", "inferEmotion()", "excited", "curious", "content",
      "Precedence", "egg, angel, daycare, sick, asleep, hungry, mess", "excitedMinJoy (60)",
      "curiousMinJoy (30)", "Yay!", "Ooh?", "Nice.", "never saved", "older saves", "existing pets", "replay",
      "fallback", "grades", "cue", "reduced motion", "no sound", "offline-first", "plain JavaScript", "126",
      "Sprite demo", "test_pet_emotions.js", "tamaphony-v59"]],
  ];
  for (const [file, tokens] of docs) {
    const content = fs.readFileSync(file, "utf8");
    for (const token of tokens) {
      if (!content.includes(token)) {
        failed += 1;
        console.error("not ok - " + path.basename(file) + " mentions " + token);
      }
    }
  }
  if (failed > 0) {
    console.error(failed + " pet emotions check(s) failed");
    process.exit(1);
  }
  console.log(scenarios.length + " pet emotions scenarios passed");
})();
