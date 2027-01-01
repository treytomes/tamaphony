#!/usr/bin/env node
// Interactive room toy regression tests for Issue #49 (R62-ROOM-TOY).
//
// Run from the repository root:
//   node files/tamaphony/test_room_toy.js

"use strict";
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { createGame, makeStorage, RULES, SAVE_KEY } = require("./game_harness.js");
const MANIFEST = JSON.parse(fs.readFileSync(path.join(__dirname, "manifest.json"), "utf8"));
const SF = require("./save_files.js");
const Sim = require("./simulation.js");

const FACTS = RULES.facts;
const TOY = FACTS.roomToy;
const HTML = fs.readFileSync(path.join(__dirname, "lcd-demo.html"), "utf8");
const SW = fs.readFileSync(path.join(__dirname, "sw.js"), "utf8");
const DAY = 1700000000000;
const ROOMS = [
  { name: "Dawn", egg: "egg-dawn", lineage: "dawn" },
  { name: "Moss", egg: "egg-moss", lineage: "moss" },
  { name: "Star", egg: "egg-star", lineage: "star" },
];
const TOY_FORBIDDEN = ["fail", "wrong", "mistake", "punish", "score", "lose", "lost",
  "streak", "must", "should", "lazy", "shame", "bad pet"];

function assertTrue(value, label) {
  if (!value) throw new Error(label);
}

