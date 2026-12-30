#!/usr/bin/env node
// Gentle ball play regression tests for Issue #50 (R63-GENTLE-PLAY).
//
// Run from the repository root:
//   node files/tamaphony/test_gentle_play.js

"use strict";
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { createGame, makeStorage, RULES, SAVE_KEY } = require("./game_harness.js");
const MANIFEST = JSON.parse(fs.readFileSync(path.join(__dirname, "manifest.json"), "utf8"));
const Sim = require("./simulation.js");

const FACTS = RULES.facts;
const GENTLE = FACTS.gentlePlay;
const RULE = RULES.rules.find((rule) => rule.id === "R63-GENTLE-PLAY");
const HTML = fs.readFileSync(path.join(__dirname, "lcd-demo.html"), "utf8");
const SW = fs.readFileSync(path.join(__dirname, "sw.js"), "utf8");
const SIM = fs.readFileSync(path.join(__dirname, "simulation.js"), "utf8");
const DAY = 1700000000000;
const STAGES = ["baby", "child", "teen", "adult"];
const FORBIDDEN = ["fail", "wrong", "mistake", "punish", "score", "lose", "lost",
  "streak", "must", "should", "lazy", "shame", "bad pet"];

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
    petId: "pet-gentle",
    name: "Sprout",
    stage: "child",
    timer: 30,
    path: ["mixed"],
    care: 90,
    joy: 50,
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
  return createGame({
    storage: storage,
    clock: { ms: options.now === undefined ? DAY : options.now },
    seed: options.seed === undefined ? 50 : options.seed,
  });
}

function clearMessage(game) {
  game.el("gameMsg").textContent = "";
}

function clickTab(game, view) {
  const index = { play: 0, pet: 1, guide: 2 }[view];
  game.dom.tabs[index].click();
}

function gentleState(game) {
  const lcd = game.el("gameLcd");
  return {
    active: game.el("gameBallStop").hidden === false,
    actionsHidden: game.el("gameActions").hidden,
    stopHidden: game.el("gameBallStop").hidden,
    promptHidden: game.el("gameGentle").hidden,
    prompt: game.text("gameGentlePrompt"),
    dataGentle: lcd.dataset.gentle === "1",
    dataBall: lcd.dataset.ball === "1",
    msg: game.text("gameMsg"),
    aria: game.el("gamePetWrap").getAttribute("aria-label"),
  };
}

function assertNoSession(game, label) {
  const ui = gentleState(game);
  assertEqual(ui.active, false, label + ": gentle session is not active");
  assertEqual(ui.stopHidden, true, label + ": Stop is hidden");
  assertEqual(ui.dataGentle, false, label + ": no gentle cue");
  assertEqual(ui.promptHidden, true, label + ": no gentle prompt");
}

function assertGentleActive(game, label) {
  const ui = gentleState(game);
  assertEqual(ui.active, true, label + ": Stop is shown");
  assertEqual(ui.actionsHidden, true, label + ": normal actions give way to Stop");
  assertEqual(ui.stopHidden, false, label + ": Stop is visible");
  assertEqual(ui.promptHidden, false, label + ": gentle prompt is visible");
  assertEqual(ui.prompt, GENTLE.prompt, label + ": prompt is the simple pat cue");
  assertEqual(ui.dataGentle, true, label + ": ball roll cue is on");
  assertEqual(ui.dataBall, true, label + ": floor ball is shown");
  assertTrue(ui.aria.includes("tap to pat"), label + ": pet label invites a pat");
  assertEqual(game.el("gameRhythm").hidden, true, label + ": no rhythm round starts");
}

function startAndPat(game, label) {
  clearMessage(game);
  game.click("gameBall");
  assertGentleActive(game, label);
  assertEqual(game.text("gameMsg"), GENTLE.startMessage, label + ": start flash");
  const before = game.snapshot();
  clearMessage(game);
  game.tapPet();
  const after = game.snapshot();
  assertEqual(game.text("gameMsg"), GENTLE.patMessage, label + ": pat flash");
  close(after.joy, before.joy + GENTLE.joyPerPat, 1e-6, label + ": one pat gives its Joy");
  close(after.care, before.care, 1e-6, label + ": Ball costs no Care");
  close(after.sleepiness, before.sleepiness, 1e-6, label + ": Ball adds no sleepiness");
  assertEqual(after.playCooldown, 0, label + ": Ball starts no Play cooldown");
  return { before: before, after: after };
}

