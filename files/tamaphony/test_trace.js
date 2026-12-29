#!/usr/bin/env node
// Tests for the optional decision trace (Issue #35).
//
// Run from the repository root:
//   node files/tamaphony/test_trace.js

"use strict";
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const SIM = require("./simulation.js");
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

function basePet(overrides) {
  return Object.assign(
    {
      v: F.save.version,
      egg: "egg-dawn",
      stage: "baby",
      timer: F.stages.baby.playSeconds,
      path: [],
      grades: { baby: null, child: null, teen: null },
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
      age: 10,
      memorial: null,
      perfect: false,
    },
    overrides || {}
  );
}

function simState(overrides, care, joy) {
  return {
    pet: basePet(overrides),
    care: care === undefined ? F.gauges.care.playStart : care,
    joy: joy === undefined ? F.gauges.joy.playStart : joy,
  };
}

function baseSnapshot(overrides) {
  const checkpoints = Object.fromEntries(F.checkpoints.events.map((name) => [name, false]));
  return Object.assign(
    {
      v: F.save.version,
      egg: "egg-dawn",
      petId: "pet-dawn-trace",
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

const scenarios = [];
function scenario(name, fn) {
  scenarios.push({ name, fn });
}

// ---- scenarios -----------------------------------------------------------

scenario("trace is disabled by default, bounded and streamed to a caller", () => {
  const start = simState({ stage: "baby", dirty: true, careSum: 500, careTime: 10, timer: 20 }, 60, 70);
  const plain = SIM.step(start, F, 0.1, { offline: false });
  assert.deepStrictEqual(Object.keys(plain).sort(), ["events", "state"], "no trace is returned by default");
  assert.equal(plain.trace, undefined, "no trace field on a normal step");

  const streamed = [];
  const trace = SIM.createTrace({
    limit: 3,
    sink(entry) {
      streamed.push(entry);
    },
  });
  let current = start;
  for (let i = 0; i < 5; i += 1) {
    current = SIM.step(current, F, 0.1, { offline: false, trace: trace }).state;
  }
  assert.equal(trace.entries.length, 3, "trace keeps no more than its limit");
  assert.equal(streamed.length, 3, "sink receives the stored entries only");
  assert.deepStrictEqual(streamed, trace.entries, "streamed entries match the bounded buffer");
  assert.ok(trace.dropped > 0, "entries past the limit are counted as dropped");
  assert.deepStrictEqual(trace.entries.map((entry) => entry.seq), [1, 2, 3], "sequence is ordered");
  const allowed = ["seq", "time", "elapsed", "mode", "rule", "ruleRef", "phase", "inputs", "decision", "changes", "evaluated"];
  for (const entry of trace.entries) {
    assert.deepStrictEqual(Object.keys(entry).sort(), allowed.slice().sort(), "entry has the local trace fields");
    if (entry.rule === "R20-MESS-DRAIN") {
      assert.equal(entry.ruleRef, "executable", "the structured R20 rule is marked as executable");
    } else {
      assert.equal(entry.ruleRef, "descriptive", "other rule IDs are marked as descriptive references");
    }
    assert.ok(entry.time >= 0, "entry has simulation time");
    assert.equal(entry.elapsed, 0.1, "entry records the step elapsed time");
    assert.equal(entry.mode, "live", "entry records the mode");
    assert.ok(Array.isArray(entry.evaluated) && entry.evaluated.length > 0,
      "entry lists the fact data actually evaluated");
    assert.ok(JSON.stringify(entry).length < 2000, "entry is small and not a full save log");
    assert.ok(!JSON.stringify(entry).includes('"checkpoints"'), "entry does not log checkpoint save fields");
  }

  const empty = createGameFromSnapshot(baseSnapshot({ timer: 20 }), {
    storage: makeStorage(),
    clock: { ms: DAY },
    random: makeRandom(1),
  });
  assert.equal(empty.trace(), null, "the Play page trace is off by default");
  empty.advance(0.3);
  assert.equal(empty.trace(), null, "the Play page still has no trace after a step");

  const liveTrace = empty.startTrace({ limit: 4 });
  empty.advance(0.2);
  assert.equal(empty.trace(), liveTrace, "startTrace opts the Play page in");
  assert.ok(liveTrace.entries.length > 0, "opted-in Play page records entries");
  empty.stopTrace();
  assert.equal(empty.trace(), null, "stopTrace turns the Play page trace off");
});

scenario("growth trace shows careSum, careTime, average, threshold, grade and learned trait", () => {
  const fixture = baseSnapshot({
    timer: 16.1,
    care: 36.9,
    joy: 50,
    careTime: 314,
    careSum: 15800,
    age: 324,
    savedAt: DAY - 300 * 1000,
  });
  const game = createGameFromSnapshot(fixture, {
    storage: makeStorage(),
    clock: { ms: DAY },
    random: makeRandom(31),
  });
  const trace = game.startTrace({ limit: 5000 });
  game.advance(16.6);
  const state = game.snapshot();
  assert.equal(state.stage, "child", "the replay reaches child");
  assert.equal(state.path.join("/"), "mixed", "the #31 replay learns a mixed baby grade");
  assert.equal(game.spriteId(), "child-dawn-mixed", "the visible child sprite follows the grade");

  const growthEntries = trace.entries.filter((entry) => entry.rule === "R05-GROW-STAGE");
  assert.equal(growthEntries.length, 1, "one growth decision is recorded");
  const growth = growthEntries[0];
  assert.equal(growth.phase, "growth", "growth phase name");
  assert.equal(growth.mode, "live", "live replay mode");
  assert.ok(growth.time > 15 && growth.time < 17, "growth time is on the simulation clock");
  close(growth.inputs.average, growth.inputs.careSum / growth.inputs.careTime, 1e-9,
    "average equals careSum / careTime");
  assert.equal(growth.inputs.threshold, F.grades.minimumAverageCare.mixed,
    "the mixed threshold from the facts is recorded");
  assert.equal(growth.changes.grade, "mixed", "the selected grade is recorded");
  assert.equal(growth.changes.learnedTrait, F.traits.baby.mixed.name, "the learned trait is recorded");
  assert.equal(growth.changes.traitEffect.type, F.traits.baby.mixed.effect.type,
    "the learned trait effect is recorded");
  assert.equal(growth.changes.stage, "child", "the new stage is recorded");
  assert.equal(growth.changes.shyBonus, true, "the Shy Start cushion flag is recorded");
  close(growth.changes.careDelta, F.traits.baby.mixed.effect.amount, 1e-9,
    "the Care cushion change is recorded");
  assert.ok(growth.evaluated.some((item) => item.path === "facts.grades.minimumAverageCare"),
    "growth trace lists the threshold fact as evaluated data");
  assert.ok(growth.evaluated.some((item) =>
    item.path === "facts.traits.baby.mixed" && item.value.name === F.traits.baby.mixed.name),
    "growth trace lists the learned trait fact as evaluated data");

  const sampleBeforeGrowth = trace.entries.filter((entry) =>
    entry.rule === "R06-AVERAGE-CARE-GRADE" && entry.seq < growth.seq);
  assert.ok(sampleBeforeGrowth.length > 0, "Care sampling is recorded before growth");
  for (let i = 1; i < trace.entries.length; i += 1) {
    assert.ok(trace.entries[i].seq > trace.entries[i - 1].seq, "trace sequence increases");
    assert.ok(trace.entries[i].time >= trace.entries[i - 1].time, "trace time is ordered");
  }
});

scenario("digestion and sickness appear in the same tick trace", () => {
  const fixture = baseSnapshot({
    timer: 20,
    care: 0,
    joy: 50,
    careTime: 5,
    careSum: 300,
    zeroTime: 0.5,
    fullness: 8,
    age: 15,
  });
  const game = createGameFromSnapshot(fixture, {
    storage: makeStorage(),
    clock: { ms: DAY },
    random: makeRandom(35),
  });
  const trace = game.startTrace({ limit: 100 });
  game.advance(0.1);
  const state = game.snapshot();
  assert.ok(state.care > 0, "digestion raised Care above 0");
  assert.equal(state.zeroTime, 0, "raising Care cleared the sick clock");

  const digest = trace.entries.find((entry) => entry.rule === "R25-DIGEST");
  const sick = trace.entries.find((entry) => entry.rule === "R11-SICK");
  assert.ok(digest, "digestion decision is recorded");
  assert.ok(sick, "sickness decision is recorded");
  assert.ok(digest.seq < sick.seq, "digestion runs before the sickness check");
  close(digest.time, sick.time, 1e-9, "both decisions are in the same simulation tick");
  assert.equal(digest.mode, "live", "digestion records live mode");
  assert.equal(sick.mode, "live", "sickness records live mode");
  assert.equal(digest.inputs.fullnessBefore, 8, "digestion inputs show fullness before");
  assert.ok(digest.changes.fullness < 8, "digestion changes show fullness after");
  assert.ok(digest.changes.careDelta > 0, "digestion changes show the Care gain");
  assert.equal(sick.inputs.zeroTimeBefore, 0.5, "sickness inputs show the sick clock before");
  assert.equal(sick.changes.zeroTime, 0, "sickness changes show the cleared sick clock");
  assert.ok(sick.decision.includes("cleared"), "sickness decision explains the recovery");

  const stillSickFixture = baseSnapshot({
    timer: 20,
    care: 0,
    joy: 50,
    careTime: 5,
    careSum: 300,
    zeroTime: 0.2,
    fullness: 0,
    age: 15,
  });
  const stillSick = createGameFromSnapshot(stillSickFixture, {
    storage: makeStorage(),
    clock: { ms: DAY },
    random: makeRandom(36),
  });
  const sickTrace = stillSick.startTrace({ limit: 100 });
  stillSick.advance(0.1);
  const sickOnly = sickTrace.entries.filter((entry) => entry.rule === "R11-SICK");
  assert.equal(sickOnly.length, 1, "one sickness decision is recorded");
  assert.ok(sickOnly[0].decision.includes("continues"), "sickness decision shows the clock continues");
  close(sickOnly[0].changes.zeroTime, 0.3, 1e-9, "sick clock advanced by the step");
});

scenario("trace-on and trace-off runs match, including replay and offline catch-up", () => {
  const start = simState({ stage: "egg", timer: 0.15, age: 9.85, careTime: 0, careSum: 0 }, 78, 70);
  function runSim(withTrace) {
    let current = start;
    const events = [];
    const trace = withTrace ? SIM.createTrace({ limit: 5000 }) : null;
    for (let i = 0; i < 302; i += 1) {
      const result = SIM.step(current, F, 0.1, { offline: false, random: () => 0.25, trace: trace });
      current = result.state;
      events.push(...result.events);
    }
    return { state: current, events, trace };
  }
  const withTrace = runSim(true);
  const withoutTrace = runSim(false);
  assert.deepStrictEqual(withTrace.state, withoutTrace.state, "simulation state matches with and without trace");
  assert.deepStrictEqual(withTrace.events, withoutTrace.events, "simulation event order matches");
  assert.ok(withTrace.trace.entries.length > 0, "the traced simulation recorded entries");

  const fixture = baseSnapshot({
    timer: 20,
    care: 60,
    joy: 50,
    careTime: 5,
    careSum: 300,
    age: 15,
    dirty: true,
    fullness: 4,
  });
  const actions = [
    { type: "advance", seconds: 1 },
    { type: "click", id: "gameFeed" },
    { type: "advance", seconds: 3.5 },
    { type: "tapPet" },
    { type: "advance", seconds: 1.2 },
  ];
  const replayA = makeStorage();
  const replayB = makeStorage();
  const gameA = createGameFromSnapshot(fixture, {
    storage: replayA,
    clock: { ms: DAY },
    random: makeRandom(71),
  });
  const gameB = createGameFromSnapshot(fixture, {
    storage: replayB,
    clock: { ms: DAY },
    random: makeRandom(71),
  });
  const replayTrace = gameA.startTrace({ limit: 5000 });
  assert.equal(gameB.trace(), null, "the comparison replay has no trace");
  for (const action of actions) {
    for (const game of [gameA, gameB]) {
      if (action.type === "advance") game.advance(action.seconds);
      else if (action.type === "click") game.click(action.id);
      else if (action.type === "tapPet") game.tapPet();
      else throw new Error("unknown action " + action.type);
    }
  }
  assert.ok(replayTrace.entries.length > 0, "replay trace recorded entries");
  assert.deepStrictEqual(gameA.snapshot(), gameB.snapshot(), "replay snapshot matches with and without trace");
  assert.deepStrictEqual(replayA.dump(), replayB.dump(), "replay storage matches with and without trace");
  assert.equal(gameA.spriteId(), gameB.spriteId(), "visible sprite matches");
  assert.equal(gameA.text("gameCareOut"), gameB.text("gameCareOut"), "visible Care matches");
  assert.equal(gameA.text("gameJoyOut"), gameB.text("gameJoyOut"), "visible Joy matches");

  function legacySave() {
    return {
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
  }
  const offlineStorageA = makeStorage();
  const offlineStorageB = makeStorage();
  offlineStorageA.setItem(F.save.legacyKey, JSON.stringify(legacySave()));
  offlineStorageB.setItem(F.save.legacyKey, JSON.stringify(legacySave()));
  const offlineTrace = SIM.createTrace({ limit: 5000 });
  const offlineA = createGame({
    storage: offlineStorageA,
    clock: { ms: DAY },
    seed: 34,
    trace: offlineTrace,
  });
  const offlineB = createGame({
    storage: offlineStorageB,
    clock: { ms: DAY },
    seed: 34,
  });
  assert.ok(offlineTrace.entries.length > 0, "startup offline catch-up used the opt-in trace");
  assert.ok(offlineTrace.entries.some((entry) => entry.mode === "offline"),
    "offline catch-up entries record offline mode");
  assert.deepStrictEqual(offlineA.snapshot(), offlineB.snapshot(),
    "offline return snapshot matches with and without trace");
  assert.deepStrictEqual(offlineStorageA.dump(), offlineStorageB.dump(),
    "offline return storage matches with and without trace");
  assert.equal(offlineA.spriteId(), offlineB.spriteId(), "offline visible sprite matches");
  assert.equal(offlineA.text("gameCareOut"), offlineB.text("gameCareOut"), "offline visible Care matches");
  assert.equal(offlineA.text("gameJoyOut"), offlineB.text("gameJoyOut"), "offline visible Joy matches");
});

scenario("mess call trace records R56 start and offline mode", () => {
  const trace = SIM.createTrace({ limit: 100 });
  SIM.step(simState({ stage: "baby", timer: 20, dirty: true, messAwakeTime: 99.95, age: 10 }, 80, 80),
    F, 0.1, { offline: false, trace: trace });
  const entry = trace.entries.find((item) => item.rule === "R56-MESS-CALL");
  assert.ok(entry, "mess call start has an R56 trace entry");
  assert.equal(entry.phase, "call", "mess call trace phase is call");
  assert.ok(entry.decision.includes("persistent mess call starts"), "mess call trace shows the decision");
  assert.ok(entry.evaluated.some((item) => item.path === "facts.mess.callAfterAwakeSeconds" && item.value === 100),
    "mess call trace evaluates the canonical threshold fact");
  assert.equal(entry.changes.callReason, "mess", "mess call trace records the call reason change");
  const offlineTrace = SIM.createTrace({ limit: 100 });
  SIM.step(simState({ stage: "baby", timer: 20, dirty: true, messAwakeTime: 99.95, age: 10 }, 80, 80),
    F, 0.1, { offline: true, trace: offlineTrace });
  const offlineEntry = offlineTrace.entries.find((item) => item.rule === "R56-MESS-CALL");
  assert.ok(offlineEntry && offlineEntry.mode === "offline", "offline mess call trace records offline mode");
});

scenario("Kind Heart gift trace reports actual Joy before and after the cap", () => {
  const nominalGain = F.traits.teen.good.effect.joyGain;
  const decay = F.play.joyDecayPerSecond * 0.1;
  function giftState(joy) {
    return simState({
      stage: "adult",
      path: ["good", "good", "good"],
      grades: { baby: "good", child: "good", teen: "good" },
      timer: 0,
      care: 60,
      joy: joy,
      giftTimer: 29.95,
      age: 100,
    }, 60, joy);
  }
  function runGift(joy, withTrace) {
    const trace = withTrace ? SIM.createTrace({ limit: 100 }) : null;
    const result = SIM.step(giftState(joy), F, 0.1, { offline: false, trace: trace });
    return { state: result.state, events: result.events, trace: trace };
  }

  const capped = runGift(99, true);
  const cappedEntry = capped.trace.entries.find((entry) =>
    entry.rule === "R34-TRAIT-EFFECTS" && entry.phase === "gift");
  assert.ok(cappedEntry, "capped gift records an R34 gift trace entry");
  const cappedBefore = 99 - decay;
  const cappedDelta = 100 - cappedBefore;
  close(cappedEntry.inputs.joy, cappedBefore, 1e-9, "trace inputs show Joy before the gift, after decay");
  close(cappedEntry.changes.joy, 100, 1e-9, "trace changes show capped Joy after the gift");
  close(cappedEntry.changes.joyDelta, cappedDelta, 1e-9, "trace joyDelta is the amount actually applied");
  assert.ok(cappedEntry.changes.joyDelta < nominalGain, "capped applied gain is smaller than the nominal gain");
  assert.equal(cappedEntry.changes.nominalJoyGain, nominalGain, "trace keeps the nominal gift reward");
  assert.ok(cappedEntry.evaluated.some((item) =>
    item.path === "facts.traits.gift.joyGain" && item.value === nominalGain),
    "evaluated facts keep the nominal Joy gain");
  assert.ok(cappedEntry.decision.includes("applied") && cappedEntry.decision.includes("nominal +" + nominalGain),
    "decision separates the applied gain from the nominal reward");
  close(cappedEntry.inputs.joy + cappedEntry.changes.joyDelta, cappedEntry.changes.joy, 1e-9,
    "before plus applied delta equals after");
  const priorJoyEntry = capped.trace.entries.filter((entry) =>
    entry.seq < cappedEntry.seq && Object.prototype.hasOwnProperty.call(entry.changes, "joy")).pop();
  assert.ok(priorJoyEntry, "a preceding phase reports Joy");
  close(priorJoyEntry.changes.joy, cappedEntry.inputs.joy, 1e-9,
    "gift input continues from the preceding Joy value");

  const uncapped = runGift(50, true);
  const uncappedEntry = uncapped.trace.entries.find((entry) =>
    entry.rule === "R34-TRAIT-EFFECTS" && entry.phase === "gift");
  assert.ok(uncappedEntry, "uncapped gift records an R34 gift trace entry");
  const uncappedBefore = 50 - decay;
  close(uncappedEntry.inputs.joy, uncappedBefore, 1e-9, "uncapped trace inputs show Joy before the gift");
  close(uncappedEntry.changes.joyDelta, nominalGain, 1e-9, "uncapped trace reports the full gain applied");
  close(uncappedEntry.inputs.joy + uncappedEntry.changes.joyDelta, uncappedEntry.changes.joy, 1e-9,
    "uncapped before plus applied delta equals after");
  assert.equal(uncappedEntry.changes.nominalJoyGain, nominalGain, "uncapped trace keeps the nominal reward");

  const withoutTrace = runGift(99, false);
  assert.deepStrictEqual(capped.state, withoutTrace.state, "gift state matches with and without trace");
  assert.deepStrictEqual(capped.events, withoutTrace.events, "gift event order matches with and without trace");
  const giftEvent = capped.events.find((event) => event.type === "gift");
  assert.ok(giftEvent && giftEvent.joyGain === nominalGain, "the gift event keeps the nominal reward message value");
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
  console.error(`\n${failed} of ${scenarios.length} decision trace scenarios failed.`);
  process.exit(1);
}
console.log(`\nAll ${scenarios.length} decision trace scenarios passed.`);
