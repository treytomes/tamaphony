#!/usr/bin/env node
// Voluntary daycare regression tests for Issue #46 (R60-DAYCARE).
//
// Run from the repository root:
//   node files/tamaphony/test_daycare.js

"use strict";
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { createGame, makeStorage, RULES, SAVE_KEY } = require("./game_harness.js");
const SF = require("./save_files.js");
const Sim = require("./simulation.js");

const FACTS = RULES.facts;
const DAYCARE_FACTS = FACTS.daycare;
const SAVE_FILES = FACTS.saveFiles;
const COLLECTION_KEY = SAVE_FILES.collectionKey;
const RECOVERY_KEY = SAVE_FILES.recoveryKey;
const MEM_KEY = FACTS.memories.storageKey;
const DAY = 1700000000000;
const HOUR = 3600 * 1000;
const HTML = fs.readFileSync(path.join(__dirname, "lcd-demo.html"), "utf8");

function assertTrue(value, label) {
  if (!value) throw new Error(label);
}

function assertEqual(actual, expected, label) {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

function close(actual, expected, tolerance, label) {
  if (typeof actual !== "number" || !Number.isFinite(actual) ||
      Math.abs(actual - expected) > tolerance) {
    throw new Error(`${label}: expected ${expected} +/- ${tolerance}, got ${JSON.stringify(actual)}`);
  }
}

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

function makeGame(options) {
  options = options || {};
  const storage = options.storage || makeStorage();
  if (options.save) storage.setItem(SAVE_KEY, JSON.stringify(options.save));
  if (options.memories) storage.setItem(MEM_KEY, JSON.stringify({ v: FACTS.memories.version, list: options.memories }));
  if (options.collection) storage.setItem(COLLECTION_KEY, JSON.stringify(options.collection));
  return createGame({
    storage: storage,
    clock: { ms: options.now === undefined ? DAY : options.now },
    seed: options.seed === undefined ? 46 : options.seed,
  });
}

function collectionOf(game) {
  const raw = game.storage.getItem(COLLECTION_KEY);
  if (!raw) return { v: 1, forms: [], visits: {} };
  try {
    const parsed = JSON.parse(raw);
    return {
      v: parsed.v,
      forms: Array.isArray(parsed.forms) ? parsed.forms : [],
      visits: parsed.visits && typeof parsed.visits === "object" ? parsed.visits : {},
    };
  } catch (e) {
    return { v: 1, forms: [], visits: {} };
  }
}

function recoveryOf(game) {
  const raw = game.storage.getItem(RECOVERY_KEY);
  return raw || null;
}

function memoriesOf(game) {
  const raw = game.storage.getItem(MEM_KEY);
  return raw ? JSON.parse(raw) : { v: FACTS.memories.version, list: [] };
}

function storedSave(game) {
  const raw = game.storage.getItem(SAVE_KEY);
  return raw ? JSON.parse(raw) : null;
}

function stateOf(game) {
  const snap = game.snapshot();
  return {
    stage: snap.stage,
    timer: snap.timer,
    age: snap.age,
    care: snap.care,
    joy: snap.joy,
    careSum: snap.careSum,
    careTime: snap.careTime,
    zeroTime: snap.zeroTime,
    dirty: snap.dirty,
    feedCount: snap.feedCount,
    messAwakeTime: snap.messAwakeTime,
    callReason: snap.callReason,
    callTime: snap.callTime,
    callCooldown: snap.callCooldown,
    fullness: snap.fullness,
    stuffyTimer: snap.stuffyTimer,
    playCooldown: snap.playCooldown,
    asleep: snap.asleep,
    sleepTimer: snap.sleepTimer,
    sleepiness: snap.sleepiness,
    stagePlayed: snap.stagePlayed,
    shyBonus: snap.shyBonus,
    giftTimer: snap.giftTimer,
    path: snap.path,
    grades: snap.grades,
    checkpoints: snap.checkpoints,
    daycare: snap.daycare,
    daycareSince: snap.daycareSince,
    name: snap.name,
    petId: snap.petId,
  };
}

function wait() {
  return new Promise((resolve) => setImmediate(resolve)).then(() => new Promise((resolve) => setImmediate(resolve)));
}

function lastDownload(game) {
  assertTrue(game.downloads.length > 0, "a browser download was started");
  return game.downloads[game.downloads.length - 1];
}

function pickFile(game, text) {
  const file = {
    name: "daycare-save.json",
    size: text.length,
    text() { return Promise.resolve(text); },
  };
  const input = game.el("importFile");
  input.files = [file];
  input.dispatch("change");
  return wait();
}

function openGrownup(game) {
  game.click("menuGrownup");
  assertEqual(game.el("grownupView").hidden, false, "Grown-up area opens");
}

const SHAME_WORDS = ["miss you", "missed you", "sad", "lonely", "sorry", "guilt",
  "abandon", "neglect", "shame", "bad pet", "failed", "failure", "punish", "lazy"];

const scenarios = [];
function scenario(name, fn) {
  scenarios.push({ name: name, fn: fn });
}

// ---- scenarios -----------------------------------------------------------

function freezesNeedsAgeGrowthTimersAndRewards() {
  // A rich baby state would decay, digest, get sick, call, sulk, sleep and grow if
  // time ran. In daycare every one of those numbers, timers and rewards must stay put.
  const game = makeGame({
    save: baseSave({
      name: "Pip", petId: "pet-pip", stage: "baby", timer: 5, care: 25, joy: 45,
      careSum: 800, careTime: 25, age: 35, dirty: true, feedCount: 2, messAwakeTime: 50,
      callReason: "hungry", callTime: 5, callCooldown: 3, fullness: 32, stuffyTimer: 8,
      playCooldown: 7, sleepiness: 60, savedAt: DAY,
    }),
    seed: 4601,
  });
  const before = stateOf(game);
  const collectionBefore = JSON.stringify(collectionOf(game));
  const recoveryBefore = recoveryOf(game);

  game.click("gameDaycareBtn");
  assertEqual(game.snapshot().daycare, true, "Play Daycare button starts daycare");
  assertEqual(game.snapshot().daycareSince, DAY, "daycare records when it started");
  assertEqual(JSON.stringify(stateOf(game)), JSON.stringify(Object.assign({}, before, {
    daycare: true, daycareSince: DAY,
  })), "starting daycare changes no need, age, growth or timer");

  game.advance(120);
  assertEqual(JSON.stringify(stateOf(game)), JSON.stringify(Object.assign({}, before, {
    daycare: true, daycareSince: DAY,
  })), "daycare freezes needs, age, growth, timers and rewards");
  assertEqual(game.snapshot().care, 25, "Care does not decay in daycare");
  assertEqual(game.snapshot().joy, 45, "Joy does not decay or gain in daycare");
  assertEqual(game.snapshot().age, 35, "age does not advance in daycare");
  assertEqual(game.snapshot().timer, 5, "growth timer does not count down in daycare");
  assertEqual(game.snapshot().fullness, 32, "digestion does not run in daycare");
  assertEqual(game.snapshot().callReason, "hungry", "calls freeze instead of sulking in daycare");
  assertEqual(game.snapshot().stage, "baby", "the pet does not grow in daycare");
  assertEqual(game.snapshot().path.length, 0, "no trait or stage reward happens in daycare");
  assertEqual(JSON.stringify(collectionOf(game)), collectionBefore, "daycare adds no discovery");
  assertEqual(recoveryOf(game), recoveryBefore, "daycare adds no recovery copy");
  assertEqual(memoriesOf(game).list.length, 0, "daycare adds no memory");

  // Direct simulation guard: the pure tick also freezes a daycare pet.
  const snap = game.snapshot();
  const directPet = JSON.parse(JSON.stringify(snap));
  const direct = Sim.step({ pet: directPet, care: snap.care, joy: snap.joy }, FACTS, 10);
  assertEqual(JSON.stringify(direct.state.pet), JSON.stringify(directPet), "simulation step freezes a daycare pet");
  assertEqual(direct.events.length, 0, "simulation step emits no events in daycare");

  // Actions do nothing while resting.
  const frozen = JSON.stringify(stateOf(game));
  game.click("gameFeed");
  game.click("gamePlay");
  game.tapPet();
  game.tapMess();
  assertEqual(JSON.stringify(stateOf(game)), frozen, "Feed, Play, pet tap and clean do nothing in daycare");
  assertEqual(JSON.stringify(collectionOf(game)), collectionBefore, "blocked actions add no discovery");

  // Resume ends the break and puts the clock back on a live tick.
  const frozenCare = game.snapshot().care;
  const frozenTimer = game.snapshot().timer;
  const frozenAge = game.snapshot().age;
  const resumeAt = game.clock.ms;
  game.click("gameResume");
  assertEqual(game.snapshot().daycare, false, "Resume turns daycare off");
  assertEqual(game.snapshot().daycareSince, 0, "Resume clears the daycare start time");
  assertEqual(storedSave(game).daycare, false, "save stores daycare off after Resume");
  assertEqual(storedSave(game).savedAt, resumeAt, "Resume writes a fresh time baseline");
  assertEqual(game.text("gameMsg"), "Welcome back!", "Resume shows the friendly return cue");
  game.advance(0.5);
  assertTrue(game.snapshot().timer < frozenTimer, "growth timer resumes after daycare");
  assertTrue(game.snapshot().age > frozenAge, "age resumes after daycare");
  assertTrue(game.snapshot().fullness < 32, "digestion resumes after daycare");
  assertTrue(game.snapshot().joy < 45, "Joy decay resumes after daycare");
  assertTrue(game.snapshot().care !== frozenCare, "Care changes again after daycare");
}

function rewardsWaitUntilResume() {
  // Kind Heart gives +3 Joy every 30 awake seconds. Nothing is granted while resting,
  // and the timer starts from the same value after Resume (no retroactive reward).
  const game = makeGame({
    save: baseSave({
      stage: "adult", path: ["mixed", "mixed", "good"], timer: 0,
      care: 80, joy: 100, age: 100, savedAt: DAY,
    }),
    seed: 4602,
  });
  assertEqual(game.spriteId(), "adult-dawn-mixed-mixed-good", "adult with Kind Heart loads");
  game.click("gameDaycareBtn");
  game.advance(35);
  assertEqual(game.snapshot().joy, 100, "no gift Joy arrives in daycare");
  assertEqual(game.snapshot().giftTimer, 0, "gift timer does not build in daycare");
  assertEqual(game.text("gameMsg"), "Resting at daycare.", "rest cue stays; no gift message");
  game.click("gameResume");
  game.advance(35);
  assertEqual(game.text("gameMsg"), FACTS.traits.teen.good.effect.message, "the gift applies only after Resume");
  close(game.snapshot().joy, 100 - 1.3 * 35 + 3, 0.4, "one gift after Resume, none during daycare");
  close(game.snapshot().giftTimer, 5, 0.3, "gift timer starts from zero after Resume");
}

function longAbsenceReloadStaysFrozenAndResumesFresh() {
  // Daycare persists across close/reopen. A 12-hour absence must not decay, grow or
  // reward the pet, and Resume must start a fresh time baseline.
  const storage = makeStorage();
  storage.setItem(SAVE_KEY, JSON.stringify(baseSave({
    name: "Pip", petId: "pet-pip", stage: "baby", timer: 20, care: 60, joy: 50,
    age: 30, savedAt: DAY,
  })));
  const game = makeGame({ storage: storage, seed: 4603 });
  game.click("gameDaycareBtn");
  const frozen = stateOf(game);
  game.advance(45);
  game.flush();
  assertEqual(storedSave(game).daycare, true, "save keeps daycare on close");

  const reopenAt = DAY + 12 * HOUR;
  const reopened = makeGame({ storage: storage, now: reopenAt, seed: 4604 });
  assertEqual(reopened.snapshot().daycare, true, "reload keeps the pet in daycare");
  assertEqual(JSON.stringify(stateOf(reopened)), JSON.stringify(frozen),
    "long absence in daycare freezes needs, age, growth and timers");
  assertEqual(reopened.text("gameMsg"), "Resting at daycare.", "reload shows the resting cue");
  assertEqual(reopened.text("gameLive"), "IN DAYCARE", "reload keeps the clear resting pill");
  reopened.advance(60);
  assertEqual(JSON.stringify(stateOf(reopened)), JSON.stringify(frozen),
    "live time after reload still does not tick");

  const resumeAt = reopened.clock.ms;
  reopened.click("gameResume");
  const afterResume = storedSave(reopened);
  assertEqual(afterResume.daycare, false, "Resume after reload turns daycare off");
  assertEqual(afterResume.savedAt, resumeAt, "Resume after a long absence resets the time baseline");
  assertEqual(reopened.snapshot().care, 60, "no retroactive Care decay from the long absence");
  assertEqual(reopened.snapshot().joy, 50, "no retroactive Joy loss from the long absence");
  assertEqual(reopened.snapshot().age, 30, "no retroactive age from the long absence");
  assertEqual(reopened.snapshot().timer, 20, "no retroactive growth from the long absence");
  reopened.advance(1);
  close(reopened.snapshot().timer, 19, 0.11, "only time after Resume counts for growth");
  close(reopened.snapshot().age, 31, 0.11, "only time after Resume counts for age");
  close(reopened.snapshot().care, 59, 0.11, "only time after Resume counts for Care");
  assertEqual(reopened.snapshot().path.length, 0, "no retroactive growth reward");
}

function eggAndRepeatedToggles() {
  // An egg can rest, and repeated daycare toggles do not add time, rewards or visits.
  const eggGame = makeGame({ seed: 4605 });
  assertEqual(eggGame.snapshot().stage, "egg", "a fresh game starts as an egg");
  const eggTimer = eggGame.snapshot().timer;
  const eggCollection = JSON.stringify(collectionOf(eggGame));
  eggGame.click("gameDaycareBtn");
  eggGame.advance(60);
  assertEqual(eggGame.snapshot().stage, "egg", "an egg in daycare does not hatch");
  assertEqual(eggGame.snapshot().timer, eggTimer, "egg hatch timer freezes in daycare");
  assertEqual(eggGame.snapshot().age, 0, "egg age freezes in daycare");
  assertEqual(JSON.stringify(collectionOf(eggGame)), eggCollection, "resting egg adds no discovery");
  eggGame.click("gameResume");
  eggGame.advance(eggTimer + 0.2);
  assertEqual(eggGame.spriteId(), "baby-ember", "the egg hatches after Resume");
  assertEqual(collectionOf(eggGame).forms.join(","), "egg-dawn,baby-ember",
    "only the normal Visit counts after Resume");

  const game = makeGame({
    save: baseSave({ stage: "baby", timer: 20, care: 60, joy: 50, age: 30, savedAt: DAY }),
    seed: 4606,
  });
  for (let i = 0; i < 3; i += 1) {
    game.click("gameDaycareBtn");
    assertEqual(game.snapshot().daycare, true, "toggle " + i + " enters daycare");
    game.advance(30);
    game.click("gameResume");
    assertEqual(game.snapshot().daycare, false, "toggle " + i + " resumes");
    game.advance(2);
  }
  game.advance(0); // settle the last baseline without adding time
  assertEqual(game.snapshot().daycare, false, "daycare is off after repeated toggles");
  assertEqual(game.snapshot().daycareSince, 0, "daycare start time is clear after repeated toggles");
  close(game.snapshot().age, 36, 0.35, "six live seconds over three toggles");
  close(game.snapshot().timer, 14, 0.35, "only live seconds count the growth timer");
  close(game.snapshot().care, 54, 0.35, "only live seconds decay Care");
  close(game.snapshot().joy, 50 - 1.3 * 6, 0.6, "only live seconds decay Joy; no repeat bonus");
  assertEqual(collectionOf(game).forms.length, 0, "repeated toggles add no discovery visits");
  assertEqual(memoriesOf(game).list.length, 0, "repeated toggles add no memory");
  assertEqual(storedSave(game).daycare, false, "the saved pet is awake after repeated toggles");
}

function normalOfflineBehaviorOutsideDaycare() {
  // Normal offline behavior outside daycare is unchanged: growth timer pauses (R47),
  // Care decays slowly, age counts and no daycare flag appears.
  const offlineStorage = makeStorage();
  offlineStorage.setItem(SAVE_KEY, JSON.stringify(baseSave({
    stage: "baby", timer: 20, care: 90, joy: 80, age: 30, savedAt: DAY,
  })));
  const offline = makeGame({ storage: offlineStorage, now: DAY + 120000, seed: 4607 });
  assertEqual(offline.snapshot().daycare, false, "normal offline save is not in daycare");
  close(offline.snapshot().timer, 20, 0.11, "offline growth timer stays paused outside daycare");
  assertTrue(offline.snapshot().age > 149, "offline age still counts outside daycare");
  assertTrue(offline.snapshot().care < 90, "offline Care still decays outside daycare");
  assertTrue(offline.snapshot().joy < 80, "offline Joy still decays outside daycare");
  assertEqual(storedSave(offline).daycare, false, "normal offline save keeps daycare off");

  const restStorage = makeStorage();
  restStorage.setItem(SAVE_KEY, JSON.stringify(baseSave({
    stage: "baby", timer: 20, care: 90, joy: 80, age: 30, savedAt: DAY,
  })));
  const rest = makeGame({ storage: restStorage, seed: 4608 });
  rest.click("gameDaycareBtn");
  rest.flush();
  const restReload = makeGame({ storage: restStorage, now: DAY + 120000, seed: 4609 });
  assertEqual(restReload.snapshot().care, 90, "the same 2-minute break in daycare freezes Care");
  assertEqual(restReload.snapshot().joy, 80, "the same 2-minute break in daycare freezes Joy");
  assertEqual(restReload.snapshot().age, 30, "the same 2-minute break in daycare freezes age");
  assertEqual(restReload.snapshot().timer, 20, "the same 2-minute break in daycare freezes the timer");
  assertTrue(offline.snapshot().care < restReload.snapshot().care, "daycare differs from normal offline progression");
  assertTrue(offline.snapshot().age > restReload.snapshot().age, "normal offline time still counts age");
}

async function oldSavesStayCompatibleAndSavesKeepDaycare() {
  // Older saves without daycare fields load normally with daycare off, existing pets
  // keep playing, and export/import keep the daycare fields with no catch-up.
  const oldStorage = makeStorage();
  const oldSave = baseSave({ stage: "baby", timer: 20, care: 60, joy: 50, age: 30, savedAt: DAY });
  assertTrue(!("daycare" in oldSave), "the older save fixture has no daycare fields");
  oldStorage.setItem(SAVE_KEY, JSON.stringify(oldSave));
  const old = makeGame({ storage: oldStorage, seed: 4610 });
  assertEqual(old.snapshot().daycare, false, "an older save loads with daycare off");
  assertEqual(old.snapshot().daycareSince, 0, "an older save loads with no daycare start time");
  old.click("gameFeed");
  assertTrue(old.snapshot().joy > 50, "an older pet still plays normally");
  old.flush();
  assertEqual(storedSave(old).daycare, false, "the migrated save records daycare off");

  const exportStorage = makeStorage();
  exportStorage.setItem(SAVE_KEY, JSON.stringify(baseSave({
    name: "Resting", petId: "pet-rest", stage: "baby", timer: 20, care: 60, joy: 50,
    age: 30, savedAt: DAY,
  })));
  const rest = makeGame({ storage: exportStorage, seed: 4611 });
  rest.click("gameDaycareBtn");
  openGrownup(rest);
  rest.click("saveExportBtn");
  const download = lastDownload(rest);
  const text = rest.blobText(download.href);
  const envelope = JSON.parse(text);
  assertEqual(envelope.pet.daycare, true, "an exported save keeps daycare on");
  assertEqual(envelope.pet.daycareSince, DAY, "an exported save keeps the daycare start time");

  const target = makeGame({
    save: baseSave({ name: "Other", petId: "pet-other", stage: "baby", timer: 20, care: 70, joy: 60, savedAt: DAY }),
    seed: 4612,
  });
  openGrownup(target);
  await pickFile(target, text);
  assertEqual(target.el("savePreview").hidden, false, "the imported daycare file opens the preview");
  target.click("savePreviewConfirm");
  assertEqual(target.el("savePreview").hidden, true, "Replace pet closes the preview");
  assertEqual(target.snapshot().name, "Resting", "the daycare pet is restored");
  assertEqual(target.snapshot().daycare, true, "the imported pet stays in daycare");
  const importAt = target.clock.ms;
  target.advance(120);
  assertEqual(target.snapshot().care, 60, "an imported daycare pet has no retroactive decay");
  assertEqual(target.snapshot().timer, 20, "an imported daycare pet has no retroactive growth");
  target.click("gameResume");
  assertEqual(storedSave(target).savedAt, importAt + 120000, "Resume after import writes a fresh baseline");
  target.advance(1);
  close(target.snapshot().timer, 19, 0.11, "the imported pet plays normally after Resume");
}

function childCuesAndShameFreeCopy() {
  // Child play check: the resting cue is clear, Resume is obvious, returning is
  // friendly, and nothing shames the player for taking a break.
  const game = makeGame({
    save: baseSave({ name: "Pip", petId: "pet-pip", stage: "baby", timer: 20, care: 60, joy: 50, age: 30, savedAt: DAY }),
    seed: 4613,
  });
  assertEqual(game.snapshot().daycare, false, "daycare is optional and off at start");
  assertEqual(game.el("gameResume").hidden, true, "no Resume button before daycare");
  assertEqual(game.el("gameActions").hidden, false, "Feed, Play and Daycare show at normal play");
  assertTrue(game.el("gameTip").innerHTML.includes(DAYCARE_FACTS.tip), "the Guide explains daycare");
  assertEqual(game.el("petDaycareBtn").textContent, "Start daycare", "the Pet card offers Start daycare");

  game.click("gameDaycareBtn");
  assertEqual(game.text("gameLive"), "IN DAYCARE", "clear resting pill");
  const status = game.text("gameStatus");
  assertTrue(status.includes("Pip"), "status uses the pet name");
  assertTrue(status.includes("resting at daycare"), "status explains the pet is resting at daycare");
  assertTrue(status.includes("Resume"), "status points to the obvious Resume action");
  assertEqual(game.el("gameResume").hidden, false, "Resume button shows in daycare");
  assertEqual(game.el("gameResume").querySelector("b").textContent, "Resume", "Resume button is labelled Resume");
  assertEqual(game.el("gameActions").hidden, true, "Feed, Play and Daycare hide while resting");
  assertEqual(game.el("gameFeed").disabled, true, "Feed is disabled in daycare");
  assertEqual(game.el("gamePlay").disabled, true, "Play is disabled in daycare");
  assertEqual(game.el("gameDaycare").hidden, false, "the resting badge shows in the display");
  assertEqual(game.text("gameDaycareCue"), "Resting at daycare", "resting badge copy");
  assertEqual(game.el("gameLcd").dataset.daycare, "1", "the display marks the daycare state");
  assertTrue(game.el("gamePetWrap").className.includes("resting"), "the pet uses the resting pose");
  assertTrue(game.el("gamePetWrap").getAttribute("aria-label").includes("resting at daycare"),
    "the pet label explains it is resting");
  assertEqual(game.text("gameNextLabel"), "Daycare", "progress shows the daycare pause");
  assertEqual(game.text("gameNextTime"), "Paused", "progress time is clearly paused");

  const restingCopy = [
    status, game.text("gameDaycareCue"), game.el("gameResume").querySelector("b").textContent,
    game.el("petDaycareBtn").textContent, game.text("daycareStatus"), game.text("daycareHint"),
    game.text("gameMsg"), DAYCARE_FACTS.tip, DAYCARE_FACTS.restCue, DAYCARE_FACTS.returnCue,
  ].join(" ").toLowerCase();
  SHAME_WORDS.forEach((word) => {
    assertTrue(!restingCopy.includes(word), "daycare copy never shames the player: " + word);
  });

  game.click("tabPet");
  assertEqual(game.el("daycareCard").hidden, false, "the Pet screen has a Daycare card");
  assertTrue(game.text("daycareStatus").includes("resting at daycare"), "Pet card explains the resting state");
  assertTrue(game.text("daycareStatus").includes("paused"), "Pet card says needs and timers are paused");
  assertTrue(game.text("daycareHint").includes("Ready when you are"), "Pet card is friendly about returning");
  assertEqual(game.el("petDaycareBtn").textContent, "Resume", "Pet card button changes to Resume");
  game.click("petDaycareBtn");
  assertEqual(game.snapshot().daycare, false, "the Pet card Resume returns to the same pet");
  assertEqual(game.el("petDaycareBtn").textContent, "Start daycare", "the Pet card returns to Start daycare");
  assertEqual(game.text("gameMsg"), "Welcome back!", "returning says Welcome back!");
  game.click("tabPlay");
  assertEqual(game.el("gameActions").hidden, false, "normal actions come back after Resume");
  assertEqual(game.el("gameResume").hidden, true, "Resume hides after returning");
  assertEqual(game.text("gameLive") !== "IN DAYCARE", true, "the daycare pill clears after Resume");
  assertEqual(game.el("gameLcd").dataset.daycare, "0", "the display clears the daycare state");
  assertTrue(!game.el("gamePetWrap").className.includes("resting"), "the pet leaves the resting pose");

  // Resume from Play also works, and the same pet comes back.
  game.click("tabPet");
  game.click("petDaycareBtn");
  game.click("tabPlay");
  const petId = game.snapshot().petId;
  game.click("gameResume");
  assertEqual(game.snapshot().petId, petId, "Resume returns to the same pet");
  assertEqual(game.snapshot().name, "Pip", "Resume keeps the pet name");

  // An angel cannot enter daycare, and a new egg clears daycare.
  const angel = makeGame({
    save: baseSave({
      stage: "angel", path: ["good", "mixed", "poor"], timer: 0, care: 0, joy: 0,
      zeroTime: FACTS.timers.sickToAngelSeconds, age: 200, savedAt: DAY,
    }),
    seed: 4614,
  });
  assertEqual(angel.snapshot().stage, "angel", "angel save loads");
  assertEqual(angel.el("daycareCard").hidden, true, "an angel has no Daycare card");
  angel.click("gameDaycareBtn");
  angel.click("petDaycareBtn");
  assertEqual(angel.snapshot().daycare, false, "an angel cannot enter daycare");
  assertEqual(angel.el("gameResume").hidden, true, "an angel shows no Resume button");

  const restart = makeGame({
    save: baseSave({ stage: "baby", timer: 20, care: 60, joy: 50, age: 30, savedAt: DAY }),
    seed: 4615,
  });
  restart.click("gameDaycareBtn");
  restart.click("tabPet");
  restart.click("gameFresh");
  assertEqual(restart.el("newEggConfirm").hidden, false, "starting a new egg still asks first");
  restart.click("newEggOk");
  assertEqual(restart.snapshot().stage, "egg", "a new egg starts after daycare");
  assertEqual(restart.snapshot().daycare, false, "a new egg clears daycare");
  assertEqual(storedSave(restart).daycare, false, "the new egg saves daycare off");
}

scenario("daycare freezes needs, age, growth, timers and rewards", freezesNeedsAgeGrowthTimersAndRewards);
scenario("rewards wait until Resume with no retroactive gift", rewardsWaitUntilResume);
scenario("persists across close/reopen with a fresh time baseline after a long absence", longAbsenceReloadStaysFrozenAndResumesFresh);
scenario("egg through adult can rest and repeated toggles stay stable", eggAndRepeatedToggles);
scenario("normal offline behavior outside daycare is unchanged", normalOfflineBehaviorOutsideDaycare);
scenario("existing pets stay compatible and save files keep daycare", oldSavesStayCompatibleAndSavesKeepDaycare);
scenario("clear resting and return cues, resume is obvious and copy never shames", childCuesAndShameFreeCopy);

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
    console.error(`\n${failed} of ${scenarios.length} daycare scenarios failed.`);
    process.exit(1);
  }
  console.log(`\nAll ${scenarios.length} daycare scenarios passed.`);
})();
