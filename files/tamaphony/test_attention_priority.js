#!/usr/bin/env node
// Attention priority regression tests for Issue #59.
//
// Run from the repository root:
//   node files/tamaphony/test_attention_priority.js

"use strict";
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { createGame, makeStorage, RULES, MANIFEST, SAVE_KEY } = require("./game_harness.js");
const Sim = require("./simulation.js");
const RI = require("./replay_interface.js");

const FACTS = RULES.facts;
const ATT = FACTS.attentionPriority;
const ROOT = path.join(__dirname, "..", "..");
const HTML = fs.readFileSync(path.join(__dirname, "lcd-demo.html"), "utf8");
const SIM_SOURCE = fs.readFileSync(path.join(__dirname, "simulation.js"), "utf8");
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

function close(actual, expected, tolerance, label) {
  if (Math.abs(actual - expected) > tolerance) {
    throw new Error(label + ": expected " + expected + " +/- " + tolerance + ", got " + actual);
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

function simState(overrides, care, joy) {
  const pet = childSave(overrides || {});
  return {
    pet: pet,
    care: care === undefined ? pet.care : care,
    joy: joy === undefined ? pet.joy : joy,
  };
}

function resolve(overrides, care, joy, context) {
  return Sim.resolveAttention(simState(overrides || {}, care, joy), FACTS, context || {});
}

function makeGame(options) {
  options = options || {};
  const storage = options.storage || makeStorage();
  if (options.save) storage.setItem(SAVE_KEY, JSON.stringify(options.save));
  return createGame({
    storage: storage,
    clock: { ms: options.now === undefined ? DAY : options.now },
    seed: options.seed === undefined ? 59 : options.seed,
    random: options.random,
    trace: options.trace,
  });
}

function statusOf(game) {
  return {
    live: game.text("gameLive"),
    status: game.text("gameStatus"),
    callHidden: game.el("gameCall").hidden,
    messHidden: game.el("gameMess").hidden,
  };
}

// ---- scenarios -----------------------------------------------------------

function factsRuleCacheAndWiring() {
  assertEqual(ATT.issue, 59, "attentionPriority records Issue #59");
  assertEqual(ATT.version, 1, "attentionPriority version is 1");
  assertEqual(ATT.rule, "R70-ATTENTION-PRIORITY", "attentionPriority names its rule");
  assertEqual(ATT.candidates.join(","), "hungry,mess,bored", "candidate order is documented");
  assertEqual(ATT.priority.join(","), "hungry,mess,bored", "priority is hungry > mess > bored");
  assertEqual(ATT.tieBreak.join(","), "hungry,mess,bored", "tie-break is deterministic");
  assertEqual(ATT.cooldownRequired.join(","), "hungry,bored", "hungry and bored need cooldown 0");
  assertEqual(ATT.ignoresCooldown.join(","), "mess", "mess ignores call cooldown");
  assertEqual(ATT.persistent.join(","), "mess", "mess is the persistent call");
  assertEqual(ATT.noSulk.join(","), "mess", "mess never sulks");
  assertEqual(ATT.noAnswer.join(","), "mess", "mess cannot be answered");
  assertEqual(ATT.oneActionAtATime, true, "display shows one action at a time");
  assertEqual(ATT.suppressCompeting, true, "competing conclusions are suppressed");
  assertEqual(ATT.derivedFrom, "derivedFacts", "resolver reads shared derived facts");
  assertEqual(ATT.saved, false, "attention priority is never saved");
  assertEqual(ATT.derivedOnly, true, "attention priority is derived only");
  assertEqual(ATT.offlineFirst, true, "attention priority stays offline-first");
  assertEqual(ATT.plainJavaScript, true, "attention priority uses plain JavaScript");
  for (const token of ["issue #59", "r70-attention-priority", "resolveattention()", "derivedfacts",
    "hungry > mess > bored", "eligibility", "priority", "tie-break", "hungry, mess, bored",
    "cooldown", "suppressed", "comes from", "callcooldown 0", "mess ignores callcooldown",
    "cooling-down hungry need", "active lower call", "replaces bored without a sulk",
    "never sulks", "cleaning", "sleep", "sickness", "daycare", "egg", "angel", "wake", "recovery",
    "one understandable next action", "hungry asks to feed", "messy asks to clean the mess",
    "bored asks to play", "prompts do not flicker", "alerts do not repeat", "pure plain javascript",
    "never mutates inputs", "never saves a field", "offline replay", "older saves", "existing pets",
    "offline-first", "126 sprites", "sprite demo", "tamaphony-v62", "test_attention_priority.js"]) {
    assertTrue(ATT.note.toLowerCase().includes(token), "attentionPriority.note must state: " + token);
  }

  const rule = RULES.rules.find((item) => item.id === "R70-ATTENTION-PRIORITY");
  assertTrue(!!rule, "R70-ATTENTION-PRIORITY exists");
  assertEqual(rule.scope, "play", "R70 scope is play");
  assertEqual(rule.refs.join(","), "59,57,41", "R70 references #59, #57 and #41");
  const ruleText = JSON.stringify(rule).toLowerCase();
  for (const token of ["issue #59", "r70-attention-priority", "resolveattention()", "narrow pilot",
    "hungry > mess > bored", "no broad engine rewrite", "no new save field", "eligibility comes from derivedfacts",
    "awake", "gauges.care.warnbelow (30)", "mess.callafterawakeseconds (100)", "gauges.joy.warnbelow (30)",
    "priority and tie-break", "hungry, mess, bored", "suppressed", "cooldown", "callcooldown 0",
    "mess ignores callcooldown", "cooling-down hungry need", "active lower call", "replaces bored without a sulk",
    "never sulks", "attentioncall.giveupseconds", "cleaning", "sleep", "sickness (care <= 0)", "daycare",
    "egg", "angel", "wake", "recovery", "prompts do not flicker", "alerts do not repeat",
    "simulation.js step()", "opt-in r70 trace", "why alternatives lost", "replay and ui agree",
    "one understandable next action", "hungry asks to feed", "messy asks to clean the mess",
    "bored asks to play", "new gauges", "no numbers", "offline-first", "existing pets", "older saves",
    "126 sprites", "sprite demo", "test_attention_priority.js", "parity with #30 and #39",
    "concurrent needs", "cleaning, sleep, sickness, recovery, offline replay", "child play check"]) {
    assertTrue(ruleText.includes(token), "R70 must state: " + token);
  }
  for (const token of ["resolveAttention()", "step()", "deriveFacts()", "currentAttention()",
    "renderGame()", "clearCallIfSatisfied()", "test_attention_priority.js"]) {
    assertTrue(rule.source.includes(token), "R70 source names " + token);
  }

  assertEqual(typeof Sim.resolveAttention, "function", "simulation.js exports resolveAttention()");
  for (const token of ["function attentionPriorityConfig(facts)",
    "function resolveAttention(state, facts, context)",
    'rule: cfg.rule || "R70-ATTENTION-PRIORITY"', "resolveAttention: resolveAttention",
    "const attention = resolveAttention(next, facts, { derived: derivedNow });",
    "suppressed: suppressed.slice()", "selected: selected", "saved: false", "gaugesChanged: false",
    "gradesChanged: false", "action = \"replace\"", "action = \"persist\"", "action = \"clear\""]) {
    assertTrue(SIM_SOURCE.includes(token), "simulation.js contains " + token);
  }
  assertTrue(!SIM_SOURCE.includes("fetch(") && !SIM_SOURCE.includes("localStorage"),
    "attention priority uses no network or browser storage");

  for (const token of ["function currentAttention(derived)",
    "Sim.resolveAttention({ pet: g, care: care, joy: joy }, F, { derived: d })",
    "const attention = currentAttention(d);", "const primaryReason = attention && attention.selected",
    'live = "MESSY";', 'primaryReason === "mess"',
    'const messNote = showMess && !sick && primaryReason !== "hungry" && primaryReason !== "bored"',
    "if (attention && !attention.activeValid)"]) {
    assertTrue(HTML.includes(token), "lcd-demo.html contains " + token);
  }
  assertTrue(!HTML.includes('id="attentionPanel"') && !HTML.includes('id="gameAttention"'),
    "the page adds no attention gauge or panel");

  const sw = fs.readFileSync(SW_PATH, "utf8");
  assertTrue(sw.includes("tamaphony-v62"), "service worker cache is v62");
  assertTrue(!sw.includes('const CACHE = "tamaphony-v61"'), "service worker cache moved past v61");
  const workflow = fs.readFileSync(WORKFLOW, "utf8");
  assertTrue(workflow.includes("node files/tamaphony/test_attention_priority.js"),
    "CI runs the attention priority test");
  assertEqual(MANIFEST.sprites.length, 126, "no new sprites were added for attention priority (126 sprites)");
}

function pureEligibilityPriorityTieBreakCooldownAndSuppression() {
  assert.throws(() => Sim.resolveAttention({}, FACTS), /need a pet/, "resolveAttention needs a pet");
  assert.throws(() => Sim.resolveAttention({ pet: childSave() }, {}), /need rule facts/,
    "resolveAttention needs rule facts");

  const calmState = simState({}, 60, 60);
  const calmCopy = JSON.stringify(calmState);
  const calm = Sim.resolveAttention(calmState, FACTS);
  assertEqual(calm.rule, "R70-ATTENTION-PRIORITY", "result names its rule");
  assertEqual(calm.selected, "", "a calm pet selects no attention reason");
  assertEqual(calm.action, "none", "a calm pet needs no call action");
  assertEqual(calm.suppressed.length, 0, "nothing is suppressed for a calm pet");
  assertEqual(calm.blocked.length, 0, "nothing is blocked for a calm pet");
  assertEqual(calm.candidates.map((c) => c.status).join(","), "ineligible,ineligible,ineligible",
    "calm candidates are ineligible");
  assertEqual(calm.saved, false, "resolver never saves");
  assertEqual(calm.gaugesChanged, false, "resolver changes no gauge");
  assertEqual(calm.gradesChanged, false, "resolver changes no grade");
  assertEqual(JSON.stringify(calmState), calmCopy, "resolver never mutates its input");
  assert.deepStrictEqual(Sim.resolveAttention(calmState, FACTS), calm,
    "resolver is deterministic for the same state");

  const hungry = resolve({}, 29.9, 60);
  assertEqual(hungry.selected, "hungry", "Care 29.9 selects hungry");
  assertEqual(hungry.action, "start", "a hungry pet starts a hungry call");
  assertEqual(hungry.candidates[0].status, "selected", "hungry candidate is selected");
  assertEqual(hungry.eligible.hungry, true, "hungry eligibility is true");
  assertEqual(resolve({}, 30, 60).selected, "", "Care 30 is not hungry");
  assertEqual(resolve({}, 29.9, 30).eligible.bored, false, "Joy 30 is not bored");
  assertEqual(resolve({}, 60, 29.9).selected, "bored", "Joy 29.9 selects bored");
  assertEqual(resolve({ dirty: true, messAwakeTime: 99.9 }, 60, 60).selected, "",
    "99.9 dirty awake seconds does not select mess");
  assertEqual(resolve({ dirty: true, messAwakeTime: 99.9 }, 60, 60).eligible.mess, false,
    "mess needs 100 dirty awake seconds");
  const mess = resolve({ dirty: true, messAwakeTime: 100 }, 60, 60);
  assertEqual(mess.selected, "mess", "100 dirty awake seconds selects mess");
  assertEqual(mess.action, "start", "a ready mess starts a mess call");

  const concurrent = resolve({ dirty: true, messAwakeTime: 100 }, 29.9, 29.9);
  assertEqual(concurrent.selected, "hungry", "concurrent needs pick hungry first");
  assertEqual(concurrent.suppressed.join(","), "mess,bored", "hungry suppresses mess and bored");
  assertEqual(concurrent.candidates.find((c) => c.reason === "mess").blocker, "hungry",
    "mess loses to hungry");
  assertEqual(concurrent.candidates.find((c) => c.reason === "bored").blocker, "hungry",
    "bored loses to hungry");
  assertTrue(concurrent.decision.includes("selected hungry (start)"), "decision names the selected reason");
  assertTrue(concurrent.decision.includes("mess: suppressed (lower priority than hungry)"),
    "decision explains why mess lost");
  assertTrue(concurrent.decision.includes("bored: suppressed (lower priority than hungry)"),
    "decision explains why bored lost");
  assert.deepStrictEqual(resolve({ dirty: true, messAwakeTime: 100 }, 29.9, 29.9), concurrent,
    "tie-break is deterministic for concurrent needs");

  const messBored = resolve({ dirty: true, messAwakeTime: 100 }, 60, 29.9);
  assertEqual(messBored.selected, "mess", "mess beats bored");
  assertEqual(messBored.suppressed.join(","), "bored", "mess suppresses bored");
  assertEqual(messBored.candidates.find((c) => c.reason === "bored").blocker, "mess",
    "bored loses to mess");

  const activeMess = resolve({ dirty: true, messAwakeTime: 100, callReason: "mess", callTime: 0 }, 60, 29.9);
  assertEqual(activeMess.selected, "mess", "an active mess call stays selected over bored");
  assertEqual(activeMess.action, "persist", "an active mess call persists");
  assertEqual(activeMess.suppressed.join(","), "bored", "an active mess keeps bored suppressed");

  const activeHungry = resolve({ dirty: true, messAwakeTime: 100, callReason: "hungry", callTime: 2 }, 29.9, 29.9);
  assertEqual(activeHungry.selected, "hungry", "an active hungry call stays selected");
  assertEqual(activeHungry.action, "keep", "an active hungry call keeps its clock");
  assertEqual(activeHungry.suppressed.join(","), "mess,bored", "an active hungry call suppresses lower needs");

  const boredToMess = resolve({ dirty: true, messAwakeTime: 100, callReason: "bored", callTime: 5 }, 60, 29.9);
  assertEqual(boredToMess.selected, "mess", "a ready mess replaces bored");
  assertEqual(boredToMess.action, "replace", "mess replacement action is replace");
  assertEqual(boredToMess.replacedFrom, "bored", "replacement records bored as replaced");
  assertEqual(boredToMess.suppressed.join(","), "bored", "replaced bored is suppressed");

  const messToHungry = resolve({ dirty: true, messAwakeTime: 100, callReason: "mess",
    callTime: 0, callCooldown: 5 }, 29.9, 60);
  assertEqual(messToHungry.selected, "hungry", "hungry replaces an active mess call even during cooldown");
  assertEqual(messToHungry.action, "replace", "hungry replacement action is replace");
  assertEqual(messToHungry.replacedFrom, "mess", "replacement records mess as replaced");
  assertEqual(messToHungry.suppressed.join(","), "mess", "replaced mess is suppressed over bored");

  const boredToHungry = resolve({ callReason: "bored", callTime: 5, callCooldown: 5 }, 29.9, 29.9);
  assertEqual(boredToHungry.selected, "hungry", "hungry replaces an active bored call even during cooldown");
  assertEqual(boredToHungry.action, "replace", "bored-to-hungry action is replace");

  const hungryClearedToMess = resolve({ dirty: true, messAwakeTime: 100, callReason: "hungry",
    callTime: 3 }, 35, 25);
  assertEqual(hungryClearedToMess.selected, "mess", "when hunger clears, the ready mess starts");
  assertEqual(hungryClearedToMess.action, "start", "cleared hungry starts a new mess call");
  assertEqual(hungryClearedToMess.clearedFrom, "hungry", "clearedFrom records hungry");

  const boredCleared = resolve({ callReason: "bored", callTime: 3 }, 60, 35);
  assertEqual(boredCleared.selected, "", "when boredom clears, no call remains");
  assertEqual(boredCleared.action, "clear", "cleared boredom ends the call");

  const hungryCooldown = resolve({ dirty: true, messAwakeTime: 100, callCooldown: 5 }, 29.9, 29.9);
  assertEqual(hungryCooldown.selected, "", "a cooling-down hungry need starts no call");
  assertEqual(hungryCooldown.action, "none", "cooling-down hungry takes no call action");
  assertEqual(hungryCooldown.blocked.join(","), "hungry", "hungry is blocked by cooldown");
  assertEqual(hungryCooldown.suppressed.join(","), "mess,bored",
    "lower needs stay suppressed while hungry cools down");
  assertTrue(hungryCooldown.decision.includes("callCooldown 5 > 0"), "decision explains the cooldown block");

  const messCooldown = resolve({ dirty: true, messAwakeTime: 100, callCooldown: 5 }, 60, 60);
  assertEqual(messCooldown.selected, "mess", "mess ignores call cooldown");
  assertEqual(messCooldown.action, "start", "mess starts during call cooldown");

  const boredCooldown = resolve({ callCooldown: 5 }, 60, 29.9);
  assertEqual(boredCooldown.selected, "", "bored needs cooldown 0 to start");
  assertEqual(boredCooldown.blocked.join(","), "bored", "bored is blocked by cooldown");
  assertEqual(resolve({ callCooldown: 0 }, 60, 29.9).selected, "bored", "bored starts at cooldown 0");

  for (const item of [
    { name: "asleep", overrides: { asleep: true, sleepTimer: 20, callReason: "hungry", callTime: 2 } },
    { name: "sick", overrides: { callReason: "mess", callTime: 0 }, care: 0 },
    { name: "daycare", overrides: { daycare: true, callReason: "bored", callTime: 2 } },
    { name: "egg", overrides: { stage: "egg", timer: 5 } },
    { name: "angel", overrides: { stage: "angel", timer: 0, zeroTime: 8, path: ["mixed", "mixed", "mixed"] }, care: 0, joy: 0 },
  ]) {
    const result = resolve(item.overrides, item.care, item.joy);
    assertEqual(result.selected, "", item.name + ": not awake selects no attention reason");
    assertEqual(result.action, result.active ? "clear" : "none", item.name + ": active call clears or waits");
    assertTrue(result.candidates.every((c) => c.status === "paused" || c.status === "ineligible"),
      item.name + ": competing conclusions are paused or ineligible");
  }

  const trace = Sim.createTrace();
  const traced = resolve({ dirty: true, messAwakeTime: 100 }, 29.9, 29.9, { trace: trace });
  const plain = resolve({ dirty: true, messAwakeTime: 100 }, 29.9, 29.9);
  assert.deepStrictEqual(traced, plain, "trace does not change the resolver result");
  const entries = trace.entries.filter((entry) => entry.rule === "R70-ATTENTION-PRIORITY");
  assertEqual(entries.length, 1, "resolveAttention records one R70 trace entry when asked");
  const entry = entries[0];
  assertEqual(entry.phase, "attention-priority", "trace phase is attention-priority");
  assertEqual(entry.ruleRef, "descriptive", "trace marks R70 as descriptive");
  assertTrue(entry.decision.includes("selected hungry (start)"), "trace records the selected reason");
  assertTrue(entry.decision.includes("mess: suppressed"), "trace records why mess lost");
  assertTrue(entry.decision.includes("bored: suppressed"), "trace records why bored lost");
  assertTrue(entry.evaluated.some((item) => item.path === "facts.gauges.care.warnBelow" && item.value === 30),
    "trace lists the hungry threshold fact");
  assertTrue(entry.evaluated.some((item) => item.path === "facts.mess.callAfterAwakeSeconds" && item.value === 100),
    "trace lists the mess threshold fact");
  assertEqual(entry.changes.selected, "hungry", "trace changes record selected hungry");
  assertEqual(entry.changes.suppressed.join(","), "mess,bored", "trace changes record suppressed needs");
  assertEqual(entry.changes.saved, false, "trace records that nothing is saved");
}

function parityWithMessCallAndAwakeTime() {
  const F = FACTS;

  const justBefore = Sim.step(
    simState({ dirty: true, messAwakeTime: 99.8 }, 80, 80), F, 0.1, { offline: false });
  close(justBefore.state.pet.messAwakeTime, 99.9, 1e-9, "dirty awake time just before 100 s");
  assertEqual(justBefore.state.pet.callReason, "", "no mess call just before 100 s");
  const beforeRes = Sim.resolveAttention(justBefore.state, F);
  assertEqual(beforeRes.selected, "", "resolver agrees no reason is selected before 100 s");
  assertTrue(!justBefore.events.some((ev) => ev.type === "call"), "no call event just before 100 s");

  const trace = Sim.createTrace({ limit: 200 });
  const at = Sim.step(
    simState({ dirty: true, messAwakeTime: 99.95 }, 80, 80), F, 0.1, { offline: false, trace: trace });
  close(at.state.pet.messAwakeTime, 100, 1e-9, "dirty awake time caps at 100 s");
  assertEqual(at.state.pet.callReason, "mess", "mess call starts at 100 dirty awake seconds");
  assertEqual(at.state.pet.callTime, 0, "mess call starts at callTime 0");
  assertTrue(at.events.some((ev) => ev.type === "call" && ev.reason === "mess"),
    "mess call emits a call event with reason mess");
  const r56 = trace.entries.find((entry) => entry.rule === "R56-MESS-CALL");
  assertTrue(!!r56 && r56.changes.callReason === "mess", "the R56 trace entry is preserved");
  const r70 = trace.entries.find((entry) => entry.rule === "R70-ATTENTION-PRIORITY");
  assertTrue(!!r70, "the tick records an R70 attention entry");
  assertTrue(r70.decision.includes("selected mess (start)"), "R70 trace records selected mess");
  assertEqual(r70.changes.callReason, "mess", "R70 trace records the call reason");
  assertEqual(r70.changes.suppressed.length, 0, "no lower eligible need suppresses the mess call");
  const atRes = Sim.resolveAttention(at.state, F);
  assertEqual(atRes.selected, "mess", "resolver agrees the tick selected mess");
  assertEqual(atRes.action, "persist", "resolver agrees the mess call persists on the next resolution");

  const stayTrace = Sim.createTrace({ limit: 200 });
  const stay = Sim.step(at.state, F, 12, { offline: false, trace: stayTrace });
  assertEqual(stay.state.pet.callReason, "mess", "mess call persists past the 10 s give-up time");
  assertEqual(stay.state.pet.callTime, 0, "mess call clock stays 0");
  assertEqual(stay.state.pet.callCooldown, 0, "mess call never sets a cooldown");
  assertTrue(!stay.events.some((ev) => ev.type === "sulk"), "mess call never sulks");
  close(stay.state.joy, at.state.joy - (F.play.joyDecayPerSecond + F.mess.joyDecayExtraPerSecond) * 12, 1e-9,
    "mess call adds no Joy loss beyond decay and the R20 mess drain");
  const stayRes = Sim.resolveAttention(stay.state, F);
  assertEqual(stayRes.action, "persist", "resolver keeps the mess call stable past give-up");

  const clean = Sim.step(
    simState({ dirty: false, messAwakeTime: 100, callReason: "mess", callTime: 0 }, 80, 80),
    F, 0.1, { offline: false });
  assertEqual(clean.state.pet.messAwakeTime, 0, "a clean pet resets mess awake time");
  assertEqual(clean.state.pet.callReason, "", "a clean pet ends the mess call");
  assertEqual(Sim.resolveAttention(clean.state, F).selected, "", "resolver agrees clean ends the mess call");

  const messToHungry = Sim.step(
    simState({ dirty: true, messAwakeTime: 100, callReason: "mess", callTime: 0 }, 25, 70),
    F, 0.1, { offline: false });
  assertEqual(messToHungry.state.pet.callReason, "hungry", "hunger replaces an active mess call");
  assertTrue(messToHungry.events.some((ev) => ev.type === "call" && ev.reason === "hungry"),
    "hunger replacement emits a hungry call event");

  const hungryToMess = Sim.step(
    simState({ dirty: true, messAwakeTime: 100, callReason: "hungry", callTime: 5 }, 35, 70),
    F, 0.1, { offline: false });
  assertEqual(hungryToMess.state.pet.callReason, "mess", "the mess call starts when the hungry call clears");
  const hungryToMessRes = Sim.resolveAttention(hungryToMess.state, F);
  assertEqual(hungryToMessRes.selected, "mess", "resolver agrees mess wins after hunger clears");

  const boredToMess = Sim.step(
    simState({ dirty: true, messAwakeTime: 99.95, callReason: "bored", callTime: 5 }, 70, 25),
    F, 0.1, { offline: false });
  assertEqual(boredToMess.state.pet.callReason, "mess", "a mess call replaces a bored call");
  assertTrue(boredToMess.events.some((ev) => ev.type === "call" && ev.reason === "mess"),
    "bored replacement emits a mess call event");
  assertTrue(!boredToMess.events.some((ev) => ev.type === "sulk"), "a bored call gives way without a sulk");

  const ignoresCooldown = Sim.step(
    simState({ dirty: true, messAwakeTime: 100, callCooldown: 5 }, 70, 25),
    F, 0.1, { offline: false });
  assertEqual(ignoresCooldown.state.pet.callReason, "mess", "the mess call starts even during call cooldown");

  const concurrent = Sim.step(
    simState({ dirty: true, messAwakeTime: 100 }, 25, 25),
    F, 0.1, { offline: false, trace: trace });
  assertEqual(concurrent.state.pet.callReason, "hungry", "hungry beats mess and bored in one tick");
  const concRes = Sim.resolveAttention(concurrent.state, F);
  assertEqual(concRes.selected, "hungry", "resolver agrees hungry wins concurrent needs");
  assertEqual(concRes.suppressed.join(","), "mess,bored", "resolver suppresses mess and bored");
  assertEqual(concRes.candidates.find((c) => c.reason === "mess").blocker, "hungry",
    "trace/resolver records hungry beat mess");
  assertEqual(concRes.candidates.find((c) => c.reason === "bored").blocker, "hungry",
    "trace/resolver records hungry beat bored");
  const concTrace = trace.entries.filter((entry) => entry.rule === "R70-ATTENTION-PRIORITY").pop();
  assertTrue(concTrace.decision.includes("selected hungry"), "R70 trace shows selected hungry");
  assertTrue(concTrace.decision.includes("mess: suppressed"), "R70 trace shows why mess lost");

  // #39 exact sleep transition boundaries and offline wake parity.
  const wakeAtEnd = Sim.step(
    simState({ dirty: true, messAwakeTime: 99.9, asleep: true, sleepTimer: 0.1,
      sleepiness: 0 }, 64.1, 60), F, 0.1, { offline: false, random: () => 0.99 });
  close(wakeAtEnd.state.pet.messAwakeTime, 99.9, 1e-9, "waking at the step end credits no asleep time");
  assertEqual(wakeAtEnd.state.pet.asleep, false, "timer wake leaves the pet awake");
  assertEqual(wakeAtEnd.state.pet.callReason, "", "waking at 99.9 dirty awake seconds starts no mess call");
  assertEqual(Sim.resolveAttention(wakeAtEnd.state, F).selected, "", "resolver agrees no call at 99.9 wake");

  const sleepAtEnd = Sim.step(
    simState({ dirty: true, messAwakeTime: 99.9, asleep: false, sleepTimer: 0,
      sleepiness: 99.9 }, 64.1, 60), F, 0.1, { offline: false });
  close(sleepAtEnd.state.pet.messAwakeTime, 100, 1e-9, "falling asleep at the step end credits awake time");
  assertEqual(sleepAtEnd.state.pet.asleep, true, "sleepiness 100 starts a nap");
  assertEqual(sleepAtEnd.state.pet.callReason, "", "sleep at 100 dirty awake seconds starts no call");
  assertTrue(!sleepAtEnd.events.some((ev) => ev.type === "call"), "sleep at 100 emits no call event");
  const asleepRes = Sim.resolveAttention(sleepAtEnd.state, F);
  assertEqual(asleepRes.selected, "", "resolver selects nothing during sleep");
  assertTrue(asleepRes.candidates.every((c) => c.status === "paused"),
    "resolver pauses all competing conclusions during sleep");
  const morning = Sim.step(sleepAtEnd.state, F, F.sleep.sleepSeconds, { offline: false, random: () => 0.99 });
  close(morning.state.pet.messAwakeTime, 100, 1e-9, "mess awake time stays full through sleep");
  assertEqual(morning.state.pet.callReason, "mess", "the mess call starts on waking");
  assertTrue(morning.events.some((ev) => ev.type === "call" && ev.reason === "mess"),
    "wake after sleep at 100 emits a mess call");

  const earlyWake = Sim.step(
    simState({ dirty: true, messAwakeTime: 99.9, asleep: true, sleepTimer: 0.05,
      sleepiness: 0 }, 64.1, 60), F, 0.1, { offline: false, random: () => 0.99 });
  close(earlyWake.state.pet.messAwakeTime, 99.95, 1e-9, "early wake credits only the awake half of the step");
  assertEqual(earlyWake.state.pet.callReason, "", "early wake below 100 starts no mess call");

  const earlyCall = Sim.step(
    simState({ dirty: true, messAwakeTime: 99.95, asleep: true, sleepTimer: 0.05,
      sleepiness: 0 }, 64.1, 60), F, 0.1, { offline: false, random: () => 0.99 });
  close(earlyCall.state.pet.messAwakeTime, 100, 1e-9, "early wake reaches 100 dirty awake seconds");
  assertEqual(earlyCall.state.pet.callReason, "mess", "early wake at 100 starts a mess call");

  const offlineWake = Sim.step(
    simState({ dirty: true, messAwakeTime: 99.9, asleep: true, sleepTimer: 0.05,
      sleepiness: 0 }, 64.1, 60), F, 0.1, { offline: true, random: () => 0.99 });
  close(offlineWake.state.pet.messAwakeTime, 99.95, 1e-9, "offline wake credits only awake time");
  assertEqual(offlineWake.state.pet.callReason, "", "offline wake below 100 starts no mess call");
  const offlineNext = Sim.step(offlineWake.state, F, 0.1, { offline: true });
  close(offlineNext.state.pet.messAwakeTime, 100, 1e-9, "offline catch-up reaches 100 on the next awake step");
  assertEqual(offlineNext.state.pet.callReason, "mess", "offline catch-up starts the mess call at 100");
  assertTrue(offlineNext.events.some((ev) => ev.type === "call" && ev.reason === "mess"),
    "offline catch-up emits the mess call at 100");
}

function cleaningSleepSicknessRecoveryAndOfflineReplay() {
  const F = FACTS;

  // Cleaning resets the mess clock and clears a mess call, then the lower bored need can resume.
  const cleanState = simState({ dirty: false, messAwakeTime: 100, callReason: "mess",
    callTime: 0 }, 60, 25);
  const afterClean = Sim.resolveAttention(cleanState, F);
  assertEqual(afterClean.selected, "bored", "after cleaning, bored becomes the next reason");
  assertEqual(afterClean.clearedFrom, "mess", "cleaning records that mess was cleared");
  const cleanStep = Sim.step(cleanState, F, 0.1, { offline: false });
  assertEqual(cleanStep.state.pet.callReason, "bored", "the page tick starts bored after a mess is cleaned");
  assertTrue(cleanStep.events.some((ev) => ev.type === "call" && ev.reason === "bored"),
    "cleaning can let the lower bored call start on the next tick");

  // Sickness pauses and clears attention, and recovery lets the highest need start again.
  const sickStep = Sim.step(
    simState({ dirty: true, messAwakeTime: 100, callReason: "mess", callTime: 0 }, 0, 80),
    F, 0.1, { offline: false });
  assertEqual(sickStep.state.pet.callReason, "", "sickness ends the mess call");
  close(sickStep.state.pet.messAwakeTime, 100, 1e-9, "mess awake time pauses while sick");
  const sickRes = Sim.resolveAttention(sickStep.state, F);
  assertEqual(sickRes.selected, "", "sickness selects no attention reason");
  assertTrue(sickRes.candidates.every((c) => c.status === "paused" || c.status === "ineligible"),
    "sickness suppresses competing conclusions");

  const recoveredStep = Sim.step(
    simState({ full: 0, fullness: F.stomach.mealSize, dirty: true, messAwakeTime: 100,
      callReason: "", callTime: 0 }, 0, 80),
    F, 0.1, { offline: false });
  assertTrue(recoveredStep.state.care > 0, "digestion raises Care above 0 after feeding a sick pet");
  assertEqual(recoveredStep.state.pet.callReason, "hungry", "recovery starts the hungry call before mess");
  const recRes = Sim.resolveAttention(recoveredStep.state, F);
  assertEqual(recRes.selected, "hungry", "resolver selects hungry after recovery");
  assertEqual(recRes.suppressed.join(","), "mess", "recovery suppresses the lower mess need");

  // Offline catch-up uses the same resolver and yields a replay-valid saved state.
  const saved = childSave({ dirty: true, messAwakeTime: 99.8, care: 80, joy: 70,
    savedAt: DAY - 1000 });
  const offlineGame = makeGame({ save: saved, now: DAY, seed: 5901 });
  const offlineSnap = offlineGame.flush();
  assertEqual(offlineSnap.callReason, "mess", "offline catch-up starts the mess call at 100");
  assertEqual(offlineSnap.messAwakeTime, 100, "offline catch-up caps mess awake time at 100");
  const offlineView = statusOf(offlineGame);
  assertEqual(offlineView.live, "MESSY", "offline catch-up shows the MESSY pill");
  assertTrue(offlineView.status.includes("Clean the mess!"), "offline catch-up shows the clean hint");
  assertTrue(!offlineView.status.includes("Tap the pet to answer."), "mess call shows no answer note");
  assertTrue(RI.validateSnapshot(offlineSnap, F) !== null, "offline mess call save passes replay validation");
  const prepared = RI.prepareSnapshot(offlineSnap, F);
  const preparedRes = Sim.resolveAttention(
    { pet: prepared.pet, care: prepared.care, joy: prepared.joy }, F);
  assertEqual(preparedRes.selected, "mess", "replay resolves the same selected mess reason");
  assertEqual(preparedRes.action, "persist", "replay keeps the mess call stable");

  const replayA = makeGame({ storage: offlineGame.storage, now: DAY + 100, seed: 5902 });
  const replayB = makeGame({ storage: offlineGame.storage, now: DAY + 100, seed: 5902 });
  replayA.advance(0.5);
  replayB.advance(0.5);
  assert.deepStrictEqual(replayA.flush(), replayB.flush(), "offline replay is deterministic");
  assertEqual(replayA.text("gameLive"), "MESSY", "the replayed page shows the same attention cue");
}

function displayOneActionAtATimeAndNoFlicker() {
  // Hungry outranks mess and bored on screen: Feed is the only next action.
  const hungryGame = makeGame({
    save: childSave({ care: 29, joy: 25, dirty: true, messAwakeTime: 100,
      callReason: "hungry", callTime: 1 }),
    seed: 5910,
  });
  let view = statusOf(hungryGame);
  assertEqual(view.live, "HUNGRY", "hungry shows the HUNGRY pill when other needs compete");
  assertTrue(view.status.includes("Feed it!"), "hungry status asks to Feed");
  assertTrue(!view.status.includes("Clean the mess!"), "hungry status suppresses the mess note");
  assertTrue(!view.status.includes("Play with it!"), "hungry status suppresses the bored note");
  assertTrue(!view.status.includes("is bored"), "hungry status hides the bored sentence");

  // Mess outranks bored on screen: Clean is the only next action and the pill is MESSY.
  const messGame = makeGame({
    save: childSave({ care: 60, joy: 25, dirty: true, messAwakeTime: 100 }),
    seed: 5911,
  });
  view = statusOf(messGame);
  assertEqual(view.live, "MESSY", "a ready mess shows the MESSY pill over bored");
  assertTrue(view.status.includes("Clean the mess!"), "mess status asks to clean");
  assertTrue(!view.status.includes("is bored"), "mess status suppresses the bored sentence");
  assertTrue(!view.status.includes("Play with it!"), "mess status suppresses the Play hint");
  assertTrue(!view.status.includes("Tap the pet to answer."), "mess status has no answer hint");
  assertEqual(messGame.el("gameMess").hidden, false, "the mess pile stays visible");
  messGame.advance(0.1);
  let snap = messGame.flush();
  assertEqual(snap.callReason, "mess", "the mess call starts on the next tick");
  assertEqual(messGame.el("gameCall").hidden, false, "the mess call bubble shows");
  assertEqual(messGame.text("gameLive"), "MESSY", "the MESSY pill stays stable while calling");

  // Repeating ticks keep one stable call: no flicker and no repeated call alerts.
  const traceEvents = [];
  let current = simState({ care: 60, joy: 25, dirty: true, messAwakeTime: 99.95 });
  for (let i = 0; i < 12; i += 1) {
    const step = Sim.step(current, FACTS, 0.1, { offline: false });
    for (const ev of step.events) {
      if (ev.type === "call" || ev.type === "sulk") traceEvents.push(ev);
    }
    current = step.state;
  }
  assertEqual(current.pet.callReason, "mess", "the mess call stays selected across repeated ticks");
  assertEqual(traceEvents.filter((ev) => ev.type === "call").length, 1,
    "the mess call emits one alert and never repeats it");
  assertEqual(traceEvents.filter((ev) => ev.type === "sulk").length, 0,
    "the stable mess call never sulks");

  const hungryEvents = [];
  current = simState({ care: 25, joy: 70, dirty: true, messAwakeTime: 100 }, 25, 70);
  for (let i = 0; i < 8; i += 1) {
    const step = Sim.step(current, FACTS, 0.1, { offline: false });
    for (const ev of step.events) if (ev.type === "call" || ev.type === "sulk") hungryEvents.push(ev);
    current = step.state;
  }
  assertEqual(current.pet.callReason, "hungry", "the hungry call stays selected over mess");
  assertEqual(hungryEvents.filter((ev) => ev.type === "call").length, 1,
    "the hungry call emits one alert and does not flicker to mess");
  assertEqual(hungryEvents.filter((ev) => ev.type === "sulk").length, 0,
    "the hungry call does not sulk before give-up");

  // Bored alone shows Play and no mess or answer note; cleaning still works.
  const boredGame = makeGame({
    save: childSave({ care: 60, joy: 25, dirty: true, messAwakeTime: 50 }),
    seed: 5912,
  });
  view = statusOf(boredGame);
  assertEqual(view.live, "BORED", "bored with a young mess shows BORED");
  assertTrue(view.status.includes("Play with it!"), "bored status asks to Play");
  assertTrue(!view.status.includes("Clean the mess!"), "bored status suppresses the lower mess note");
  assertEqual(boredGame.el("gameMess").hidden, false, "the mess pile is still visible to clean");

  // Calm with a young mess still gives the tidy-up note.
  const calmMess = makeGame({
    save: childSave({ care: 60, joy: 60, dirty: true, messAwakeTime: 50 }),
    seed: 5913,
  });
  view = statusOf(calmMess);
  assertEqual(view.live, "HAPPY", "calm messy pet keeps the HAPPY pill");
  assertTrue(view.status.includes("Clean the mess!"), "calm messy pet gets the clean note");
  calmMess.tapMess();
  assertEqual(calmMess.snapshot().dirty, false, "tapping the mess still cleans it");
  assertTrue(!calmMess.text("gameStatus").includes("Clean the mess!"), "clean removes the clean note");

  // Cleaning a ready mess ends the call and leaves one next action (bored).
  const cleanBored = makeGame({
    save: childSave({ care: 60, joy: 25, dirty: true, messAwakeTime: 100,
      callReason: "mess", callTime: 0 }),
    seed: 5914,
  });
  assertEqual(cleanBored.text("gameLive"), "MESSY", "ready mess starts with MESSY");
  cleanBored.tapMess();
  snap = cleanBored.flush();
  assertEqual(snap.callReason, "", "cleaning ends the mess call");
  assertEqual(cleanBored.text("gameLive"), "BORED", "after cleaning, the page shows BORED");
  assertTrue(cleanBored.text("gameStatus").includes("Play with it!"), "after cleaning, Play is the next action");
  assertTrue(!cleanBored.text("gameStatus").includes("Clean the mess!"), "after cleaning, the clean note is gone");
  assertEqual(cleanBored.el("gameCall").hidden, true, "the call bubble hides after cleaning");

  // Existing pets and old saves still work and add no saved attention field.
  const oldSave = baseSave({ care: 60, joy: 60, dirty: true, messAwakeTime: 100 });
  delete oldSave.callCooldown;
  delete oldSave.callTime;
  const oldGame = makeGame({ save: oldSave, seed: 5915 });
  assertEqual(oldGame.text("gameLive"), "MESSY", "an older save still shows the derived attention cue");
  const savedPet = oldGame.flush();
  for (const key of ["attention", "selected", "suppressed", "attentionReason", "attentionPriority"]) {
    assertTrue(!Object.prototype.hasOwnProperty.call(savedPet, key),
      "the saved pet does not add the attention field " + key);
  }
  assertTrue(RI.validateSnapshot(savedPet, FACTS) !== null, "the saved older pet passes replay validation");
  assertTrue(!HTML.includes('id="attentionPanel"') && !HTML.includes('id="gameAttention"'),
    "no attention panel or gauge is added");
  assertEqual(MANIFEST.sprites.length, 126, "the sprite count stays 126");
}

// ---- runner --------------------------------------------------------------

const scenarios = [
  factsRuleCacheAndWiring,
  pureEligibilityPriorityTieBreakCooldownAndSuppression,
  parityWithMessCallAndAwakeTime,
  cleaningSleepSicknessRecoveryAndOfflineReplay,
  displayOneActionAtATimeAndNoFlicker,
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
    [RULES_MD, ["R70-ATTENTION-PRIORITY", "attentionPriority", "Issue #59", "resolveAttention()",
      "hungry > mess > bored", "eligibility", "priority", "tie-break", "cooldown", "suppression",
      "suppressed", "concurrent needs", "cleaning", "sleep", "sickness", "recovery", "offline replay",
      "why alternatives lost", "one next action", "HUNGRY", "MESSY", "BORED", "no flicker",
      "repeated alerts", "never saved", "older saves", "existing pets", "offline-first",
      "plain JavaScript", "126", "Sprite demo", "test_attention_priority.js", "tamaphony-v62"]],
    [README_MD, ["R70-ATTENTION-PRIORITY", "attentionPriority", "Issue #59", "resolveAttention()",
      "hungry > mess > bored", "eligibility", "priority", "tie-break", "cooldown", "suppression",
      "suppressed", "concurrent needs", "cleaning", "sleep", "sickness", "recovery", "offline replay",
      "why alternatives lost", "one next action", "HUNGRY", "MESSY", "BORED", "no flicker",
      "repeated alerts", "never saved", "older saves", "existing pets", "offline-first",
      "plain JavaScript", "126", "Sprite demo", "test_attention_priority.js", "tamaphony-v62"]],
    [BACKLOG_MD, ["R70-ATTENTION-PRIORITY", "attentionPriority", "Issue #59", "resolveAttention()",
      "hungry > mess > bored", "eligibility", "priority", "tie-break", "cooldown", "suppression",
      "suppressed", "concurrent needs", "cleaning", "sleep", "sickness", "recovery", "offline replay",
      "why alternatives lost", "one next action", "HUNGRY", "MESSY", "BORED", "no flicker",
      "repeated alerts", "never saved", "older saves", "existing pets", "offline-first",
      "plain JavaScript", "126", "Sprite demo", "test_attention_priority.js", "tamaphony-v62"]],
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
    console.error(failed + " attention priority check(s) failed");
    process.exit(1);
  }
  console.log(scenarios.length + " attention priority scenarios passed");
})();