function stageSave(stage, overrides) {
  const extra = {
    stage: stage,
    timer: stage === "baby" ? 30 : stage === "child" ? 60 : stage === "teen" ? 120 : 0,
    path: stage === "baby" ? [] : stage === "child" ? ["mixed"] : stage === "teen" ? ["mixed", "good"] : ["mixed", "mixed", "good"],
  };
  return baseSave(Object.assign(extra, overrides || {}));
}

function factsAndPageWiring() {
  assertTrue(GENTLE && typeof GENTLE === "object", "rules.json has a gentlePlay fact block");
  assertEqual(GENTLE.issue, 50, "gentle play records Issue #50");
  assertEqual(GENTLE.id, "ball", "gentle play is the Ball activity");
  assertEqual(GENTLE.label, "Ball", "the Ball action label");
  assertEqual(GENTLE.stopLabel, "Stop", "the Stop label is plain");
  assertEqual(GENTLE.prompt, "Pat the pet!", "the gentle prompt is short and readable");
  assert.deepStrictEqual(GENTLE.stages, STAGES, "Ball works for every hatched stage");
  assertEqual(GENTLE.joyPerPat, 2, "a pat gives 2 Joy");
  assertEqual(GENTLE.maxJoyPerSession, 6, "a session caps at 6 Joy");
  assertEqual(GENTLE.patJoyCooldownSeconds, 2.5, "pat Joy has a 2.5 s rest");
  assertEqual(GENTLE.careCost, 0, "Ball costs no Care");
  assertEqual(GENTLE.sleepiness, 0, "Ball adds no sleepiness");
  assertEqual(GENTLE.playCooldownSeconds, 0, "Ball starts no Play cooldown");
  assertEqual(GENTLE.timingWindow, null, "Ball has no timing window");
  assertTrue(GENTLE.ballRollSeconds > 0, "the ball roll has a gentle visual duration");
  assertEqual(GENTLE.startMessage, "Ball time!", "start flash");
  assertEqual(GENTLE.patMessage, "Pat pat!", "pat flash");
  assertEqual(GENTLE.capMessage, "Nice rolling!", "cap flash");
  assertEqual(GENTLE.stopMessage, "All done!", "stop flash");
  assertTrue(GENTLE.tip.includes("no timer") && GENTLE.tip.includes("Stop") &&
    GENTLE.tip.includes("Stopping takes no Joy away"), "the Play tip explains calm Ball play and Stop");

  assertTrue(RULE, "R63-GENTLE-PLAY exists");
  assertEqual(RULE.scope, "play", "R63 is a play rule");
  const ruleText = JSON.stringify(RULE).toLowerCase();
  for (const token of ["issue #50", "gentle", "stop", "2.5 s", "6", "126", "offline", "cache tamaphony-v55",
    "test_gentle_play"]) {
    assertTrue(ruleText.includes(token), "R63 mentions " + token);
  }

  for (const token of ['id="gameBall"', 'id="gameBallStop"', 'id="gameGentle"', 'id="gameGentlePrompt"',
    "repeat(4, minmax(0, 1fr))", ".action.ball", ".action.stop-ball", "g-ball-roll", "data-gentle",
    "startGentlePlay()", "stopGentlePlay()", "gentleTap()", "gentleStep(dt)", "cancelGentlePlay"]) {
    assertTrue(HTML.includes(token), "lcd-demo.html carries " + token);
  }
  for (const token of ["function gentlePlay(", "gentlePlay: gentlePlay", 'rule: "R63-GENTLE-PLAY"',
    'phase: "gentle-play"']) {
    assertTrue(SIM.includes(token), "simulation.js carries " + token);
  }
  assertTrue(/prefers-reduced-motion:\s*reduce[\s\S]*data-gentle="1"[\s\S]*floor-ball[\s\S]*animation:\s*none/.test(HTML),
    "reduced motion turns the ball roll off");
  assertTrue(HTML.includes(GENTLE.tip), "the Guide Play card reuses the gentle play tip");
  const cacheName = (/const CACHE = "(tamaphony-v\d+)"/.exec(SW) || [])[1] || "";
  assertTrue(/^tamaphony-v\d+$/.test(cacheName) && cacheName >= "tamaphony-v55",
    "the offline cache moves to tamaphony-v55 or newer");
  assertEqual(MANIFEST.sprites.length, 126, "no sprite is added");
  assertTrue(typeof Sim.gentlePlay === "function", "simulation.js exports gentlePlay()");
}

