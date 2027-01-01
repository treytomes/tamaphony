#!/usr/bin/env node
// Derived facts regression tests for Issue #58.
//
// Run from the repository root:
//   node files/tamaphony/test_pet_derived.js

"use strict";
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { createGame, makeStorage, RULES, MANIFEST, SAVE_KEY } = require("./game_harness.js");
const Sim = require("./simulation.js");
const RI = require("./replay_interface.js");

const FACTS = RULES.facts;
const DER = FACTS.derivedFacts;
const ROOT = path.join(__dirname, "..", "..");
const HTML_PATH = path.join(__dirname, "lcd-demo.html");
const HTML = fs.readFileSync(HTML_PATH, "utf8");
const SIM_SOURCE = fs.readFileSync(path.join(__dirname, "simulation.js"), "utf8");
const REPLAY_SOURCE = fs.readFileSync(path.join(__dirname, "replay_interface.js"), "utf8");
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

function adultSave(overrides) {
  return baseSave(Object.assign({
    name: "Painter", petId: "pet-painter", stage: "adult", path: ["mixed", "mixed", "good"], timer: 0,
    care: 90, joy: 90, age: 200,
  }, overrides || {}));
}

function mossChild(overrides) {
  return childSave(Object.assign({
    egg: "egg-moss", name: "Moss", petId: "pet-moss",
  }, overrides || {}));
}

function derive(overrides, care, joy, context) {
  const p = childSave(overrides || {});
  return Sim.deriveFacts(
    { pet: p, care: care === undefined ? p.care : care, joy: joy === undefined ? p.joy : joy },
    FACTS,
    context || {}
  );
}

function makeGame(options) {
  options = options || {};
  const storage = options.storage || makeStorage();
  if (options.save) storage.setItem(SAVE_KEY, JSON.stringify(options.save));
  return createGame({
    storage: storage,
    clock: { ms: options.now === undefined ? DAY : options.now },
    seed: options.seed === undefined ? 58 : options.seed,
    random: options.random,
    reducedMotion: options.reducedMotion === true,
    trace: options.trace,
  });
}

function derivedOf(game) {
  const snap = game.snapshot();
  return Sim.deriveFacts({ pet: snap, care: snap.care, joy: snap.joy }, FACTS);
}

function ui(game) {
  return {
    live: game.text("gameLive"),
    status: game.text("gameStatus"),
    msg: game.text("gameMsg"),
    feedDisabled: game.el("gameFeed").disabled,
    playDisabled: game.el("gamePlay").disabled,
    ballDisabled: game.el("gameBall").disabled,
    actionsHidden: game.el("gameActions").hidden,
    messHidden: game.el("gameMess").hidden,
    callHidden: game.el("gameCall").hidden,
  };
}

const PILL = {
  daycare: "IN DAYCARE",
  egg: "HATCHING",
  angel: "GAME OVER",
  sick: "SICK",
  asleep: "ASLEEP",
  hungry: "HUNGRY",
  bored: "BORED",
  adult: "GROWN UP",
  happy: "HAPPY",
};

const STATUS_HINT = {
  daycare: "resting at daycare",
  egg: "is warm. Hatch in",
  angel: "is gone",
  sick: "Care is 0! Feed",
  asleep: "is asleep",
  hungry: "is very hungry. Feed it!",
  bored: "is bored. Play with it!",
  adult: "all grown up",
  happy: "feels good",
};

function assertUiMatchesDerived(game, label) {
  const d = derivedOf(game);
  const view = ui(game);
  assertEqual(view.live, PILL[d.cue], label + ": pill matches derived cue " + d.cue);
  assertTrue(view.status.includes(STATUS_HINT[d.cue]),
    label + ": status hint tells one story for " + d.cue + " (got " + JSON.stringify(view.status) + ")");
  assertEqual(view.feedDisabled, !d.feedEnabled, label + ": Feed button availability matches canEat setup");
  assertEqual(view.playDisabled, !d.playEnabled, label + ": Play button availability matches derived facts");
  assertEqual(view.messHidden, !d.messy, label + ": mess pile visibility matches derived messy");
  if (d.cue === "hungry") {
    assertEqual(view.feedDisabled, false, label + ": a hungry pet can still be fed");
    assertEqual(d.hungry, true, label + ": cue hungry means hungry is true");
  }
  if (d.cue === "bored") {
    assertEqual(view.playDisabled, false, label + ": a bored pet can still play");
    assertEqual(d.bored, true, label + ": cue bored means bored is true");
  }
  if (d.cue === "asleep") {
    assertEqual(view.feedDisabled, true, label + ": Feed waits while asleep");
    assertEqual(view.playDisabled, true, label + ": Play waits while asleep");
  }
  if (d.cue === "daycare") {
    assertEqual(view.feedDisabled, true, label + ": Feed waits in daycare");
    assertEqual(view.playDisabled, true, label + ": Play waits in daycare");
  }
  return { d: d, view: view };
}

// ---- scenarios -----------------------------------------------------------

