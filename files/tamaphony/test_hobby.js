#!/usr/bin/env node
// Adult painting hobby and keepsakes regression tests for Issue #48 (R61-HOBBY).
//
// Run from the repository root:
//   node files/tamaphony/test_hobby.js

"use strict";
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { createGame, makeStorage, RULES, SAVE_KEY } = require("./game_harness.js");
const MANIFEST = JSON.parse(fs.readFileSync(path.join(__dirname, "manifest.json"), "utf8"));
const SF = require("./save_files.js");
const Sim = require("./simulation.js");
const Replay = require("./replay_interface.js");

const FACTS = RULES.facts;
const HOBBY = FACTS.hobby;
const SAVE_FILES = FACTS.saveFiles;
const COLLECTION_KEY = SAVE_FILES.collectionKey;
const RECOVERY_KEY = SAVE_FILES.recoveryKey;
const MEM_KEY = FACTS.memories.storageKey;
const HTML = fs.readFileSync(path.join(__dirname, "lcd-demo.html"), "utf8");
const SW = fs.readFileSync(path.join(__dirname, "sw.js"), "utf8");
const DAY = 1700000000000;
const DAY_MS = 24 * 3600 * 1000;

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
    stage: "adult",
    timer: 0,
    path: ["mixed", "mixed", "good"],
    care: 90,
    joy: 70,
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
  if (options.memories) storage.setItem(MEM_KEY, JSON.stringify({ v: FACTS.memories.version, list: options.memories }));
  if (options.collection) storage.setItem(COLLECTION_KEY, JSON.stringify(options.collection));
  return createGame({
    storage: storage,
    clock: { ms: options.now === undefined ? DAY : options.now },
    seed: options.seed === undefined ? 48 : options.seed,
  });
}

function storedSave(game) {
  const raw = game.storage.getItem(SAVE_KEY);
  return raw ? JSON.parse(raw) : null;
}

function stateOf(game) {
  const snap = game.snapshot();
  return {
    stage: snap.stage,
    age: snap.age,
    care: snap.care,
    joy: snap.joy,
    asleep: snap.asleep,
    sleepiness: snap.sleepiness,
    sleepTimer: snap.sleepTimer,
    zeroTime: snap.zeroTime,
    fullness: snap.fullness,
    playCooldown: snap.playCooldown,
    dirty: snap.dirty,
    callReason: snap.callReason,
    path: snap.path,
    grades: snap.grades,
    daycare: snap.daycare,
    hobby: snap.hobby,
    name: snap.name,
    petId: snap.petId,
  };
}

