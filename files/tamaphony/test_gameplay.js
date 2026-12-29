#!/usr/bin/env node
// Gameplay regression tests for Issue #32.
//
// These tests run the real Play script from lcd-demo.html in a small Node
// harness with isolated saves, a controlled clock and seeded randomness.
// They drive the real controls and check saves, visible text and sprites.
//
// Run from the repository root:
//   node files/tamaphony/test_gameplay.js

"use strict";
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { createGame, makeStorage, RULES, MANIFEST, SAVE_KEY } = require("./game_harness.js");

const FACTS = RULES.facts;
const GRADES = FACTS.grades.scale;
const THRESHOLDS = FACTS.grades.minimumAverageCare;
const SAVE_VERSION = FACTS.save.version;
const STAGE_ROUTE = FACTS.progression.routeLengthByStage;
const STAGE_NAMES = Object.keys(FACTS.stages);
const SPRITES = new Map(MANIFEST.sprites.map((sprite) => [sprite.id, sprite]));
const LINEAGES = Object.entries(FACTS.lineages);
const DAY = 1700000000000;

function close(actual, expected, tolerance, label) {
  if (!Number.isFinite(actual) || Math.abs(actual - expected) > tolerance) {
    throw new Error(`${label}: expected ${expected} ± ${tolerance}, got ${actual}`);
  }
}

function assertTrue(value, label) {
  if (!value) throw new Error(label);
}