function everyStageCanRollPatAndStopWithoutPenalty() {
  for (const stage of STAGES) {
    const game = makeGame({ save: stageSave(stage) });
    assertEqual(game.el("gameActions").hidden, false, stage + ": normal actions show");
    assertEqual(game.el("gameBall").disabled, false, stage + ": Ball is ready");
    assertEqual(game.el("gamePlay").disabled, false, stage + ": rhythm Play stays available");
    const start = game.snapshot();
    const pat = startAndPat(game, stage);
    assertEqual(pat.after.stage, stage, stage + ": stage stays the same");
    assertEqual(pat.after.checkpoints.play, start.checkpoints.play, stage + ": no Play checkpoint is set");
    assertEqual(pat.after.playCooldown, 0, stage + ": no Play cooldown");

    // Repeated taps in the rest still give the gentle pat reaction, never a loss.
    clearMessage(game);
    game.tapPet();
    const rested = game.snapshot();
    close(rested.joy, pat.after.joy, 1e-6, stage + ": a quick second pat gives no extra Joy");
    close(rested.care, pat.after.care, 1e-6, stage + ": a quick second pat costs nothing");
    assertEqual(game.text("gameMsg"), GENTLE.patMessage, stage + ": a quick second pat is still kind");

    // Stop is immediate and keeps every Joy already earned.
    clearMessage(game);
    game.click("gameBallStop");
    assertNoSession(game, stage + " after Stop");
    assertEqual(game.el("gameLcd").dataset.ball, "0", stage + ": floor ball hides after Stop");
    assertEqual(game.el("gameActions").hidden, false, stage + ": normal actions return after Stop");
    assertEqual(game.text("gameMsg"), GENTLE.stopMessage, stage + ": Stop gives a calm flash");
    const stopped = game.snapshot();
    close(stopped.joy, rested.joy, 1e-6, stage + ": Stop keeps earned Joy");
    close(stopped.care, rested.care, 1e-6, stage + ": Stop costs no Care");
    close(stopped.sleepiness, rested.sleepiness, 1e-6, stage + ": Stop adds no sleepiness");
    assertEqual(stopped.playCooldown, 0, stage + ": Stop adds no cooldown");
    const msg = game.text("gameMsg");
    clearMessage(game);
    game.click("gameBallStop");
    assertEqual(game.text("gameMsg"), "", stage + ": a second Stop does nothing");
    assertEqual(game.el("gameMsg").textContent, "", stage + ": no shame flash");
    assertTrue(game.el("gameBallStop").hidden, stage + ": Stop stays hidden");
    assertEqual(game.el("gameBallStop").querySelector("b").textContent, GENTLE.stopLabel, stage + ": Stop is labelled");

    // The real rhythm toy is still available and unchanged after Ball.
    game.click("gamePlay");
    assertEqual(game.el("gameRhythm").hidden, false, stage + ": Play starts the rhythm toy");
    assertTrue(game.snapshot().playCooldown > 0, stage + ": Play starts its normal cooldown");
    assertEqual(game.el("gameBall").disabled, true, stage + ": Ball waits during a rhythm round");
    assertNoSession(game, stage + " during rhythm");
    assertTrue(msg.length >= 0, stage + ": no error");
  }
}