function factsRuleCacheAndWiring() {
  assertEqual(DER.issue, 58, "derivedFacts records Issue #58");
  assertEqual(DER.version, 1, "derivedFacts version is 1");
  assertEqual(DER.rule, "R69-DERIVED-FACTS", "derivedFacts names its rule");
  assertEqual(DER.observed.join(","),
    "stage,care,joy,asleep,dirty,resting,fullness,playCooldown,sleepiness,messAwakeTime,stuffyTimer,zeroTime",
    "observed state lists the raw inputs");
  for (const key of ["egg", "angel", "hatched", "resting", "sick", "sleeping", "awake", "hungry", "bored",
    "messy", "messReady", "stuffy", "tooFull", "feedEnabled", "canEat", "feedRefusal", "playEnabled",
    "canPlay", "playRefusal", "cue"]) {
    assertTrue(DER.conclusions.includes(key), "derivedFacts conclusions include " + key);
  }
  assertEqual(DER.cues.join(","), "daycare,egg,angel,sick,asleep,hungry,bored,adult,happy",
    "cue priority matches R16 and R46");
  assertEqual(DER.feedRefusals.join(","), "resting,locked,sleeping,full", "feed refusal reasons are documented");
  assertEqual(DER.playRefusals.join(","), "resting,locked,sleeping,sick,hungry,cooldown",
    "Play refusal reasons are documented");
  assertEqual(DER.saved, false, "derived facts are never saved");
  assertEqual(DER.derivedOnly, true, "derived facts are derived only");
  assertEqual(DER.offlineFirst, true, "derived facts stay offline-first");
  assertEqual(DER.plainJavaScript, true, "derived facts use plain JavaScript");
  for (const token of ["issue #58", "r69-derived-facts", "derivefacts()", "observed state",
    "inferred conclusions", "hungry", "bored", "awake", "caneat", "canplay", "sleeping", "sick",
    "too full", "exact boundaries", "recomputed", "never saved", "wake reward", "older saves",
    "existing pets", "replay and ui agree", "no new gauge", "no numbers", "offline-first",
    "plain javascript", "126 sprites", "sprite demo is unchanged", "tamaphony-v61", "test_pet_derived.js"]) {
    assertTrue(DER.note.toLowerCase().includes(token), "derivedFacts.note must state: " + token);
  }

  const rule = RULES.rules.find((item) => item.id === "R69-DERIVED-FACTS");
  assertTrue(!!rule, "R69-DERIVED-FACTS rule exists");
  assertEqual(rule.scope, "play", "R69 scope");
  assertEqual(rule.refs.join(","), "58,57,41", "R69 references Issue #58, #57 and #41");
  const ruleText = JSON.stringify(rule).toLowerCase();
  for (const token of ["issue #58", "r69-derived-facts", "derivefacts() in pure plain javascript",
    "observed state", "inferred conclusions", "hungry", "bored", "awake", "caneat", "canplay", "sleeping",
    "sick", "toofull", "cue priority is daycare, egg, angel, sick, asleep, hungry, bored, adult, happy",
    "matching r16 and r46", "simulation attention calls", "inferemotion()", "chooseintention()",
    "rendergame()", "feed()", "playwithpet()", "clearcallifsatisfied()", "replay_interface.js",
    "exact boundaries", "wake reward", "recomputed", "never persisted", "no save field", "older saves",
    "existing pets", "fallback is clean", "replay and ui agree", "one consistent story",
    "without exposing new gauges or numbers", "126 sprites", "sprite demo is unchanged", "offline-first",
    "plain javascript", "tamaphony-v61", "test_pet_derived.js"]) {
    assertTrue(ruleText.includes(token), "R69 must state: " + token);
  }
  for (const token of ["deriveFacts()", "inferEmotion()", "chooseIntention()", "step()", "currentDerived()",
    "renderGame()", "feed()", "playWithPet()", "clearCallIfSatisfied()", "replay_interface.js",
    "test_pet_derived.js"]) {
    assertTrue(rule.source.includes(token), "R69 source names " + token);
  }

  assertEqual(typeof Sim.deriveFacts, "function", "simulation.js exports deriveFacts()");
  for (const token of ["function derivedFactsConfig(facts)", "function deriveFacts(state, facts, context)",
    'rule: "R69-DERIVED-FACTS"', 'mode: "derived"', "deriveFacts: deriveFacts", "saved: false",
    "gaugesChanged: false", "gradesChanged: false", "const derived = deriveFacts(state, facts);",
    "const derivedNow = deriveFacts(next, facts);"]) {
    assertTrue(SIM_SOURCE.includes(token), "simulation.js contains " + token);
  }
  assertTrue(!SIM_SOURCE.includes("fetch(") && !SIM_SOURCE.includes("localStorage"),
    "derived facts helper uses no network or browser storage");

  for (const token of ["function currentDerived()", "Sim.deriveFacts({ pet: g, care: care, joy: joy }, F)",
    "const d = currentDerived();", '$("gameFeed").disabled = !d.feedEnabled;',
    '$("gamePlay").disabled = !d.playEnabled;', '$("gameBall").disabled = !d.playEnabled',
    "} else if (d.hungry) {", "} else if (d.bored) {", "if (d.tooFull) {",
    'if (d.playRefusal === "sick") {', 'if (d.playRefusal === "hungry") {',
    'if (d.playRefusal === "cooldown") {', "const showMess = d.messy;",
    "attention.activeValid", "const asleep = d.sleeping;", "const sick = d.sick;"]) {
    assertTrue(HTML.includes(token), "lcd-demo.html contains " + token);
  }
  assertTrue(!HTML.includes("} else if (care < CARE.warnBelow) {"),
    "renderGame no longer repeats the hungry threshold");
  assertTrue(!HTML.includes("} else if (joy < JOY.warnBelow) {"),
    "renderGame no longer repeats the bored threshold");
  assertTrue(!HTML.includes('$("gameFeed").disabled = resting || !F.stages[st].feedAllowed || g.asleep;'),
    "Feed availability uses the derived facts");
  assertTrue(!HTML.includes('if (g.fullness + STOMACH.mealSize > STOMACH.capacity) {'),
    "feed() uses the derived too-full conclusion");

  for (const token of ['const Sim = require("./simulation.js");', "Sim.deriveFacts({",
    "!derived.hungry", "!derived.bored", "!derived.messReady"]) {
    assertTrue(REPLAY_SOURCE.includes(token), "replay_interface.js contains " + token);
  }

  const sw = fs.readFileSync(SW_PATH, "utf8");
  assertTrue(sw.includes("tamaphony-v63"), "service worker cache is v62 (moved from tamaphony-v61)");
  assertTrue(!sw.includes('const CACHE = "tamaphony-v61"'), "service worker cache moved past v61");
  const workflow = fs.readFileSync(WORKFLOW, "utf8");
  assertTrue(workflow.includes("node files/tamaphony/test_pet_derived.js"),
    "CI runs the derived facts test");
  assertEqual(MANIFEST.sprites.length, 126, "no new sprites were added for derived facts (126 sprites)");
}