function assertEqual(actual, expected, label) {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

function assertGrade(scenarioName, actual, expected) {
  if (actual !== expected) {
    throw new Error(`${scenarioName}: expected grade ${expected}, got ${actual}`);
  }
}

function gradeFor(average) {
  return GRADES.find((grade) => average >= THRESHOLDS[grade]) || "poor";
}

function lineageForEgg(egg) {
  const entry = LINEAGES.find(([, cfg]) => cfg.egg === egg);
  if (!entry) throw new Error("unknown egg " + egg);
  return entry[0];
}

function assertPathValid(state, label) {
  assertTrue(STAGE_NAMES.includes(state.stage), `${label}: invalid stage ${state.stage}`);
  const expectedLength = STAGE_ROUTE[state.stage];
  assertTrue(Array.isArray(state.path), `${label}: path must be an array`);
  if (expectedLength !== undefined) {
    assertEqual(state.path.length, expectedLength, `${label}: path length for ${state.stage}`);
  }
  state.path.forEach((grade, index) => {
    assertTrue(GRADES.includes(grade), `${label}: unknown grade at path ${index}`);
  });
}

function assertSpriteValid(game, state, label) {
  const spriteId = game.spriteId();
  assertTrue(!!spriteId, `${label}: missing sprite src`);
  const entry = SPRITES.get(spriteId);
  assertTrue(!!entry, `${label}: sprite ${spriteId} is not in manifest.json`);
  const spriteFile = path.join(__dirname, entry.file);
  assertTrue(fs.existsSync(spriteFile), `${label}: missing sprite file ${entry.file}`);
  const live = game.text("gameLive");
  if (entry.stage === "state") {
    assertTrue(
      (spriteId === FACTS.states.sickSprite && live === "SICK") ||
        (spriteId === FACTS.states.angelSprite && live === "GAME OVER"),
      `${label}: state sprite ${spriteId} does not match live pill ${live}`
    );
    return;
  }
  assertEqual(entry.stage, state.stage, `${label}: sprite stage for ${spriteId}`);
  if (entry.stage === "child" || entry.stage === "teen" || entry.stage === "adult") {
    if (spriteId === FACTS.special.monarch.sprite) {
      assertEqual(state.stage, "adult", `${label}: Monarch must be adult`);
      assertEqual(state.path.join("/"), "good/good/good", `${label}: Monarch path`);
    } else {
      assertEqual(entry.lineage, lineageForEgg(state.egg), `${label}: sprite lineage for ${spriteId}`);
      assertEqual(entry.path.join("/"), state.path.join("/"), `${label}: sprite path for ${spriteId}`);
    }
  }
}

function assertBounds(state, label) {
  assertTrue(Number.isFinite(state.care), `${label}: care must be finite`);
  assertTrue(Number.isFinite(state.joy), `${label}: joy must be finite`);
  assertTrue(state.care >= FACTS.gauges.care.min && state.care <= FACTS.gauges.care.max,
    `${label}: care out of bounds (${state.care})`);
  assertTrue(state.joy >= FACTS.gauges.joy.min && state.joy <= FACTS.gauges.joy.max,
    `${label}: joy out of bounds (${state.joy})`);
  assertTrue(state.timer >= -1e-6, `${label}: negative timer (${state.timer})`);
  assertTrue(state.zeroTime >= 0 && state.zeroTime <= FACTS.timers.sickToAngelSeconds + 1e-6,
    `${label}: sick clock out of bounds (${state.zeroTime})`);
  assertTrue(state.fullness >= 0 && state.fullness <= FACTS.stomach.capacity + 1e-6,
    `${label}: fullness out of bounds (${state.fullness})`);
  assertTrue(state.age >= 0, `${label}: negative age`);
  if (state.careTime < 0 || state.careSum < 0) throw new Error(`${label}: negative Care history`);
  assertTrue(state.careSum <= FACTS.gauges.care.max * state.careTime + 1e-4,
    `${label}: careSum exceeds care max * careTime`);
}

function baseSave(overrides) {
  return Object.assign(
    {
      v: SAVE_VERSION,
      egg: "egg-dawn",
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
      age: 10,
      memorial: null,
    },
    overrides || {}
  );
}

function gameFromSave(overrides, options) {
  options = options || {};
  const state = baseSave(overrides);
  const storage = options.storage || makeStorage();
  storage.setItem(SAVE_KEY, JSON.stringify(state));
  return createGame({
    storage,
    clock: options.clock || { ms: options.now === undefined ? DAY : options.now },
    seed: options.seed === undefined ? 42 : options.seed,
  });
}

function hatchFresh(options) {
  const game = createGame({
    clock: { ms: options && options.now !== undefined ? options.now : DAY },
    seed: options && options.seed !== undefined ? options.seed : 11,
  });
  game.advance(10.1);
  return game;
}

// Boundary seeds: one live tick (0.1 s) ends the stage. The saved history
// (10 s) and the final 0.1 s sample are chosen to land just above or below
// the exact 65 / 45 grade lines.
const BOUNDARY_SEEDS = [
  { name: "baby just above 65", stage: "baby", path: [], care: 65, careSum: 650.111, expect: ["good"], sprite: "child-dawn-good", next: "child" },
  { name: "baby just below 65", stage: "baby", path: [], care: 65, careSum: 649.909, expect: ["mixed"], sprite: "child-dawn-mixed", next: "child" },
  { name: "baby just above 45", stage: "baby", path: [], care: 45, careSum: 450.111, expect: ["mixed"], sprite: "child-dawn-mixed", next: "child" },
  { name: "baby just below 45", stage: "baby", path: [], care: 45, careSum: 449.909, expect: ["poor"], sprite: "child-dawn-poor", next: "child" },
  { name: "child just above 65", stage: "child", path: ["good"], care: 65, careSum: 650.111, expect: ["good", "good"], sprite: "teen-dawn-good-good", next: "teen" },
  { name: "teen just below 45", stage: "teen", path: ["mixed", "poor"], care: 45, careSum: 449.909, expect: ["mixed", "poor", "poor"], sprite: "adult-dawn-mixed-poor-poor", next: "adult" },
];

const scenarios = [];
function scenario(name, fn) {
  scenarios.push({ name, fn });
}

// ---- scenarios -----------------------------------------------------------

scenario("hatch -> feed -> mess -> clean", () => {
  const game = createGame({ clock: { ms: DAY }, seed: 11 });
  let state = game.flush();
  assertEqual(state.stage, "egg", "start stage");
  close(state.timer, FACTS.stages.egg.playSeconds, 0.05, "egg timer");
  assertEqual(game.text("gameLive"), "HATCHING", "egg live pill");
  assertSpriteValid(game, state, "egg");
  assertBounds(state, "egg");

  game.advance(10.1);
  state = game.flush();
  assertEqual(state.stage, "baby", "hatch stage");
  assertEqual(state.path.length, 0, "hatch path");
  assertEqual(game.text("gameLive"), "HAPPY", "hatch live pill");
  assertSpriteValid(game, state, "hatch");
  close(state.timer, FACTS.stages.baby.playSeconds, 0.2, "baby timer after hatch");
  assertBounds(state, "after hatch");

  game.click("gameFeed");
  assertEqual(game.el("gameMsg").textContent, FACTS.checkpoints.messages.feed, "first Feed flash");
  assertEqual(game.save().feedCount, 1, "feed count after 1 feed");
  game.click("gameFeed");
  assertEqual(game.save().feedCount, 2, "feed count after 2 feeds");
  game.click("gameFeed");
  state = game.save();
  assertEqual(state.dirty, true, "mess after 3 feeds");
  assertEqual(state.feedCount, 0, "feed count resets on mess");
  assertEqual(state.messAwakeTime, 0, "a new mess starts mess awake time at 0");
  assertEqual(state.fullness, FACTS.stomach.capacity, "fullness after 3 feeds");
  assertEqual(game.el("gameMess").hidden, false, "mess pile visible");
  assertEqual(game.el("gameMsg").textContent, "Yum! Uh oh...", "mess flash");
  assertSpriteValid(game, state, "messy baby");
  assertBounds(state, "messy baby");

  const beforeClean = game.flush();
  game.tapMess();
  state = game.flush();
  assertEqual(state.dirty, false, "clean clears mess");
  assertEqual(state.feedCount, 0, "clean resets feed count");
  assertEqual(state.messAwakeTime, 0, "clean resets mess awake time");
  assertEqual(game.el("gameMess").hidden, true, "mess pile hidden after clean");
  assertEqual(game.el("gameMsg").textContent, FACTS.checkpoints.messages.clean, "first clean flash");
  close(state.care, beforeClean.care, 1e-9, "clean must not change care");
  close(state.joy, beforeClean.joy, 1e-9, "clean must not change joy");
  assertBounds(state, "after clean");

  game.advance(15.1);
  state = game.flush();
  close(state.fullness, 0, 0.1, "digestion empties fullness");
  close(state.care, FACTS.gauges.care.max, 0.2, "digestion caps care at 100");
  assertTrue(state.care <= FACTS.gauges.care.max, "care never exceeds cap");
  assertBounds(state, "after digestion");
  assertSpriteValid(game, state, "after digestion");
});

scenario("persistent mess call on the real Play page", () => {
  const game = gameFromSave({
    stage: "baby", timer: 20, age: 15, dirty: true, feedCount: 0,
    messAwakeTime: 99.9, care: 80, joy: 70, zeroTime: 0,
  });
  assertEqual(game.flush().callReason, "", "no mess call before 100 dirty awake seconds");
  game.advance(0.1);
  let state = game.flush();
  close(state.messAwakeTime, 100, 1e-9, "mess awake time reaches 100");
  assertEqual(state.callReason, "mess", "mess call starts at 100 dirty awake seconds");
  assertEqual(state.callTime, 0, "mess call clock starts at 0");
  assertEqual(game.el("gameCall").hidden, false, "call bubble shows for the mess call");
  assertTrue(game.text("gameStatus").includes("Clean the mess!"), "status shows the mess note");
  assertTrue(!game.text("gameStatus").includes("Tap the pet to answer."), "mess call has no tap-to-answer note");

  game.advance(12);
  state = game.flush();
  assertEqual(state.callReason, "mess", "mess call persists past the 10 s give-up time");
  assertEqual(state.callTime, 0, "mess call clock stays 0 after 12 s");
  assertEqual(state.callCooldown, 0, "mess call never sets the call cooldown");
  assertTrue(game.el("gameMsg").textContent !== "Hmph.", "mess call never sulks");
  const joyBeforeTap = game.snapshot().joy;
  game.tapPet();
  assertEqual(game.snapshot().callReason, "mess", "tapping the pet does not end a mess call");
  assertEqual(game.snapshot().callCooldown, 0, "tapping during a mess call sets no cooldown");
  close(game.snapshot().joy, joyBeforeTap, 1e-9, "tapping during a mess call adds no Joy");
  assertEqual(game.el("gameCall").hidden, false, "call bubble still shows after a tap");

  game.tapMess();
  state = game.flush();
  assertEqual(state.dirty, false, "clean clears the mess");
  assertEqual(state.messAwakeTime, 0, "clean resets mess awake time");
  assertEqual(state.callReason, "", "clean ends the mess call");
  assertEqual(state.callTime, 0, "clean resets the mess call clock");
  assertEqual(state.callCooldown, 0, "clean changes no call cooldown");
  assertEqual(game.el("gameCall").hidden, true, "call bubble hides after clean");
  assertTrue(!game.text("gameStatus").includes("Clean the mess!"), "clean removes the mess note");

  const persisted = gameFromSave({
    stage: "baby", timer: 20, age: 15, dirty: true, messAwakeTime: 100,
    callReason: "mess", callTime: 0, care: 80, joy: 70,
  });
  assertEqual(persisted.flush().callReason, "mess", "a saved mess call loads");
  assertEqual(persisted.flush().messAwakeTime, 100, "a saved mess awake time loads");
  assertEqual(persisted.el("gameCall").hidden, false, "a loaded mess call shows its bubble");
  const older = baseSave({ stage: "baby", timer: 20, age: 15, dirty: true, feedCount: 2 });
  delete older.messAwakeTime;
  assertEqual(gameFromSave(older).flush().messAwakeTime, 0, "older saves load mess awake time 0");

  const wakeAtEnd = gameFromSave({
    stage: "baby", timer: 20, age: 15, dirty: true, feedCount: 0,
    messAwakeTime: 99.9, asleep: true, sleepTimer: 0.1, sleepiness: 0,
    care: 64.1, joy: 60, zeroTime: 0,
  });
  wakeAtEnd.advance(0.1);
  state = wakeAtEnd.flush();
  close(state.messAwakeTime, 99.9, 1e-9, "the Play page credits no asleep time when waking at the step end");
  assertEqual(state.asleep, false, "the Play page timer wake leaves the pet awake");
  assertEqual(state.callReason, "", "the Play page starts no mess call at 99.9 on wake");
  assertEqual(wakeAtEnd.el("gameCall").hidden, true, "the Play page call bubble stays hidden on wake");

  const sleepAtEnd = gameFromSave({
    stage: "baby", timer: 20, age: 15, dirty: true, feedCount: 0,
    messAwakeTime: 99.9, asleep: false, sleepiness: 99.9,
    care: 64.1, joy: 60, zeroTime: 0,
  });
  sleepAtEnd.advance(0.1);
  state = sleepAtEnd.flush();
  close(state.messAwakeTime, 100, 1e-9, "the Play page credits awake time before sleep starts");
  assertEqual(state.asleep, true, "the Play page starts sleep at sleepiness 100");
  assertEqual(state.callReason, "", "the Play page starts no mess call during sleep");
  assertEqual(sleepAtEnd.el("gameCall").hidden, true, "the Play page call bubble stays hidden during sleep");
});

scenario("Play cooldown and rhythm round", () => {
  const game = hatchFresh({ seed: 7 });
  const before = game.flush();
  game.click("gamePlay");
  let state = game.flush();
  close(state.playCooldown, FACTS.playLimit.cooldownSeconds, 0.05, "cooldown at round start");
  close(before.care - state.care, FACTS.play.play.careCost, 0.01, "Play Care cost");
  assertEqual(game.el("gameRhythm").hidden, false, "rhythm visible after Play");
  assertEqual(game.el("gameRhythmPrompt").textContent, FACTS.rhythm.prompt, "rhythm prompt");
  assertEqual(game.el("gameMsg").textContent, FACTS.checkpoints.messages.play, "first Play flash");
  assertBounds(state, "after Play");

  game.advance(3.1); // the 2.9 s round ends; the 8 s cooldown still runs
  const mid = game.flush();
  assertEqual(game.el("gameRhythm").hidden, true, "rhythm hidden after its round");
  assertTrue(mid.playCooldown > 0, "cooldown still active after the round");

  game.click("gamePlay");
  const refused = game.flush();
  assertEqual(game.el("gameMsg").textContent, FACTS.playLimit.message, "refused Play message");
  close(refused.care, mid.care, 1e-9, "refused Play must not change Care");
  close(refused.joy, mid.joy, 1e-9, "refused Play must not change Joy");
  close(refused.sleepiness, mid.sleepiness, 1e-9, "refused Play must not add sleepiness");
  close(refused.playCooldown, mid.playCooldown, 1e-9, "refused Play must not reset cooldown");
  assertEqual(game.el("gameRhythm").hidden, true, "refused Play starts no round");

  game.advance(5.1);
  const ready = game.flush();
  close(ready.playCooldown, 0, 1e-6, "cooldown ends after 8 s");
  const beforeSecond = ready;
  game.click("gamePlay");
  state = game.flush();
  close(state.playCooldown, FACTS.playLimit.cooldownSeconds, 0.05, "second Play cooldown");
  close(beforeSecond.care - state.care, FACTS.play.play.careCost, 0.01, "second Play Care cost");
  assertEqual(game.el("gameRhythm").hidden, false, "second rhythm visible");
  assertBounds(state, "after second Play");
});

scenario("sleep and wake", () => {
  const game = gameFromSave({ sleepiness: FACTS.sleep.sleepyAfterAwakeSeconds - 0.1, timer: 30 });
  game.advance(0.2);
  let state = game.flush();
  assertEqual(state.asleep, true, "pet falls asleep at 100 sleepy seconds");
  assertEqual(game.text("gameLive"), "ASLEEP", "sleep live pill");
  close(state.sleepTimer, FACTS.sleep.sleepSeconds, 0.2, "nap length");
  assertEqual(game.el("gameLcd").dataset.pillow, "1", "sleep pillow is visible");

  const sleepStart = state;
  game.advance(10);
  state = game.flush();
  assertEqual(state.asleep, true, "still asleep after 10 s");
  const expectedCareDrop = FACTS.play.careDecayPerSecond * FACTS.sleep.careDecayMultiplier * 10;
  close(sleepStart.care - state.care, expectedCareDrop, 0.15, "asleep Care decay");
  assertTrue(state.joy > sleepStart.joy, "Joy refills during sleep");
  close(state.joy, Math.min(FACTS.gauges.joy.max, sleepStart.joy + FACTS.sleep.joyRefillPerSecond * 10), 0.2,
    "sleep Joy refill amount");
  close(sleepStart.timer - state.timer, 10, 0.2, "growth timer keeps counting during sleep");
  assertBounds(state, "during sleep");
  assertSpriteValid(game, state, "during sleep");

  const beforeWake = state;
  game.tapPet();
  state = game.flush();
  assertEqual(state.asleep, false, "tap wakes the pet");
  assertTrue(game.text("gameLive") !== "ASLEEP", "live pill leaves ASLEEP");
  assertEqual(game.el("gameMsg").textContent, "Grumble...", "early wake flash");
  close(beforeWake.joy - state.joy, FACTS.sleep.wakeJoyLoss, 0.05, "early wake Joy loss");
  assertBounds(state, "after wake");

  const natural = gameFromSave({ sleepiness: FACTS.sleep.sleepyAfterAwakeSeconds - 0.1 });
  natural.advance(0.2);
  assertEqual(natural.flush().asleep, true, "natural wake seed asleep");
  natural.advance(FACTS.sleep.sleepSeconds + 0.1);
  const woke = natural.flush();
  assertEqual(woke.asleep, false, "pet wakes at the end of a full nap");
  assertTrue(natural.text("gameLive") !== "ASLEEP", "natural wake live pill");
  assertBounds(woke, "after natural wake");
  assertSpriteValid(natural, woke, "after natural wake");
});

scenario("sick recovery", () => {
  const game = gameFromSave({ care: FACTS.gauges.care.min, zeroTime: 0 });
  let state = game.flush();
  assertEqual(state.care, 0, "seed sick at Care 0");
  assertEqual(game.text("gameLive"), "SICK", "sick live pill");
  assertEqual(game.spriteId(), FACTS.states.sickSprite, "sick sprite");
  assertSpriteValid(game, state, "sick");

  game.advance(1);
  state = game.flush();
  close(state.zeroTime, 1, 0.15, "sick clock runs while Care is 0");
  assertEqual(game.text("gameLive"), "SICK", "still sick after 1 s");
  assertBounds(state, "sick");

  game.click("gameFeed");
  game.advance(0.1);
  state = game.flush();
  assertTrue(state.care > 0, "digestion raises Care above 0");
  close(state.zeroTime, 0, 1e-9, "Care above 0 clears the sick clock");
  assertTrue(game.text("gameLive") !== "SICK", "live pill leaves SICK after Care rises");
  assertEqual(game.spriteId(), "baby-ember", "recovered baby sprite");
  assertSpriteValid(game, state, "recovered");
  assertBounds(state, "recovered");

  game.advance(5);
  state = game.flush();
  close(state.fullness, 0, 0.15, "digestion finishes");
  assertTrue(state.care > 20, "recovered pet digests a meal into Care");
  assertTrue(state.care <= FACTS.gauges.care.max, "recovered Care cap");
  assertBounds(state, "after recovery digestion");
});

scenario("angel after the sick clock", () => {
  const storage = makeStorage();
  const game = gameFromSave({ care: FACTS.gauges.care.min, zeroTime: FACTS.timers.sickToAngelSeconds - 0.1 }, { storage });
  assertEqual(game.flush().stage, "baby", "angel seed starts as a baby");
  game.advance(0.2);
  const state = game.flush();
  assertEqual(state.stage, "angel", "pet becomes an angel at 8 sick seconds");
  assertEqual(game.text("gameLive"), "GAME OVER", "angel live pill");
  assertEqual(game.spriteId(), FACTS.states.angelSprite, "angel sprite");
  assertSpriteValid(game, state, "angel");
  assertBounds(state, "angel");
  const memories = JSON.parse(storage.getItem(FACTS.memories.storageKey));
  assertTrue(memories && Array.isArray(memories.list) && memories.list.length === 1, "angel adds one memory");
  assertEqual(memories.list[0].lineage, "dawn", "memory lineage");

  game.advance(5);
  const frozen = game.flush();
  close(frozen.care, state.care, 1e-9, "angel Care is frozen");
  close(frozen.joy, state.joy, 1e-9, "angel Joy is frozen");
  close(frozen.age, state.age, 1e-9, "angel age is frozen");
  close(frozen.zeroTime, state.zeroTime, 1e-9, "angel sick clock is frozen");
  assertEqual(frozen.stage, "angel", "angel stays angel");
  assertEqual(JSON.parse(storage.getItem(FACTS.memories.storageKey)).list.length, 1, "angel adds no extra memory");
});

scenario("growth at the 45 and 65 grade boundaries", () => {
  for (const seed of BOUNDARY_SEEDS) {
    const game = gameFromSave({
      stage: seed.stage,
      timer: 0.1,
      path: seed.path,
      care: seed.care,
      joy: 70,
      careTime: 10,
      careSum: seed.careSum,
      age: 20,
    });
    const before = game.flush();
    assertPathValid(before, seed.name + " before growth");
    assertSpriteValid(game, before, seed.name + " before growth");
    game.advance(0.1);
    const after = game.flush();
    assertGrade(seed.name, after.path[after.path.length - 1], seed.expect[seed.expect.length - 1]);
    assertEqual(after.stage, seed.next, `${seed.name}: next stage`);
    assertEqual(after.path.join("/"), seed.expect.join("/"), `${seed.name}: full path`);
    assertEqual(game.spriteId(), seed.sprite, `${seed.name}: next sprite`);
    assertPathValid(after, seed.name + " after growth");
    assertSpriteValid(game, after, seed.name + " after growth");
    assertBounds(after, seed.name + " after growth");
  }
});

scenario("growth, sickness and sleep on the same tick", () => {
  // Growth runs before sickness and angel. The new stage keeps the sick clock,
  // so a baby that grows on the same tick as the 8 s sick line becomes an angel
  // as a child, and its memory uses that new form's trait. A good grade is used
  // here so Shy Start's +2 Care cushion does not clear the sick clock first.
  const angel = gameFromSave({
    stage: "baby",
    timer: 0.1,
    care: 0,
    joy: 70,
    careTime: 10,
    careSum: 700,
    zeroTime: FACTS.timers.sickToAngelSeconds - 0.05,
    age: 20,
  });
  angel.advance(0.2);
  let state = angel.flush();
  assertEqual(state.stage, "angel", "growth before angel stage");
  assertEqual(state.path.join("/"), "good", "grade is learned before the angel");
  close(state.zeroTime, 7.95 + 0.1, 1e-6, "sick clock carries across growth and reaches the angel line");
  const memories = JSON.parse(angel.storage.getItem(FACTS.memories.storageKey));
  assertTrue(memories && memories.list.length === 1, "angel adds one memory after growth");
  assertEqual(memories.list[0].traits[0], FACTS.traits.baby.good.name, "memory uses the new trait");
  assertEqual(memories.list[0].lifespanSeconds, 20, "memory lifespan includes the growth tick");
  assertEqual(angel.spriteId(), FACTS.states.angelSprite, "angel sprite");

  // Growth runs before sleep. A baby that reaches its stage end and its sleepy
  // line on one tick becomes a child first, then starts its nap as a child.
  const sleepy = gameFromSave({
    stage: "baby",
    timer: 0.1,
    care: 50,
    joy: 70,
    careTime: 10,
    careSum: 500,
    sleepiness: FACTS.sleep.sleepyAfterAwakeSeconds - 0.1,
    age: 20,
  });
  sleepy.advance(0.2);
  state = sleepy.flush();
  assertEqual(state.stage, "child", "growth before sleep stage");
  assertEqual(state.path.join("/"), "mixed", "growth before sleep grade");
  assertEqual(state.asleep, true, "nap starts after growth");
  assertEqual(state.sleepiness, 0, "sleepy clock resets when the nap starts");
  assertTrue(state.sleepTimer > FACTS.sleep.sleepSeconds - 0.3, "child nap length starts after growth");
  assertEqual(sleepy.text("gameLive"), "ASLEEP", "live pill after growth and sleep");
  assertSpriteValid(sleepy, state, "growth then sleep");
  assertBounds(state, "growth then sleep");
});

scenario("offline return and the #31 reload regression", () => {
  const now = DAY;
  const away = 300;
  const game = gameFromSave(
    {
      timer: 16.1,
      care: 64.1,
      joy: 70,
      careTime: 14,
      careSum: 990,
      age: 24,
      savedAt: now - away * 1000,
    },
    { now, seed: 31 }
  );
  const post = game.flush();
  assertEqual(post.stage, "baby", "offline growth is paused");
  close(post.timer, 16.1, 0.1, "offline growth timer resumes unchanged");
  close(post.care, 36.9, 0.25, "offline Care decays at the slower rate with naps");
  close(post.careTime, 14 + away, 0.5, "offline sampling continues");
  assertTrue(post.careSum > 990, "offline sampling adds Care history");
  const postAverage = post.careSum / post.careTime;
  assertEqual(gradeFor(postAverage), "mixed", "offline average is mixed");
  assertTrue(postAverage > 45 && postAverage < 65, "offline average sits between thresholds");
  assertSpriteValid(game, post, "offline return");
  assertBounds(post, "offline return");

  // Branch A continues from the post-catch-up save in the same page.
  // Branch B restores that save at the same clock with no elapsed time.
  const branchB = gameFromSave(post, { now: game.clock.ms, seed: 31 });
  const reloaded = branchB.flush();
  close(reloaded.careTime, post.careTime, 1e-9, "zero-elapsed reload keeps careTime");
  close(reloaded.careSum, post.careSum, 1e-9, "zero-elapsed reload keeps careSum");
  close(reloaded.care, post.care, 1e-9, "zero-elapsed reload keeps Care");

  game.advance(16.6);
  branchB.advance(16.6);
  const outcomeA = game.flush();
  const outcomeB = branchB.flush();
  assertEqual(outcomeA.stage, "child", "branch A reaches child");
  assertEqual(outcomeA.path.join("/"), "mixed", "branch A keeps mixed");
  assertEqual(outcomeB.stage, "child", "branch B reaches child");
  assertEqual(outcomeB.path.join("/"), "mixed", "branch B keeps mixed");
  assertEqual(game.spriteId(), "child-dawn-mixed", "branch A child sprite");
  assertEqual(branchB.spriteId(), "child-dawn-mixed", "branch B child sprite");
  close(outcomeA.care, outcomeB.care, 1e-6, "branch outcomes keep same Care");
  close(outcomeA.careSum, outcomeB.careSum, 1e-6, "branch outcomes keep same history");
  close(outcomeA.careTime, outcomeB.careTime, 1e-9, "branch outcomes keep same sampling time");
  assertPathValid(outcomeA, "branch A outcome");
  assertPathValid(outcomeB, "branch B outcome");
});

scenario("save/restore equivalence and later outcomes", () => {
  const seed = {
    timer: 20,
    care: 60,
    joy: 70,
    careTime: 5,
    careSum: 300,
    age: 15,
  };
  const branchA = gameFromSave(seed, { seed: 42 });
  branchA.advance(2);
  branchA.click("gameFeed");
  branchA.advance(3);
  const snapshot = branchA.flush();
  const snapshotClock = branchA.clock.ms;

  const branchB = gameFromSave(snapshot, { now: snapshotClock, seed: 42 });
  const restored = branchB.flush();
  for (const key of ["stage", "egg", "dirty", "feedCount", "zeroTime", "fullness", "asleep"]) {
    assertEqual(restored[key], snapshot[key], `restore key ${key}`);
  }
  assertEqual(restored.path.join("/"), snapshot.path.join("/"), "restore key path");
  for (const key of ["care", "joy", "timer", "careTime", "careSum", "age"]) {
    close(restored[key], snapshot[key], 1e-9, `restore number ${key}`);
  }
  assertPathValid(restored, "restored snapshot");
  assertSpriteValid(branchB, restored, "restored snapshot");

  function continueFromSnapshot(game) {
    game.advance(3);
    game.click("gameFeed");
    game.advance(5);
    if (game.flush().dirty) game.tapMess();
    game.advance(12);
    return game.flush();
  }
  const outcomeA = continueFromSnapshot(branchA);
  const outcomeB = continueFromSnapshot(branchB);
  assertEqual(outcomeA.stage, "child", "save/restore branch A stage");
  assertEqual(outcomeB.stage, "child", "save/restore branch B stage");
  assertEqual(outcomeA.path.join("/"), outcomeB.path.join("/"), "same grade after restore");
  assertGrade("save/restore outcome", outcomeA.path[0], outcomeB.path[0]);
  assertEqual(branchA.spriteId(), branchB.spriteId(), "same sprite after restore");
  for (const key of ["stage", "dirty", "feedCount", "zeroTime"]) {
    assertEqual(outcomeA[key], outcomeB[key], `outcome key ${key}`);
  }
  assertEqual(outcomeA.path.join("/"), outcomeB.path.join("/"), "outcome key path");
  for (const key of ["care", "joy", "timer", "careTime", "careSum", "age", "fullness"]) {
    close(outcomeA[key], outcomeB[key], 1e-6, `outcome number ${key}`);
  }
  assertPathValid(outcomeA, "save/restore outcome A");
  assertPathValid(outcomeB, "save/restore outcome B");
  assertSpriteValid(branchA, outcomeA, "save/restore outcome A");
  assertSpriteValid(branchB, outcomeB, "save/restore outcome B");
  assertBounds(outcomeA, "save/restore outcome A");
  assertBounds(outcomeB, "save/restore outcome B");
});

scenario("complete egg-to-adult path", () => {
  const game = createGame({ clock: { ms: DAY }, seed: 2026 });
  const expectedTransitions = [
    { stage: "egg", sprite: "egg-dawn", live: "HATCHING" },
    { stage: "baby", sprite: "baby-ember", live: "HAPPY" },
    { stage: "child", sprite: "child-dawn-good", live: "HAPPY" },
    { stage: "teen", sprite: "teen-dawn-good-good", live: "HAPPY" },
    { stage: "adult", sprite: "adult-monarch", live: "GROWN UP" },
  ];
  const seen = [];
  let lastLabel = null;
  let adult = null;

  for (let i = 0; i <= 1920; i++) {
    if (i % 50 === 0 && i >= 100) {
      game.click("gameFeed");
      if (game.save().dirty) game.tapMess();
    }
    const label = game.text("gameStageLabel");
    if (label !== lastLabel) {
      const stage = label.split(" · ")[0].toLowerCase();
      seen.push({ stage, sprite: game.spriteId(), live: game.text("gameLive"), time: i / 10 });
      lastLabel = label;
      if (stage === "adult") adult = game.flush();
    }
    if (i % 100 === 0) assertBounds(game.flush(), `full path at ${(i / 10).toFixed(1)} s`);
    if (stageIsAdult(label)) break;
    if (i < 1920) game.advance(0.1);
  }

  function stageIsAdult(label) {
    return label.startsWith("ADULT");
  }

  assertEqual(seen.length, expectedTransitions.length, "full path stage count");
  expectedTransitions.forEach((expected, index) => {
    const observed = seen[index];
    assertEqual(observed.stage, expected.stage, `full path stage ${index}`);
    assertEqual(observed.sprite, expected.sprite, `full path sprite at ${expected.stage}`);
    assertEqual(observed.live, expected.live, `full path live pill at ${expected.stage}`);
  });
  const times = seen.map((entry) => entry.time);
  close(times[1], 10, 0.4, "hatch time");
  close(times[2], 40, 0.4, "child time");
  close(times[3], 100, 0.4, "teen time");
  close(times[4], 190, 0.5, "adult time");

  assertTrue(!!adult, "adult save captured");
  assertEqual(adult.stage, "adult", "final stage");
  assertEqual(adult.path.join("/"), "good/good/good", "final grade path");
  assertEqual(game.spriteId(), FACTS.special.monarch.sprite, "all-good sprite");
  assertTrue(game.text("gameStatus").includes("Perfect care!"), "adult perfect status");
  assertTrue(game.text("petSummary").includes("Monarch"), "Pet screen summary shows Monarch");
  assertPathValid(adult, "adult");
  assertSpriteValid(game, adult, "adult");
  assertBounds(adult, "adult");
});

scenario("optional name at hatch and on the Pet screen", () => {
  const game = createGame({ storage: makeStorage(), clock: { ms: DAY }, seed: 43 });
  let saved = game.flush();
  assertEqual(saved.name, "Dawn", "new egg default name");
  assertTrue(typeof saved.petId === "string" && saved.petId.length > 0, "new egg gets a petId");
  assertEqual(game.el("gameNameBtn").hidden, true, "Play Name button waits for hatch");
  assertEqual(game.el("petNameBtn").hidden, false, "Pet screen Name button is available");
  assertEqual(game.el("nameEditor").hidden, true, "no name prompt opens at start");

  game.advance(10.1);
  saved = game.flush();
  assertEqual(saved.stage, "baby", "hatch stage");
  assertEqual(saved.name, "Dawn", "default name after hatch");
  assertEqual(game.el("gameNameBtn").hidden, false, "Play Name button appears at hatch");
  assertEqual(game.el("nameEditor").hidden, true, "no name prompt opens at hatch");
  assertEqual(game.text("gamePetName"), "Dawn", "header uses the saved name");
  assertTrue(game.text("gameStatus").startsWith("Dawn "), "status uses the saved name");

  game.click("gameNameBtn");
  assertEqual(game.el("nameEditor").hidden, false, "Name opens the editor");
  assertEqual(game.el("nameInput").value, "Dawn", "editor starts with the current name");
  const timerBefore = saved.timer;
  game.advance(1);
  close(game.flush().timer, timerBefore - 1, 0.2, "the game keeps running while Name is open");
  game.el("nameInput").value = "  Pip  ";
  game.click("nameSave");
  saved = game.flush();
  assertEqual(saved.name, "Pip", "Save trims and stores the name");
  assertEqual(game.el("nameEditor").hidden, true, "editor closes after Save");
  assertEqual(game.text("gamePetName"), "Pip", "header uses the new name");
  assertTrue(game.text("gameStatus").startsWith("Pip "), "status uses the new name");

  game.click("petNameBtn");
  game.el("nameInput").value = "Skip me";
  game.click("nameSkip");
  assertEqual(game.flush().name, "Pip", "Skip keeps the old name");

  game.click("gameNameBtn");
  game.el("nameInput").value = "   ";
  game.click("nameSave");
  assertEqual(game.flush().name, "Dawn", "empty Save uses the friendly default");

  game.click("gameNameBtn");
  game.el("nameInput").value = "x".repeat(FACTS.petIdentity.maxNameLength + 6);
  game.click("nameSave");
  assertEqual(game.flush().name.length, FACTS.petIdentity.maxNameLength, "long Save is capped");

  game.click("gameNameBtn");
  game.el("nameInput").value = "Pip";
  game.click("nameSave");
  const idBefore = game.flush().petId;
  const grown = gameFromSave({
    stage: "child", path: ["good"], timer: FACTS.stages.child.playSeconds,
    name: "Pip", petId: idBefore, care: 70, joy: 70, careTime: 10, careSum: 700, age: 50,
  });
  const grownSave = grown.flush();
  assertEqual(grownSave.name, "Pip", "name survives reload");
  assertEqual(grownSave.petId, idBefore, "petId survives reload");
  assertEqual(grown.text("gamePetName"), "Pip", "form change keeps the name");
  assertTrue(grown.text("petSummary").startsWith("Pip · Child"), "Pet summary keeps the name");
  assertEqual(grown.el("nameEditor").hidden, true, "reload opens no name prompt");

  const older = baseSave({ stage: "baby", timer: 20, age: 15 });
  delete older.petId;
  delete older.name;
  const migrated = gameFromSave(older);
  const migratedSave = migrated.flush();
  assertTrue(typeof migratedSave.petId === "string" && migratedSave.petId.length > 0, "old save gets a petId");
  assertEqual(migratedSave.name, "Ember", "old save keeps its visible short form name");
  assertEqual(migrated.el("nameEditor").hidden, true, "old save opens no name prompt");
  assertEqual(migrated.el("gameNameBtn").hidden, false, "old baby can open Name on Play");

  const eggs = gameFromSave({
    stage: "angel", timer: 0, care: 0, joy: 70, zeroTime: FACTS.timers.sickToAngelSeconds,
    path: [], name: "Old", petId: "pet-old",
  });
  eggs.dom.eggs[0].click();
  const firstEgg = eggs.flush();
  assertEqual(firstEgg.name, "Dawn", "Dawn egg default name");
  eggs.dom.eggs[1].click();
  eggs.click("newEggOk");
  const secondEgg = eggs.flush();
  assertEqual(secondEgg.egg, "egg-moss", "Moss egg starts");
  assertEqual(secondEgg.name, "Moss", "Moss egg default name");
  assertTrue(firstEgg.petId !== secondEgg.petId, "new eggs get distinct petIds");

  const memoryGame = gameFromSave({
    stage: "baby", timer: 20, name: "Pip", petId: "pet-pip-memory",
    care: 0, joy: 50, zeroTime: FACTS.timers.sickToAngelSeconds - 0.1, age: 15,
  });
  memoryGame.advance(0.2);
  const memorySave = memoryGame.flush();
  assertEqual(memorySave.stage, "angel", "named pet reaches angel");
  assertEqual(memorySave.name, "Pip", "angel save keeps the name");
  const memories = JSON.parse(memoryGame.storage.getItem(FACTS.memories.storageKey));
  assertEqual(memories.list[memories.list.length - 1].name, "Pip", "memory records the saved name");
});

scenario("a first frame timestamp before the start time does not stop the clock", () => {
  const game = createGame({ storage: makeStorage(), clock: { ms: DAY }, seed: 4302 });
  const before = game.flush();
  game.step(-0.02);
  const after = game.flush();
  assertEqual(after.stage, "egg", "clock stays on the egg");
  assertEqual(after.timer, before.timer, "early frame timestamp leaves the timer unchanged");
  game.advance(0.1);
  const moved = game.flush();
  close(moved.timer, before.timer - 0.1, 0.02, "the clock keeps running after an early frame timestamp");
});

scenario("a deliberately wrong expected grade fails with the scenario name", () => {
  let error = null;
  try {
    assertGrade("deliberately wrong expected grade", "mixed", "good");
  } catch (err) {
    error = err;
  }
  assertTrue(!!error, "wrong expected grade must fail");
  assertTrue(error.message.includes("deliberately wrong expected grade"), "failure names the scenario");
  assertTrue(error.message.includes("good") && error.message.includes("mixed"), "failure shows expected and actual grade");
});

// ---- runner --------------------------------------------------------------

let failed = 0;
for (const item of scenarios) {
  try {
    item.fn();
    console.log("PASS " + item.name);
  } catch (error) {
    failed += 1;
    console.error("FAIL " + item.name + ": " + (error && error.message ? error.message : error));
  }
}
if (failed > 0) {
  console.error(`\n${failed} of ${scenarios.length} gameplay scenarios failed.`);
  process.exit(1);
}
console.log(`\nAll ${scenarios.length} gameplay scenarios passed.`);