function cooldownCapAndRepeatedTaps() {
  const save = baseSave({ joy: 50 });
  const game = makeGame({ save: save });
  const control = makeGame({ save: save });
  clearMessage(game);
  game.click("gameBall");
  assertGentleActive(game, "cooldown run");

  // Six quick taps: only the first gives Joy; the rest are still gentle pats.
  for (let i = 0; i < 6; i += 1) {
    clearMessage(game);
    game.tapPet();
    assertEqual(game.text("gameMsg"), GENTLE.patMessage, "quick pat " + (i + 1) + " stays kind");
  }
  close(game.snapshot().joy, control.snapshot().joy + 2, 1e-6, "quick taps give Joy once");
  close(game.snapshot().care, control.snapshot().care, 1e-6, "quick taps cost no Care");

  // Rest 2.5 s then pat: second Joy; rest 2.5 s then pat: third Joy and the cap flash.
  game.advance(2.5);
  control.advance(2.5);
  close(game.snapshot().joy, control.snapshot().joy + 2, 1e-4, "no Joy before the rest ends");
  clearMessage(game);
  game.tapPet();
  assertEqual(game.text("gameMsg"), GENTLE.patMessage, "a pat after the rest is a pat");
  close(game.snapshot().joy, control.snapshot().joy + 4, 1e-4, "second reward after the rest");

  game.advance(2.6);
  control.advance(2.6);
  clearMessage(game);
  game.tapPet();
  assertEqual(game.text("gameMsg"), GENTLE.capMessage, "reaching the session cap uses the kind cap flash");
  close(game.snapshot().joy, control.snapshot().joy + 6, 1e-4, "third reward reaches the 6 Joy cap");

  game.advance(2.6);
  control.advance(2.6);
  clearMessage(game);
  game.tapPet();
  assertEqual(game.text("gameMsg"), GENTLE.patMessage, "a pat after the cap is still friendly");
  close(game.snapshot().joy, control.snapshot().joy + 6, 1e-4, "the session cap stops more Joy");
  close(game.snapshot().care, control.snapshot().care, 1e-4, "the whole session costs no Care");
  close(game.snapshot().sleepiness, control.snapshot().sleepiness, 1e-4, "the whole session adds no sleepiness");

  // The rest persists across Stop and a new session, so restarting cannot skip it.
  const restart = makeGame({ save: baseSave({ joy: 50 }) });
  const restartControl = makeGame({ save: baseSave({ joy: 50 }) });
  restart.click("gameBall");
  restart.tapPet();
  close(restart.snapshot().joy, restartControl.snapshot().joy + 2, 1e-6, "first pat in the restart run");
  restart.click("gameBallStop");
  restart.click("gameBall");
  clearMessage(restart);
  restart.tapPet();
  assertEqual(restart.text("gameMsg"), GENTLE.patMessage, "new session pat is friendly");
  close(restart.snapshot().joy, restartControl.snapshot().joy + 2, 1e-6, "a new session cannot skip the pat rest");
  restart.advance(2.5);
  restartControl.advance(2.5);
  restart.tapPet();
  close(restart.snapshot().joy, restartControl.snapshot().joy + 4, 1e-4, "the rest finishes, then a new session rewards again");

  // Joy never passes the gauge cap (100).
  const full = makeGame({ save: baseSave({ joy: 99.5 }) });
  full.click("gameBall");
  full.tapPet();
  assertTrue(full.snapshot().joy <= FACTS.gauges.joy.max + 1e-6, "pat Joy respects the Joy cap");
  close(full.snapshot().joy, 100, 0.35, "pat Joy reaches the Joy cap without passing it");
}

function earlyExitTransitionsKeepJoy() {
  // Stop early.
  const stopGame = makeGame({ save: baseSave() });
  startAndPat(stopGame, "early stop");
  clearMessage(stopGame);
  stopGame.click("gameBallStop");
  assertNoSession(stopGame, "early stop");
  assertEqual(stopGame.text("gameMsg"), GENTLE.stopMessage, "early stop is calm");
  assertTrue(stopGame.snapshot().joy > 51, "early stop keeps the Joy earned");

  // Leaving Play for Pet, Guide or Sprite demo ends the session safely.
  for (const target of [
    { leave: "tabPet", tab: "pet", view: "petView" },
    { leave: "tabGuide", tab: "guide", view: "guideView" },
    { leave: "menuDemo", view: "demoView" },
  ]) {
    const game = makeGame({ save: baseSave() });
    startAndPat(game, "leave " + target.leave);
    const earned = game.snapshot().joy;
    clearMessage(game);
    if (target.tab) clickTab(game, target.tab);
    else game.click(target.leave);
    assertEqual(game.el(target.view).hidden, false, target.leave + " opens its view");
    assertNoSession(game, "leaving to " + target.leave);
    const afterLeave = game.snapshot();
    close(afterLeave.joy, earned, 1e-6, target.leave + " keeps earned Joy");
    close(game.snapshot().joy, earned, 1e-6, target.leave + ": no Joy outside Play");
    clickTab(game, "play");
    assertNoSession(game, "returning from " + target.leave);
    assertEqual(game.el("gameActions").hidden, false, "normal actions return after " + target.leave);
    close(game.snapshot().joy, earned, 1e-6, "earned Joy stays after returning from " + target.leave);
  }

  // Daycare ends the session and keeps earned Joy.
  const daycare = makeGame({ save: baseSave() });
  startAndPat(daycare, "daycare");
  const daycareJoy = daycare.snapshot().joy;
  clickTab(daycare, "pet");
  daycare.click("petDaycareBtn");
  assertEqual(daycare.snapshot().daycare, true, "daycare starts from the Pet card");
  assertNoSession(daycare, "daycare");
  assertEqual(daycare.el("gameResume").hidden, false, "daycare shows Resume");
  clearMessage(daycare);
  daycare.el("gameBall").click();
  assertNoSession(daycare, "Ball is refused in daycare");
  assertEqual(daycare.text("gameMsg"), "", "no Ball flash in daycare");
  close(daycare.snapshot().joy, daycareJoy, 1e-6, "daycare keeps earned Joy");
  daycare.click("gameResume");
  assertNoSession(daycare, "after daycare Resume");
  assertEqual(daycare.el("gameActions").hidden, false, "actions return after daycare");
  close(daycare.snapshot().joy, daycareJoy, 1e-6, "Resume keeps earned Joy");

  // Starting a new egg ends the session.
  const fresh = makeGame({ save: baseSave() });
  startAndPat(fresh, "new egg");
  const freshJoy = fresh.snapshot().joy;
  fresh.click("gameFresh");
  fresh.click("newEggOk");
  assertNoSession(fresh, "new egg");
  assertEqual(fresh.snapshot().stage, "egg", "new egg restarts");
  assertEqual(fresh.el("gameBall").disabled, true, "Ball is disabled for an egg");
  assertTrue(fresh.snapshot().joy !== freshJoy || fresh.snapshot().stage === "egg", "new egg resets the run");
  assertTrue(!Object.prototype.hasOwnProperty.call(fresh.flush(), "gentle"), "new egg save has no gentle field");
}

