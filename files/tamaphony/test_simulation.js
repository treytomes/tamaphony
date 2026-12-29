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
const { createGame, createGameFromSnapshot, makeStorage, SAVE_KEY } = require("./game_harness.js");
const { prepareSnapshot } = require("./replay_interface.js");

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
      state({ stage: "baby", timer: 0.1, care: 65, careSum: seed.careSum, careTime: 10, age: 20, zeroTime: 0 },
        seed.care, 70),
      F,
      0.1,
      { offline: false }
    );
    const pet = result.state.pet;
    close(pet.age, 20.1, 1e-9, `${seed.name}: age`);
    assert.equal(pet.zeroTime, 0, `${seed.name}: healthy pet keeps a clear sick clock`);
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
    state({ stage: "baby", asleep: true, sleepTimer: 12, dirty: true, care: 60, careSum: 500, careTime: 10,
      grades: { baby: "good", child: "good", teen: "poor" } }, 60, 70),
    F,
    0.1,
    { offline: false }
  );
  close(asleep.state.care, 59.97, 1e-9, "asleep Care decay");
  close(asleep.state.joy, 70 + F.sleep.joyRefillPerSecond * 0.1, 1e-9, "asleep Joy refills instead of decaying");
  close(asleep.state.pet.sleepTimer, 12 - 0.1, 1e-9, "asleep nap timer counts down");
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

scenario("sickness clock, recovery and angel transition run in order", () => {
  const firstSick = SIM.step(
    state({ stage: "baby", timer: 20, careSum: 500, careTime: 10, age: 15, zeroTime: 0 }, 0, 50),
    F, 0.1, { offline: false }
  );
  close(firstSick.state.pet.zeroTime, 0.1, 1e-9, "first sick tick adds elapsed time");
  assert.deepStrictEqual(firstSick.events.map((ev) => ev.type), ["sick"], "first sick tick emits a sick event");

  const recovered = SIM.step(
    state({ stage: "baby", timer: 20, careSum: 500, careTime: 10, age: 15, zeroTime: 0.5, fullness: 8 }, 0, 50),
    F, 0.1, { offline: false }
  );
  assert.equal(recovered.state.care > 0, true, "digestion raises Care above 0");
  assert.equal(recovered.state.pet.zeroTime, 0, "Care above 0 clears the sick clock");
  assert.ok(recovered.events.some((ev) => ev.type === "sick-recovered"), "recovery emits a sick-recovered event");

  const sickGrow = SIM.step(
    state({ stage: "baby", timer: 0.05, careSum: 100, careTime: 10, age: 15, zeroTime: 7.95 }, 0, 50),
    F, 0.1, { offline: false }
  );
  assert.equal(sickGrow.state.pet.stage, "angel", "growth runs first, then the sick clock reaches the angel line");
  assert.equal(sickGrow.state.pet.timer, 0, "angel timer is 0");
  assert.equal(sickGrow.state.pet.asleep, false, "angel is awake");
  assert.equal(sickGrow.state.pet.dirty, false, "angel clears mess");
  assert.ok(sickGrow.state.pet.zeroTime >= F.timers.sickToAngelSeconds, "sick clock stays at or above the angel line");
  assert.deepStrictEqual(sickGrow.events.map((ev) => ev.type), ["evolve", "angel"], "growth event comes before angel");
});