function pureDerivationBoundariesObservedAndInferred() {
  assert.throws(() => Sim.deriveFacts({}, FACTS), /need a pet/, "deriveFacts needs a pet");
  assert.throws(() => Sim.deriveFacts({ pet: childSave() }, {}), /need rule facts/,
    "deriveFacts needs rule facts");

  // Observed state is copied raw; conclusions are inferred separately.
  const calm = derive({}, 60, 60);
  assertEqual(calm.rule, "R69-DERIVED-FACTS", "the result names its rule");
  assertEqual(calm.observed.stage, "child", "observed stage is the raw stage");
  assertEqual(calm.observed.care, 60, "observed care is the raw care");
  assertEqual(calm.observed.joy, 60, "observed joy is the raw joy");
  assertEqual(calm.cue, "happy", "a calm child shows the happy cue");
  assertEqual(calm.awake, true, "a calm child is awake");
  assertEqual(calm.hatched, true, "a child is hatched");
  assertEqual(calm.hungry, false, "Care 60 is not hungry");
  assertEqual(calm.bored, false, "Joy 60 is not bored");
  assertEqual(calm.canEat, true, "a calm pet can eat");
  assertEqual(calm.canPlay, true, "a calm pet can play");
  assertEqual(calm.feedRefusal, "", "no Feed refusal");
  assertEqual(calm.playRefusal, "", "no Play refusal");
  assertEqual(calm.feedEnabled, true, "Feed is enabled");
  assertEqual(calm.playEnabled, true, "Play is enabled");
  assertEqual(calm.saved, false, "derivation is never saved");
  assertEqual(calm.gaugesChanged, false, "derivation changes no gauge");
  assertEqual(calm.gradesChanged, false, "derivation changes no grade");

  // Exact hungry boundary: Care 30 is not hungry, 29.9 is hungry.
  const care30 = derive({}, 30, 60);
  assertEqual(care30.hungry, false, "Care at exactly 30 is not hungry");
  assertEqual(care30.cue, "happy", "Care 30 keeps the happy cue");
  assertEqual(care30.canEat, true, "Care 30 can eat");
  const care299 = derive({}, 29.9, 60);
  assertEqual(care299.hungry, true, "Care 29.9 is hungry");
  assertEqual(care299.cue, "hungry", "Care 29.9 shows the hungry cue");
  assertEqual(care299.feedEnabled, true, "a hungry pet can still tap Feed");
  assertEqual(care299.canEat, true, "a hungry pet can still eat");
  assertEqual(care299.canPlay, false, "Play is refused under Care 30");
  assertEqual(care299.playRefusal, "hungry", "the Play refusal reason is hungry");
  assertEqual(care299.playEnabled, true, "Play stays enabled awake so the refusal message can show");

  // Exact bored boundary: Joy 30 is not bored, 29.9 is bored.
  const joy30 = derive({}, 60, 30);
  assertEqual(joy30.bored, false, "Joy at exactly 30 is not bored");
  assertEqual(joy30.cue, "happy", "Joy 30 keeps the happy cue");
  const joy299 = derive({}, 60, 29.9);
  assertEqual(joy299.bored, true, "Joy 29.9 is bored");
  assertEqual(joy299.cue, "bored", "Joy 29.9 shows the bored cue");
  assertEqual(joy299.playEnabled, true, "a bored pet can still tap Play");
  assertEqual(joy299.canPlay, true, "Play is accepted for a bored pet");
  assertEqual(joy299.canEat, true, "Feed is accepted for a bored pet");

  // Priority: sick -> hungry; asleep -> bored; daycare -> everything.
  const sick = derive({}, 0, 60);
  assertEqual(sick.sick, true, "Care 0 is sick");
  assertEqual(sick.hungry, true, "Care 0 is also under the hungry line");
  assertEqual(sick.cue, "sick", "sick takes priority over hungry");
  assertEqual(sick.awake, false, "a sick pet is not in the awake need state");
  assertEqual(sick.canEat, true, "a sick pet can be fed to recover");
  assertEqual(sick.playRefusal, "sick", "Play is refused at Care 0 as sick");
  assertEqual(sick.canPlay, false, "Play is not accepted at Care 0");

  const asleep = derive({ asleep: true, sleepTimer: 20 }, 20, 10);
  assertEqual(asleep.observed.asleep, true, "observed sleep is raw");
  assertEqual(asleep.sleeping, true, "a hatched healthy sleeping pet is sleeping");
  assertEqual(asleep.awake, false, "a sleeping pet is not awake");
  assertEqual(asleep.hungry, true, "a sleeping pet can still be hungry");
  assertEqual(asleep.bored, true, "a sleeping pet can still be bored");
  assertEqual(asleep.cue, "asleep", "asleep takes priority over hungry and bored");
  assertEqual(asleep.feedRefusal, "sleeping", "Feed is refused while asleep");
  assertEqual(asleep.playRefusal, "sleeping", "Play is refused while asleep");
  assertEqual(asleep.canEat, false, "a sleeping pet cannot eat now");
  assertEqual(asleep.canPlay, false, "a sleeping pet cannot play now");
  assertEqual(asleep.feedEnabled, false, "Feed is disabled while asleep");
  assertEqual(asleep.playEnabled, false, "Play is disabled while asleep");

  const resting = derive({ daycare: true }, 20, 10);
  assertEqual(resting.resting, true, "resting is observed daycare");
  assertEqual(resting.cue, "daycare", "daycare takes priority");
  assertEqual(resting.feedRefusal, "resting", "Feed refuses in daycare");
  assertEqual(resting.playRefusal, "resting", "Play refuses in daycare");
  assertEqual(resting.feedEnabled, false, "Feed is disabled in daycare");
  assertEqual(resting.playEnabled, false, "Play is disabled in daycare");
  assertEqual(resting.awake, false, "a pet at daycare is not in the awake need state");

  const egg = Sim.deriveFacts({ pet: baseSave({ stage: "egg", care: 65, joy: 65 }), care: 65, joy: 65 }, FACTS);
  assertEqual(egg.egg, true, "an egg is observed");
  assertEqual(egg.hatched, false, "an egg is not hatched");
  assertEqual(egg.cue, "egg", "an egg shows the egg cue");
  assertEqual(egg.hungry, false, "an egg is not hungry");
  assertEqual(egg.bored, false, "an egg is not bored");
  assertEqual(egg.feedRefusal, "locked", "an egg cannot eat");
  assertEqual(egg.playRefusal, "locked", "an egg cannot play");
  assertEqual(egg.canEat, false, "an egg cannot eat");
  assertEqual(egg.canPlay, false, "an egg cannot play");

  const angel = Sim.deriveFacts({ pet: baseSave({ stage: "angel", care: 0, joy: 0, timer: 0, zeroTime: 8, path: ["mixed", "mixed", "mixed"] }), care: 0, joy: 0 }, FACTS);
  assertEqual(angel.angel, true, "an angel is observed");
  assertEqual(angel.sick, false, "an angel is not sick");
  assertEqual(angel.cue, "angel", "an angel shows the angel cue");
  assertEqual(angel.feedRefusal, "locked", "an angel cannot eat");
  assertEqual(angel.playRefusal, "locked", "an angel cannot play");

  const adult = Sim.deriveFacts({ pet: adultSave(), care: 90, joy: 90 }, FACTS);
  assertEqual(adult.cue, "adult", "a healthy adult shows the adult cue");
  assertEqual(adult.awake, true, "an adult is awake");
  const adultHungry = Sim.deriveFacts({ pet: adultSave(), care: 29, joy: 90 }, FACTS);
  assertEqual(adultHungry.cue, "hungry", "an adult warns hungry under 30");
  const adultBored = Sim.deriveFacts({ pet: adultSave(), care: 90, joy: 29 }, FACTS);
  assertEqual(adultBored.cue, "bored", "an adult warns bored under 30");

  // Too full: 64 + 32 = 96 is allowed, anything above is refused.
  const full64 = derive({ fullness: 64 }, 60, 60);
  assertEqual(full64.tooFull, false, "fullness 64 + 32 = 96 is allowed");
  assertEqual(full64.canEat, true, "fullness at the exact capacity can still eat");
  const full641 = derive({ fullness: 64.01 }, 60, 60);
  assertEqual(full641.tooFull, true, "fullness above the capacity line is too full");
  assertEqual(full641.canEat, false, "a too-full pet cannot accept a meal now");
  assertEqual(full641.feedEnabled, true, "Feed stays enabled to show the Too full message");
  assertEqual(full641.feedRefusal, "full", "the Feed refusal reason is full");
  const full96 = derive({ fullness: 96 }, 60, 60);
  assertEqual(full96.tooFull, true, "fullness 96 is too full");

  // Play cooldown, dirty mess and stuffy note.
  const cooling = derive({ playCooldown: 0.01 }, 60, 60);
  assertEqual(cooling.playRefusal, "cooldown", "Play cooldown above 0 refuses Play");
  assertEqual(cooling.canPlay, false, "Play is not accepted during the cooldown");
  assertEqual(derive({ playCooldown: 0 }, 60, 60).canPlay, true, "Play is accepted at cooldown 0");
  const messy = derive({ dirty: true, messAwakeTime: 99.9 }, 60, 60);
  assertEqual(messy.messy, true, "a dirty hatched pet is messy");
  assertEqual(messy.messReady, false, "mess call is not ready before 100 dirty awake seconds");
  assertEqual(messy.cue, "happy", "a mess is a status note, not a separate cue");
  assertEqual(messy.canEat, true, "a messy pet can still eat");
  const messReady = derive({ dirty: true, messAwakeTime: 100 }, 60, 60);
  assertEqual(messReady.messReady, true, "mess call is ready at exactly 100 dirty awake seconds");
  assertEqual(derive({ dirty: true, messAwakeTime: 100 }, 30, 60).messReady, true,
    "mess readiness does not depend on the hungry line");
  const stuffy = derive({ stuffyTimer: 5 }, 60, 60);
  assertEqual(stuffy.stuffy, true, "a stuffy awake pet shows the stuffy note flag");
  assertEqual(derive({ stuffyTimer: 5, asleep: true, sleepTimer: 20 }, 60, 60).stuffy, false,
    "the stuffy note hides while asleep");
  assertEqual(derive({ stuffyTimer: 5 }, 0, 60).stuffy, false, "the stuffy note hides while sick");

  // Stubborn Streak raises the Play refusal line from 30 to 33.
  const stubborn = {
    stage: "teen", path: ["good", "poor"], timer: 80, care: 32, joy: 60,
    grades: { baby: "good", child: "poor", teen: null },
  };
  const at32 = derive(stubborn, 32, 60);
  assertEqual(at32.playRefusal, "hungry", "Stubborn Streak refuses Play at Care 32");
  assertEqual(at32.canPlay, false, "Stubborn Streak blocks Play at Care 32");
  const at33 = derive(stubborn, 33, 60);
  assertEqual(at33.playRefusal, "", "Stubborn Streak allows Play at Care 33");
  assertEqual(at33.canPlay, true, "Play is accepted at Care 33 with Stubborn Streak");
  assertEqual(at33.hungry, false, "the hungry cue still uses the 30 line");

  // Unknown stage and bad numbers stay safe.
  const unknown = derive({ stage: "mystery" }, NaN, NaN);
  assertEqual(unknown.hatched, false, "an unknown stage is not hatched");
  assertEqual(unknown.saved, false, "bad input still saves nothing");
}

