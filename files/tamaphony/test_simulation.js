#!/usr/bin/env node
// Tests for the plain JavaScript simulation slice (Issue #33): Care sampling
// and growth, without a screen, storage, sound or wall clock.
//
// Run from the repository root:
//   node files/tamaphony/test_simulation.js

"use strict";
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const SIM = require("./simulation.js");
const { createGame, makeStorage, SAVE_KEY } = require("./game_harness.js");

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

function state(overrides, care, joy) {
  return {
    pet: basePet(overrides),
    care: care === undefined ? F.gauges.care.playStart : care,
    joy: joy === undefined ? F.gauges.joy.playStart : joy,
  };
}

const scenarios = [];
function scenario(name, fn) {
  scenarios.push({ name, fn });
}

// ---- scenarios -----------------------------------------------------------

scenario("step is pure and returns a cloned state with events", () => {
  const start = state(
    { stage: "child", timer: 20, path: ["good"], grades: { baby: "good", child: null, teen: null },
      careSum: 500, careTime: 10, age: 40, dirty: true, fullness: 0 },
    60,
    70
  );
  const before = JSON.stringify(start);
  const result = SIM.step(start, F, 0.1, { offline: false, random: () => 0.5 });

  assert.equal(JSON.stringify(start), before, "input state must not change");
  assert.notStrictEqual(result.state, start, "state is a new object");
  assert.notStrictEqual(result.state.pet, start.pet, "pet is a new object");
  assert.notStrictEqual(result.state.pet.path, start.pet.path, "path is cloned");
  assert.notStrictEqual(result.state.pet.grades, start.pet.grades, "grades are cloned");
  assert.deepStrictEqual(result.state.pet.path, ["good"]);
  assert.deepStrictEqual(result.events, []);
  close(result.state.care, 59.9, 1e-9, "live Care decay");
  close(result.state.joy, 69.77, 1e-9, "awake Joy decay plus dirty drain");
  close(result.state.pet.careSum, 505.99, 1e-9, "Care sample after decay");
  close(result.state.pet.careTime, 10.1, 1e-9, "sampling time");
  close(result.state.pet.age, 40.1, 1e-9, "age");
});

scenario("decay runs before Care sampling and growth at the 45 and 65 lines", () => {
  const seeds = [
    { name: "just above 65", care: 65, careSum: 650.111, expect: "good", sprite: "child-dawn-good" },
    { name: "just below 65", care: 65, careSum: 649.909, expect: "mixed", sprite: "child-dawn-mixed" },
    { name: "just above 45", care: 45, careSum: 450.111, expect: "mixed", sprite: "child-dawn-mixed" },
    { name: "just below 45", care: 45, careSum: 449.909, expect: "poor", sprite: "child-dawn-poor" },
  ];
  for (const seed of seeds) {
    const result = SIM.step(
      state({ stage: "baby", timer: 0.1, care: 65, careSum: seed.careSum, careTime: 10, age: 20, zeroTime: 3 },
        seed.care, 70),
      F,
      0.1,
      { offline: false }
    );
    const pet = result.state.pet;
    close(pet.age, 20.1, 1e-9, `${seed.name}: age`);
    close(pet.zeroTime, 3, 1e-9, `${seed.name}: sick clock carries over growth`);
    assert.equal(pet.stage, "child", `${seed.name}: next stage`);
    assert.equal(pet.sprite, seed.sprite, `${seed.name}: next sprite`);
    assert.equal(pet.path.join("/"), seed.expect, `${seed.name}: path`);
    close(pet.timer, F.stages.child.playSeconds, 1e-9, `${seed.name}: new stage timer`);
    assert.equal(pet.careSum, 0, `${seed.name}: averages reset`);
    assert.equal(pet.careTime, 0, `${seed.name}: sampling time resets`);
    assert.equal(result.events.length, 1, `${seed.name}: one event`);
    assert.deepStrictEqual(
      { type: result.events[0].type, from: result.events[0].from, stage: result.events[0].stage,
        grade: result.events[0].grade, sprite: result.events[0].sprite },
      { type: "evolve", from: "baby", stage: "child", grade: seed.expect, sprite: seed.sprite },
      `${seed.name}: event`
    );
    assert.equal(pet.grades.baby, seed.expect, `${seed.name}: grade stored`);
  }
});