scenario("sleep starts, refills Joy, wakes on the timer and wakes at Care 0", () => {
  const started = SIM.step(
    state({ stage: "baby", timer: 20, care: 60, joy: 50, sleepiness: 99.95, age: 10, callReason: "bored", callTime: 2 },
      60, 50),
    F, 0.1, { offline: false }
  );
  assert.equal(started.state.pet.asleep, true, "sleepiness 100 starts a nap");
  close(started.state.pet.sleepTimer, F.sleep.sleepSeconds, 1e-9, "nap timer uses facts.sleep.sleepSeconds");
  assert.equal(started.state.pet.sleepiness, 0, "sleepiness resets at nap start");
  assert.equal(started.state.pet.callReason, "", "nap start ends an active call quietly");
  assert.ok(started.events.some((ev) => ev.type === "sleep"), "nap start emits a sleep event");

  const asleep = SIM.step(
    state({ stage: "baby", timer: 20, care: 50, joy: 99.99, asleep: true, sleepTimer: 0.05, age: 10 }, 50, 99.99),
    F, 0.1, { offline: false }
  );
  close(asleep.state.joy, F.gauges.joy.max, 1e-9, "asleep Joy refills and caps at max");
  assert.equal(asleep.state.pet.asleep, false, "the nap timer wakes the pet");
  assert.equal(asleep.state.pet.sleepTimer, 0, "sleep timer resets on wake");
  assert.ok(asleep.events.some((ev) => ev.type === "wake"), "timer wake emits a wake event");

  const forced = SIM.step(
    state({ stage: "baby", timer: 20, care: 0.01, joy: 50, asleep: true, sleepTimer: 12, age: 10 }, 0.01, 50),
    F, 0.1, { offline: false }
  );
  assert.equal(forced.state.care, 0, "Care reaches 0 asleep");
  assert.equal(forced.state.pet.asleep, false, "Care 0 wakes a sleeping pet at once");
  assert.equal(forced.state.pet.sleepiness, 0, "forced wake clears sleepiness");
  close(forced.state.joy, 50, 1e-9, "forced wake has no Joy refill or penalty");
  assert.ok(forced.events.some((ev) => ev.type === "sick"), "forced wake leaves the pet sick");

  const tooHungry = SIM.step(
    state({ stage: "baby", timer: 20, care: 25, joy: 50, sleepiness: 99.95, age: 10 }, 25, 50),
    F, 0.1, { offline: false }
  );
  assert.equal(tooHungry.state.pet.asleep, false, "Care under 30 holds an awake pet at sleepiness 100");
  assert.ok(tooHungry.state.pet.sleepiness >= F.sleep.sleepyAfterAwakeSeconds, "sleepiness stays at the cap");
});

scenario("Kind Heart gifts and attention calls start, clear, cool down and sulk", () => {
  const gift = SIM.step(
    state({ stage: "adult", path: ["good", "good", "good"],
      grades: { baby: "good", child: "good", teen: "good" },
      timer: 0, care: 60, joy: 50, giftTimer: 29.95, age: 100 }, 60, 50),
    F, 0.1, { offline: false }
  );
  assert.equal(gift.state.pet.giftTimer, 0, "gift timer resets after a gift");
  close(gift.state.joy, 50 - F.play.joyDecayPerSecond * 0.1 + F.traits.teen.good.effect.joyGain,
    1e-9, "gift adds its Joy gain after decay");
  const giftEvent = gift.events.find((ev) => ev.type === "gift");
  assert.ok(giftEvent && giftEvent.joyGain === F.traits.teen.good.effect.joyGain, "gift event carries the Joy gain");

  const call = SIM.step(
    state({ stage: "baby", timer: 20, care: 29.95, joy: 70, age: 10 }, 29.95, 70),
    F, 0.1, { offline: false }
  );
  assert.equal(call.state.pet.callReason, "hungry", "Care under 30 starts a hungry call");
  assert.equal(call.state.pet.callTime, 0, "new call starts at 0");
  assert.ok(call.events.some((ev) => ev.type === "call" && ev.reason === "hungry"), "call emits a call event");

  const clear = SIM.step(
    state({ stage: "baby", timer: 20, care: 35, joy: 60, callReason: "hungry", callTime: 5, age: 10 }, 35, 60),
    F, 0.1, { offline: false }
  );
  assert.equal(clear.state.pet.callReason, "", "meeting the need clears the call quietly");
  assert.equal(clear.state.pet.callTime, 0, "cleared call resets its clock");

  const sulk = SIM.step(
    state({ stage: "baby", timer: 20, care: 25, joy: 50, callReason: "hungry", callTime: 9.95, age: 10 }, 25, 50),
    F, 0.1, { offline: false }
  );
  assert.equal(sulk.state.pet.callReason, "", "sulk ends the call");
  assert.equal(sulk.state.pet.callCooldown, F.attentionCall.cooldownSeconds, "sulk starts the call cooldown");
  close(sulk.state.joy, 50 - F.play.joyDecayPerSecond * 0.1 - F.attentionCall.sulkJoyLoss, 1e-9,
    "sulk loses Joy after decay");
  assert.ok(sulk.events.some((ev) => ev.type === "sulk"), "sulk emits a sulk event");

  const asleepCooldown = SIM.step(
    state({ stage: "baby", timer: 20, care: 60, joy: 50, asleep: true, sleepTimer: 12, callCooldown: 5, age: 10 }, 60, 50),
    F, 0.1, { offline: false }
  );
  close(asleepCooldown.state.pet.callCooldown, 4.9, 1e-9, "call cooldown ticks down while asleep");

  const bored = SIM.step(
    state({ stage: "baby", timer: 20, care: 70, joy: 29.9, age: 10 }, 70, 29.9),
    F, 0.1, { offline: false }
  );
  assert.equal(bored.state.pet.callReason, "bored", "Joy under 30 starts a bored call");
});