function actionsAndWakeRewardsRecompute() {
  // Pure step parity: the call chosen in a tick matches the derived facts of the new state.
  const wakeJoySave = childSave({ care: 64.1, joy: 26, asleep: true, sleepTimer: 0.1, sleepiness: 0 });
  const beforeWake = Sim.deriveFacts({ pet: wakeJoySave, care: 64.1, joy: 26 }, FACTS);
  assertEqual(beforeWake.cue, "asleep", "before waking the pet shows asleep");
  assertEqual(beforeWake.bored, true, "before waking Joy 26 is under the bored line");
  assertEqual(beforeWake.awake, false, "before waking the pet is not awake");
  const stepped = Sim.step({ pet: wakeJoySave, care: 64.1, joy: 26 }, FACTS, 0.1, { random: () => 0.5 });
  assertEqual(stepped.state.joy, 31.1, "Issues #38 wake scenario: sleep refill + dream Joy raise Joy to 31.1");
  const afterWake = Sim.deriveFacts(
    { pet: stepped.state.pet, care: stepped.state.care, joy: stepped.state.joy }, FACTS);
  assertEqual(afterWake.awake, true, "after the wake reward the pet is awake");
  assertEqual(afterWake.bored, false, "after the wake reward Joy 31.1 is not bored");
  assertEqual(afterWake.cue, "happy", "after the wake reward the cue is happy");
  assertEqual(stepped.state.pet.callReason, "", "after the wake reward no bored call is left");

  // Page wake reward (#38): the saved Joy dream removes the stale bored call, pill and hint.
  const dreamJoy = makeGame({ save: wakeJoySave, random: () => 0.5 });
  let state = assertUiMatchesDerived(dreamJoy, "asleep before the dream");
  assertEqual(state.view.live, "ASLEEP", "the page shows ASLEEP before waking");
  dreamJoy.advance(0.1);
  state = assertUiMatchesDerived(dreamJoy, "after the Joy dream");
  assertEqual(state.view.live, "HAPPY", "after the Joy dream the page shows HAPPY");
  assertEqual(state.d.bored, false, "the page derives bored false after the Joy dream");
  assertEqual(dreamJoy.snapshot().callReason, "", "the page saves no bored call after the Joy dream");
  assertEqual(dreamJoy.snapshot().joy, 31.1, "the page applies the Joy dream once");
  assertTrue(state.view.callHidden, "no call bubble shows after the Joy dream");
  const savedAfterDream = dreamJoy.flush();
  assertTrue(!Object.prototype.hasOwnProperty.call(savedAfterDream, "derived") &&
    !Object.prototype.hasOwnProperty.call(savedAfterDream, "bored"),
    "the saved pet stores no derived conclusion");
  const validatedDream = RI.validateSnapshot(savedAfterDream, FACTS);
  assertTrue(!!validatedDream, "the wake-up save passes replay validation");
  const preparedDream = RI.prepareSnapshot(savedAfterDream, FACTS);
  const replayedDream = Sim.deriveFacts(preparedDream, FACTS);
  assertEqual(replayedDream.bored, false, "replay derives bored false for the wake-up save");
  assertEqual(replayedDream.cue, "happy", "replay and UI agree on the happy cue after waking");

  // A non-Joy dream keeps Joy under 30, so the bored cue and call are correct.
  const dreamOther = makeGame({
    save: childSave({ care: 64.1, joy: 26, asleep: true, sleepTimer: 0.1, sleepiness: 0 }),
    random: () => 0.1,
  });
  dreamOther.advance(0.1);
  state = assertUiMatchesDerived(dreamOther, "after a non-Joy dream");
  assertEqual(state.d.bored, true, "Joy 26.1 stays under the bored line after a non-Joy dream");
  assertEqual(state.view.live, "BORED", "the page shows BORED after a non-Joy dream");
  assertEqual(dreamOther.snapshot().callReason, "bored", "a bored call is appropriate under 30 Joy");
  assertEqual(dreamOther.snapshot().joy, 26.1, "the non-Joy dream adds no dream Joy");
  assertTrue(!state.view.callHidden, "the bored call bubble shows");
  assertTrue(RI.validateSnapshot(dreamOther.flush(), FACTS) !== null,
    "a wake-up save with a valid bored call passes replay validation");

  // Feed: recompute too full at the exact boundary, including the refusal story.
  const feedGame = makeGame({ save: mossChild({ care: 60, joy: 60, fullness: 64, feedCount: 0 }), seed: 5801 });
  let d = derivedOf(feedGame);
  assertEqual(d.tooFull, false, "fullness 64 can take one more meal");
  assertEqual(d.canEat, true, "canEat is true at fullness 64");
  feedGame.click("gameFeed");
  let snap = feedGame.snapshot();
  assertEqual(snap.fullness, 96, "the Feed is accepted and reaches fullness 96");
  d = Sim.deriveFacts({ pet: snap, care: snap.care, joy: snap.joy }, FACTS);
  assertEqual(d.tooFull, true, "after the Feed the pet is too full and the conclusion recomputes");
  assertEqual(d.canEat, false, "after the Feed canEat is false");
  assertEqual(feedGame.el("gameFeed").disabled, false, "the Feed button stays enabled to show the refusal");
  const joyAfterAccepted = snap.joy;
  assertEqual(joyAfterAccepted, 63, "the accepted Feed adds its normal +3 Joy");
  feedGame.click("gameFeed");
  assertEqual(feedGame.text("gameMsg"), "Too full...", "a further Feed flashes Too full...");
  assertEqual(feedGame.snapshot().fullness, 96, "the refused Feed changes no fullness");
  assertEqual(feedGame.snapshot().joy, joyAfterAccepted, "the refused Feed changes no Joy");
  assertEqual(feedGame.el("gameFace").hidden, false, "the sleepy face badge shows for a refused Feed");

  // Feed and mess note stay consistent as state changes.
  const moss = makeGame({ save: mossChild({ care: 60, joy: 60 }), seed: 5802 });
  for (let i = 0; i < 3; i += 1) moss.click("gameFeed");
  d = derivedOf(moss);
  assertTrue(d.messy, "three Feeds make the pet messy");
  assertTrue(d.stuffy, "three quick Feeds make the pet stuffy");
  const afterThree = assertUiMatchesDerived(moss, "after three Feeds");
  assertTrue(afterThree.view.status.includes("Clean the mess!"), "the mess hint shows with the happy cue");
  assertTrue(afterThree.view.status.includes(FACTS.stuffy.statusNote.trim()),
    "the stuffy hint shows while awake and healthy");
  assertEqual(moss.text("gameMsg"), "Yum! Uh oh...", "the third Feed flashes the mess line");
  moss.click("gameMess");
  d = derivedOf(moss);
  assertEqual(d.messy, false, "cleaning recomputes messy false");
  assertEqual(moss.el("gameMess").hidden, true, "the mess pile hides after cleaning");
  assertTrue(!moss.text("gameStatus").includes("Clean the mess!"), "the mess hint clears after cleaning");
  assertTrue(RI.validateSnapshot(moss.flush(), FACTS) !== null, "the cleaned save passes replay validation");

  // Play boundary: Care 29 refuses Too hungry..., Care 30 accepts and starts the cooldown.
  const hungryGame = makeGame({ save: childSave({ care: 29, joy: 60, playCooldown: 0 }), seed: 5803 });
  let shown = assertUiMatchesDerived(hungryGame, "hungry child before Play");
  assertEqual(shown.view.live, "HUNGRY", "Care 29 shows HUNGRY");
  hungryGame.click("gamePlay");
  assertEqual(hungryGame.text("gameMsg"), "Too hungry...", "Play under Care 30 flashes Too hungry...");
  assertEqual(hungryGame.snapshot().care, 29, "refused Play changes no Care");
  assertEqual(hungryGame.snapshot().joy, 60, "refused Play changes no Joy");
  assertEqual(hungryGame.snapshot().playCooldown, 0, "refused Play starts no cooldown");

  const okPlay = makeGame({ save: childSave({ care: 30, joy: 60, playCooldown: 0 }), seed: 5804 });
  shown = assertUiMatchesDerived(okPlay, "child at the exact Care 30 Play line");
  assertEqual(shown.d.hungry, false, "Care 30 is not hungry");
  assertEqual(shown.d.canPlay, true, "Care 30 can play");
  okPlay.click("gamePlay");
  assertEqual(okPlay.snapshot().care, 27, "accepted Play costs 3 Care");
  assertEqual(okPlay.snapshot().playCooldown, 8, "accepted Play starts the 8 s cooldown");
  assertEqual(okPlay.el("gameRhythm").hidden, false, "accepted Play starts the rhythm round");
  assertTrue(okPlay.text("gameMsg") !== "Too hungry...", "Care 30 is not refused as hungry");

  // Stubborn Streak: Care 32 refuses Play as hungry with the trait line at 33.
  const stubbornSave = baseSave({
    name: "Streak", petId: "pet-streak", stage: "teen", path: ["good", "poor"], timer: 80,
    care: 32, joy: 60, age: 120,
  });
  const stubbornGame = makeGame({ save: stubbornSave, seed: 5805 });
  let stubbornD = derivedOf(stubbornGame);
  assertEqual(stubbornD.playRefusal, "hungry", "Stubborn Streak derives the raised Play refusal line");
  assertEqual(stubbornD.canPlay, false, "Stubborn Streak blocks Play at Care 32");
  stubbornGame.click("gamePlay");
  assertEqual(stubbornGame.text("gameMsg"), "Too hungry...", "Stubborn Streak refuses Play at Care 32");
  assertEqual(stubbornGame.snapshot().playCooldown, 0, "the refusal starts no Play cooldown");
  const stubbornOk = makeGame({ save: Object.assign({}, stubbornSave, { care: 33 }), seed: 5806 });
  assertEqual(derivedOf(stubbornOk).canPlay, true, "Stubborn Streak accepts Play at Care 33");
  stubbornOk.click("gamePlay");
  assertEqual(stubbornOk.snapshot().playCooldown, 8, "Play at Care 33 starts the cooldown");

  // Bored with a cooldown: the Play hint stays BORED while Play refuses with the cooldown line.
  const cooldownGame = makeGame({ save: childSave({ care: 60, joy: 20, playCooldown: 3 }), seed: 5807 });
  shown = assertUiMatchesDerived(cooldownGame, "bored child on Play cooldown");
  assertEqual(shown.view.live, "BORED", "Joy 20 shows BORED");
  assertEqual(shown.d.playRefusal, "cooldown", "the cooldown refusal comes after hunger");
  cooldownGame.click("gamePlay");
  assertEqual(cooldownGame.text("gameMsg"), FACTS.playLimit.message, "Play on cooldown flashes Catch your breath!");
  assertEqual(cooldownGame.snapshot().joy, 20, "the cooldown refusal changes no Joy");

  // Sick: Feed works and revives, Play refuses as Too weak....
  const sickGame = makeGame({ save: childSave({ care: 0, joy: 60, zeroTime: 0 }), seed: 5808 });
  shown = assertUiMatchesDerived(sickGame, "sick child");
  assertEqual(shown.view.live, "SICK", "Care 0 shows SICK");
  assertEqual(shown.d.sick, true, "Care 0 derives sick");
  assertEqual(shown.d.canEat, true, "a sick pet can be fed");
  sickGame.click("gamePlay");
  assertEqual(sickGame.text("gameMsg"), "Too weak...", "Play at Care 0 flashes Too weak...");
  assertEqual(sickGame.snapshot().fullness, 0, "the sick Play refusal changes nothing");
  sickGame.click("gameFeed");
  assertEqual(sickGame.snapshot().fullness, 32, "Feed is accepted at Care 0");
  sickGame.advance(0.2);
  snap = sickGame.snapshot();
  assertTrue(snap.care > 0, "digestion raises Care above 0 after a Feed");
  const revived = assertUiMatchesDerived(sickGame, "after feeding a sick pet");
  assertEqual(revived.d.sick, false, "the pet is not sick after Care rises above 0");
  assertEqual(revived.view.live, "HUNGRY", "the pill updates to HUNGRY after recovery under Care 30");

  // Sleep: the cue and buttons come from the same facts, then recompute on wake.
  const sleepGame = makeGame({ save: childSave({ care: 60, joy: 20, asleep: true, sleepTimer: 20 }), seed: 5809 });
  shown = assertUiMatchesDerived(sleepGame, "sleeping child");
  assertEqual(shown.view.live, "ASLEEP", "an asleep child shows ASLEEP");
  assertEqual(shown.d.bored, true, "the sleeping child is still under the bored line");
  assertEqual(shown.d.cue, "asleep", "asleep stays ahead of bored");
  sleepGame.tapPet();
  shown = assertUiMatchesDerived(sleepGame, "woken child");
  assertEqual(shown.d.sleeping, false, "a tap wakes the pet and recomputes sleeping false");
  assertEqual(shown.view.live, "BORED", "after waking, the same Joy now shows BORED");
  assertEqual(shown.view.playDisabled, false, "Play becomes available after waking");

  // Egg, daycare and adult cues stay consistent too.
  const eggGame = makeGame({ save: baseSave({ stage: "egg", timer: 5, care: 65, joy: 65 }), seed: 5810 });
  shown = assertUiMatchesDerived(eggGame, "egg");
  assertEqual(shown.view.live, "HATCHING", "egg shows HATCHING");

  const restGame = makeGame({ save: childSave({ care: 60, joy: 60 }), seed: 5811 });
  restGame.click("gameDaycareBtn");
  shown = assertUiMatchesDerived(restGame, "daycare");
  assertEqual(shown.view.live, "IN DAYCARE", "daycare shows IN DAYCARE");
  restGame.click("gameResume");
  shown = assertUiMatchesDerived(restGame, "resumed");
  assertEqual(shown.view.live, "HAPPY", "resuming recomputes the happy cue");

  const adultGame = makeGame({ save: adultSave({ care: 90, joy: 90 }), seed: 5812 });
  shown = assertUiMatchesDerived(adultGame, "adult");
  assertEqual(shown.view.live, "GROWN UP", "a healthy adult shows GROWN UP");
  const adultWarn = makeGame({ save: adultSave({ care: 29, joy: 90 }), seed: 5813 });
  shown = assertUiMatchesDerived(adultWarn, "hungry adult");
  assertEqual(shown.view.live, "HUNGRY", "an adult under Care 30 shows HUNGRY");

  // The page trace stays quiet: display recomputation does not flood the optional trace.
  const quietTrace = makeGame({ save: childSave({ care: 60, joy: 60 }), seed: 5814, trace: true });
  quietTrace.advance(0.5);
  const traceEntries = quietTrace.trace().entries.filter((entry) => entry.rule === "R69-DERIVED-FACTS");
  assertEqual(traceEntries.length, 0, "renderGame recomputes derived facts without writing trace entries");
}