function assertEqual(actual, expected, label) {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

function baseSave(overrides) {
  return Object.assign({
    v: FACTS.save.version,
    egg: "egg-dawn",
    petId: "pet-test",
    name: "Dawn",
    stage: "child",
    timer: 40,
    path: ["mixed"],
    care: 90,
    joy: 80,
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
    age: 100,
    memorial: null,
    daycare: false,
    daycareSince: 0,
    savedAt: DAY,
  }, overrides || {});
}

function makeGame(options) {
  options = options || {};
  const storage = options.storage || makeStorage();
  if (options.save) storage.setItem(SAVE_KEY, JSON.stringify(options.save));
  return createGame({
    storage: storage,
    clock: { ms: options.now === undefined ? DAY : options.now },
    seed: options.seed === undefined ? 49 : options.seed,
  });
}

function storedSave(game) {
  const raw = game.storage.getItem(SAVE_KEY);
  return raw ? JSON.parse(raw) : null;
}

function stateOf(game) {
  // R65 records the toy moment in pet history and R66 learns a toy preference; the room toy itself changes no gauge or timer.
  const snap = game.snapshot();
  if (snap) { delete snap.history; delete snap.preferences; }
  return JSON.stringify(snap);
}

function plantOf(game) {
  return game.el("gamePlant");
}

function clearMessage(game) {
  game.el("gameMsg").textContent = "";
}

function assertPlantIdle(game, label) {
  assertTrue(!plantOf(game).className.includes("tapped"), label + ": no wiggle reaction");
  assertEqual(plantOf(game).dataset.reaction, "", label + ": no reaction is recorded");
}

function stageSave(room, stage) {
  if (stage === "egg") {
    return baseSave({
      egg: room.egg, name: room.name + " egg", petId: "pet-" + room.lineage + "-egg",
      stage: "egg", timer: 5, path: [], care: 80, joy: 70,
    });
  }
  if (stage === "baby") {
    return baseSave({
      egg: room.egg, name: room.name + " baby", petId: "pet-" + room.lineage + "-baby",
      stage: "baby", timer: 20, path: [],
    });
  }
  if (stage === "child") {
    return baseSave({
      egg: room.egg, name: room.name + " child", petId: "pet-" + room.lineage + "-child",
      stage: "child", timer: 40, path: ["mixed"],
    });
  }
  if (stage === "teen") {
    return baseSave({
      egg: room.egg, name: room.name + " teen", petId: "pet-" + room.lineage + "-teen",
      stage: "teen", timer: 60, path: ["mixed", "good"],
    });
  }
  if (stage === "adult") {
    return baseSave({
      egg: room.egg, name: room.name + " adult", petId: "pet-" + room.lineage + "-adult",
      stage: "adult", timer: 0, path: ["mixed", "mixed", "good"],
    });
  }
  return baseSave({
    egg: room.egg, name: room.name + " angel", petId: "pet-" + room.lineage + "-angel",
    stage: "angel", timer: 0, path: ["good", "mixed", "poor"], care: 0, joy: 0,
    zeroTime: FACTS.timers.sickToAngelSeconds,
  });
}

const scenarios = [];
function scenario(name, fn) {
  scenarios.push({ name: name, fn: fn });
}

// ---- scenarios -----------------------------------------------------------

function everyStageAndRoomKeepsThePlantToyContextual() {
  // The potted plant is the one contextual room toy. It shows with the prop
  // from child onward on all three rooms and stays absent for egg, baby and angel.
  assertEqual(TOY.issue, 49, "roomToy records Issue #49");
  assertEqual(TOY.prop, "plant", "the existing potted plant is the toy prop");
  assertEqual(TOY.hitAreaPx, 44, "the plant keeps a 44 px generous hit area");
  assertEqual(TOY.invite, "sparkle", "the plant uses a sparkle visual invitation");
  assertEqual(TOY.newToolbar, false, "no new toolbar is added for the room toy");
  assertTrue(HTML.includes('id="gamePlant"') && HTML.includes('class="prop prop-plant"'),
    "the potted plant is its own room button");
  assertTrue(HTML.includes('class="prop prop-rattle"') && HTML.includes('class="prop prop-window"'),
    "the rattle and window stay existing room props");

  const stages = [
    { stage: "egg", props: "0", state: "locked", toy: false },
    { stage: "baby", props: "1", state: "locked", toy: false },
    { stage: "child", props: "2", state: "ready", toy: true },
    { stage: "teen", props: "3", state: "ready", toy: true },
    { stage: "adult", props: "3", state: "ready", toy: true },
    { stage: "angel", props: "0", state: "locked", toy: false },
  ];
  ROOMS.forEach((room, roomIndex) => {
    stages.forEach((item, stageIndex) => {
      const game = makeGame({
        save: stageSave(room, item.stage),
        seed: 4900 + roomIndex * 10 + stageIndex,
      });
      assertEqual(game.el("gameLcd").dataset.lineage, room.lineage,
        item.stage + " on " + room.name + " keeps its room");
      assertEqual(game.el("gameLcd").dataset.props, item.props,
        item.stage + " on " + room.name + " shows the right props");
      assertEqual(plantOf(game).dataset.state, item.state,
        item.stage + " on " + room.name + " marks the plant toy state");
      clearMessage(game);
      const before = stateOf(game);
      game.click("gamePlant");
      const after = stateOf(game);
      if (item.toy) {
        assertTrue(plantOf(game).className.includes("tapped"),
          item.stage + " on " + room.name + " wiggles the plant");
        assertEqual(plantOf(game).dataset.reaction, TOY.reaction,
          item.stage + " on " + room.name + " reports the rustle reaction");
        assertEqual(game.text("gameMsg"), "The plant rustles!",
          item.stage + " on " + room.name + " flashes the kind reaction");
      } else {
        assertPlantIdle(game, item.stage + " on " + room.name + " has no toy");
        assertEqual(game.text("gameMsg"), "",
          item.stage + " on " + room.name + " does nothing before unlock");
      }
      assertEqual(after, before, item.stage + " on " + room.name + " changes no game state");
      const history = game.snapshot().history.list;
      if (item.toy) {
        assertEqual(history.find((entry) => entry.k === "toy").n, 1, item.stage + " on " + room.name + " records one toy moment");
        assertEqual(history.find((entry) => entry.k === "first-toy").n, 1, item.stage + " on " + room.name + " keeps the first toy once");
      } else {
        assertEqual(history.length, 0, item.stage + " on " + room.name + " records no history before unlock");
      }
    });
  });
}

function aStrayTapIsHarmlessAndNeverStealsTapsFromPetOrMess() {
  // Repeat taps are harmless and change no gauge, call, mess or pet state; R65
  // summarizes the toy moments in the bounded pet history, and a tap never feeds,
  // plays, cleans or wakes. The pet sits above the props, the mess keeps its own
  // button and the DOM order keeps the plant clear of both.
  const game = makeGame({
    save: baseSave({ name: "Sprout", petId: "pet-sprout", dirty: true, care: 60, joy: 75 }),
    seed: 4920,
  });
  const beforeState = stateOf(game);
  const beforeSave = storedSave(game);
  delete beforeSave.history;
  delete beforeSave.preferences;
  const soundsBefore = game.sfxCalls.length;
  for (let i = 0; i < 5; i += 1) game.click("gamePlant");
  assertEqual(stateOf(game), beforeState, "five stray taps change no gauge, timer, call, mess or pet");
  const savedAfterTaps = storedSave(game);
  const gameplayAfterTaps = Object.assign({}, savedAfterTaps);
  delete gameplayAfterTaps.history;
  delete gameplayAfterTaps.preferences;
  assertEqual(JSON.stringify(gameplayAfterTaps), JSON.stringify(beforeSave), "stray taps change no gauge, timer or pet field in the save");
  assertEqual(savedAfterTaps.history.list.find((entry) => entry.k === "toy").n, 5, "five taps summarize into one compact toy count");
  assertEqual(savedAfterTaps.history.list.find((entry) => entry.k === "first-toy").n, 1, "the first plant rustle is kept once");
  assertEqual(game.sfxCalls.length, soundsBefore, "stray taps add no sound");
  assertTrue(plantOf(game).className.includes("tapped"), "the plant still answers with a brief wiggle");
  assertEqual(game.text("gameMsg"), "The plant rustles!", "the reaction stays kind and brief");
  assertTrue(!game.el("gameMsg").className.includes("cheer"), "a toy tap is not a score or celebration");

  const htmlOrder = [
    HTML.indexOf('id="gameProps"'),
    HTML.indexOf('id="gamePlant"'),
    HTML.indexOf('id="gameMess"'),
    HTML.indexOf('id="gamePetWrap"'),
  ];
  assertTrue(htmlOrder.every((index) => index >= 0), "the plant, mess and pet exist in the room");
  assertTrue(htmlOrder[0] < htmlOrder[1] && htmlOrder[1] < htmlOrder[2] && htmlOrder[2] < htmlOrder[3],
    "the plant button sits in the props layer before the mess and pet");
  const propsCss = /\.game-props \{[\s\S]*?z-index: 1;[\s\S]*?\}/.exec(HTML);
  const petCss = /\.game-pet \{[\s\S]*?z-index: 2;[\s\S]*?\}/.exec(HTML);
  assertTrue(!!propsCss && !!petCss, "the pet stays above the props layer in CSS");

  // The pet and the mess still receive their own taps after the plant was tapped.
  game.tapPet();
  assertTrue(game.el("gamePetWrap").className.includes("pop"), "a pet tap still works after a plant tap");
  game.tapMess();
  assertEqual(game.snapshot().dirty, false, "the mess button still cleans the mess");
  assertTrue(game.text("gameMsg").includes("Clean"), "the mess clean still gives its normal message");
}

function sleepSicknessDaycareAndMovementStaySafe() {
  // Sleep: the plant sways quietly with no sound or flash, never wakes the pet
  // and leaves the normal pet wake tap working.
  const sleeper = makeGame({
    save: baseSave({ name: "Sleeper", petId: "pet-sleeper", care: 90, joy: 80, sleepiness: 99.5 }),
    seed: 4930,
  });
  sleeper.advance(0.7);
  assertEqual(sleeper.snapshot().asleep, true, "the child falls asleep on its normal nap timer");
  assertEqual(plantOf(sleeper).dataset.state, "sleeping", "the plant shows its sleeping state");
  clearMessage(sleeper);
  const sleepBefore = stateOf(sleeper);
  const sleepSounds = sleeper.sfxCalls.length;
  sleeper.click("gamePlant");
  assertEqual(stateOf(sleeper), sleepBefore, "a sleeping pet keeps its exact state");
  assertEqual(sleeper.snapshot().asleep, true, "tapping the plant never wakes the pet");
  assertTrue(plantOf(sleeper).className.includes("tapped"), "the plant still sways briefly");
  assertEqual(plantOf(sleeper).dataset.reaction, TOY.quietReaction, "the sleeping reaction is a quiet sway");
  assertEqual(sleeper.text("gameMsg"), "", "the sleeping plant shows no flash");
  assertEqual(sleeper.sfxCalls.length, sleepSounds, "the sleeping plant makes no sound");
  const joyBeforeWake = sleeper.snapshot().joy;
  sleeper.tapPet();
  assertEqual(sleeper.snapshot().asleep, false, "the pet wake tap still works");
  assertTrue(sleeper.snapshot().joy < joyBeforeWake, "the normal wake tap keeps its normal Joy cost");

  // Sickness: the plant sways quietly and never disturbs the sick clock; care works.
  const sick = makeGame({
    save: baseSave({ name: "Sick", petId: "pet-sick", care: 0.4, joy: 80, zeroTime: 0 }),
    seed: 4931,
  });
  sick.advance(1);
  assertEqual(sick.snapshot().care, 0, "Care reaches 0");
  assertTrue(sick.snapshot().zeroTime > 0, "the sick clock runs");
  assertEqual(plantOf(sick).dataset.state, "sick", "the plant shows its sick state");
  clearMessage(sick);
  const sickBefore = stateOf(sick);
  const sickSounds = sick.sfxCalls.length;
  sick.click("gamePlant");
  assertEqual(stateOf(sick), sickBefore, "a sick pet keeps its exact state");
  assertTrue(plantOf(sick).className.includes("tapped"), "the plant sways briefly while sick");
  assertEqual(plantOf(sick).dataset.reaction, TOY.quietReaction, "the sick reaction is a quiet sway");
  assertEqual(sick.text("gameMsg"), "", "the sick plant shows no flash");
  assertEqual(sick.sfxCalls.length, sickSounds, "the sick plant makes no sound");
  sick.click("gameFeed");
  sick.advance(1);
  assertTrue(sick.snapshot().care > 0, "normal Feed still restores Care");
  assertEqual(plantOf(sick).dataset.state, "ready", "the plant returns to ready after normal care");
  sick.click("gamePlant");
  assertEqual(sick.text("gameMsg"), "The plant rustles!", "the plant plays normally again after care");

  // Daycare: the room rests, so a toy tap does nothing; Resume restores it.
  const rest = makeGame({
    save: baseSave({ name: "Rest", petId: "pet-rest", care: 90, joy: 80 }),
    seed: 4932,
  });
  rest.click("gameDaycareBtn");
  assertEqual(rest.snapshot().daycare, true, "daycare starts normally");
  assertEqual(plantOf(rest).dataset.state, "resting", "the plant shows its resting state");
  clearMessage(rest);
  const restBefore = stateOf(rest);
  rest.click("gamePlant");
  assertEqual(stateOf(rest), restBefore, "a daycare tap changes nothing");
  assertPlantIdle(rest, "daycare");
  assertEqual(rest.text("gameMsg"), "", "daycare shows no toy reaction");
  rest.click("gameResume");
  assertEqual(plantOf(rest).dataset.state, "ready", "the plant returns after Resume");
  rest.click("gamePlant");
  assertEqual(rest.text("gameMsg"), "The plant rustles!", "the plant works again after Resume");

  // Movement: pet movement keeps running and a plant tap never resets or moves it.
  const mover = makeGame({
    save: baseSave({ name: "Mover", petId: "pet-mover", care: 90, joy: 80 }),
    seed: 4933,
  });
  mover.advance(6.2);
  const spotBefore = mover.el("gamePetWrap").dataset.spot;
  assertTrue(!!spotBefore, "the awake pet moves around the room");
  const moveState = stateOf(mover);
  mover.click("gamePlant");
  assertEqual(mover.el("gamePetWrap").dataset.spot, spotBefore, "a plant tap never moves the pet");
  assertEqual(stateOf(mover), moveState, "a plant tap changes no movement or gauge state");
}

function theSimulationReportKeepsGaugesUnchanged() {
  // roomToy(state, facts, prop, context) is a pure report: it checks stage and
  // daycare, never changes gauges, and can write an opt-in trace entry.
  const childState = {
    pet: { stage: "child", asleep: false, daycare: false },
    care: 72,
    joy: 64,
  };
  const before = JSON.stringify(childState);
  const rustle = Sim.roomToy(childState, FACTS, "plant");
  assertEqual(JSON.stringify(childState), before, "roomToy never mutates the state or facts");
  assertEqual(rustle.ok, true, "a child can tap the plant");
  assertEqual(rustle.prop, "plant", "the report names the potted plant");
  assertEqual(rustle.reaction, "rustle", "an awake healthy pet gets the rustle reaction");
  assertEqual(rustle.quiet, false, "the rustle is not quiet");
  assertEqual(rustle.message, "The plant rustles!", "the report carries the kind message");
  assertEqual(rustle.reason, "", "a valid tap has no refusal reason");
  assertEqual(Sim.roomToy({ pet: { stage: "teen", asleep: false, daycare: false }, care: 50, joy: 50 }, FACTS, "plant").ok, true,
    "a teen can tap the plant");
  assertEqual(Sim.roomToy({ pet: { stage: "adult", asleep: false, daycare: false }, care: 50, joy: 50 }, FACTS, "plant").ok, true,
    "an adult can tap the plant");
  assertEqual(Sim.roomToy({ pet: { stage: "child", asleep: false, daycare: false }, care: 50, joy: 50 }, FACTS).prop, "plant",
    "the default prop is the potted plant");

  ["egg", "baby", "angel"].forEach((stage) => {
    const result = Sim.roomToy({ pet: { stage: stage, asleep: false, daycare: false }, care: 60, joy: 60 }, FACTS, "plant");
    assertEqual(result.ok, false, stage + " cannot tap the plant");
    assertEqual(result.reason, "locked", stage + " reports the plant as locked");
    assertEqual(result.reaction, "", stage + " gets no reaction");
    assertEqual(result.message, "", stage + " gets no message");
  });
  assertEqual(Sim.roomToy({ pet: { stage: "child", asleep: false, daycare: true }, care: 60, joy: 60 }, FACTS, "plant").reason,
    "resting", "daycare refuses the toy with a calm resting reason");
  const sleepy = Sim.roomToy({ pet: { stage: "child", asleep: true, daycare: false }, care: 60, joy: 60 }, FACTS, "plant");
  assertEqual(sleepy.ok, true, "a sleeping pet still gets a quiet plant sway");
  assertEqual(sleepy.quiet, true, "the sleeping sway is quiet");
  assertEqual(sleepy.reaction, "sway", "the sleeping reaction is quiet sway");
  assertEqual(sleepy.message, "", "the sleeping sway has no flash");
  const sick = Sim.roomToy({ pet: { stage: "child", asleep: false, daycare: false }, care: 0, joy: 60 }, FACTS, "plant");
  assertEqual(sick.ok, true, "a sick pet still gets a quiet plant sway");
  assertEqual(sick.quiet, true, "the sick sway is quiet");
  assertEqual(sick.reaction, "sway", "the sick reaction is quiet sway");
  assertEqual(Sim.roomToy(childState, FACTS, "rattle").reason, "not-toy", "the rattle stays visual only");
  assertEqual(Sim.roomToy(childState, FACTS, "window").reason, "not-toy", "the window stays visual only");

  // The opt-in trace records the report and shows that gauges did not change.
  const trace = Sim.createTrace();
  const traced = Sim.roomToy({ pet: { stage: "child", asleep: false, daycare: false }, care: 72, joy: 64 },
    FACTS, "plant", { trace: trace });
  assertEqual(traced.ok, true, "the traced tap succeeds");
  assertEqual(trace.entries.length, 1, "one interaction is reported to the simulation trace");
  const entry = trace.entries[0];
  assertEqual(entry.rule, "R62-ROOM-TOY", "the report names R62-ROOM-TOY");
  assertEqual(entry.phase, "room-toy", "the report uses the room-toy phase");
  assertEqual(entry.mode, "action", "the report is marked as an action");
  assertEqual(entry.changes.gaugesChanged, false, "the report states that no gauge changed");
  assertEqual(entry.changes.care, 72, "the report keeps Care unchanged");
  assertEqual(entry.changes.joy, 64, "the report keeps Joy unchanged");
  assertTrue(entry.decision.includes("no gauge changes"), "the decision states no gauge changes");
  assertTrue(entry.evaluated.some((item) => item.path === "facts.roomToy.prop" && item.value === "plant"),
    "the report lists the toy prop fact");
  const lockedTrace = Sim.createTrace();
  Sim.roomToy({ pet: { stage: "baby", asleep: false, daycare: false }, care: 72, joy: 64 },
    FACTS, "plant", { trace: lockedTrace });
  assertTrue(lockedTrace.entries[0].decision.includes("ignored: locked"),
    "a locked tap is reported without a reaction");
  const arrayTrace = [];
  Sim.roomToy({ pet: { stage: "child", asleep: true, daycare: false }, care: 72, joy: 64 },
    FACTS, "plant", { trace: arrayTrace, time: 12 });
  assertEqual(arrayTrace[0].time, 12, "an array trace records the action time");
  assertTrue(arrayTrace[0].decision.includes("quiet sway"), "the trace reports the quiet sway");

  // The real page reports its plant taps to the simulation trace too.
  const game = makeGame({
    save: baseSave({ name: "Tracer", petId: "pet-tracer", care: 80, joy: 70 }),
    seed: 4940,
  });
  game.startTrace();
  const pageBefore = stateOf(game);
  game.click("gamePlant");
  const pageTrace = game.trace();
  assertEqual(stateOf(game), pageBefore, "the page tap changes no game state");
  assertTrue(pageTrace.entries.some((item) => item.rule === "R62-ROOM-TOY"),
    "the page reports the tap to the simulation trace with R62-ROOM-TOY");
  game.stopTrace();

  assert.throws(() => Sim.roomToy(null, FACTS, "plant"), /needs a pet/, "roomToy needs a state");
  assert.throws(() => Sim.roomToy(childState, {}, "plant"), /needs rule facts/, "roomToy needs rule facts");
}

function existingPetsStayCompatibleAndCorePlayStaysOfflineFirst() {
  // Older saves load without a toy field; R65 records only the compact toy history
  // in the pet save, export and recovery copies stay compatible, and offline assets stay whole.
  const oldStorage = makeStorage();
  const oldSave = baseSave({ name: "Old", petId: "pet-old", savedAt: DAY });
  assertTrue(!("roomToy" in oldSave), "the older save has no roomToy field");
  oldStorage.setItem(SAVE_KEY, JSON.stringify(oldSave));
  const oldGame = makeGame({ storage: oldStorage, seed: 4950 });
  assertEqual(oldGame.snapshot().stage, "child", "the older child save loads");
  assertTrue(!("roomToy" in oldGame.snapshot()), "the live pet adds no roomToy field");
  const saveBefore = storedSave(oldGame);
  oldGame.click("gamePlant");
  assertEqual(oldGame.text("gameMsg"), "The plant rustles!", "the older pet can tap the plant");
  const savedAfterTap = storedSave(oldGame);
  const gameplayBefore = Object.assign({}, saveBefore);
  const gameplayAfter = Object.assign({}, savedAfterTap);
  delete gameplayBefore.history;
  delete gameplayBefore.preferences;
  delete gameplayAfter.history;
  delete gameplayAfter.preferences;
  assertEqual(JSON.stringify(gameplayAfter), JSON.stringify(gameplayBefore), "a plant tap changes no saved gauge, timer or pet field");
  assertEqual(savedAfterTap.history.list.filter((entry) => entry.k === "toy" || entry.k === "first-toy").length, 2,
    "the older pet gets only the compact toy history");
  assertTrue(!("roomToy" in savedAfterTap), "the saved pet still has no roomToy field");

  // Export and recovery copies keep the unchanged pet shape with no toy state.
  const exported = SF.buildRecoverySnapshot({
    pet: storedSave(oldGame),
    memories: { v: FACTS.memories.version, list: [] },
    collection: { v: 1, forms: [], visits: {} },
    reason: "before-import",
    id: "rec-toy",
    summary: "Room toy check",
    savedAt: DAY,
  });
  assertTrue(!!exported, "a recovery copy is built from the pet");
  assertTrue(!("roomToy" in exported.pet), "a recovery copy keeps no roomToy field");
  assertEqual(exported.pet.name, "Old", "the recovery copy keeps the pet");

  // Reload starts a fresh transient reaction and never replays a toy tap as a reward.
  oldGame.flush();
  const reopened = makeGame({ storage: oldStorage, now: DAY, seed: 4951 });
  assertPlantIdle(reopened, "reload starts with no wiggle reaction");
  assertEqual(reopened.snapshot().care, oldGame.snapshot().care, "a reload does not replay stale taps");
  assertEqual(reopened.snapshot().joy, oldGame.snapshot().joy, "a reload grants no toy reward");
  assertTrue(reopened.el("gameTip").innerHTML.includes(TOY.tip), "the Guide explains the room toy");

  // Offline-first assets and unchanged sprite count.
  assertTrue(SW.includes("tamaphony-v63"), "the service worker cache is v62 or newer after the attention priority change");
  assertTrue(SW.includes('"./lcd-demo.html"') && SW.includes('"./rules.js"') &&
    SW.includes('"./simulation.js"'), "offline assets still include the game page, rules and simulation");
  assertEqual(MANIFEST.sprites.length, 126, "the sprite count stays 126 with the evolution tree intact");
  assertEqual(TOY.saveField, null, "the room toy adds no save field");
  assertEqual(TOY.offlineFirst, true, "the room toy stays offline-first");
  assertTrue(HTML.includes("function tapPlant(e)"), "the room toy logic stays plain inline JavaScript");
}

function theSparkleInvitationAndGenerousHitAreaGuideAChildWithKindCopy() {
  // Child play check: a visual invitation and generous hit area instead of a new
  // permanent toolbar, a brief reaction, and kind copy with no score or pressure.
  assertTrue(HTML.includes('<button type="button" class="prop prop-plant" id="gamePlant" aria-label="Tap the potted plant" title="Tap the potted plant">'),
    "the potted plant is a real accessible button inside the room");
  assertTrue(HTML.includes(".prop-plant::before {") &&
    HTML.includes("width: calc(100% + 16px); height: calc(100% + 16px); min-width: 44px; min-height: 44px;"),
    "the plant has a generous transparent 44 px hit area aligned to its base");
  assertTrue(HTML.includes(".prop-plant::after {") && HTML.includes("@keyframes prop-invite"),
    "the plant shows a gentle sparkle invitation");
  assertTrue(HTML.includes(".prop-plant.tapped svg { animation: prop-wiggle .65s ease; }") &&
    HTML.includes("@keyframes prop-wiggle"), "a tap shows a brief wiggle reaction");
  assertTrue(HTML.includes(".prop-plant:focus-visible"), "the plant button shows a clear keyboard focus");
  assertTrue(HTML.includes("@media (prefers-reduced-motion: reduce)") &&
    HTML.includes(".prop-plant::after, .prop-plant.tapped svg { animation: none; }"),
    "reduced motion turns the invitation and wiggle off");
  assertTrue(HTML.includes(".game-lcd[data-asleep=\"1\"] .prop-plant::after") &&
    HTML.includes(".game-lcd[data-daycare=\"1\"] .prop-plant::after"),
    "the sparkle invitation hides while the pet sleeps or rests in daycare");
  assertTrue(!HTML.includes('id="gamePlantBtn"'), "there is no extra permanent toolbar button for the toy");
  assertTrue(!/class="actions"[\s\S]*?id="gamePlant"/.test(HTML),
    "the toy lives in the room, not in the action toolbar");
  const plantMarkup = HTML.indexOf('id="gamePlant"');
  assertTrue(HTML.indexOf('id="gameProps"') < plantMarkup && plantMarkup < HTML.indexOf('id="gameMess"'),
    "the plant toy sits in the existing room props layer");

  const game = makeGame({
    save: baseSave({ name: "Pip", petId: "pet-pip", care: 90, joy: 80 }),
    seed: 4960,
  });
  assertEqual(plantOf(game).getAttribute("aria-label"), "Tap the potted plant",
    "the plant button has a clear tap label");
  clearMessage(game);
  game.click("gamePlant");
  assertEqual(game.text("gameMsg"), "The plant rustles!", "the child sees a brief friendly reaction");
  assertEqual(plantOf(game).dataset.reaction, "rustle", "the reaction is the gentle rustle");
  assertEqual(plantOf(game).getAttribute("aria-label"), TOY.tapLabel,
    "the plant keeps its clear label after a tap");
  assertTrue(TOY.hitAreaPx >= 44, "the hit area fact stays at least 44 px");
  const uiCopy = [
    TOY.tip, TOY.tapLabel, TOY.label, TOY.message,
    game.text("gameMsg"),
  ].join(" ").toLowerCase();
  TOY_FORBIDDEN.forEach((word) => {
    assertTrue(!uiCopy.includes(word), "room toy copy must stay kind and pressure-free: " + word);
  });
  assertTrue(TOY.tip.includes("sparkle"), "the Guide explains the sparkle hint");
  assertTrue(TOY.tip.includes("harmless"), "the Guide says a stray tap is harmless");
}

scenario("every stage and room keeps the plant toy contextual", everyStageAndRoomKeepsThePlantToyContextual);
scenario("a stray tap is harmless and never steals taps from pet or mess", aStrayTapIsHarmlessAndNeverStealsTapsFromPetOrMess);
scenario("sleep, sickness, daycare and movement stay safe", sleepSicknessDaycareAndMovementStaySafe);
scenario("the simulation report keeps gauges unchanged", theSimulationReportKeepsGaugesUnchanged);
scenario("existing pets stay compatible and core play stays offline-first", existingPetsStayCompatibleAndCorePlayStaysOfflineFirst);
scenario("the sparkle invitation and generous hit area guide a child with kind copy", theSparkleInvitationAndGenerousHitAreaGuideAChildWithKindCopy);

// ---- runner --------------------------------------------------------------

(async () => {
  let failed = 0;
  for (const item of scenarios) {
    try {
      await item.fn();
      console.log("PASS " + item.name);
    } catch (error) {
      failed += 1;
      console.error("FAIL " + item.name + ": " + (error && error.stack ? error.stack : error));
    }
  }
  if (failed > 0) {
    console.error(`\n${failed} of ${scenarios.length} room toy scenarios failed.`);
    process.exit(1);
  }
  console.log(`\nAll ${scenarios.length} room toy scenarios passed.`);
})();