scenario("persistent mess call starts at 100 dirty awake seconds, persists and prioritizes", () => {
  const justBefore = SIM.step(
    state({ stage: "baby", timer: 20, dirty: true, messAwakeTime: 99.8, age: 10 }, 80, 80),
    F, 0.1, { offline: false }
  );
  close(justBefore.state.pet.messAwakeTime, 99.9, 1e-9, "dirty awake time just before 100 s");
  assert.equal(justBefore.state.pet.callReason, "", "no mess call just before 100 s");
  assert.ok(!justBefore.events.some((ev) => ev.type === "call"), "no call event just before 100 s");

  const trace = SIM.createTrace({ limit: 100 });
  const at = SIM.step(
    state({ stage: "baby", timer: 20, dirty: true, messAwakeTime: 99.95, age: 10 }, 80, 80),
    F, 0.1, { offline: false, trace: trace }
  );
  close(at.state.pet.messAwakeTime, 100, 1e-9, "dirty awake time caps at 100 s");
  assert.equal(at.state.pet.callReason, "mess", "mess call starts at 100 dirty awake seconds");
  assert.equal(at.state.pet.callTime, 0, "mess call starts at callTime 0");
  assert.ok(at.events.some((ev) => ev.type === "call" && ev.reason === "mess"),
    "mess call emits a call event with reason mess");
  const traced = trace.entries.find((entry) => entry.rule === "R56-MESS-CALL");
  assert.ok(traced && traced.changes.callReason === "mess", "mess call start has an R56 trace entry");

  const stay = SIM.step(
    state({ stage: "baby", timer: 20, dirty: true, messAwakeTime: 100, callReason: "mess", callTime: 0, age: 10 }, 70, 70),
    F, 12, { offline: false }
  );
  assert.equal(stay.state.pet.callReason, "mess", "mess call persists past the 10 s give-up time");
  assert.equal(stay.state.pet.callTime, 0, "mess call clock stays 0");
  assert.equal(stay.state.pet.callCooldown, 0, "mess call never sets a cooldown");
  assert.ok(!stay.events.some((ev) => ev.type === "sulk"), "mess call never sulks");
  close(stay.state.joy, 70 - (F.play.joyDecayPerSecond + F.mess.joyDecayExtraPerSecond) * 12, 1e-9,
    "mess call adds no Joy loss beyond decay and the R20 mess drain");

  const clean = SIM.step(
    state({ stage: "baby", timer: 20, dirty: false, messAwakeTime: 100, callReason: "mess", callTime: 0, age: 10 }, 80, 80),
    F, 0.1, { offline: false }
  );
  assert.equal(clean.state.pet.messAwakeTime, 0, "a clean pet resets mess awake time");
  assert.equal(clean.state.pet.callReason, "", "a clean pet ends the mess call");
  assert.equal(clean.state.pet.callTime, 0, "a clean pet resets the mess call clock");

  const nap = SIM.step(
    state({ stage: "baby", timer: 20, dirty: true, messAwakeTime: 99.9, asleep: true, sleepTimer: 10,
      callReason: "mess", callTime: 0, age: 10 }, 80, 80),
    F, 0.1, { offline: false }
  );
  close(nap.state.pet.messAwakeTime, 99.9, 1e-9, "mess awake time pauses while asleep");
  assert.equal(nap.state.pet.callReason, "", "sleep ends the mess call quietly");
  assert.ok(!nap.events.some((ev) => ev.type === "call"), "sleep starts no mess call");

  const sick = SIM.step(
    state({ stage: "baby", timer: 20, dirty: true, messAwakeTime: 50, callReason: "mess", callTime: 0, age: 10 }, 0, 80),
    F, 0.1, { offline: false }
  );
  close(sick.state.pet.messAwakeTime, 50, 1e-9, "mess awake time pauses while sick");
  assert.equal(sick.state.pet.callReason, "", "sickness ends the mess call");

  const hungryFirst = SIM.step(
    state({ stage: "baby", timer: 20, dirty: true, messAwakeTime: 100, age: 10 }, 25, 70),
    F, 0.1, { offline: false }
  );
  assert.equal(hungryFirst.state.pet.callReason, "hungry", "hungry beats the mess call");

  const messToHungry = SIM.step(
    state({ stage: "baby", timer: 20, dirty: true, messAwakeTime: 100, callReason: "mess", callTime: 0, age: 10 }, 25, 70),
    F, 0.1, { offline: false }
  );
  assert.equal(messToHungry.state.pet.callReason, "hungry", "hunger replaces an active mess call");
  assert.ok(messToHungry.events.some((ev) => ev.type === "call" && ev.reason === "hungry"),
    "hunger replacement emits a hungry call event");

  const hungryToMess = SIM.step(
    state({ stage: "baby", timer: 20, dirty: true, messAwakeTime: 100, callReason: "hungry", callTime: 5, age: 10 }, 35, 70),
    F, 0.1, { offline: false }
  );
  assert.equal(hungryToMess.state.pet.callReason, "mess", "the mess call starts when the hungry call clears");

  const messBeatsBored = SIM.step(
    state({ stage: "baby", timer: 20, dirty: true, messAwakeTime: 100, age: 10 }, 70, 25),
    F, 0.1, { offline: false }
  );
  assert.equal(messBeatsBored.state.pet.callReason, "mess", "the mess call beats a bored call");

  const boredToMess = SIM.step(
    state({ stage: "baby", timer: 20, dirty: true, messAwakeTime: 99.95, callReason: "bored", callTime: 5, age: 10 }, 70, 25),
    F, 0.1, { offline: false }
  );
  assert.equal(boredToMess.state.pet.callReason, "mess", "a mess call replaces a bored call");
  assert.ok(boredToMess.events.some((ev) => ev.type === "call" && ev.reason === "mess"),
    "bored replacement emits a mess call event");
  assert.ok(!boredToMess.events.some((ev) => ev.type === "sulk"), "a bored call gives way without a sulk");

  const ignoresCooldown = SIM.step(
    state({ stage: "baby", timer: 20, dirty: true, messAwakeTime: 100, callCooldown: 5, age: 10 }, 70, 25),
    F, 0.1, { offline: false }
  );
  assert.equal(ignoresCooldown.state.pet.callReason, "mess", "the mess call starts even during call cooldown");

  const offlineMess = SIM.step(
    state({ stage: "baby", timer: 20, dirty: true, messAwakeTime: 99.95, age: 10 }, 80, 80),
    F, 0.1, { offline: true }
  );
  assert.equal(offlineMess.state.pet.callReason, "mess", "a mess call can start offline");
});

