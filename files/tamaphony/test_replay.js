#!/usr/bin/env node
// Tests for the Issue #34 snapshot injection and replay test interface.
//
// Run from the repository root:
//   node files/tamaphony/test_replay.js

"use strict";
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const {
  PERSISTED_FIELDS,
  DERIVED_FIELDS,
  TRANSIENT_FIELDS,
  SnapshotError,
  validateSnapshot,
  prepareSnapshot,
} = require("./replay_interface.js");
const {
  createGame,
  createGameFromSnapshot,
  makeStorage,
  makeRandom,
  RULES,
  SAVE_KEY,
} = require("./game_harness.js");

const RULE_FILE = JSON.parse(fs.readFileSync(path.join(__dirname, "rules.json"), "utf8"));
const F = RULE_FILE.facts;
const DAY = 1700000000000;

function close(actual, expected, tolerance, label) {
  if (!Number.isFinite(actual) || Math.abs(actual - expected) > tolerance) {
    throw new Error(`${label}: expected ${expected} ± ${tolerance}, got ${actual}`);
  }
}

function baseSnapshot(overrides) {
  const checkpoints = Object.fromEntries(F.checkpoints.events.map((name) => [name, false]));
  return Object.assign(
    {
      v: F.save.version,
      egg: "egg-dawn",
      petId: "pet-dawn-test",
      name: "Dawn",
      stage: "baby",
      timer: F.stages.baby.playSeconds,
      path: [],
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
      checkpoints,
      age: 10,
      memorial: null,
      care: F.gauges.care.playStart,
      joy: F.gauges.joy.playStart,
      savedAt: DAY,
    },
    overrides || {}
  );
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function playerStorageWithSave() {
  const storage = makeStorage();
  const playerSave = baseSnapshot({ care: 55, joy: 44, timer: 12, age: 18 });
  storage.setItem(SAVE_KEY, JSON.stringify(playerSave));
  return { storage, before: storage.dump(), save: playerSave };
}

const scenarios = [];
function scenario(name, fn) {
  scenarios.push({ name, fn });
}

// ---- scenarios -----------------------------------------------------------

scenario("snapshot field classes are explicit and validation does not mutate the fixture", () => {
  for (const field of ["v", "egg", "petId", "name", "stage", "path", "care", "joy", "checkpoints", "savedAt"]) {
    assert.ok(PERSISTED_FIELDS.includes(field), "persisted field " + field);
  }
  for (const field of DERIVED_FIELDS) {
    assert.ok(!PERSISTED_FIELDS.includes(field), "derived field must not be persisted: " + field);
  }
  for (const field of ["gLast", "lastSave", "offline", "rhythm", "shown"]) {
    assert.ok(TRANSIENT_FIELDS.includes(field), "transient field " + field);
    assert.ok(!PERSISTED_FIELDS.includes(field), "transient field must not be persisted: " + field);
  }

  const fixture = baseSnapshot({
    stage: "child",
    path: ["mixed"],
    timer: 40,
    care: 60,
    joy: 65,
    careSum: 400,
    careTime: 8,
    age: 45,
  });
  const before = JSON.stringify(fixture);
  const validated = validateSnapshot(fixture, F);
  const prepared = prepareSnapshot(fixture, F);
  assert.equal(JSON.stringify(fixture), before, "validation and preparation must not mutate the fixture");
  assert.notStrictEqual(validated, fixture, "validated snapshot is a clone");
  assert.notStrictEqual(prepared.pet.path, fixture.path, "pet path is a clone");
  assert.equal(prepared.pet.petId, "pet-dawn-test", "petId is kept");
  assert.equal(prepared.pet.name, "Dawn", "name is kept");
  assert.equal(prepared.pet.lineage, "dawn", "lineage is derived");
  assert.equal(prepared.pet.sprite, "child-dawn-mixed", "sprite is derived");
  assert.deepStrictEqual(prepared.pet.grades, { baby: "mixed", child: null, teen: null }, "grades are derived");
  assert.equal(prepared.pet.perfect, false, "perfect is derived");
  assert.equal(prepared.care, 60, "Care is kept");
  assert.equal(prepared.joy, 65, "Joy is kept");
  assert.equal(validated.lineage, undefined, "validated snapshot keeps only persisted fields");
});

scenario("invalid fixtures report clear errors and never start a new pet", () => {
  const cases = [
    { name: "unknown egg", change: { egg: "egg-lava" }, field: "egg" },
    { name: "empty pet id", change: { petId: "  " }, field: "petId" },
    { name: "long pet id", change: { petId: "x".repeat(F.petIdentity.maxIdLength + 1) }, field: "petId" },
    { name: "empty name", change: { name: "  " }, field: "name" },
    { name: "long name", change: { name: "x".repeat(F.petIdentity.maxNameLength + 1) }, field: "name" },
    { name: "unknown stage", change: { stage: "toddler" }, field: "stage" },
    { name: "baby path length", change: { path: ["good"] }, field: "path" },
    { name: "child path length", change: { stage: "child", path: [] }, field: "path" },
    { name: "unknown grade", change: { stage: "child", path: ["great"] }, field: "path" },
    { name: "timer range", change: { timer: F.stages.baby.playSeconds + 1 }, field: "timer" },
    { name: "Care range", change: { care: F.gauges.care.max + 1 }, field: "care" },
    { name: "Joy range", change: { joy: -1 }, field: "joy" },
    { name: "Care history sum", change: { careSum: 1000, careTime: 0 }, field: "careSum" },
    { name: "sick clock with Care", change: { zeroTime: 2 }, field: "zeroTime" },
    { name: "asleep without timer", change: { asleep: true, sleepTimer: 0, sleepiness: 1 }, field: "sleepiness" },
    { name: "derived field supplied", change: { lineage: "dawn" }, field: "lineage" },
    { name: "transient field supplied", change: { gLast: 1 }, field: "gLast" },
    { name: "unknown field", change: { turbo: true }, field: "turbo" },
    { name: "unknown checkpoint", change: { checkpoints: Object.assign({}, baseSnapshot().checkpoints, { extra: false }) }, field: "checkpoints.extra" },
    { name: "mess awake time range", change: { dirty: true, messAwakeTime: F.mess.callAfterAwakeSeconds + 1 }, field: "messAwakeTime" },
    { name: "mess awake time while clean", change: { messAwakeTime: 10 }, field: "messAwakeTime" },
    { name: "mess call while clean", change: { callReason: "mess", callTime: 0, messAwakeTime: 100 }, field: "callReason" },
    { name: "mess call below threshold", change: { dirty: true, messAwakeTime: 50, callReason: "mess", callTime: 0 }, field: "callReason" },
    { name: "mess call with call time", change: { dirty: true, messAwakeTime: 100, callReason: "mess", callTime: 1 }, field: "callTime" },
    { name: "mess awake time on egg", change: { stage: "egg", timer: 5, messAwakeTime: 10 }, field: "messAwakeTime" },
  ];
  const egg = baseSnapshot({ stage: "egg", timer: 5, dirty: true });
  cases.push({ name: "egg dirty", snapshot: egg, field: "dirty" });
  const missing = baseSnapshot();
  delete missing.care;
  cases.push({ name: "missing Care", snapshot: missing, field: "care" });
  const missingCheckpoint = baseSnapshot();
  delete missingCheckpoint.checkpoints.clean;
  cases.push({ name: "missing checkpoint flag", snapshot: missingCheckpoint, field: "checkpoints.clean" });
  const missingName = baseSnapshot();
  delete missingName.name;
  cases.push({ name: "missing name", snapshot: missingName, field: "name" });
  const missingPetId = baseSnapshot();
  delete missingPetId.petId;
  cases.push({ name: "missing pet id", snapshot: missingPetId, field: "petId" });
  const angel = baseSnapshot({ stage: "angel", timer: 0, care: 78, joy: 70, zeroTime: F.timers.sickToAngelSeconds });
  cases.push({ name: "angel Care", snapshot: angel, field: "care" });

  for (const item of cases) {
    const snapshot = item.snapshot || baseSnapshot(item.change);
    const before = JSON.stringify(snapshot);
    let error = null;
    try {
      validateSnapshot(snapshot, F);
    } catch (err) {
      error = err;
    }
    assert.ok(error instanceof SnapshotError, `${item.name}: must throw SnapshotError`);
    assert.ok(error.message.startsWith("Invalid snapshot:"), `${item.name}: clear heading`);
    assert.ok(error.errors.some((message) => message.startsWith(item.field + ":")),
      `${item.name}: expected an error for ${item.field}, got ${JSON.stringify(error.errors)}`);
    assert.equal(JSON.stringify(snapshot), before, `${item.name}: invalid fixture must not be changed`);

    const storage = makeStorage();
    const player = playerStorageWithSave();
    let startError = null;
    try {
      createGameFromSnapshot(snapshot, { storage: storage, clock: { ms: DAY } });
    } catch (err) {
      startError = err;
    }
    assert.ok(startError instanceof SnapshotError, `${item.name}: starting must fail, not start a new pet`);
    assert.deepStrictEqual(storage.dump(), {}, `${item.name}: failed start must not write storage`);
    assert.deepStrictEqual(player.storage.dump(), player.before, `${item.name}: player save must not change`);
  }
});

scenario("time zero starts exactly at the snapshot without a tick, save or offline catch-up", () => {
  const fixture = baseSnapshot({
    care: 64.1,
    joy: 70,
    careTime: 14,
    careSum: 990,
    timer: 16.1,
    age: 24,
    savedAt: DAY - 300 * 1000,
  });
  const player = playerStorageWithSave();
  const replayStorage = makeStorage();
  const game = createGameFromSnapshot(fixture, {
    storage: replayStorage,
    clock: { ms: DAY },
    random: makeRandom(34),
  });
  const expected = prepareSnapshot(fixture, F);
  assert.deepStrictEqual(game.snapshot(), Object.assign({}, expected.pet, {
    care: expected.care,
    joy: expected.joy,
  }), "the page state must match the injected snapshot exactly");
  assert.equal(game.clock.ms, DAY, "clock did not advance");
  assert.deepStrictEqual(replayStorage.dump(), {}, "startup wrote no storage");
  assert.deepStrictEqual(player.storage.dump(), player.before, "the player save is untouched");
  close(game.snapshot().timer, 16.1, 0, "growth timer at time zero");
  close(game.snapshot().careTime, 14, 0, "Care history time at time zero");
  close(game.snapshot().care, 64.1, 0, "Care at time zero");
  assert.equal(game.spriteId(), expected.pet.sprite, "visible baby sprite at time zero");

  // The normal loader still handles legacy migration and offline catch-up.
  const oldStorage = makeStorage();
  const legacy = {
    v: F.save.version,
    egg: "egg-dawn",
    stage: "baby",
    timer: 16.1,
    path: [],
    care: 64.1,
    joy: 70,
    careSum: 990,
    careTime: 14,
    age: 24,
    savedAt: DAY - 30 * 1000,
  };
  oldStorage.setItem(F.save.legacyKey, JSON.stringify(legacy));
  const resumed = createGame({ storage: oldStorage, clock: { ms: DAY }, seed: 34 });
  assert.equal(oldStorage.getItem(F.save.legacyKey), null, "legacy save is migrated");
  const saved = JSON.parse(oldStorage.getItem(SAVE_KEY));
  assert.ok(saved && saved.v === F.save.version, "migrated save is written to the current key");
  assert.equal(saved.savedAt, DAY, "normal loader stamps savedAt");
  close(saved.timer, 16.1, 0.2, "offline growth timer pauses");
  close(saved.careTime, 44, 0.6, "offline catch-up still samples Care");
  assert.ok(saved.care < 64.1, "offline catch-up still decays Care");
  assert.ok(typeof saved.petId === "string" && saved.petId.length > 0, "legacy save gets a petId silently");
  assert.equal(saved.name, "Ember", "legacy save keeps its current visible short form name");
  assert.equal(resumed.snapshot().name, "Ember", "legacy pet name stays with the loaded pet");
  assert.notEqual(resumed.snapshot().care, 64.1, "resumed game differs from the exact injection");
});

scenario("dirty mess call snapshot replays and cleaning ends the call", () => {
  const fixture = baseSnapshot({
    stage: "baby", timer: 20, dirty: true, feedCount: 0, messAwakeTime: 100,
    callReason: "mess", callTime: 0, care: 80, joy: 70, age: 15,
  });
  const prepared = prepareSnapshot(fixture, F);
  assert.equal(prepared.pet.messAwakeTime, 100, "prepared pet keeps mess awake time");
  assert.equal(prepared.pet.callReason, "mess", "prepared pet keeps the mess call");
  const game = createGameFromSnapshot(fixture, { storage: makeStorage(), clock: { ms: DAY }, random: makeRandom(7) });
  game.advance(12);
  assert.equal(game.snapshot().callReason, "mess", "snapshot replay keeps the mess call past 10 s");
  assert.equal(game.snapshot().callCooldown, 0, "mess call does not set the call cooldown");
  game.tapMess();
  game.advance(0.1);
  const after = game.snapshot();
  assert.equal(after.dirty, false, "tap-to-clean clears the mess");
  assert.equal(after.messAwakeTime, 0, "clean resets mess awake time");
  assert.equal(after.callReason, "", "clean ends the mess call");
});

function runTimedActions(game, actions) {
  for (const action of actions) {
    if (action.type === "advance") game.advance(action.seconds);
    else if (action.type === "click") game.click(action.id);
    else if (action.type === "tapPet") game.tapPet();
    else if (action.type === "tapMess") game.tapMess();
    else throw new Error("unknown replay action " + action.type);
  }
}

scenario("sleeping pet: two independent replays match and leave the player save alone", () => {
  const fixture = baseSnapshot({
    timer: 20,
    care: 60,
    joy: 50,
    careTime: 5,
    careSum: 300,
    age: 15,
    asleep: true,
    sleepTimer: 12,
    sleepiness: 0,
  });
  const before = JSON.stringify(fixture);
  const player = playerStorageWithSave();
  const replayA = makeStorage();
  const replayB = makeStorage();
  const gameA = createGameFromSnapshot(fixture, {
    storage: replayA,
    clock: { ms: DAY },
    random: makeRandom(77),
  });
  const gameB = createGameFromSnapshot(fixture, {
    storage: replayB,
    clock: { ms: DAY },
    random: makeRandom(77),
  });
  assert.equal(gameA.snapshot().asleep, true, "starts asleep");
  assert.equal(gameA.text("gameLive"), "ASLEEP", "sleep live pill");

  const actions = [
    { type: "advance", seconds: 2 },
    { type: "tapPet" },
    { type: "click", id: "gameFeed" },
    { type: "advance", seconds: 3 },
    { type: "click", id: "gamePlay" },
    { type: "advance", seconds: 3.2 },
    { type: "advance", seconds: 2 },
  ];
  runTimedActions(gameA, actions);
  runTimedActions(gameB, actions);

  const stateA = gameA.snapshot();
  const stateB = gameB.snapshot();
  assert.deepStrictEqual(stateA, stateB, "both sleeping-pet replays have the same state");
  assert.deepStrictEqual(replayA.dump(), replayB.dump(), "both replays write the same isolated saves");
  assert.equal(gameA.spriteId(), gameB.spriteId(), "same visible sprite");
  assert.equal(gameA.text("gameCareOut"), gameB.text("gameCareOut"), "same visible Care");
  assert.equal(gameA.text("gameJoyOut"), gameB.text("gameJoyOut"), "same visible Joy");
  assert.equal(stateA.asleep, false, "the pet woke during the replay");
  assert.notDeepStrictEqual(stateA, prepareSnapshot(fixture, F).pet, "the replay changed the pet");
  assert.equal(JSON.stringify(fixture), before, "the shared fixture is unchanged");
  assert.deepStrictEqual(player.storage.dump(), player.before, "the player save is unchanged");
});

scenario("sick pet: two independent replays match and recover the same way", () => {
  const fixture = baseSnapshot({
    timer: 20,
    care: 0,
    joy: 50,
    careTime: 5,
    careSum: 300,
    zeroTime: 3,
    age: 15,
  });
  const player = playerStorageWithSave();
  const replayA = makeStorage();
  const replayB = makeStorage();
  const gameA = createGameFromSnapshot(fixture, {
    storage: replayA,
    clock: { ms: DAY },
    random: makeRandom(91),
  });
  const gameB = createGameFromSnapshot(fixture, {
    storage: replayB,
    clock: { ms: DAY },
    random: makeRandom(91),
  });
  assert.equal(gameA.snapshot().care, 0, "starts sick at Care 0");
  assert.equal(gameA.spriteId(), F.states.sickSprite, "sick sprite");
  const actions = [
    { type: "advance", seconds: 1 },
    { type: "click", id: "gameFeed" },
    { type: "advance", seconds: 4 },
    { type: "advance", seconds: 2 },
  ];
  runTimedActions(gameA, actions);
  runTimedActions(gameB, actions);
  const stateA = gameA.snapshot();
  const stateB = gameB.snapshot();
  assert.deepStrictEqual(stateA, stateB, "both sick-pet replays have the same state");
  assert.deepStrictEqual(replayA.dump(), replayB.dump(), "both replays write the same isolated saves");
  assert.equal(gameA.spriteId(), gameB.spriteId(), "same visible sprite");
  assert.ok(stateA.care > 0, "the sick pet recovered Care");
  assert.equal(stateA.zeroTime, 0, "the sick clock cleared after recovery");
  assert.deepStrictEqual(player.storage.dump(), player.before, "the player save is unchanged");
});

scenario("#31 Care history snapshot replays to the same child grade twice", () => {
  const fixture = baseSnapshot({
    timer: 16.1,
    care: 36.9,
    joy: 50,
    careTime: 314,
    careSum: 15800,
    age: 324,
    savedAt: DAY - 300 * 1000,
  });
  const player = playerStorageWithSave();
  const gameA = createGameFromSnapshot(fixture, {
    storage: makeStorage(),
    clock: { ms: DAY },
    random: makeRandom(31),
  });
  const gameB = createGameFromSnapshot(fixture, {
    storage: makeStorage(),
    clock: { ms: DAY },
    random: makeRandom(31),
  });
  close(gameA.snapshot().careTime, 314, 0, "#31 history time preserved at time zero");
  close(gameA.snapshot().careSum, 15800, 0, "#31 history sum preserved at time zero");
  gameA.advance(16.6);
  gameB.advance(16.6);
  const stateA = gameA.snapshot();
  const stateB = gameB.snapshot();
  assert.deepStrictEqual(stateA, stateB, "both #31 replays have the same state");
  assert.equal(stateA.stage, "child", "reaches child");
  assert.equal(stateA.path.join("/"), "mixed", "keeps the #31 mixed grade");
  assert.equal(gameA.spriteId(), "child-dawn-mixed", "visible child sprite");
  assert.equal(gameB.spriteId(), "child-dawn-mixed", "second visible child sprite");
  assert.ok(stateA.age > 324, "age continues during replay");
  assert.ok(stateA.careTime > 0.3, "Care sampling continues after growth");
  assert.ok(stateA.careSum > 0, "the new stage history grows");
  assert.deepStrictEqual(player.storage.dump(), player.before, "the player save is unchanged");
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
  console.error(`\n${failed} of ${scenarios.length} replay interface scenarios failed.`);
  process.exit(1);
}
console.log(`\nAll ${scenarios.length} replay interface scenarios passed.`);