scenario("egg hatch creates the baby and resets only the egg fields", () => {
  const result = SIM.step(
    state({ stage: "egg", timer: 0.05, age: 9.9, zeroTime: 4, careSum: 30, careTime: 2,
      memorial: { name: "Old Friend", traits: ["Sunny Start"], lifespanSeconds: 90 } }, 0, 75),
    F,
    0.1,
    { offline: false }
  );
  const pet = result.state.pet;
  close(pet.age, 10, 1e-9, "age at hatch");
  assert.equal(pet.stage, "baby", "stage at hatch");
  assert.equal(pet.sprite, F.lineages.dawn.baby, "hatch sprite");
  close(pet.timer, F.stages.baby.playSeconds, 1e-9, "baby timer");
  assert.equal(pet.path.length, 0, "path reset");
  assert.deepStrictEqual(pet.grades, { baby: null, child: null, teen: null });
  assert.equal(pet.careSum, 0, "care history reset");
  assert.equal(pet.careTime, 0, "care time reset");
  assert.equal(pet.zeroTime, 0, "egg has no sick clock");
  assert.equal(pet.stuffyTimer, 0, "stuffy timer reset");
  assert.equal(pet.stagePlayed, false, "stage Play flag reset");
  assert.equal(pet.shyBonus, false, "Care cushion flag reset");
  assert.equal(pet.giftTimer, 0, "gift timer reset");
  assert.equal(pet.memorial, null, "egg memory cleared");
  assert.equal(result.state.care, 0, "egg Care stays unchanged");
  assert.equal(result.state.joy, 75, "head-start Joy stays unchanged");
  assert.deepStrictEqual(result.events, [{ type: "hatch", stage: "baby", sprite: F.lineages.dawn.baby }]);
});

scenario("offline pauses growth timers but keeps sampling Care", () => {
  const seed = state({ stage: "baby", timer: 0.05, care: 70, careSum: 650, careTime: 10, age: 20 }, 70, 70);
  const result = SIM.step(seed, F, 0.1, { offline: true });
  const pet = result.state.pet;
  assert.equal(pet.stage, "baby", "offline stays in the same stage");
  close(pet.timer, 0.05, 1e-9, "offline growth timer pauses");
  close(pet.age, 20.1, 1e-9, "age counts offline time");
  close(result.state.care, 69.99, 1e-9, "offline Care decays ten times slower");
  close(result.state.joy, 69.87, 1e-9, "Joy decay is unchanged offline");
  close(pet.careSum, 656.999, 1e-9, "offline Care sample");
  close(pet.careTime, 10.1, 1e-9, "offline sampling time");
  assert.deepStrictEqual(result.events, [], "no growth event offline");

  const egg = SIM.step(state({ stage: "egg", timer: 0.05, age: 9.9 }, 78, 70), F, 0.1, { offline: true });
  assert.equal(egg.state.pet.stage, "egg", "offline egg stays an egg");
  close(egg.state.pet.timer, 0.05, 1e-9, "offline hatch timer pauses");
  close(egg.state.pet.age, 10, 1e-9, "offline egg ages");
  assert.deepStrictEqual(egg.events, [], "no hatch offline");
});

scenario("sleep, mess and learned traits change decay as before", () => {
  const asleep = SIM.step(
    state({ stage: "baby", asleep: true, dirty: true, care: 60, careSum: 500, careTime: 10,
      grades: { baby: "good", child: "good", teen: "poor" } }, 60, 70),
    F,
    0.1,
    { offline: false }
  );
  close(asleep.state.care, 59.97, 1e-9, "asleep Care decay");
  close(asleep.state.joy, 70, 1e-9, "asleep Joy does not decay");
  close(asleep.state.pet.careSum, 505.997, 1e-9, "asleep Care sample");
  close(asleep.state.pet.age, 10.1, 1e-9, "asleep age");

  const awake = SIM.step(
    state({ stage: "baby", dirty: true, care: 60, careSum: 500, careTime: 10,
      grades: { baby: "good", child: "good", teen: "poor" } }, 60, 70),
    F,
    0.1,
    { offline: false }
  );
  close(awake.state.care, 59.9, 1e-9, "awake Care decay");
  close(awake.state.joy, 69.75, 1e-9, "awake Joy decay includes Wild Streak and mess drain");
});