function hobbyOf(game) {
  return Object.assign({}, game.snapshot().hobby);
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
    name: "hobby-save.json",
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

const KIND_COPY_FORBIDDEN = ["fail", "wrong", "mistake", "punish", "score", "lose", "lost",
  "streak", "must", "should", "lazy", "shame", "bad pet"];

const scenarios = [];
function scenario(name, fn) {
  scenarios.push({ name: name, fn: fn });
}

// ---- scenarios -----------------------------------------------------------

function adultOnlyHobbyAndAllFormsStayPlayable() {
  // The Hobby: Painting card appears only for adult pets; all adult forms can paint.
  const younger = [
    { name: "egg", save: null },
    { name: "baby", save: baseSave({ stage: "baby", timer: 20, path: [] }) },
    { name: "child", save: baseSave({ stage: "child", timer: 40, path: ["mixed"] }) },
    { name: "teen", save: baseSave({ stage: "teen", timer: 60, path: ["mixed", "good"] }) },
  ];
  younger.forEach((item, index) => {
    const game = item.save ? makeGame({ save: item.save, seed: 4801 + index }) : makeGame({ seed: 4800 });
    assertEqual(game.el("hobbyCard").hidden, true, item.name + " does not show the adult hobby card");
    game.click("petHobbyBtn");
    assertEqual(game.snapshot().hobby.active, false, item.name + " cannot start the adult hobby");
    assertEqual(game.el("gameHobby").hidden, true, item.name + " shows no easel");
  });

  const adults = [
    { name: "Dawn", egg: "egg-dawn", path: ["mixed", "mixed", "good"], sprite: "adult-dawn-mixed-mixed-good" },
    { name: "Moss", egg: "egg-moss", path: ["good", "mixed", "poor"], sprite: "adult-moss-good-mixed-poor" },
    { name: "Star", egg: "egg-star", path: ["poor", "poor", "poor"], sprite: "adult-star-poor-poor-poor" },
    { name: "Monarch", egg: "egg-moss", path: ["good", "good", "good"], sprite: "adult-monarch" },
  ];
  adults.forEach((item, index) => {
    const game = makeGame({
      save: baseSave({ egg: item.egg, name: item.name, petId: "pet-" + index, path: item.path, timer: 0 }),
      seed: 4810 + index,
    });
    assertEqual(game.spriteId(), item.sprite, item.name + " adult form still loads and stays playable");
    assertEqual(game.el("hobbyCard").hidden, false, item.name + " shows the Hobby: Painting card");
    assertEqual(game.text("petHobbyBtn"), "Start painting", item.name + " offers Start painting");
    assertTrue(game.el("gameTip").innerHTML.includes(HOBBY.tip), "the Guide explains the hobby");
    game.click("petHobbyBtn");
    assertEqual(game.snapshot().hobby.active, true, item.name + " adult form can start painting");
    assertEqual(game.snapshot().stage, "adult", item.name + " stays the same adult form");
  });

  const angel = makeGame({
    save: baseSave({
      stage: "angel", path: ["good", "mixed", "poor"], care: 0, joy: 0, timer: 0,
      zeroTime: FACTS.timers.sickToAngelSeconds,
    }),
    seed: 4820,
  });
  assertEqual(angel.snapshot().stage, "angel", "angel save loads");
  assertEqual(angel.el("hobbyCard").hidden, true, "an angel has no Hobby card");
  angel.click("petHobbyBtn");
  assertEqual(angel.snapshot().hobby.active, false, "an angel cannot paint");
}

function completePaintingOnceAddsJoyAndCounts() {
  // A complete adult activity: 9 s of painting, 3 visible dabs, one Joy reward,
  // repeatable, and a keepsake every 3 finished paintings.
  const game = makeGame({
    save: baseSave({ name: "Pip", petId: "pet-pip", care: 90, joy: 70, age: 100 }),
    seed: 4830,
  });
  const joyStart = game.snapshot().joy;
  assertEqual(game.text("petHobbyBtn"), "Start painting", "the card offers Start painting");
  assertEqual(game.el("hobbyKeepsake").hidden, true, "no keepsake before the first milestone");
  assertEqual(game.el("hobbyArt").dataset.strokes, "0", "the blank canvas starts with no dabs");
  assertEqual(game.el("gameHobby").hidden, true, "no easel before painting starts");

  game.click("petHobbyBtn");
  assertEqual(hobbyOf(game).active, true, "Start painting begins the hobby");
  assertEqual(hobbyOf(game).progress, 0, "a new painting starts from the first stroke");
  assertEqual(storedSave(game).hobby.active, true, "the saved pet records the painting underway");
  assertEqual(game.text("gameMsg"), "Let's paint!", "starting gives a friendly cue");
  assertEqual(game.text("petHobbyBtn"), "Pause painting", "the button changes to Pause painting");
  assertTrue(game.text("hobbyStatus").includes("is painting"), "the card explains the pet is painting");
  assertEqual(game.el("gameHobby").hidden, false, "the Play display shows the easel");
  assertEqual(game.el("gameLcd").dataset.hobby, "1", "the display marks the hobby state");
  assertEqual(game.text("gameHobbyCue"), "Painting 0/3", "the calm painting cue starts at 0 of 3 strokes");

  game.advance(2.9);
  assertEqual(hobbyOf(game).active, true, "painting is still underway before the first stroke");
  close(hobbyOf(game).progress, 2.9, 0.15, "progress builds toward the first stroke");
  assertEqual(game.el("gameHobby").dataset.strokes, "0", "no dab shows before the first stroke completes");
  assertEqual(game.snapshot().joy < joyStart, true, "normal Joy decay still runs during painting");
  assertEqual(hobbyOf(game).sessions, 0, "no finished painting before 9 s");

  game.advance(0.2);
  close(hobbyOf(game).progress, 3.1, 0.15, "progress reaches the first stroke");
  assertEqual(game.el("gameHobby").dataset.strokes, "1", "the first dab appears on the easel");
  assertEqual(game.el("hobbyArt").dataset.strokes, "1", "the first dab appears on the card");
  assertEqual(game.el("gameLcd").dataset.hobbyStrokes, "1", "the display reports one stroke");
  assertEqual(game.text("gameHobbyCue"), "Painting 1/3", "the cue counts the first stroke");
  assertTrue(game.el("gamePetWrap").className.includes("pop"), "the pet pops to demonstrate the dab");
  assertEqual(hobbyOf(game).sessions, 0, "still no reward after one stroke");

  game.advance(3.0);
  assertEqual(game.el("gameHobby").dataset.strokes, "2", "the second dab appears at the second stroke");
  assertEqual(game.text("gameHobbyCue"), "Painting 2/3", "the cue counts the second stroke");
  assertEqual(hobbyOf(game).sessions, 0, "still no reward after two strokes");

  game.advance(2.7);
  assertEqual(hobbyOf(game).active, true, "painting finishes at 9 s, not before");
  assertEqual(hobbyOf(game).sessions, 0, "no reward before the painting is complete");

  game.advance(0.2);
  assertEqual(hobbyOf(game).sessions, 1, "the finished painting counts once");
  assertEqual(hobbyOf(game).active, false, "the painting ends when it is complete");
  assertEqual(hobbyOf(game).progress, 0, "the canvas clears for the next picture");
  assertEqual(game.text("gameMsg"), "A little masterpiece!", "completion flashes a kind message");
  assertTrue(game.el("gameMsg").className.includes("cheer"), "completion is celebrated");
  assertEqual(game.el("gameHobby").hidden, true, "the easel hides after completion");
  assertEqual(game.el("gameLcd").dataset.hobby, "0", "the display clears the hobby state");
  assertEqual(game.el("hobbyKeepsake").hidden, true, "one painting is not a keepsake yet");
  assertEqual(game.text("hobbyProgress"),
    "Finished paintings: 1 · Keepsakes: 0 · Next keepsake in 2 paintings.",
    "the card shows progress toward the next keepsake");
  assertEqual(game.text("petHobbyBtn"), "Start painting", "the card offers another painting");
  close(game.snapshot().joy, joyStart - 1.3 * 9.1 + HOBBY.joyGain, 0.6,
    "one +5 Joy reward for the finished painting");
  assertEqual(storedSave(game).hobby.sessions, 1, "the finished painting is saved");

  // Repeatable without a daily streak: the next two paintings need no wait or return.
  game.click("petHobbyBtn");
  game.advance(9.1);
  assertEqual(hobbyOf(game).sessions, 2, "a second painting finishes");
  assertEqual(game.text("gameMsg"), HOBBY.doneMessage, "a normal finish flashes the kind message");
  assertEqual(game.el("hobbyKeepsake").hidden, true, "two paintings are not a keepsake yet");
  game.click("petHobbyBtn");
  game.advance(9.1);
  assertEqual(hobbyOf(game).sessions, 3, "a third painting finishes");
  assertEqual(game.text("gameMsg"), "New keepsake: First painting!", "the third painting celebrates the keepsake");
  assertEqual(HOBBY.keepsakeMessage, "New keepsake: First painting!", "the keepsake message matches the rules");
  assertEqual(game.el("hobbyKeepsake").hidden, false, "the keepsake becomes visible on the card");
  assertEqual(game.text("hobbyKeepsake"), "Keepsake: First painting ★", "the keepsake is named on the card");
  assertEqual(game.text("hobbyProgress"),
    "Finished paintings: 3 · Keepsakes: 1 · Next keepsake in 3 paintings.",
    "the card shows the keepsake count and the next milestone");
  assertEqual(storedSave(game).hobby.sessions, 3, "keepsake progress is saved on the pet");
  assertEqual(game.snapshot().stage, "adult", "painting never changes the adult form");
  assertEqual(game.snapshot().path.join(","), "mixed,mixed,good", "painting never changes grades or route");
  assertTrue(game.snapshot().joy <= JOY_MAX, "Joy never passes its cap");
}

function persistsProgressWithoutDuplicateRewardsOnReload() {
  // Reload keeps mid-painting progress; reward is granted once and never again,
  // and offline catch-up never advances the painting or grants retroactive Joy.
  const storage = makeStorage();
  storage.setItem(SAVE_KEY, JSON.stringify(baseSave({
    name: "Pip", petId: "pet-pip", care: 95, joy: 92, age: 100, savedAt: DAY,
  })));
  const game = makeGame({ storage: storage, seed: 4840 });
  game.click("petHobbyBtn");
  game.advance(4.2);
  close(hobbyOf(game).progress, 4.2, 0.15, "mid-painting progress after 4.2 s");
  assertEqual(hobbyOf(game).sessions, 0, "no reward mid-painting");
  assertEqual(game.el("gameHobby").dataset.strokes, "1", "one dab is saved mid-painting");
  game.flush();
  const saved = storedSave(game);
  assertEqual(saved.hobby.active, true, "the saved pet keeps the painting active");
  assertEqual(saved.hobby.sessions, 0, "the saved pet has no reward yet");
  close(saved.hobby.progress, 4.2, 0.05, "the saved pet keeps the painting progress");
  const joyBeforeReload = game.snapshot().joy;

  // Reopen 10 s later: normal offline decay runs, but the painting does not advance and pays no reward.
  const reopened = makeGame({
    storage: storage,
    now: DAY + 14200,
    seed: 4841,
  });
  assertEqual(hobbyOf(reopened).active, true, "reload keeps the painting active");
  close(hobbyOf(reopened).progress, 4.2, 0.05, "reload keeps the saved painting progress");
  assertEqual(hobbyOf(reopened).sessions, 0, "reload grants no duplicate or retroactive reward");
  close(reopened.snapshot().joy, joyBeforeReload - 1.3 * 10, 0.6,
    "only normal offline Joy decay runs; the hobby adds no reward while closed");
  assertEqual(reopened.text("gameHobbyCue"), "Painting 1/3", "the reloaded easel shows the saved stroke");

  // Finish live: exactly one reward for this painting.
  const joyAtReopen = reopened.snapshot().joy;
  reopened.advance(4.9);
  assertEqual(hobbyOf(reopened).sessions, 1, "the painting finishes once after reload");
  assertEqual(hobbyOf(reopened).active, false, "the finished painting is no longer active");
  assertEqual(hobbyOf(reopened).progress, 0, "the finished painting clears progress");
  assertEqual(reopened.text("gameMsg"), HOBBY.doneMessage, "the finish flashes the kind message");
  close(reopened.snapshot().joy, joyAtReopen - 1.3 * 4.9 + HOBBY.joyGain, 0.5,
    "the reloaded painting pays +5 Joy exactly once");
  reopened.flush();
  const afterFinish = storedSave(reopened);

  // Reload again with no time passed: the reward is not granted twice.
  const again = makeGame({ storage: storage, now: reopened.clock.ms, seed: 4842 });
  assertEqual(hobbyOf(again).sessions, 1, "a second reload keeps one finished painting");
  assertEqual(hobbyOf(again).active, false, "a second reload does not restart the painting");
  close(again.snapshot().joy, afterFinish.joy, 0.05, "a reload never pays the Joy reward twice");
  again.advance(1);
  close(hobbyOf(again).sessions, 1, 0, "live time after reload adds no duplicate painting");
  close(again.snapshot().joy, afterFinish.joy - 1.3, 0.35, "only normal decay runs after reload");
}

function interruptionAndReturnToNormalCare() {
  // Play, Feed, Pause, sleep, sickness, daycare and the angel all interrupt or pause
  // the activity safely, and normal care keeps working with no penalty.
  const game = makeGame({
    save: baseSave({ name: "Pip", petId: "pet-pip", care: 90, joy: 80, sleepiness: 0, age: 100 }),
    seed: 4850,
  });
  game.click("petHobbyBtn");
  game.advance(1.5);
  const beforePlay = hobbyOf(game).progress;
  close(beforePlay, 1.5, 0.15, "painting advances before Play");

  // Play starts a normal rhythm round; painting waits during the round, with no penalty.
  const careBeforePlay = game.snapshot().care;
  game.click("gamePlay");
  game.advance(1.0);
  close(hobbyOf(game).progress, beforePlay, 0.15, "painting waits during a Play round");
  assertTrue(hobbyOf(game).active, "a Play round does not cancel the painting");
  assertTrue(game.text("hobbyStatus").includes("Painting waits for Play to finish"),
    "the card explains painting waits for Play");
  assertTrue(game.snapshot().care < careBeforePlay - 3, "Play still works and costs its normal Care");
  game.tapPet();
  game.tapPet();
  game.tapPet();
  game.advance(0.3);
  assertTrue(game.snapshot().joy > 0, "the Play round still gives its normal Joy");
  game.advance(0.5);
  assertTrue(hobbyOf(game).progress > beforePlay, "painting resumes after the Play round");

  // Feed still works as normal care and does not stop the painting.
  const progressBeforeFeed = hobbyOf(game).progress;
  game.click("gameFeed");
  assertEqual(game.snapshot().fullness, FACTS.stomach.mealSize, "Feed works during a painting");
  assertTrue(hobbyOf(game).active, "Feed does not cancel the painting");
  game.advance(0.5);
  assertTrue(hobbyOf(game).progress > progressBeforeFeed, "painting continues after a normal Feed");

  // Pause painting keeps progress; Keep painting continues from the same stroke.
  game.click("petHobbyBtn");
  assertEqual(hobbyOf(game).active, false, "Pause painting stops the activity");
  const pausedAt = hobbyOf(game).progress;
  assertTrue(pausedAt > 0, "pause keeps the progress made so far");
  assertEqual(game.text("gameMsg"), "Painting paused.", "pausing is calm, not a failure");
  assertEqual(game.text("petHobbyBtn"), "Keep painting", "the card offers Keep painting");
  assertTrue(game.text("hobbyStatus").includes("paused the painting at"), "the card explains the pause");
  assertEqual(game.el("gameHobby").hidden, true, "the easel hides while paused");
  game.advance(2);
  close(hobbyOf(game).progress, pausedAt, 0.05, "paused painting makes no progress");
  game.click("petHobbyBtn");
  assertEqual(hobbyOf(game).active, true, "Keep painting resumes the activity");
  assertEqual(game.text("gameMsg"), "Back to painting!", "resuming has a friendly cue");
  game.advance(1);
  assertTrue(hobbyOf(game).progress > pausedAt, "resumed painting continues from the same stroke");
  game.click("petHobbyBtn"); // pause again before the next checks

  // Sleep pauses painting; waking resumes the same stroke.
  const sleeper = makeGame({
    save: baseSave({ name: "Sleeper", petId: "pet-sleeper", care: 90, joy: 80, sleepiness: 99.5 }),
    seed: 4851,
  });
  sleeper.click("petHobbyBtn");
  sleeper.advance(0.7);
  assertEqual(sleeper.snapshot().asleep, true, "the pet falls asleep on its normal nap timer");
  const sleepProgress = hobbyOf(sleeper).progress;
  assertTrue(sleepProgress > 0 && sleepProgress < 1, "painting pauses when sleep starts");
  assertEqual(sleeper.text("gameHobbyCue"), "Painting paused", "the easel explains the pause");
  assertTrue(sleeper.text("hobbyStatus").includes("is asleep. Painting waits until"), "the card explains sleep");
  sleeper.advance(5);
  close(hobbyOf(sleeper).progress, sleepProgress, 0.05, "painting makes no progress during a nap");
  assertTrue(hobbyOf(sleeper).active, "a nap pauses painting instead of cancelling it");
  sleeper.tapPet();
  assertEqual(sleeper.snapshot().asleep, false, "waking the pet works normally");
  sleeper.advance(1);
  assertTrue(hobbyOf(sleeper).progress > sleepProgress, "painting resumes when the pet wakes");

  // Sickness pauses painting; normal Feed and digestion restore care and painting resumes.
  const sick = makeGame({
    save: baseSave({ name: "Sick", petId: "pet-sick", care: 0.4, joy: 80, zeroTime: 0 }),
    seed: 4852,
  });
  sick.click("petHobbyBtn");
  sick.advance(1);
  assertEqual(sick.snapshot().care, 0, "Care reaches 0 and the pet is sick");
  assertTrue(sick.snapshot().zeroTime > 0, "the sick clock runs");
  const sickProgress = hobbyOf(sick).progress;
  sick.advance(2);
  close(hobbyOf(sick).progress, sickProgress, 0.15, "painting pauses while the pet is sick");
  assertTrue(sick.text("hobbyStatus").includes("needs care first"), "the card asks for normal care");
  sick.click("gameFeed");
  sick.advance(1);
  assertTrue(sick.snapshot().care > 0, "Feed and digestion restore Care");
  assertTrue(hobbyOf(sick).progress > sickProgress, "painting resumes after normal care");

  // Daycare pauses the painting and keeps its progress; Resume plus Keep painting continues.
  const rest = makeGame({
    save: baseSave({ name: "Rest", petId: "pet-rest", care: 90, joy: 80 }),
    seed: 4853,
  });
  rest.click("petHobbyBtn");
  rest.advance(2);
  const beforeDaycare = hobbyOf(rest).progress;
  rest.click("gameDaycareBtn");
  assertEqual(rest.snapshot().daycare, true, "daycare starts normally");
  assertEqual(hobbyOf(rest).active, false, "daycare pauses the painting");
  close(hobbyOf(rest).progress, beforeDaycare, 0.05, "daycare keeps the painting progress");
  assertEqual(rest.el("petHobbyBtn").disabled, true, "the hobby button rests during daycare");
  rest.advance(10);
  close(hobbyOf(rest).progress, beforeDaycare, 0.05, "painting makes no progress in daycare");
  rest.click("gameResume");
  assertEqual(rest.el("petHobbyBtn").disabled, false, "the hobby button returns after Resume");
  assertEqual(rest.text("petHobbyBtn"), "Keep painting", "the card offers Keep painting after daycare");
  rest.click("petHobbyBtn");
  rest.advance(1);
  assertTrue(hobbyOf(rest).progress > beforeDaycare, "painting resumes after daycare");

  // The angel clears active progress, and a new egg clears the whole hobby.
  const angel = makeGame({
    save: baseSave({ name: "Gone", petId: "pet-gone", care: 0.2, joy: 80, zeroTime: 0 }),
    seed: 4854,
  });
  angel.click("petHobbyBtn");
  angel.advance(9);
  assertEqual(angel.snapshot().stage, "angel", "Care 0 for 8 s still becomes an angel");
  assertEqual(hobbyOf(angel).active, false, "the angel clears active painting");
  assertEqual(hobbyOf(angel).progress, 0, "the angel clears painting progress");
  assertEqual(angel.el("hobbyCard").hidden, true, "an angel has no hobby card");

  const restart = makeGame({
    save: baseSave({ name: "Fresh", petId: "pet-fresh", care: 90, joy: 75 }),
    seed: 4855,
  });
  restart.click("petHobbyBtn");
  restart.advance(9.1);
  assertEqual(hobbyOf(restart).sessions, 1, "the adult finished a painting before the new egg");
  restart.click("gameFresh");
  assertEqual(restart.el("newEggConfirm").hidden, false, "a new egg still asks first");
  restart.click("newEggOk");
  assertEqual(restart.snapshot().stage, "egg", "the new egg starts");
  assertEqual(JSON.stringify(hobbyOf(restart)), JSON.stringify({ active: false, progress: 0, sessions: 0 }),
    "a new egg clears the hobby");
}

function noDailyStreakAndKeepsakeProgressSurviveDays() {
  // No required daily streak: keepsake progress does not decay or reset over days.
  assertEqual(HOBBY.dailyStreak, false, "the rules record that no daily streak is required");
  const storage = makeStorage();
  storage.setItem(SAVE_KEY, JSON.stringify(baseSave({
    name: "Pat", petId: "pet-pat", care: 90, joy: 85, savedAt: DAY,
  })));
  const game = makeGame({ storage: storage, seed: 4860 });
  game.click("petHobbyBtn");
  game.advance(9.1);
  assertEqual(hobbyOf(game).sessions, 1, "one painting finishes");
  assertEqual(Object.keys(storedSave(game).hobby).sort().join(","), "active,progress,sessions",
    "saved hobby keeps only progress fields and no streak field");
  game.click("gameDaycareBtn");
  game.flush();

  // Three days pass in daycare (no decay); keepsake progress and the hobby are unchanged.
  const later = makeGame({ storage: storage, now: DAY + 3 * DAY_MS, seed: 4861 });
  assertEqual(later.snapshot().daycare, true, "the pet rested in daycare over the days");
  assertEqual(hobbyOf(later).sessions, 1, "paintings are not reset after days away");
  assertEqual(hobbyOf(later).active, false, "the hobby waits after days away");
  assertEqual(later.text("hobbyProgress"),
    "Finished paintings: 1 · Keepsakes: 0 · Next keepsake in 2 paintings.",
    "keepsake progress is kept across days with no streak");
  assertEqual(later.el("hobbyKeepsake").hidden, true, "no keepsake is lost or granted by time");
  later.click("gameResume");
  later.click("petHobbyBtn");
  later.advance(9.1);
  assertEqual(hobbyOf(later).sessions, 2, "another painting finishes after days away");
  later.click("petHobbyBtn");
  later.advance(9.1);
  assertEqual(hobbyOf(later).sessions, 3, "the third painting still earns the keepsake");
  assertEqual(later.el("hobbyKeepsake").hidden, false, "the keepsake appears with no streak required");
  assertEqual(later.text("hobbyKeepsake"), "Keepsake: First painting ★", "the keepsake name is visible");
}

async function existingPetsStayCompatibleAndSavesKeepHobby() {
  // Older saves without hobby load cleanly; export, import and recovery copies keep hobby progress.
  const oldStorage = makeStorage();
  const oldAdult = baseSave({ name: "Old", petId: "pet-old", care: 80, joy: 70, savedAt: DAY });
  assertTrue(!("hobby" in oldAdult), "the older adult save has no hobby field");
  oldStorage.setItem(SAVE_KEY, JSON.stringify(oldAdult));
  const oldGame = makeGame({ storage: oldStorage, seed: 4870 });
  assertEqual(JSON.stringify(hobbyOf(oldGame)), JSON.stringify({ active: false, progress: 0, sessions: 0 }),
    "an older adult save loads with 0 paintings and no active hobby");
  assertEqual(oldGame.el("hobbyCard").hidden, false, "the adult pet gets the hobby card without a prompt");
  oldGame.click("gameFeed");
  assertEqual(oldGame.snapshot().fullness, FACTS.stomach.mealSize, "the older pet still plays normally");
  oldGame.click("petHobbyBtn");
  assertEqual(hobbyOf(oldGame).active, true, "an older adult can start painting");
  oldGame.flush();
  assertEqual(storedSave(oldGame).hobby.active, true, "the migrated save records the hobby");

  const oldYoung = makeGame({
    storage: (() => {
      const s = makeStorage();
      const save = baseSave({ stage: "baby", timer: 20, path: [], care: 70, joy: 60 });
      delete save.hobby;
      s.setItem(SAVE_KEY, JSON.stringify(save));
      return s;
    })(),
    seed: 4871,
  });
  assertEqual(oldYoung.snapshot().stage, "baby", "an older young save still loads");
  assertEqual(JSON.stringify(hobbyOf(oldYoung)), JSON.stringify({ active: false, progress: 0, sessions: 0 }),
    "a younger pet loads with a clean hobby");

  // Export carries the hobby fields, and import restores them with no duplicate reward.
  const exportStorage = makeStorage();
  exportStorage.setItem(SAVE_KEY, JSON.stringify(baseSave({
    name: "Painter", petId: "pet-painter", care: 90, joy: 80, savedAt: DAY,
  })));
  const painter = makeGame({ storage: exportStorage, seed: 4872 });
  painter.click("petHobbyBtn");
  painter.advance(4.2);
  painter.click("petHobbyBtn"); // pause to save a clean mid-stroke state
  const painterHobby = hobbyOf(painter);
  assertEqual(painterHobby.active, false, "the painting is paused before export");
  assertTrue(painterHobby.progress > 4, "paused progress is kept for export");
  openGrownup(painter);
  painter.click("saveExportBtn");
  const download = lastDownload(painter);
  const text = painter.blobText(download.href);
  const envelope = JSON.parse(text);
  close(envelope.pet.hobby.progress, painterHobby.progress, 0.05, "an exported save keeps hobby progress");
  assertEqual(envelope.pet.hobby.sessions, 0, "an exported save keeps the completed painting count");

  const target = makeGame({
    save: baseSave({ name: "Other", petId: "pet-other", care: 80, joy: 70, savedAt: DAY }),
    seed: 4873,
  });
  openGrownup(target);
  await pickFile(target, text);
  assertEqual(target.el("savePreview").hidden, false, "the imported hobby file opens the preview");
  target.click("savePreviewConfirm");
  assertEqual(target.el("savePreview").hidden, true, "Replace pet closes the preview");
  assertEqual(target.snapshot().name, "Painter", "the hobby pet is restored");
  assertEqual(hobbyOf(target).active, painterHobby.active, "import keeps the hobby active flag");
  assertEqual(hobbyOf(target).sessions, painterHobby.sessions, "import keeps the completed painting count");
  close(hobbyOf(target).progress, painterHobby.progress, 0.001, "import keeps the hobby progress");
  const joyAfterImport = target.snapshot().joy;
  target.advance(1);
  assertTrue(hobbyOf(target).active === false, "a paused imported painting stays paused");
  close(target.snapshot().joy, joyAfterImport - 1.3, 0.35, "the import grants no duplicate reward");
  target.click("petHobbyBtn");
  target.advance(1);
  assertTrue(hobbyOf(target).progress > painterHobby.progress, "the imported pet keeps painting from the saved stroke");

  // Recovery snapshots keep the hobby fields too.
  const recovery = SF.buildRecoverySnapshot({
    pet: envelope.pet,
    memories: { v: FACTS.memories.version, list: [] },
    collection: { v: 1, forms: [], visits: {} },
    reason: "before-import",
    id: "rec-hobby",
    summary: "Hobby check",
    savedAt: DAY,
  });
  assertTrue(!!recovery, "a recovery snapshot is built");
  assertEqual(JSON.stringify(recovery.pet.hobby), JSON.stringify(envelope.pet.hobby),
    "recovery copies keep the hobby fields");

  // Simulation and replay compatibility: hobby is cloned by step and optional in snapshots.
  const snap = painter.snapshot();
  const directPet = JSON.parse(JSON.stringify(snap));
  const direct = Sim.step({ pet: directPet, care: snap.care, joy: snap.joy }, FACTS, 1);
  assert.notStrictEqual(direct.state.pet.hobby, directPet.hobby, "Simulation step clones the hobby data");
  assertEqual(JSON.stringify(direct.state.pet.hobby), JSON.stringify(directPet.hobby),
    "Simulation step does not change hobby progress");
  const validated = Replay.validateSnapshot(baseSave({ care: 60, joy: 60, hobby: { active: true, progress: 4.5, sessions: 2 } }), FACTS);
  assertEqual(validated.hobby.progress, 4.5, "replay accepts an adult save with the hobby progress");
  assertEqual(validated.hobby.sessions, 2, "replay accepts an adult save with keepsake progress");
  const oldValidated = Replay.validateSnapshot(baseSave({ care: 60, joy: 60 }), FACTS);
  assertEqual(oldValidated.hobby, undefined, "an older snapshot without hobby still validates unchanged");
  assert.throws(() => Replay.validateSnapshot(baseSave({ care: 60, joy: 60, hobby: { active: true, progress: 9, sessions: 0 } }), FACTS),
    /hobby\.progress/, "replay rejects a hobby progress at or past a finished painting");
  assert.throws(() => Replay.validateSnapshot(baseSave({ stage: "baby", timer: 20, path: [], care: 60, joy: 60, hobby: { active: true, progress: 0, sessions: 0 } }), FACTS),
    /hobby\.active/, "replay rejects an active hobby on a younger pet");
  const prepared = Replay.prepareSnapshot(baseSave({ care: 60, joy: 60 }), FACTS);
  assertEqual(JSON.stringify(prepared.pet.hobby), JSON.stringify({ active: false, progress: 0, sessions: 0 }),
    "an older replay snapshot without hobby gets a clean hobby");

  // Offline-first assets and unchanged sprite count.
  // tamaphony-v53 shipped the hobby; later releases move the cache forward.
  const cacheName = (/const CACHE = "([^"]+)"/.exec(SW) || [])[1] || "";
  assertTrue(/^tamaphony-v\d+$/.test(cacheName) && cacheName >= "tamaphony-v53",
    "the service worker cache is v53 or newer for offline play");
  assertTrue(SW.includes('"./lcd-demo.html"') && SW.includes('"./rules.js"'), "offline assets still include the game page and rules");
  assertEqual(MANIFEST.sprites.length, 126, "the sprite count stays 126 with the evolution tree intact");
  assertTrue(HTML.includes("min-height: 44px; padding: 6px 14px") || HTML.includes(".hobby-btn { justify-self: start; min-height: 44px"),
    "the hobby button keeps a 44 px tap target");
}