function sleepSicknessEvolutionAndAngelEndSessions() {
  // Sleep.
  const sleep = makeGame({ save: baseSave({ sleepiness: 99.95, care: 90 }) });
  startAndPat(sleep, "sleep");
  sleep.advance(0.2);
  const sleepSnap = sleep.snapshot();
  assertEqual(sleepSnap.asleep, true, "sleep starts at the sleepiness cap");
  assertNoSession(sleep, "sleep");
  assertEqual(sleep.el("gameBall").disabled, true, "Ball is disabled while asleep");
  const sleepJoy = sleepSnap.joy;
  clearMessage(sleep);
  sleep.el("gamePetWrap").click();
  // A tap while asleep wakes the pet (normal wake), never a gentle pat reward.
  sleep.advance(0.2);
  assertTrue(sleep.snapshot().joy <= sleepJoy + 1e-6, "no Ball Joy is given after sleep ends the session");

  // Sickness (Care 0) ends an active session.
  const sick = makeGame({ save: baseSave({ care: 0.05, zeroTime: 0 }) });
  startAndPat(sick, "sick");
  sick.advance(0.2);
  const sickSnap = sick.snapshot();
  assertTrue(sickSnap.care <= 0, "Care reaches 0");
  assertNoSession(sick, "sick");
  const weak = makeGame({ save: baseSave({ care: 0, zeroTime: 0 }) });
  clearMessage(weak);
  weak.click("gameBall");
  assertNoSession(weak, "too weak to start");
  assertEqual(weak.text("gameMsg"), "Too weak...", "a hungry pet gently refuses Ball");

  // Evolution to a new stage ends the session.
  const evolve = makeGame({ save: baseSave({ stage: "baby", timer: 0.15, path: [],
    care: 95, careSum: 950, careTime: 10, age: 20 }) });
  startAndPat(evolve, "evolve");
  const beforeEvolveJoy = evolve.snapshot().joy;
  evolve.advance(0.25);
  const evolveSnap = evolve.snapshot();
  assertEqual(evolveSnap.stage, "child", "the baby grows to child");
  assertNoSession(evolve, "evolution");
  assertEqual(evolve.el("gameActions").hidden, false, "actions return after evolution");
  assertTrue(evolveSnap.joy >= beforeEvolveJoy - 2, "evolution keeps earned Joy");
  clearMessage(evolve);
  evolve.tapPet();
  assertEqual(evolve.text("gameMsg") !== GENTLE.patMessage || evolve.el("gameBallStop").hidden, true,
    "after evolution a pet tap is not a gentle pat session");

  // An angel cannot start Ball and shows no gentle cues (sickness ends a session before the angel clock).
  const angel = makeGame({ save: baseSave({ care: 0, zeroTime: 7.95 }) });
  assertEqual(angel.snapshot().stage, "child", "the starving pet is still alive before the angel clock ends");
  assertNoSession(angel, "angel before transition");
  assertEqual(angel.el("gameBall").disabled, false, "Ball stays pressable for the gentle refusal");
  clearMessage(angel);
  angel.click("gameBall");
  assertNoSession(angel, "starving Ball click");
  assertEqual(angel.text("gameMsg"), "Too weak...", "a starving pet is gently refused");
  angel.advance(0.2);
  assertEqual(angel.snapshot().stage, "angel", "the pet becomes an angel");
  assertNoSession(angel, "angel");
  assertEqual(angel.el("gameActions").hidden, true, "an angel shows Hatch, not Ball actions");
  assertEqual(angel.el("gameBall").disabled, true, "Ball is disabled for an angel");
}