scenario("mess awake time credits only the awake part across sleep transitions", () => {
  const wakeAtEnd = SIM.step(
    state({ stage: "baby", timer: 20, dirty: true, messAwakeTime: 99.9, asleep: true,
      sleepTimer: 0.1, sleepiness: 0, age: 10 }, 64.1, 60),
    F, 0.1, { offline: false, random: () => 0.99 }
  );
  close(wakeAtEnd.state.pet.messAwakeTime, 99.9, 1e-9, "waking at the step end credits no asleep time");
  assert.equal(wakeAtEnd.state.pet.asleep, false, "timer wake leaves the pet awake");
  assert.ok(wakeAtEnd.events.some((ev) => ev.type === "wake"), "timer wake emits a wake event");
  assert.equal(wakeAtEnd.state.pet.callReason, "", "waking at 99.9 dirty awake seconds starts no mess call");
  assert.ok(!wakeAtEnd.events.some((ev) => ev.type === "call"), "wake at 99.9 emits no call event");

  const sleepAtEnd = SIM.step(
    state({ stage: "baby", timer: 20, dirty: true, messAwakeTime: 99.9, asleep: false,
      sleepTimer: 0, sleepiness: 99.9, age: 10 }, 64.1, 60),
    F, 0.1, { offline: false }
  );
  close(sleepAtEnd.state.pet.messAwakeTime, 100, 1e-9, "falling asleep at the step end credits the awake time");
  assert.equal(sleepAtEnd.state.pet.asleep, true, "sleepiness 100 starts a nap");
  assert.equal(sleepAtEnd.state.pet.callReason, "", "sleep at 100 dirty awake seconds starts no call");
  assert.ok(!sleepAtEnd.events.some((ev) => ev.type === "call"), "sleep at 100 emits no call event");
  const morning = SIM.step(sleepAtEnd.state, F, F.sleep.sleepSeconds, { offline: false, random: () => 0.99 });
  close(morning.state.pet.messAwakeTime, 100, 1e-9, "mess awake time stays full through sleep");
  assert.equal(morning.state.pet.callReason, "mess", "the mess call starts on waking");
  assert.ok(morning.events.some((ev) => ev.type === "call" && ev.reason === "mess"),
    "wake after sleep at 100 dirty awake seconds emits a mess call");

  const earlyWake = SIM.step(
    state({ stage: "baby", timer: 20, dirty: true, messAwakeTime: 99.9, asleep: true,
      sleepTimer: 0.05, sleepiness: 0, age: 10 }, 64.1, 60),
    F, 0.1, { offline: false, random: () => 0.99 }
  );
  close(earlyWake.state.pet.messAwakeTime, 99.95, 1e-9, "early wake credits only the awake half of the step");
  assert.equal(earlyWake.state.pet.asleep, false, "early wake leaves the pet awake");
  assert.equal(earlyWake.state.pet.callReason, "", "early wake below 100 starts no mess call");

  const earlyCall = SIM.step(
    state({ stage: "baby", timer: 20, dirty: true, messAwakeTime: 99.95, asleep: true,
      sleepTimer: 0.05, sleepiness: 0, age: 10 }, 64.1, 60),
    F, 0.1, { offline: false, random: () => 0.99 }
  );
  close(earlyCall.state.pet.messAwakeTime, 100, 1e-9, "early wake reaches 100 dirty awake seconds");
  assert.equal(earlyCall.state.pet.callReason, "mess", "early wake at 100 starts a mess call");
  assert.ok(earlyCall.events.some((ev) => ev.type === "call" && ev.reason === "mess"),
    "early wake at 100 emits a mess call event");

  const offlineWake = SIM.step(
    state({ stage: "baby", timer: 20, dirty: true, messAwakeTime: 99.9, asleep: true,
      sleepTimer: 0.05, sleepiness: 0, age: 10 }, 64.1, 60),
    F, 0.1, { offline: true, random: () => 0.99 }
  );
  close(offlineWake.state.pet.messAwakeTime, 99.95, 1e-9, "offline wake at the step half credits only awake time");
  assert.equal(offlineWake.state.pet.callReason, "", "offline wake below 100 starts no mess call");
  const offlineNext = SIM.step(offlineWake.state, F, 0.1, { offline: true });
  close(offlineNext.state.pet.messAwakeTime, 100, 1e-9, "offline catch-up reaches 100 on the next awake step");
  assert.equal(offlineNext.state.pet.callReason, "mess", "offline catch-up starts the mess call at 100");
  assert.ok(offlineNext.events.some((ev) => ev.type === "call" && ev.reason === "mess"),
    "offline catch-up emits the mess call at 100");
});