scenario("digestion, stuffy and Play cooldown run before the Care sample", () => {
  const result = SIM.step(
    state({ stage: "baby", care: 50, careSum: 500, careTime: 10, fullness: 5,
      stuffyTimer: 0.05, playCooldown: 0.05 }, 50, 70),
    F,
    0.1,
    { offline: false }
  );
  const pet = result.state.pet;
  const digested = Math.min(5, F.stomach.digestPerSecond * 0.1);
  const careAfterDecay = 50 - F.play.careDecayPerSecond * 0.1;
  const careAfterDigest = careAfterDecay + digested;
  close(pet.fullness, 5 - digested, 1e-9, "fullness after digestion");
  close(result.state.care, careAfterDigest, 1e-9, "Care after decay and digestion");
  close(pet.careSum, 500 + careAfterDigest * 0.1, 1e-9, "sample uses Care after digestion");
  close(pet.careTime, 10.1, 1e-9, "sampling time");
  close(pet.stuffyTimer, 0, 1e-9, "stuffy timer counts down");
  close(pet.playCooldown, 0, 1e-9, "Play cooldown snaps to zero");
});

scenario("Shy Start adds its Care cushion when the mixed baby grade is learned", () => {
  const result = SIM.step(
    state({ stage: "baby", timer: 0.1, careSum: 500, careTime: 10 }, 50, 70),
    F,
    0.1,
    { offline: false }
  );
  const pet = result.state.pet;
  assert.equal(result.events.length, 1, "one growth event");
  assert.equal(result.events[0].grade, "mixed", "mixed grade");
  assert.equal(result.events[0].trait, F.traits.baby.mixed.name, "Shy Start learned");
  assert.equal(pet.stage, "child", "child stage");
  assert.equal(pet.shyBonus, true, "Care cushion flag set");
  assert.equal(pet.careSum, 0, "history reset after growth");
  close(result.state.care, 51.9, 1e-9, "Care after decay, sample and +2 cushion");
});

scenario("replay from the same state gives the same results and event order", () => {
  const start = state({ stage: "egg", timer: 0.15, age: 9.85, careTime: 0, careSum: 0 }, 78, 70);
  function replay() {
    let current = start;
    const events = [];
    for (let i = 0; i < 302; i++) {
      const result = SIM.step(current, F, 0.1, { offline: false, random: () => 0.25 });
      current = result.state;
      events.push(...result.events);
    }
    return { state: current, events };
  }
  const first = replay();
  const second = replay();
  assert.deepStrictEqual(first, second, "two runs from one snapshot match");
  assert.deepStrictEqual(first.events.map((event) => event.type), ["hatch", "evolve"], "event order");
  assert.equal(first.events[1].from, "baby", "second event grows the baby");
  assert.equal(first.state.pet.stage, "child", "final stage");
  assert.equal(first.state.pet.path.length, 1, "one grade learned");
  assert.equal(first.state.pet.sprite, "child-dawn-" + first.state.pet.path[0], "visible sprite path");
});

scenario("real Play page and plain simulation give the same growth step", () => {
  const seed = basePet({
    stage: "baby", timer: 0.1, careSum: 650.111, careTime: 10, age: 20,
    joy: 70, care: 65,
  });
  const storage = makeStorage();
  storage.setItem(SAVE_KEY, JSON.stringify(seed));
  const game = createGame({ storage, clock: { ms: DAY }, seed: 42 });
  const before = game.flush();
  const plain = SIM.step(
    { pet: Object.assign({}, before), care: before.care, joy: before.joy },
    F,
    0.1,
    { offline: false }
  );
  game.advance(0.1);
  const page = game.flush();
  const expected = plain.state.pet;

  for (const key of ["stage", "path"]) {
    assert.deepStrictEqual(page[key], expected[key], `page and simulation ${key}`);
  }
  for (const key of ["timer", "careSum", "careTime", "age"]) {
    close(page[key], expected[key], 1e-9, `page and simulation ${key}`);
  }
  for (const key of ["care", "joy"]) {
    close(page[key], plain.state[key], 1e-9, `page and simulation ${key}`);
  }
  assert.equal(game.spriteId(), expected.sprite, "page shows the same new sprite");
  assert.equal(game.spriteId(), "child-dawn-good", "page shows the good child sprite");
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
  console.error(`\n${failed} of ${scenarios.length} simulation scenarios failed.`);
  process.exit(1);
}
console.log(`\nAll ${scenarios.length} simulation scenarios passed.`);