function replayUiAndExplanationsAgree() {
  // Explanations use the same derived facts: urgent and quiet cues suppress emotion and initiative.
  const cases = [
    { name: "hungry", overrides: {}, care: 20, joy: 80, cue: "hungry", suppressed: "hungry" },
    { name: "bored", overrides: {}, care: 70, joy: 20, cue: "bored", suppressed: "bored" },
    { name: "sleeping", overrides: { asleep: true, sleepTimer: 20 }, care: 70, joy: 80, cue: "asleep", suppressed: "asleep" },
    { name: "daycare", overrides: { daycare: true }, care: 70, joy: 80, cue: "daycare", suppressed: "daycare" },
    { name: "sick", overrides: {}, care: 0, joy: 80, cue: "sick", suppressed: "sick" },
    { name: "messy", overrides: { dirty: true }, care: 70, joy: 80, cue: "happy", suppressed: "mess" },
  ];
  for (const item of cases) {
    const p = childSave(item.overrides);
    const state = { pet: p, care: item.care, joy: item.joy };
    const d = Sim.deriveFacts(state, FACTS);
    assertEqual(d.cue, item.cue, item.name + ": derived cue");
    const emotion = Sim.inferEmotion(state, FACTS);
    assertEqual(emotion.suppressed, item.suppressed, item.name + ": emotion suppression matches derived facts");
    assertEqual(emotion.active, false, item.name + ": no expressive emotion over an urgent or quiet cue");
    const choice = Sim.chooseIntention(state, FACTS, { cooldown: 0, busy: false });
    assertEqual(choice.suppressed, item.suppressed, item.name + ": initiative suppression matches derived facts");
    assertEqual(choice.active, false, item.name + ": no invitation over an urgent or quiet cue");
  }

  // Simulation attention calls follow the same derived facts and priority.
  const hungryFirst = Sim.step(
    { pet: childSave({ care: 29.95, joy: 25, dirty: true, messAwakeTime: 99.95 }), care: 29.95, joy: 25 },
    FACTS, 0.1, { random: () => 0.5 });
  const hungryDerived = Sim.deriveFacts(
    { pet: hungryFirst.state.pet, care: hungryFirst.state.care, joy: hungryFirst.state.joy }, FACTS);
  assertEqual(hungryDerived.hungry, true, "derived facts agree that the tick ended hungry");
  assertEqual(hungryFirst.state.pet.callReason, "hungry", "the simulation call reason follows derived hunger");
  const messFirst = Sim.step(
    { pet: childSave({ care: 60, joy: 25, dirty: true, messAwakeTime: 99.95 }), care: 60, joy: 25 },
    FACTS, 0.1, { random: () => 0.5 });
  const messDerived = Sim.deriveFacts(
    { pet: messFirst.state.pet, care: messFirst.state.care, joy: messFirst.state.joy }, FACTS);
  assertEqual(messDerived.messReady, true, "derived facts agree the mess call is ready");
  assertEqual(messFirst.state.pet.callReason, "mess", "the simulation picks the mess call over bored");

  // Trace is opt-in and lists observed inputs, thresholds and conclusions.
  const trace = Sim.createTrace();
  const traced = Sim.deriveFacts(
    { pet: childSave({ care: 60, joy: 60 }), care: 20, joy: 60 }, FACTS, { trace: trace });
  const plain = Sim.deriveFacts({ pet: childSave({ care: 60, joy: 60 }), care: 20, joy: 60 }, FACTS);
  assert.deepStrictEqual(traced, plain, "trace does not change the derived result");
  const entries = trace.entries.filter((entry) => entry.rule === "R69-DERIVED-FACTS");
  assertEqual(entries.length, 1, "deriveFacts records one trace entry when asked");
  const entry = entries[0];
  assertEqual(entry.phase, "derived-facts", "trace phase is derived-facts");
  assertEqual(entry.mode, "derived", "trace mode is derived");
  assertEqual(entry.ruleRef, "descriptive", "trace marks the rule as descriptive");
  assertEqual(entry.inputs.care, 20, "trace inputs include the observed care");
  assertTrue(entry.decision.includes("cue hungry"), "trace decision records the derived cue");
  assertTrue(entry.evaluated.some((item) => item.path === "facts.gauges.care.warnBelow" && item.value === 30),
    "trace evaluated facts include the hungry threshold");
  assertEqual(entry.changes.saved, false, "trace records that nothing is saved");
  assertEqual(entry.changes.gaugesChanged, false, "trace records no gauge change");
  assertEqual(entry.changes.gradesChanged, false, "trace records no grade change");

  // Replay validation uses the same boundaries and error messages.
  assert.throws(
    () => RI.validateSnapshot(childSave({ care: 30, joy: 60, callReason: "hungry" }), FACTS),
    /cannot be hungry at Care 30 \(warn line is 30\)/,
    "replay rejects a hungry call at exactly Care 30");
  assert.throws(
    () => RI.validateSnapshot(childSave({ care: 60, joy: 30, callReason: "bored" }), FACTS),
    /cannot be bored at Joy 30 \(warn line is 30\)/,
    "replay rejects a bored call at exactly Joy 30");
  const bored29 = childSave({ care: 60, joy: 29.9, callReason: "bored" });
  assertTrue(RI.validateSnapshot(bored29, FACTS) !== null, "replay accepts a bored call at Joy 29.9");
  assertEqual(Sim.deriveFacts({ pet: childSave({ joy: 29.9 }), care: 60, joy: 29.9 }, FACTS).bored, true,
    "the pure derivation also marks Joy 29.9 as bored");
  assert.throws(
    () => RI.validateSnapshot(childSave({ dirty: true, messAwakeTime: 99.9, callReason: "mess" }), FACTS),
    /cannot be mess before 100 dirty awake seconds/,
    "replay rejects a mess call before 100 dirty awake seconds");
  assertTrue(RI.validateSnapshot(childSave({ dirty: true, messAwakeTime: 100, callReason: "mess" }), FACTS) !== null,
    "replay accepts a mess call at 100 dirty awake seconds");
  assert.throws(
    () => RI.validateSnapshot(childSave({ dirty: false, messAwakeTime: 100, callReason: "mess" }), FACTS),
    /cannot be mess while the pet is clean/,
    "replay rejects a mess call while clean");

  // A derived field must never enter a snapshot or a save.
  const withDerived = Object.assign({}, childSave(), { derived: { cue: "happy" } });
  assert.throws(() => RI.validateSnapshot(withDerived, FACTS), /derived: unknown snapshot field/,
    "replay rejects a persisted derived field");
  const game = makeGame({ save: childSave({ care: 60, joy: 60 }), seed: 5821 });
  const live = game.snapshot();
  for (const key of ["derived", "cue", "observed", "canEat", "canPlay", "hungry", "bored", "awake"]) {
    assertTrue(!Object.prototype.hasOwnProperty.call(live, key), "the live snapshot does not persist " + key);
    assertTrue(!Object.prototype.hasOwnProperty.call(game.flush(), key), "the saved pet does not persist " + key);
  }
}

