#!/usr/bin/env node
// Tests for the Issue #36 executable rule pilot: R20-MESS-DRAIN.
//
// Run from the repository root:
//   node files/tamaphony/test_r20_rule.js

"use strict";
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const SIM = require("./simulation.js");
const {
  createGameFromSnapshot,
  makeStorage,
  makeRandom,
} = require("./game_harness.js");

const RULES = JSON.parse(fs.readFileSync(path.join(__dirname, "rules.json"), "utf8"));
const F = RULES.facts;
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
      petId: "pet-dawn-r20",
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

function r20Entries(trace) {
  return trace.entries.filter((entry) => entry.rule === "R20-MESS-DRAIN");
}

const scenarios = [];
function scenario(name, fn) {
  scenarios.push({ name, fn });
}

// ---- scenarios -----------------------------------------------------------

scenario("R20 is one structured rule with explicit operations and canonical facts", () => {
  const definition = SIM.RULE_DEFINITIONS["R20-MESS-DRAIN"];
  assert.ok(definition, "R20 definition exists");
  assert.equal(definition.id, "R20-MESS-DRAIN");
  assert.equal(definition.phase, "mess");
  assert.equal(definition.after, "decay");
  assert.equal(definition.before, "digest");
  assert.ok(Array.isArray(definition.conditions) && definition.conditions.length === 4,
    "R20 has four explicit conditions");
  assert.deepStrictEqual(definition.conditions.map((condition) => condition.op),
    ["isTrue", "isFalse", "oneOf", "gt"], "conditions use only the small operation set");
  assert.deepStrictEqual(definition.conditions.find((condition) => condition.op === "oneOf").values,
    ["baby", "child", "teen", "adult"], "hatched stages are explicit");
  assert.equal(definition.effect.op, "subtractClamped");
  assert.equal(definition.effect.target, "joy");
  assert.equal(definition.effect.rate, "facts.mess.joyDecayExtraPerSecond",
    "effect references the canonical rate");
  assert.equal(definition.effect.floor, "facts.gauges.joy.min", "effect references the Joy minimum");
  assert.equal(Object.keys(SIM.RULE_DEFINITIONS).length, 1, "only R20 is converted in this pilot");

  const source = fs.readFileSync(path.join(__dirname, "simulation.js"), "utf8");
  assert.ok(!/\beval\s*\(/.test(source), "rule evaluator must not evaluate code");
  assert.ok(!/new\s+Function\b/.test(source), "rule evaluator must not build functions from text");
  assert.ok(!/require\s*\(/.test(source), "simulation has no external engine or dependency");
  assert.ok(!/MESS_JOY_DECAY/.test(fs.readFileSync(path.join(__dirname, "lcd-demo.html"), "utf8")),
    "the Play page keeps no second mess drain constant");

  const pilot = F.rulePilot;
  assert.equal(pilot.issue, 36);
  assert.equal(pilot.rule, "R20-MESS-DRAIN");
  assert.equal(pilot.definition, "simulation.js");
  assert.equal(pilot.phase, "mess");
  assert.equal(pilot.canonicalRate, "mess.joyDecayExtraPerSecond");
  assert.equal(pilot.traceRuleRef, "executable");
  assert.ok(pilot.outcome.includes("clearer and easier to test"),
    "the pilot outcome is recorded");

  const r20 = RULES.rules.find((rule) => rule.id === "R20-MESS-DRAIN");
  assert.ok(r20, "R20 rule exists in rules.json");
  assert.equal(r20.phase, "mess");
  assert.equal(r20.executable, "simulation.js");
  assert.ok(r20.source.includes("simulation.js"));
  const described = SIM.describeRule("R20-MESS-DRAIN", F);
  const r20Text = JSON.stringify({ when: r20.when, then: r20.then });
  for (const clause of described.when.concat(described.then)) {
    assert.ok(r20Text.includes(clause), `rules.json R20 must include the generated clause: ${clause}`);
  }
  assert.ok(described.then[0].includes("facts.mess.joyDecayExtraPerSecond (1)"));
  assert.ok(described.then[0].includes("facts.gauges.joy.min (0)"));
});

scenario("dirty awake pet loses extra Joy once and the trace shows the executable decision", () => {
  const start = simState({ stage: "baby", dirty: true, timer: 20, careSum: 500, careTime: 10 }, 60, 70);
  const trace = SIM.createTrace({ limit: 100 });
  const result = SIM.step(start, F, 0.1, { offline: false, trace: trace });
  const expectedJoy = 70 - (F.play.joyDecayPerSecond + F.mess.joyDecayExtraPerSecond) * 0.1;
  close(result.state.joy, expectedJoy, 1e-9, "dirty awake Joy");
  close(result.state.care, 59.9, 1e-9, "Care decay unchanged");
  close(result.state.pet.careSum, 500 + 59.9 * 0.1, 1e-9, "Care sample unchanged");
  close(result.state.pet.careTime, 10.1, 1e-9, "Care time unchanged");
  assert.equal(result.state.pet.stage, "baby");
  assert.deepStrictEqual(result.state.pet.grades, { baby: null, child: null, teen: null });
  assert.deepStrictEqual(result.events, []);

  const entries = r20Entries(trace);
  assert.equal(entries.length, 1, "exactly one R20 decision per tick: no double application");
  const entry = entries[0];
  assert.equal(entry.ruleRef, "executable");
  assert.equal(entry.phase, "mess");
  assert.equal(entry.inputs.dirty, true);
  assert.equal(entry.inputs.asleep, false);
  assert.equal(entry.inputs.stage, "baby");
  close(entry.inputs.joyBefore, 70 - F.play.joyDecayPerSecond * 0.1, 1e-9, "Joy before R20");
  assert.deepStrictEqual(entry.evaluated, [
    { path: "facts.mess.joyDecayExtraPerSecond", value: F.mess.joyDecayExtraPerSecond },
    { path: "facts.gauges.joy.min", value: F.gauges.joy.min },
  ]);
  assert.ok(entry.decision.includes("extra Joy drain 1/s applies"), entry.decision);
  close(entry.changes.joy, expectedJoy, 1e-9, "Joy after R20");
  close(entry.changes.joyDelta, -F.mess.joyDecayExtraPerSecond * 0.1, 1e-9,
    "the extra drain is applied once");
  assert.ok(trace.entries.find((item) => item.rule === "R08-DECAY").seq < entry.seq,
    "R20 runs after R08 decay");

  const cleanTrace = SIM.createTrace({ limit: 100 });
  const clean = SIM.step(simState({ stage: "baby", dirty: false, timer: 20, careSum: 500, careTime: 10 }, 60, 70),
    F, 0.1, { offline: false, trace: cleanTrace });
  close(clean.state.joy, 70 - F.play.joyDecayPerSecond * 0.1, 1e-9, "clean Joy");
  close(clean.state.care, result.state.care, 1e-9, "clean Care equals dirty Care");
  close(clean.state.pet.careSum, result.state.pet.careSum, 1e-9, "clean Care sample equals dirty");
  const cleanEntry = r20Entries(cleanTrace)[0];
  assert.equal(cleanEntry.ruleRef, "executable");
  assert.equal(cleanEntry.decision, "no extra Joy drain: pet.dirty is true failed");
  close(cleanEntry.changes.joyDelta, 0, 1e-9, "clean pet has no extra drain");

  for (const stage of ["baby", "child", "teen", "adult"]) {
    const pet = simState({ stage: stage, dirty: true, timer: 20 }, 60, 70);
    const res = SIM.step(pet, F, 0.1, { offline: false });
    close(res.state.joy, expectedJoy, 1e-9, `${stage}: dirty Joy`);
    close(res.state.care, 59.9, 1e-9, `${stage}: Care unchanged`);
  }
});

scenario("clean, asleep, egg and angel cases keep the old behavior", () => {
  const asleepTrace = SIM.createTrace({ limit: 100 });
  const asleep = SIM.step(
    simState({ stage: "baby", dirty: true, asleep: true, sleepTimer: 12, careSum: 500, careTime: 10 }, 60, 70),
    F, 0.1, { offline: false, trace: asleepTrace }
  );
  close(asleep.state.joy, 70 + F.sleep.joyRefillPerSecond * 0.1, 1e-9, "asleep Joy refills instead of decaying");
  close(asleep.state.care, 59.97, 1e-9, "asleep Care decay unchanged");
  const asleepEntry = r20Entries(asleepTrace)[0];
  assert.equal(asleepEntry.decision, "no extra Joy drain: pet.asleep is false failed");
  close(asleepEntry.changes.joyDelta, 0, 1e-9, "asleep has no mess drain");

  const eggTrace = SIM.createTrace({ limit: 100 });
  const egg = SIM.step(simState({ stage: "egg", timer: 5, age: 5 }, 0, 70), F, 0.1,
    { offline: false, trace: eggTrace });
  assert.equal(egg.state.pet.stage, "egg");
  assert.equal(egg.state.joy, 70);
  assert.equal(egg.state.care, 0);
  assert.equal(r20Entries(eggTrace).length, 0, "egg never evaluates R20");

  const angelTrace = SIM.createTrace({ limit: 100 });
  const angelState = simState({ stage: "angel", dirty: true, age: 50 }, 0, 70);
  const angel = SIM.step(angelState, F, 0.1, { offline: false, trace: angelTrace });
  assert.deepStrictEqual(angel.state, angelState, "angel freezes");
  assert.deepStrictEqual(angel.events, []);
  assert.equal(angelTrace.entries.length, 0, "angel never evaluates R20");
});

scenario("near-zero Joy clamps at the minimum and never goes below zero", () => {
  const floor = F.gauges.joy.min;
  const cases = [
    { joy: 0, label: "Joy already at minimum", matched: false },
    { joy: 0.05, label: "normal decay reaches minimum first", matched: false },
    { joy: 0.2, label: "extra drain clamps to minimum", matched: true },
    { joy: 0.01, label: "tiny Joy", matched: false },
  ];
  for (const item of cases) {
    const trace = SIM.createTrace({ limit: 100 });
    const result = SIM.step(
      simState({ stage: "baby", dirty: true, timer: 20, careSum: 500, careTime: 10 }, 60, item.joy),
      F, 0.1, { offline: false, trace: trace }
    );
    const afterNormal = Math.max(floor, item.joy - F.play.joyDecayPerSecond * 0.1);
    const expected = afterNormal > floor
      ? Math.max(floor, afterNormal - F.mess.joyDecayExtraPerSecond * 0.1)
      : afterNormal;
    assert.ok(result.state.joy >= floor, `${item.label}: Joy stays at or above minimum`);
    close(result.state.joy, expected, 1e-9, `${item.label}: Joy matches the old formula`);
    close(result.state.care, 59.9, 1e-9, `${item.label}: Care unchanged`);
    const entry = r20Entries(trace)[0];
    assert.equal(entry.changes.joy >= floor, true, `${item.label}: trace Joy stays clamped`);
    if (!item.matched) {
      assert.ok(entry.decision.startsWith("no extra Joy drain:"), `${item.label}: no extra drain`);
      close(entry.changes.joyDelta, 0, 1e-9, `${item.label}: zero drain`);
    } else {
      assert.ok(entry.decision.includes("extra Joy drain"), `${item.label}: drain recorded`);
      close(entry.changes.joyDelta, floor - afterNormal, 1e-9, `${item.label}: clamp delta`);
    }
  }
});

scenario("dirty and clean have the same Care and grade at a growth boundary", () => {
  function run(dirty) {
    const trace = SIM.createTrace({ limit: 100 });
    const result = SIM.step(
      simState({
        stage: "baby",
        timer: 0.1,
        careSum: 650.111,
        careTime: 10,
        age: 20,
        dirty: dirty,
      }, 65, 70),
      F, 0.1, { offline: false, trace: trace }
    );
    return { result: result, trace: trace };
  }
  const dirtyRun = run(true);
  const cleanRun = run(false);
  assert.equal(dirtyRun.result.state.pet.stage, cleanRun.result.state.pet.stage, "same stage");
  assert.equal(dirtyRun.result.state.pet.sprite, cleanRun.result.state.pet.sprite, "same sprite");
  assert.deepStrictEqual(dirtyRun.result.state.pet.path, cleanRun.result.state.pet.path, "same grade path");
  assert.deepStrictEqual(dirtyRun.result.state.pet.grades, cleanRun.result.state.pet.grades, "same grades");
  assert.deepStrictEqual(dirtyRun.result.events, cleanRun.result.events, "same growth event");
  close(dirtyRun.result.state.care, cleanRun.result.state.care, 1e-9, "same Care");
  close(dirtyRun.result.state.pet.careSum, cleanRun.result.state.pet.careSum, 1e-9, "same Care history");
  assert.notEqual(dirtyRun.result.state.joy, cleanRun.result.state.joy, "only Joy differs");
  close(cleanRun.result.state.joy - dirtyRun.result.state.joy,
    F.mess.joyDecayExtraPerSecond * 0.1, 1e-9, "only the extra Joy drain differs");
});

scenario("live and offline use the same R20 rate and leave Care and grades alone", () => {
  const liveTrace = SIM.createTrace({ limit: 100 });
  const offlineTrace = SIM.createTrace({ limit: 100 });
  const base = { stage: "baby", dirty: true, timer: 20, careSum: 500, careTime: 10 };
  const live = SIM.step(simState(base, 60, 70), F, 0.1, { offline: false, trace: liveTrace });
  const offline = SIM.step(simState(base, 60, 70), F, 0.1, { offline: true, trace: offlineTrace });
  const expectedJoy = 70 - (F.play.joyDecayPerSecond + F.mess.joyDecayExtraPerSecond) * 0.1;
  close(live.state.joy, expectedJoy, 1e-9, "live Joy");
  close(offline.state.joy, expectedJoy, 1e-9, "offline Joy uses the same rate");
  close(live.state.care, 59.9, 1e-9, "live Care");
  close(offline.state.care, 60 - F.play.careDecayPerSecond * F.offline.careDecayMultiplier * 0.1,
    1e-9, "offline Care uses the existing offline rule");
  assert.equal(liveTrace.entries.find((item) => item.rule === "R20-MESS-DRAIN").mode, "live");
  const offlineEntry = offlineTrace.entries.find((item) => item.rule === "R20-MESS-DRAIN");
  assert.equal(offlineEntry.mode, "offline");
  close(offlineEntry.changes.joyDelta, liveTrace.entries.find((item) => item.rule === "R20-MESS-DRAIN").changes.joyDelta,
    1e-9, "offline and live extra Joy drain match");

  function runOffline(dirty) {
    const trace = SIM.createTrace({ limit: 500 });
    let current = simState(Object.assign({}, base, { dirty: dirty }), 60, 70);
    for (let i = 0; i < 10; i += 1) {
      current = SIM.step(current, F, 0.1, { offline: true, trace: trace }).state;
    }
    return { state: current, trace: trace };
  }
  const offlineDirty = runOffline(true);
  const offlineClean = runOffline(false);
  close(offlineDirty.state.joy, 70 - (1.3 + 1) * 1, 1e-9, "offline dirty Joy");
  close(offlineClean.state.joy, 70 - 1.3 * 1, 1e-9, "offline clean Joy");
  close(offlineDirty.state.care, offlineClean.state.care, 1e-9, "offline Care matches clean");
  assert.deepStrictEqual(offlineDirty.state.pet.grades, offlineClean.state.pet.grades, "grades match");
  const entries = r20Entries(offlineDirty.trace);
  assert.equal(entries.length, 10, "one R20 entry per offline step");
  assert.ok(entries.every((item) => item.mode === "offline"), "offline entries keep offline mode");
});

scenario("different step sizes give linear extra drain with one rule evaluation each", () => {
  for (const dt of [0.01, 0.1, 0.25, 0.5, 1]) {
    const trace = SIM.createTrace({ limit: 100 });
    const result = SIM.step(
      simState({ stage: "baby", dirty: true, timer: 20, careSum: 0, careTime: 0 }, 80, 80),
      F, dt, { offline: false, trace: trace }
    );
    close(result.state.joy, 80 - (F.play.joyDecayPerSecond + F.mess.joyDecayExtraPerSecond) * dt,
      1e-9, `dt ${dt}: Joy`);
    close(result.state.care, 80 - F.play.careDecayPerSecond * dt, 1e-9, `dt ${dt}: Care`);
    const entries = r20Entries(trace);
    assert.equal(entries.length, 1, `dt ${dt}: one R20 entry`);
    close(entries[0].changes.joyDelta, -F.mess.joyDecayExtraPerSecond * dt, 1e-9,
      `dt ${dt}: one extra drain`);
  }
});

scenario("real Play page applies R20 once and matches the plain simulation", () => {
  const fixture = baseSnapshot({
    stage: "baby",
    timer: 20,
    care: 60,
    joy: 70,
    careSum: 500,
    careTime: 10,
    dirty: true,
    age: 15,
  });
  const game = createGameFromSnapshot(fixture, {
    storage: makeStorage(),
    clock: { ms: DAY },
    random: makeRandom(36),
  });
  const trace = game.startTrace({ limit: 100 });
  game.advance(0.1);
  const page = game.snapshot();
  const plain = SIM.step(
    {
      pet: Object.assign({}, fixture, { care: fixture.care, joy: fixture.joy }),
      care: fixture.care,
      joy: fixture.joy,
    },
    F, 0.1, { offline: false }
  );
  close(page.joy, plain.state.joy, 1e-9, "page and simulation Joy");
  close(page.joy, 70 - (F.play.joyDecayPerSecond + F.mess.joyDecayExtraPerSecond) * 0.1, 1e-9,
    "page applies the extra drain once");
  close(page.care, plain.state.care, 1e-9, "page and simulation Care");
  close(page.careSum, plain.state.pet.careSum, 1e-9, "page and simulation Care history");
  assert.equal(page.dirty, true, "mess stays");
  assert.equal(page.stage, "baby");
  const entries = r20Entries(trace);
  assert.equal(entries.length, 1, "the page evaluates R20 once");
  assert.equal(entries[0].ruleRef, "executable");
  assert.equal(game.trace(), trace);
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
  console.error(`\n${failed} of ${scenarios.length} R20 rule scenarios failed.`);
  process.exit(1);
}
console.log(`\nAll ${scenarios.length} R20 rule scenarios passed.`);