function childCuesAndKindCopy() {
  // Child play check: the pet demonstrates the activity, dabs grow, participation is
  // celebrated, pausing is always allowed, and no copy punishes or scores mistakes.
  const game = makeGame({
    save: baseSave({ name: "Pip", petId: "pet-pip", care: 90, joy: 80 }),
    seed: 4880,
  });
  assertEqual(game.text("petHobbyBtn"), "Start painting", "start label is a clear action");
  assertTrue(HTML.includes('id="hobbyArt"'), "the Hobby card shows a picture canvas");
  assertTrue(HTML.includes('id="gameHobby"'), "the Play display shows the pet's easel");
  assertTrue(HTML.includes('id="gameHobbyCue"'), "the Play display has a calm painting cue");
  game.click("petHobbyBtn");
  assertEqual(game.text("gameHobbyCue"), "Painting 0/3", "the cue uses the pet's progress, not a score");
  assertEqual(game.el("gameLcd").dataset.hobby, "1", "the easel state is marked for the pet to show");
  assertEqual(game.el("gameHobby").hidden, false, "the pet's easel is visible while painting");

  game.advance(3.1);
  assertEqual(game.el("gameHobby").dataset.strokes, "1", "the pet shows its first dab on the easel");
  assertEqual(game.el("hobbyArt").dataset.strokes, "1", "the card picture grows with the first dab");
  assertTrue(game.el("gamePetWrap").className.includes("pop"), "the pet pops to demonstrate each dab");
  game.advance(3.1);
  assertEqual(game.el("gameHobby").dataset.strokes, "2", "the pet shows its second dab");
  assertEqual(game.text("gameHobbyCue"), "Painting 2/3", "the cue follows the demonstration");

  // Every message and label a child can see is kind and free of scores or streak pressure.
  const uiCopy = [
    game.text("hobbyStatus"), game.text("hobbyProgress"), game.text("petHobbyBtn"),
    game.text("gameHobbyCue"), game.text("gameMsg"),
    HOBBY.tip, HOBBY.startLabel, HOBBY.pauseLabel, HOBBY.continueLabel,
    HOBBY.activeCue, HOBBY.pausedCue, HOBBY.doneMessage, HOBBY.keepsakeMessage,
    "Keepsake: " + HOBBY.keepsakeName,
  ].join(" ").toLowerCase();
  KIND_COPY_FORBIDDEN.forEach((word) => {
    assertTrue(!uiCopy.includes(word), "hobby copy must stay kind and score-free: " + word);
  });

  // Pausing is obvious and always allowed; there is no mistake or lost reward.
  game.click("petHobbyBtn");
  assertEqual(game.text("petHobbyBtn"), "Keep painting", "the pause button is clear and easy to undo");
  assertEqual(game.text("gameMsg"), "Painting paused.", "pausing is stated calmly");
  const progress = hobbyOf(game).progress;
  game.click("petHobbyBtn");
  game.advance(1);
  assertTrue(hobbyOf(game).progress > progress, "continuing after a pause has no penalty");
  game.advance(2);
  assertEqual(hobbyOf(game).sessions, 1, "the painting finishes after pausing and continuing");
  assertEqual(game.text("hobbyProgress"),
    "Finished paintings: 1 · Keepsakes: 0 · Next keepsake in 2 paintings.",
    "the child sees the next keepsake, not a score or grade");
  assertEqual(game.text("gameMsg"), "A little masterpiece!", "participation is celebrated with kind words");
}

const JOY_MAX = FACTS.gauges.joy.max;

scenario("adult-only hobby keeps every adult form playable", adultOnlyHobbyAndAllFormsStayPlayable);
scenario("a complete adult activity gives one reward, repeats, and earns a keepsake", completePaintingOnceAddsJoyAndCounts);
scenario("progress persists across reload with no duplicate or retroactive reward", persistsProgressWithoutDuplicateRewardsOnReload);
scenario("interruption pauses safely and returns to normal care", interruptionAndReturnToNormalCare);
scenario("no daily streak is required and keepsake progress survives days", noDailyStreakAndKeepsakeProgressSurviveDays);
scenario("existing pets stay compatible and save files keep the hobby", existingPetsStayCompatibleAndSavesKeepHobby);
scenario("the pet demonstrates the activity and copy celebrates without scores", childCuesAndKindCopy);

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
    console.error(`\n${failed} of ${scenarios.length} hobby scenarios failed.`);
    process.exit(1);
  }
  console.log(`\nAll ${scenarios.length} hobby scenarios passed.`);
})();