function offlineAndOldSavesStayCompatible() {
  // Old pets without newer optional fields keep playing from the same derivation.
  const oldSave = {
    v: FACTS.save.version,
    egg: "egg-dawn",
    petId: "pet-old",
    name: "Old",
    stage: "child",
    timer: 50,
    path: ["mixed"],
    care: 60,
    joy: 60,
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
    age: 60,
    memorial: null,
  };
  const oldGame = makeGame({ save: oldSave, seed: 5831 });
  const oldShown = assertUiMatchesDerived(oldGame, "old save");
  assertEqual(oldShown.view.live, "HAPPY", "an older pet still shows the matching cue");
  assertEqual(oldShown.d.cue, "happy", "an older pet derives the happy cue");
  assertEqual(oldGame.snapshot().daycare, false, "missing daycare loads safely");
  oldGame.click("gameFeed");
  assertEqual(oldGame.snapshot().fullness, 32, "ordinary care works on an older pet");
  const oldSaved = oldGame.flush();
  assertTrue(!Object.prototype.hasOwnProperty.call(oldSaved, "derived") &&
    !Object.prototype.hasOwnProperty.call(oldSaved, "cue"),
    "saving an older pet adds no derived field");
  assertTrue(RI.validateSnapshot(oldSaved, FACTS) !== null, "the older pet's save still passes replay");

  // Offline catch-up recomputes the conclusion: Care 30 drops to 29.5 and shows HUNGRY.
  const offlineSave = childSave({ care: 30, joy: 70, savedAt: DAY - 5000 });
  const offlineGame = makeGame({ save: offlineSave, now: DAY, seed: 5832 });
  const offlineShown = assertUiMatchesDerived(offlineGame, "after offline catch-up");
  assertTrue(offlineGame.snapshot().care < 30, "offline catch-up lowers Care under the hungry line");
  assertEqual(offlineShown.d.hungry, true, "the page recomputes hungry after offline catch-up");
  assertEqual(offlineShown.view.live, "HUNGRY", "the page shows HUNGRY after offline catch-up");
  assertEqual(offlineGame.el("gameFeed").disabled, false, "Feed is available on return");
  offlineGame.click("gamePlay");
  assertEqual(offlineGame.text("gameMsg"), "Too hungry...", "Play refuses as hungry after offline catch-up");

  // Reload after a Feed recomputes from the saved state, not from a stale conclusion.
  const reloadSave = childSave({ care: 60, joy: 60 });
  const first = makeGame({ save: reloadSave, seed: 5833 });
  first.click("gameFeed");
  const stored = first.flush();
  const reopened = makeGame({ storage: first.storage, now: first.clock.ms + 100, seed: 5834 });
  const reopenedShown = assertUiMatchesDerived(reopened, "after reload");
  assertTrue(stored.fullness > 0, "the Feed fullness is saved");
  assertEqual(reopenedShown.d.tooFull, stored.fullness + FACTS.stomach.mealSize > FACTS.stomach.capacity,
    "reload recomputes too full from the saved fullness");

  // Core play stays offline-first in plain JavaScript with the same assets.
  const sw = fs.readFileSync(SW_PATH, "utf8");
  for (const asset of ['"./"', '"./lcd-demo.html"', '"./rules.js"', '"./simulation.js"', '"./save_files.js"',
    '"./android.html"', '"./manifest.webmanifest"']) {
    assertTrue(sw.includes(asset), "the service worker still caches " + asset);
  }
  assertEqual(MANIFEST.sprites.length, 126, "the sprite count stays 126");
  assertTrue(!HTML.includes('id="derivedPanel"') && !HTML.includes('id="gameDerived"'),
    "the page adds no new gauge or derived facts panel");
}