scenario("offline sickness, angel, sleep, gift and calls use the same rules", () => {
  const offlineSick = SIM.step(
    state({ stage: "baby", timer: 20, age: 10, zeroTime: 7.95 }, 0, 50),
    F, 0.1, { offline: true }
  );
  assert.equal(offlineSick.state.pet.stage, "angel", "an offline pet can become an angel when the sick clock runs");
  assert.ok(offlineSick.events.some((ev) => ev.type === "angel"), "offline angel emits its event");

  const offlineSkip = SIM.step(
    state({ stage: "baby", timer: 20, age: 10, zeroTime: 0 }, 0, 50),
    F, 0.1, { offline: true }
  );
  assert.equal(offlineSkip.state.pet.stage, "baby", "offline growth is paused");
  close(offlineSkip.state.pet.zeroTime, 0.1, 1e-9, "offline sick clock still advances");
});

scenario("real Play page and plain simulation give the same sickness and call step", () => {
  const seed = basePet({
    stage: "baby", timer: 20, careSum: 500, careTime: 10, age: 15,
    care: 0, joy: 50, zeroTime: 0.5, fullness: 8,
  });
  const storage = makeStorage();
  storage.setItem(SAVE_KEY, JSON.stringify(seed));
  const game = createGame({ storage, clock: { ms: DAY }, seed: 42 });
  const before = game.flush();
  const plain = SIM.step(
    { pet: Object.assign({}, before), care: before.care, joy: before.joy },
    F, 0.1, { offline: false }
  );
  game.advance(0.1);
  const page = game.flush();
  for (const key of ["zeroTime", "fullness", "messAwakeTime", "callTime", "callCooldown", "timer"]) {
    close(page[key], plain.state.pet[key], 1e-9, `page and simulation ${key}`);
  }
  for (const key of ["callReason", "asleep", "stage"]) {
    assert.equal(page[key], plain.state.pet[key], `page and simulation ${key}`);
  }
  close(page.care, plain.state.care, 1e-9, "page and simulation care");
  close(page.joy, plain.state.joy, 1e-9, "page and simulation joy");
});