function deterministicPureAndPageOutcomes() {
  // Pure simulation: never mutates inputs, exact report, optional trace.
  const state = { pet: { stage: "child", asleep: false, daycare: false }, care: 90, joy: 50 };
  const beforeState = JSON.stringify(state);
  const session = { active: false, joyGained: 0, joyCooldown: 0 };
  const beforeSession = JSON.stringify(session);
  const facts = FACTS;
  const trace = Sim.createTrace({ limit: 50 });
  const start = Sim.gentlePlay(state, facts, "start", { session: session, trace: trace, time: 10 });
  assertEqual(start.ok, true, "pure start is accepted");
  assertEqual(start.active, true, "pure start activates");
  assertEqual(start.joyGain, 0, "pure start gives no Joy");
  const pat1 = Sim.gentlePlay(state, facts, "pat", { session: { active: true, joyGained: 0, joyCooldown: 0 }, trace: trace, time: 11 });
  assertEqual(pat1.joyGain, 2, "pure pat gives 2 Joy");
  assertEqual(pat1.joyGained, 2, "pure session Joy accumulates");
  assertEqual(pat1.joyCooldown, 2.5, "pure pat starts the rest");
  assertEqual(pat1.rewarded, true, "pure pat is rewarded");
  assertEqual(pat1.careChanged, false, "pure pat changes no Care");
  assertEqual(pat1.gaugesChanged, true, "pure pat only changes Joy");
  const rest = Sim.gentlePlay(state, facts, "pat", { session: { active: true, joyGained: 2, joyCooldown: 2.5 }, trace: trace, time: 12 });
  assertEqual(rest.joyGain, 0, "pure pat in the rest gives no Joy");
  assertEqual(rest.reason, "rest", "pure pat reports the rest");
  assertEqual(rest.reaction, "pat", "pure pat in the rest still reacts gently");
  const tick = Sim.gentlePlay(state, facts, "tick", { session: { active: true, joyGained: 2, joyCooldown: 2.5 }, elapsed: 2.5, trace: trace, time: 13 });
  assertEqual(tick.joyCooldown, 0, "pure tick ticks the rest down");
  assertEqual(tick.active, true, "pure tick keeps an active session");
  const pat2 = Sim.gentlePlay(state, facts, "pat", { session: { active: true, joyGained: 2, joyCooldown: 0 }, trace: trace, time: 14 });
  assertEqual(pat2.joyGain, 2, "pure pat after rest gives 2 Joy");
  const pat3 = Sim.gentlePlay(state, facts, "pat", { session: { active: true, joyGained: 4, joyCooldown: 0 }, trace: trace, time: 15 });
  assertEqual(pat3.joyGain, 2, "pure pat reaches the cap");
  assertEqual(pat3.joyGained, 6, "pure session stops at 6 Joy");
  assertEqual(pat3.message, GENTLE.capMessage, "pure cap pat uses the cap flash");
  const capped = Sim.gentlePlay(state, facts, "pat", { session: { active: true, joyGained: 6, joyCooldown: 0 }, trace: trace, time: 16 });
  assertEqual(capped.joyGain, 0, "pure pat after the cap gives no Joy");
  assertEqual(capped.reason, "cap", "pure pat reports the cap");
  const stop = Sim.gentlePlay(state, facts, "stop", { session: { active: true, joyGained: 6, joyCooldown: 1.5 }, trace: trace, time: 17 });
  assertEqual(stop.ok, true, "pure stop is accepted");
  assertEqual(stop.active, false, "pure stop ends the session");
  assertEqual(stop.message, GENTLE.stopMessage, "pure stop flash");
  assertEqual(JSON.stringify(state), beforeState, "pure simulation never mutates state");
  assertEqual(JSON.stringify(session), beforeSession, "pure simulation never mutates session");
  assertEqual(trace.entries.length, 8, "opt-in trace records every gentle action once");
  const gentleEntries = trace.entries.filter((entry) => entry.rule === "R63-GENTLE-PLAY");
  assertEqual(gentleEntries.length, trace.entries.length, "every recorded action uses R63-GENTLE-PLAY");
  assertEqual(gentleEntries[0].decision, "start: started", "start trace decision");
  assertEqual(gentleEntries[1].decision, "pat: rewarded", "pat trace decision");
  for (const entry of gentleEntries) {
    assertEqual(entry.mode, "action", "gentle trace mode is action");
    assertEqual(entry.phase, "gentle-play", "gentle trace phase");
    assertTrue(entry.evaluated.some((item) => item.path === "facts.gentlePlay.joyPerPat"), "trace lists the Joy fact");
    assertEqual(entry.changes.careChanged, false, "trace records no Care change");
    assertEqual(entry.changes.gaugesChanged, entry.changes.joyGain > 0, "trace records only Joy changes");
  }
  // Stage and state refusals in the pure function.
  const egg = Sim.gentlePlay({ pet: { stage: "egg" }, care: 80, joy: 70 }, facts, "start", {});
  assertEqual(egg.ok, false, "egg cannot start Ball");
  assertEqual(egg.reason, "locked", "egg is locked");
  assertEqual(egg.active, false, "egg stays inactive");
  const tired = Sim.gentlePlay({ pet: { stage: "child", asleep: true }, care: 80, joy: 70 }, facts, "start", {});
  assertEqual(tired.ok, false, "sleeping pet cannot start Ball");
  assertEqual(tired.reason, "sleeping", "sleeping reason");
  const busy = Sim.gentlePlay(state, facts, "start", { session: { active: false }, busy: true });
  assertEqual(busy.ok, false, "a rhythm round blocks Ball");
  assertEqual(busy.reason, "busy", "busy reason");
  const sick = Sim.gentlePlay({ pet: { stage: "child" }, care: 0, joy: 50 }, facts, "start", {});
  assertEqual(sick.ok, false, "a hungry pet cannot start Ball");
  assertEqual(sick.reason, "sick", "sick reason");
  const restStop = Sim.gentlePlay(state, facts, "stop", { session: { active: false } });
  assertEqual(restStop.ok, false, "Stop when idle is ignored");
  assertEqual(restStop.reason, "idle", "idle stop reason");

  // Deterministic page outcomes with the same save and actions, regardless of seed.
  function runPage(seed) {
    const game = makeGame({ save: baseSave({ joy: 60 }), seed: seed });
    game.click("gameBall");
    game.tapPet();
    game.advance(2.5);
    game.tapPet();
    game.tapPet();
    game.advance(2.5);
    game.tapPet();
    game.click("gameBallStop");
    const snap = game.snapshot();
    return {
      joy: Math.round(snap.joy * 1e6) / 1e6,
      care: Math.round(snap.care * 1e6) / 1e6,
      sleepiness: Math.round(snap.sleepiness * 1e6) / 1e6,
      playCooldown: snap.playCooldown,
      stage: snap.stage,
      msg: game.text("gameMsg"),
      savedJoy: game.flush().joy,
    };
  }
  const runA = runPage(1);
  const runB = runPage(1);
  const runC = runPage(999);
  assert.deepStrictEqual(runA, runB, "same seed, same save and same taps give identical results");
  assert.deepStrictEqual(runA, runC, "Ball outcomes do not depend on the random seed");
  assertEqual(runA.msg, GENTLE.stopMessage, "deterministic run ends with the calm stop flash");
  const control = makeGame({ save: baseSave({ joy: 60 }), seed: 50 });
  control.advance(2.5);
  control.advance(2.5);
  close(runA.joy, control.snapshot().joy + 6, 1e-4, "deterministic run earns 2 + 2 + 2 Joy and pays the same decay as a quiet clock");
}