// ---- runner --------------------------------------------------------------

const scenarios = [
  factsRuleCacheAndWiring,
  pureDerivationBoundariesObservedAndInferred,
  actionsAndWakeRewardsRecompute,
  replayUiAndExplanationsAgree,
  offlineAndOldSavesStayCompatible,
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
    [RULES_MD, ["R69-DERIVED-FACTS", "derivedFacts", "Issue #58", "deriveFacts()", "observed state",
      "inferred conclusions", "hungry", "bored", "awake", "canEat", "canPlay", "exact boundaries",
      "Care 30", "Joy 30", "wake rewards (#38)", "replay and UI agree", "never saved", "older saves",
      "existing pets", "no new gauge", "offline-first", "plain JavaScript", "126", "Sprite demo",
      "test_pet_derived.js", "tamaphony-v61"]],
    [README_MD, ["R69-DERIVED-FACTS", "derivedFacts", "Issue #58", "deriveFacts()", "observed state",
      "inferred conclusions", "hungry", "bored", "awake", "canEat", "canPlay", "exact boundaries",
      "Care 30", "Joy 30", "wake rewards (#38)", "replay and UI agree", "never saved", "older saves",
      "existing pets", "no new gauge", "offline-first", "plain JavaScript", "126", "Sprite demo",
      "test_pet_derived.js", "tamaphony-v61"]],
    [BACKLOG_MD, ["R69-DERIVED-FACTS", "derivedFacts", "Issue #58", "deriveFacts()", "observed state",
      "inferred conclusions", "hungry", "bored", "awake", "canEat", "canPlay", "exact boundaries",
      "Care 30", "Joy 30", "wake rewards (#38)", "replay and UI agree", "never saved", "older saves",
      "existing pets", "no new gauge", "offline-first", "plain JavaScript", "126", "Sprite demo",
      "test_pet_derived.js", "tamaphony-v61"]],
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
    console.error(failed + " derived facts check(s) failed");
    process.exit(1);
  }
  console.log(scenarios.length + " derived facts scenarios passed");
})();