scenario("live dream Joy resolves before calls, sound and save; save replays at time zero", () => {
  const wakeJoy = 26;
  const afterRefill = Math.min(F.gauges.joy.max, wakeJoy + F.sleep.joyRefillPerSecond * 0.1);
  const seed = basePet({
    stage: "baby", timer: 20, care: 64.1, joy: wakeJoy,
    careSum: 0, careTime: 0, age: 10, asleep: true,
    sleepTimer: 0.1, sleepiness: 0, callReason: "", callTime: 0, callCooldown: 0,
  });
  const storage = makeStorage();
  storage.setItem(SAVE_KEY, JSON.stringify(seed));
  const game = createGame({ storage, clock: { ms: DAY }, random: () => 0.5 });
  game.advance(0.1);
  const saved = game.flush();
  close(saved.joy, afterRefill + F.dreams.joyGain, 1e-9, "live wake dream Joy before calls");
  assert.equal(saved.callReason, "", "no false bored call at Joy above 30");
  assert.equal(saved.callTime, 0, "no call clock after dream Joy");
  assert.equal(game.sfxCalls.length, 0, "no false pet sound on dream Joy wake");
  assert.doesNotThrow(() => prepareSnapshot(saved, F), "live wake save passes replay validation");

  const replayStorage = makeStorage();
  const zero = createGameFromSnapshot(saved, { storage: replayStorage, clock: { ms: DAY }, random: () => 0.5 });
  assert.deepStrictEqual(zero.snapshot(), game.snapshot(), "zero-time reload keeps the saved state");
  assert.equal(zero.clock.ms, DAY, "zero-time reload does not advance the clock");
  assert.deepStrictEqual(replayStorage.dump(), {}, "zero-time reload writes no storage");
});

scenario("offline wake applies dream Joy before calls without UI", () => {
  const start = state({
    stage: "baby", timer: 20, asleep: true, sleepTimer: 0.1, sleepiness: 0,
    callReason: "", callTime: 0, callCooldown: 0, age: 10,
  }, 64.1, 26);
  const result = SIM.step(start, F, 0.1, { offline: true, random: () => 0.5 });
  const wake = result.events.find((ev) => ev.type === "wake");
  assert.ok(wake && wake.dream === "joy", "offline wake rolls the Joy dream");
  close(result.state.joy, 26 + F.sleep.joyRefillPerSecond * 0.1 + F.dreams.joyGain, 1e-9,
    "offline dream Joy applies before calls");
  assert.equal(result.state.pet.callReason, "", "offline dream Joy prevents a false bored call");
  assert.ok(!result.events.some((ev) => ev.type === "call"), "offline wake emits no false call");
});

scenario("non-Joy dreams leave Joy unchanged and a low-Joy wake still calls for boredom", () => {
  for (const [roll, name] of [[0, "dream"], [0.99, "hint"]]) {
    const start = state({
      stage: "baby", timer: 20, asleep: true, sleepTimer: 0.1, sleepiness: 0, age: 10,
    }, 60, 60);
    const result = SIM.step(start, F, 0.1, { offline: false, random: () => roll });
    const wake = result.events.find((ev) => ev.type === "wake");
    assert.ok(wake && wake.dream === name, "wake records the " + name + " dream");
    close(result.state.joy, 60 + F.sleep.joyRefillPerSecond * 0.1, 1e-9,
      name + " gives no dream Joy");
    assert.equal(result.state.pet.callReason, "", name + " at Joy 60 starts no call");
  }

  const low = SIM.step(
    state({
      stage: "baby", timer: 20, asleep: true, sleepTimer: 0.1, sleepiness: 0, age: 10,
    }, 64.1, 26),
    F, 0.1, { offline: false, random: () => 0.99 }
  );
  close(low.state.joy, 26 + F.sleep.joyRefillPerSecond * 0.1, 1e-9,
    "low Joy stays below 30 after a hint dream");
  assert.ok(low.state.joy < F.gauges.joy.warnBelow, "low Joy stays under the boredom line");
  assert.equal(low.state.pet.callReason, "bored", "wake with Joy under 30 starts a boredom call");
  assert.ok(low.events.some((ev) => ev.type === "call" && ev.reason === "bored"),
    "low-Joy wake emits a bored call event");
  const wake = low.events.find((ev) => ev.type === "wake");
  assert.ok(wake && wake.dream === "hint", "low-Joy wake records its non-Joy dream");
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