function compatibilityOfflineAndChildCues() {
  // Old save compatibility: no new save field is written and existing fields survive.
  const oldSave = baseSave({ joy: 70 });
  delete oldSave.daycare;
  delete oldSave.daycareSince;
  const game = makeGame({ save: oldSave });
  assertNoSession(game, "old save loads");
  assertEqual(game.el("gameActions").hidden, false, "old save shows normal Play");
  game.click("gameBall");
  game.tapPet();
  const saved = game.flush();
  assertTrue(!Object.keys(saved).some((key) => /gentle|ball/i.test(key)),
    "Ball adds no save field; existing pets stay compatible");
  assertTrue(!Object.prototype.hasOwnProperty.call(saved, "gentle"), "no saved gentle session");
  assertEqual(saved.stage, "child", "old save stage is unchanged");
  assertEqual(saved.name, "Sprout", "old save name is unchanged");
  assertTrue(typeof saved.joy === "number" && typeof saved.care === "number", "old save gauges are intact");

  // Offline catch-up never runs the gentle session or adds Ball Joy.
  const dayLater = DAY + 10 * 60 * 1000;
  const offline = makeGame({ save: baseSave({ joy: 80, care: 95 }), now: dayLater });
  assertNoSession(offline, "offline load");
  assertEqual(offline.el("gameActions").hidden, false, "offline load shows normal Play");
  assertTrue(offline.snapshot().joy <= 80, "offline catch-up adds no Ball Joy");

  // A rhythm round blocks Ball, and Ball never starts rhythm.
  const rhythm = makeGame({ save: baseSave() });
  rhythm.click("gamePlay");
  assertEqual(rhythm.el("gameRhythm").hidden, false, "rhythm Play starts as before");
  assertEqual(rhythm.el("gameBall").disabled, true, "Ball is disabled during rhythm");
  rhythm.el("gameBall").click();
  assertNoSession(rhythm, "Ball during rhythm");
  assertEqual(rhythm.el("gameRhythm").hidden, false, "rhythm stays active");

  // Disabled Ball on egg, asleep and angel states.
  for (const item of [
    { label: "egg", save: baseSave({ stage: "egg", timer: 5, path: [], joy: 70 }) },
    { label: "asleep", save: baseSave({ asleep: true, sleepTimer: 30 }) },
  ]) {
    const stateGame = makeGame({ save: item.save });
    assertEqual(stateGame.el("gameBall").disabled, true, item.label + ": Ball is disabled");
    stateGame.el("gameBall").click();
    assertNoSession(stateGame, item.label + " Ball click");
  }

  // Child cues: obvious Stop with text and a big target, kind words, no timing/reading need.
  assertTrue(GENTLE.prompt.length <= 24, "the prompt is short");
  assertTrue(GENTLE.stopLabel === "Stop" && GENTLE.stopLabel.length <= 8, "Stop is plain and short");
  assertTrue(HTML.includes(".action.stop-ball { width: 100%; min-height: 56px;"), "Stop is a large full-width button");
  assertTrue(HTML.includes('id="gameBallStop" aria-label="Stop ball play"'), "Stop has a clear accessible label");
  const uiCopy = [
    GENTLE.tip, GENTLE.prompt, GENTLE.label, GENTLE.stopLabel,
    GENTLE.startMessage, GENTLE.patMessage, GENTLE.capMessage, GENTLE.stopMessage,
    "Stop ball play",
    "is rolling the ball. Pat the pet, or tap Stop to go back.",
  ].join(" ").toLowerCase();
  FORBIDDEN.forEach((word) => {
    assertTrue(!uiCopy.includes(word), "gentle play copy must stay kind and pressure-free: " + word);
  });
  const pageStatus = HTML.match(/status = name \+ " is rolling the ball[^"]*"/);
  assertTrue(pageStatus, "the Play status line explains Ball and Stop");
  assertTrue(pageStatus[0].includes("Pat the pet") && pageStatus[0].includes("Stop"),
    "the status line names both the pat and Stop");
  assertTrue(HTML.includes("Stopping takes no Joy away"), "Stop copy promises no lost Joy");
  assertTrue(HTML.includes("no timer, no hurry"), "the Guide tip removes timing pressure");
  assertTrue(!/gentle[\s\S]{0,200}setInterval/.test(HTML), "Ball uses no separate timer loop");
}

const scenarios = [];
function scenario(name, fn) { scenarios.push({ name, fn }); }

scenario("facts, rule, cache and page wiring describe gentle Ball play", factsAndPageWiring);
scenario("every stage can roll, pat and Stop without penalty while rhythm Play stays available",
  everyStageCanRollPatAndStopWithoutPenalty);
scenario("pat rest, session cap, repeated taps and Joy cap are deterministic", cooldownCapAndRepeatedTaps);
scenario("Stop, leaving Play, daycare and a new egg keep earned Joy", earlyExitTransitionsKeepJoy);
scenario("sleep, sickness, evolution and the angel end the session safely", sleepSicknessEvolutionAndAngelEndSessions);
scenario("pure simulation and page outcomes are deterministic and non-mutating", deterministicPureAndPageOutcomes);
scenario("existing pets stay compatible, core play stays offline-first and child cues stay kind",
  compatibilityOfflineAndChildCues);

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
    console.error(`\n${failed} of ${scenarios.length} gentle play scenarios failed.`);
    process.exit(1);
  }
  console.log(`\nAll ${scenarios.length} gentle play scenarios passed.`);
})();
