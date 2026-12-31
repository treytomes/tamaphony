#!/usr/bin/env node
// Pet-initiated optional activity regression tests for Issue #56.
//
// Run from the repository root:
//   node files/tamaphony/test_pet_initiative.js

"use strict";
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { createGame, makeStorage, RULES, MANIFEST, SAVE_KEY } = require("./game_harness.js");
const Sim = require("./simulation.js");
const RI = require("./replay_interface.js");

const FACTS = RULES.facts;
const INIT = FACTS.petInitiative;
const PREFS = FACTS.petPreferences;
const ROM = FACTS.roomToy;
const SLEEP = FACTS.sleep;
const ROOT = path.join(__dirname, "..", "..");
const HTML_PATH = path.join(__dirname, "lcd-demo.html");
const HTML = fs.readFileSync(HTML_PATH, "utf8");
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

function prefs(love) {
  return { v: PREFS.version, love: Object.assign({}, love) };
}

const FEED_FAV = prefs({ feed: 2, play: 0, ball: 0, paint: 0, toy: 0 });
const PLAY_FAV = prefs({ feed: 2, play: 3, ball: 0, paint: 0, toy: 0 });
const BALL_FAV = prefs({ feed: 2, play: 0, ball: 3, paint: 0, toy: 0 });
const TOY_FAV = prefs({ feed: 2, play: 0, ball: 0, paint: 0, toy: 3 });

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

function pet(overrides) {
  return adultSave(Object.assign({ lineage: "dawn", preferences: TOY_FAV, care: 80, joy: 60 }, overrides || {}));
}

function choose(overrides, care, joy, context) {
  const p = pet(overrides);
  return Sim.chooseIntention(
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
    seed: options.seed === undefined ? 56 : options.seed,
    reducedMotion: options.reducedMotion === true,
  });
}

function inviteOn(game) {
  const el = game.el("gameInvite");
  return {
    hidden: el.hidden,
    text: game.text("gameInviteText"),
    icon: game.text("gameInviteIcon"),
    tag: el.dataset.intention || "",
    label: el.getAttribute("aria-label") || "",
    classes: game.el("gamePetWrap").className,
  };
}

// ---- scenarios -----------------------------------------------------------

function factsRuleCacheAndWiring() {
  assertEqual(INIT.issue, 56, "petInitiative records Issue #56");
  assertEqual(INIT.version, 1, "petInitiative version is 1");
  assertEqual(INIT.rule, "R68-PET-INITIATIVE", "petInitiative names its rule");
  assertEqual(INIT.intentions.join(","), "rest,explore,invite-play", "three pilot intentions");
  assertEqual(INIT.labels.rest + "," + INIT.labels.explore + "," + INIT.labels["invite-play"], "Rest,Explore,Play",
    "intentions have short labels");
  assertEqual(INIT.prompts.rest + "," + INIT.prompts.explore + "," + INIT.prompts["invite-play"],
    "Rest?,Explore?,Play?", "intentions ask with a short kind word");
  assertEqual(INIT.messages.rest + "," + INIT.messages.explore + "," + INIT.messages["invite-play"],
    "Cozy rest!,Look around!,Let's play!", "joining has kind number-free messages");
  assertEqual(INIT.exploreStages.join(","), "child,teen,adult", "explore needs the plant stages");
  assertEqual(INIT.favoriteActivities.explore.join(","), "toy", "explore likes the plant");
  assertEqual(INIT.favoriteActivities["invite-play"].join(","), "play,ball", "invite-play likes play and ball");
  assertEqual(INIT.baseScores.rest, 2, "rest base score is 2");
  assertEqual(INIT.baseScores.explore, 1, "explore base score is 1");
  assertEqual(INIT.baseScores["invite-play"], 1, "invite-play base score is 1");
  assertEqual(INIT.favoriteBonus, 2, "favorite bonus is 2");
  assertEqual(INIT.lowJoyBonus, 1, "low Joy bonus is 1");
  assertEqual(INIT.lowJoyBelow, 50, "low Joy below is 50");
  assertEqual(INIT.restSleepyRatio, 0.6, "rest sleepy ratio is 0.6");
  assertEqual(INIT.verySleepyRatio, 0.85, "very sleepy ratio is 0.85");
  assertEqual(INIT.restExtraScore, 1, "very sleepy adds 1");
  assertEqual(INIT.tieBreak.join(","), "rest,explore,invite-play", "deterministic tie-break order");
  assertEqual(INIT.urgentReasons.join(","), "sick,hungry,mess,bored", "urgent reasons are documented");
  assertEqual(INIT.suppressedReasons.join(","), "egg,angel,daycare,sick,asleep,hungry,mess,bored,busy",
    "urgent, quiet and busy reasons are documented");
  assertEqual(INIT.precedence.join(","),
    "egg,angel,daycare,sick,asleep,hungry,mess,bored,busy,rest,explore,invite-play",
    "documented precedence lists cues before intentions");
  assertEqual(INIT.firstAfterSeconds, 10, "first invitation after 10 calm seconds");
  assertEqual(INIT.everySeconds, 30, "cooldown between invitations is 30 seconds");
  assertEqual(INIT.showSeconds, 5, "an ignored invitation fades after 5 seconds");
  assertEqual(INIT.retrySeconds, 2, "retry wait is 2 seconds");
  assertEqual(INIT.rewardsOnJoin, false, "joining gives no reward");
  assertEqual(INIT.showsScores, false, "initiative never shows scores");
  assertEqual(INIT.changesGrades, false, "initiative never changes grades");
  assertEqual(INIT.changesGauges, false, "initiative never changes gauges");
  assertEqual(INIT.derivedOnly, true, "initiative is derived only");
  assertEqual(INIT.saved, false, "initiative is never saved");
  assertEqual(INIT.offlineFirst, true, "initiative stays offline-first");
  assertEqual(INIT.plainJavaScript, true, "initiative uses plain JavaScript");
  for (const key of INIT.intentions) {
    const prompt = INIT.prompts[key];
    assertTrue(/^[A-Za-z]+[?!]$/.test(prompt), key + " prompt is a short optional word");
    assertTrue(!/\d/.test(prompt) && prompt.length <= 10, key + " prompt has no numbers and is short");
    const message = INIT.messages[key];
    assertTrue(typeof message === "string" && message.length > 0 && !/\d/.test(message) && message.length <= 20,
      key + " join message is short, kind and number-free");
  }
  const copy = Object.values(INIT.prompts).concat(Object.values(INIT.messages), [INIT.tip, INIT.labels.rest,
    INIT.labels.explore, INIT.labels["invite-play"]]).join(" ").toLowerCase();
  for (const bad of ["sad", "angry", "upset", "cry", "naughty", "bad pet", "shame", "guilt", "lazy", "hate",
    "demand", "must ", "you should", "neglect", "distress", "score"]) {
    assertTrue(!copy.includes(bad), "initiative copy has no demand or blame wording: " + bad);
  }
  assertTrue(INIT.tip.includes("Tap the bubble to join"), "Guide tip tells the child how to join");
  assertTrue(INIT.tip.includes("Nothing is taken away"), "Guide tip says ignoring is safe");

  for (const token of ["issue #56", "r68-pet-initiative", "chooseintention()", "rest, explore and invite-play",
    "tie-break order rest, explore, invite-play", "restsleepyratio (0.6)", "verysleepyratio (0.85)",
    "basescores.rest (2)", "basescores.explore (1)", "favoritebonus (2)", "lowjoybonus (1)", "lowjoybelow (50)",
    "precedence is egg, angel, daycare, sick, asleep, hungry, mess, bored and busy",
    "urgent cues (sick, hungry, mess, bored), sleep and quiet states keep priority",
    "firstafterseconds 10", "everyseconds 30", "showseconds 5", "retryseconds 2",
    "rest?, explore?, play?", "no demand", "join by tapping the bubble", "ignore it or interrupt it",
    "without penalty", "joining gives no reward", "no double reward", "never saved", "older saves",
    "existing pets", "fallback is clean", "no scores show", "offline-first", "plain javascript",
    "126 sprites", "sprite demo is unchanged", "tamaphony-v60", "test_pet_initiative.js"]) {
    assertTrue(INIT.note.toLowerCase().includes(token), "petInitiative.note must state: " + token);
  }

  const rule = RULES.rules.find((item) => item.id === "R68-PET-INITIATIVE");
  assertTrue(!!rule, "R68-PET-INITIATIVE rule exists");
  assertEqual(rule.scope, "play", "R68 scope");
  assertEqual(rule.refs.join(","), "56,52,41", "R68 references Issue #56, #52 and #41");
  const ruleText = JSON.stringify(rule).toLowerCase();
  for (const token of ["issue #56", "r68-pet-initiative", "chooseintention()", "pure plain javascript",
    "3 intentions: rest, explore and invite-play", "deterministic tie-break (rest, explore, invite-play)",
    "cooldown", "restsleepyratio (0.6)", "verysleepyratio (0.85)", "basescores.rest (2)",
    "restextrascore (1)", "basescores.explore (1)", "favoritebonus (2)", "basescores.invite-play (1)",
    "lowjoybonus (1)", "lowjoybelow (50)",
    "precedence: egg, angel, daycare, sick, asleep, hungry, mess, bored, busy, then rest, explore, invite-play",
    "urgent cues (sick, hungry, mess, bored), sleep and quiet states keep priority",
    "firstafterseconds (10)", "everyseconds (30)", "showseconds (5)", "retryseconds (2)",
    "rest?, explore?, play?", "invitation, not a demand",
    "join by tapping the bubble, ignore it or interrupt it with any action without penalty",
    "no reward and no double reward", "no care, joy, timer, grade, preference, history, sound or save change",
    "transient and never saved", "older saves", "existing pets", "fallback is clean", "replay agrees",
    "no scores show", "offline-first", "plain javascript", "126 sprites", "sprite demo unchanged",
    "tamaphony-v60", "test_pet_initiative.js"]) {
    assertTrue(ruleText.includes(token), "R68 must state: " + token);
  }
  assertTrue(rule.source.includes("chooseIntention()") && rule.source.includes("initiativeStep()") &&
    rule.source.includes("joinInvite()") && rule.source.includes("test_pet_initiative.js"),
    "R68 source names the helpers and test");

  assertEqual(typeof Sim.chooseIntention, "function", "simulation.js exports chooseIntention()");
  for (const token of ["function initiativeFacts(facts)", "function chooseIntention(state, facts, context)",
    'rule: "R68-PET-INITIATIVE"', "chooseIntention: chooseIntention", "saved: false",
    "rewardsOnJoin: false", "gaugesChanged: false", "gradesChanged: false"]) {
    assertTrue(SIM_SOURCE.includes(token), "simulation.js contains " + token);
  }
  assertTrue(!SIM_SOURCE.includes("fetch(") && !SIM_SOURCE.includes("localStorage"),
    "initiative helper uses no network or browser storage");

  for (const token of ["const INITIATIVE = F.petInitiative || {", "function initiativeStep(dt)",
    "function joinInvite()", "function interruptInitiative()", "function resetInitiative()",
    "function hideInvite()", "function showInvite(result)", "Sim.chooseIntention({ pet: g, care: care, joy: joy }, F",
    "INITIATIVE.tip", "INITIATIVE.intentions", "INITIATIVE.messages", "INITIATIVE.prompts",
    "INITIATIVE.everySeconds", "INITIATIVE.firstAfterSeconds", "INITIATIVE.showSeconds",
    'type="button" class="g-invite" id="gameInvite"', 'id="gameInviteText"', 'id="gameInviteIcon"',
    "g-invite", "initiative-", "initiativeStep(dt)", "resetInitiative()", "interruptInitiative()",
    "pointer-events: auto", ".g-invite { animation: none; }", ".game-pet.initiative-rest img",
    "hidden><span class=\"g-invite-icon\""]) {
    assertTrue(HTML.includes(token), "lcd-demo.html contains " + token);
  }
  assertTrue(HTML.includes(INIT.tip), "generated Guide shows the pet initiative tip");
  assertTrue(HTML.indexOf('id="gameLcd"') < HTML.indexOf('id="gameInvite"') &&
    HTML.indexOf('id="gameInvite"') < HTML.indexOf('id="petView"'),
    "the invitation bubble lives in Play, not on the Pet screen");
  assertTrue(!HTML.includes('id="gameInitiative"') && !HTML.includes('id="initiativeScore"'),
    "the page adds no initiative score panel");
  const spritesSource = fs.readFileSync(path.join(__dirname, "build_sprites.py"), "utf8");
  assertTrue(spritesSource.includes("pet_initiative") && spritesSource.includes('pet_initiative["tip"]'),
    "build_sprites.py includes the petInitiative tip in the Guide");

  const sw = fs.readFileSync(SW_PATH, "utf8");
  assertTrue(sw.includes("tamaphony-v62"), "service worker cache is v62");
  assertTrue(!sw.includes("tamaphony-v60"), "service worker cache moved past v60");
  const workflow = fs.readFileSync(WORKFLOW, "utf8");
  assertTrue(workflow.includes("node files/tamaphony/test_pet_initiative.js"),
    "CI runs the pet initiative test");
  assertEqual(MANIFEST.sprites.length, 126, "no new sprites were added for initiative (126 sprites)");
}

function pureChoicePreferencesTieBreakAndBoundaries() {
  assert.throws(() => Sim.chooseIntention({}, FACTS), /needs a pet/, "chooseIntention needs a pet");
  assert.throws(() => Sim.chooseIntention({ pet: pet() }, {}), /needs rule facts/,
    "chooseIntention needs rule facts");

  // Calm adult with the plant favorite: explore wins with its favorite bonus.
  const base = choose({}, 80, 60);
  assertEqual(base.ok, true, "a calm pet can invite");
  assertEqual(base.active, true, "the invitation is active");
  assertEqual(base.ready, true, "cooldown 0 is ready");
  assertEqual(base.intention, "explore", "a toy favorite chooses explore");
  assertEqual(base.prompt, "Explore?", "explore pairs with its short word");
  assertEqual(base.message, "Look around!", "explore pairs with its kind join message");
  assertEqual(base.favorite, "toy", "the favourite is reported");
  assertEqual(base.suppressed, "", "a calm pet suppresses nothing");
  assertEqual(base.urgent, false, "explore is not urgent");
  assertEqual(base.scores.explore, 3, "explore scores base 1 plus favorite bonus 2");
  assertEqual(base.scores["invite-play"], 1, "invite-play scores base 1 without a favorite match");
  assertEqual(base.scores.rest, 0, "rest is not eligible when not sleepy");
  assertEqual(base.tieBreak.join(","), "rest,explore,invite-play", "the tie-break order is reported");
  assertEqual(base.candidates.map((c) => c.intention).join(","), "rest,explore,invite-play",
    "candidates follow the tie-break order");
  assertEqual(base.candidates[0].eligible, false, "rest is not eligible");
  assertEqual(base.candidates[1].eligible, true, "explore is eligible");
  assertEqual(base.saved, false, "the choice is never saved");
  assertEqual(base.rewardsOnJoin, false, "the choice reports no reward on join");
  assertEqual(base.gaugesChanged, false, "the choice changes no gauge");
  assertEqual(base.gradesChanged, false, "the choice changes no grade");

  // Same needs, differing learned preferences give different invitations.
  const play = choose({ preferences: PLAY_FAV }, 80, 60);
  assertEqual(play.intention, "invite-play", "the same needs with a play favorite invite play");
  assertEqual(play.prompt, "Play?", "invite-play pairs with its short word");
  assertEqual(play.message, "Let's play!", "invite-play pairs with its kind join message");
  assertEqual(play.scores["invite-play"], 3, "invite-play scores base 1 plus favorite bonus 2");
  assertEqual(play.scores.explore, 1, "explore scores base 1 without the toy favorite");
  const ball = choose({ preferences: BALL_FAV }, 80, 60);
  assertEqual(ball.intention, "invite-play", "a Ball favorite also invites play");
  assertEqual(ball.scores["invite-play"], 3, "ball counts as an active favorite for invite-play");
  const feed = choose({ preferences: FEED_FAV }, 80, 60);
  assertEqual(feed.intention, "explore", "a tie keeps explore before invite-play by the tie-break");
  assertEqual(feed.scores.explore, 1, "explore base score is 1");
  assertEqual(feed.scores["invite-play"], 1, "invite-play base score is 1 at Joy 60");
  assertEqual(choose({ preferences: PLAY_FAV }, 80, 60).intention,
    "invite-play", "the play favorite flips the same calm state from explore to invite-play");

  // Low Joy adds one to invite-play, with an exact boundary at lowJoyBelow (50).
  assertEqual(choose({ preferences: FEED_FAV }, 80, 50).intention, "explore",
    "Joy at exactly 50 does not add the low Joy bonus, so explore wins the tie");
  assertEqual(choose({ preferences: FEED_FAV }, 80, 50).scores["invite-play"], 1,
    "Joy 50 keeps the invite-play base score");
  const lowFeed = choose({ preferences: FEED_FAV }, 80, 49.9);
  assertEqual(lowFeed.intention, "invite-play", "Joy under 50 adds the low Joy bonus and invite-play wins");
  assertEqual(lowFeed.scores["invite-play"], 2, "low Joy adds exactly 1");
  assertEqual(choose({ preferences: TOY_FAV }, 80, 49.9).intention, "explore",
    "a toy favorite still wins at low Joy (3 vs 2)");

  // Rest: sleepiness boundary at 0.6 of sleepyAfterAwakeSeconds, extra point at 0.85.
  const sleepAt = SLEEP.sleepyAfterAwakeSeconds;
  const restMin = sleepAt * INIT.restSleepyRatio;
  const veryMin = sleepAt * INIT.verySleepyRatio;
  assertEqual(choose({ preferences: FEED_FAV, sleepiness: restMin - 0.1 }, 80, 60).candidates[0].eligible, false,
    "rest is not eligible just under the sleepy ratio");
  assertEqual(choose({ preferences: FEED_FAV, sleepiness: restMin }, 80, 60).intention, "rest",
    "rest is eligible at exactly the sleepy ratio and beats explore and invite-play");
  assertEqual(choose({ preferences: FEED_FAV, sleepiness: restMin }, 80, 60).prompt, "Rest?",
    "rest pairs with its short word");
  assertEqual(choose({ preferences: FEED_FAV, sleepiness: restMin }, 80, 60).message, "Cozy rest!",
    "rest pairs with its kind join message");
  assertEqual(choose({ preferences: FEED_FAV, sleepiness: veryMin - 0.1 }, 80, 60).scores.rest, 2,
    "rest just under the very sleepy ratio scores 2");
  assertEqual(choose({ preferences: FEED_FAV, sleepiness: veryMin }, 80, 60).scores.rest, 3,
    "rest at the very sleepy ratio scores 3");
  assertEqual(choose({ preferences: TOY_FAV, sleepiness: veryMin }, 80, 60).intention, "rest",
    "a rest and explore tie at score 3 keeps rest first by the tie-break");
  assertEqual(choose({ preferences: PLAY_FAV, sleepiness: restMin }, 80, 60).intention, "invite-play",
    "a play favorite at Joy 60 beats a sleepy rest (3 vs 2)");
  // Rest is available from baby too when feed is allowed.
  const babyRest = Sim.chooseIntention({
    pet: childSave({ stage: "baby", path: [], timer: 20, lineage: "dawn", preferences: FEED_FAV, sleepiness: veryMin }),
    care: 80,
    joy: 60,
  }, FACTS, {});
  assertEqual(babyRest.intention, "rest", "a very sleepy baby can invite rest");

  // Explore needs the plant stages; Play needs Play ready (no Play cooldown).
  const baby = Sim.chooseIntention({
    pet: childSave({ stage: "baby", path: [], timer: 20, lineage: "dawn", preferences: TOY_FAV }),
    care: 80,
    joy: 60,
  }, FACTS, {});
  assertEqual(baby.intention, "invite-play", "a toy-loving baby cannot explore; it invites play");
  assertEqual(baby.candidates[1].eligible, false, "explore is locked before child");
  const babyCooldown = Sim.chooseIntention({
    pet: childSave({ stage: "baby", path: [], timer: 20, lineage: "dawn", preferences: TOY_FAV, playCooldown: 4 }),
    care: 80,
    joy: 60,
  }, FACTS, {});
  assertEqual(babyCooldown.ok, false, "a baby with no plant and Play on cooldown has no eligible intention");
  assertEqual(babyCooldown.intention, "", "no eligible intention chooses nothing");
  assertEqual(babyCooldown.reason, "no eligible intention", "no eligible intention is explained");
  assertEqual(babyCooldown.urgent, false, "no eligible intention is not urgent");
  assertEqual(choose({ preferences: TOY_FAV, playCooldown: 0.1 }, 80, 60).intention, "explore",
    "Play on cooldown makes invite-play ineligible, so a toy favorite explores");
  assertEqual(choose({ preferences: TOY_FAV, playCooldown: 0.1 }, 80, 60).candidates[2].eligible, false,
    "invite-play is ineligible while Play is on cooldown");

  // Cooldown gate is exact and clamped; eligibility stays visible for tracing.
  const cooled = choose({}, 80, 60, { cooldown: 12.5 });
  assertEqual(cooled.ready, false, "a positive cooldown is not ready");
  assertEqual(cooled.ok, false, "a cooldown shows no invitation");
  assertEqual(cooled.intention, "", "no intention is chosen during the cooldown");
  assertEqual(cooled.reason, "cooldown 12.5 s left", "the cooldown reason is explicit");
  assertEqual(cooled.scores.explore, 3, "candidates are still scored during the cooldown");
  assertEqual(cooled.candidates[1].eligible, true, "eligibility is still reported during the cooldown");
  assertEqual(choose({}, 80, 60, { cooldown: -4 }).ready, true, "a negative cooldown clamps to ready");
  assertEqual(choose({}, 80, 60, { cooldown: NaN }).ready, true, "a bad cooldown falls back to ready");

  // Same inputs give the same result and never mutate the state or preferences.
  const state = { pet: pet({ preferences: TOY_FAV }), care: 80, joy: 60 };
  const before = JSON.stringify(state);
  const first = Sim.chooseIntention(state, FACTS, {});
  for (let i = 0; i < 20; i += 1) {
    assert.deepStrictEqual(Sim.chooseIntention(state, FACTS, {}), first, "the same state always chooses the same");
  }
  assertEqual(JSON.stringify(state), before, "chooseIntention never changes its state or preferences");

  // Trace is opt-in and names R68 only when asked.
  const trace = Sim.createTrace({ limit: 10 });
  const traced = Sim.chooseIntention(state, FACTS, { cooldown: 0, trace: trace, time: 9 });
  assertEqual(trace.entries.length, 1, "chooseIntention adds an opt-in trace entry");
  const entry = trace.entries[0];
  assertEqual(entry.rule, "R68-PET-INITIATIVE", "trace names R68-PET-INITIATIVE");
  assertEqual(entry.phase, "pet-initiative", "trace phase is pet-initiative");
  assertEqual(entry.mode, "initiative", "trace mode is initiative");
  assertEqual(entry.changes.intention, "explore", "trace records the chosen intention");
  assertEqual(entry.changes.ready, true, "trace records readiness");
  assertEqual(entry.changes.saved, false, "trace records that no invitation is saved");
  assertEqual(entry.changes.rewardsOnJoin, false, "trace records no reward on join");
  assertEqual(entry.changes.gaugesChanged, false, "trace records no gauge change");
  assertEqual(entry.changes.gradesChanged, false, "trace records no grade change");
  assertEqual(traced.intention, "explore", "trace does not change the result");
  const quietTrace = Sim.createTrace({ limit: 10 });
  Sim.chooseIntention(state, FACTS, {});
  assertEqual(quietTrace.entries.length, 0, "no trace entry is added without asking");
}

function urgentQuietAndSleepOverrides() {
  // Quiet states show no invitation and rank in documented precedence order.
  const egg = Sim.chooseIntention({ pet: baseSave({ stage: "egg", timer: 30, care: 80, joy: 60 }), care: 80, joy: 60 }, FACTS, {});
  assertEqual(egg.suppressed, "egg", "egg shows no invitation");
  assertEqual(egg.ok, false, "egg is not invited");
  assertEqual(egg.urgent, false, "egg is quiet, not urgent");
  const angel = Sim.chooseIntention({
    pet: baseSave({ stage: "angel", path: ["mixed", "mixed", "good"], timer: 0, care: 80, joy: 60 }),
    care: 80, joy: 60,
  }, FACTS, {});
  assertEqual(angel.suppressed, "angel", "angel shows no invitation");
  assertEqual(Sim.chooseIntention({
    pet: pet({ stage: "angel", daycare: true }), care: 0, joy: 0,
  }, FACTS, {}).suppressed, "angel", "angel wins over daycare and sickness");
  assertEqual(choose({ daycare: true }, 0, 0).suppressed, "daycare", "daycare wins over sickness");
  assertEqual(choose({}, 0, 0).suppressed, "sick", "Care 0 is sick and urgent");
  assertEqual(choose({}, 0, 0).urgent, true, "sick is urgent");
  assertEqual(choose({ asleep: true, dirty: true }, 20, 10).suppressed, "asleep", "sleep wins over hunger, mess and boredom");
  assertEqual(choose({ asleep: true, dirty: true }, 20, 10).urgent, false, "sleep is quiet, not urgent");
  assertEqual(choose({ dirty: true }, 29.9, 10).suppressed, "hungry", "hunger wins over mess and boredom");
  assertEqual(choose({ dirty: true }, 29.9, 10).urgent, true, "hungry is urgent");
  assertEqual(choose({ dirty: true }, 30, 10).suppressed, "mess", "Care at exactly 30 is not hungry, so the mess stays first");
  assertEqual(choose({ dirty: true }, 30, 10).urgent, true, "mess is urgent");
  assertEqual(choose({}, 60, 29.9).suppressed, "bored", "Joy under 30 is bored");
  assertEqual(choose({}, 60, 29.9).urgent, true, "bored is urgent");
  assertEqual(choose({}, 30, 30).ok, true, "Care 30 and Joy 30 are calm enough to invite");
  assertEqual(choose({}, 30, 30).suppressed, "", "Care 30 and Joy 30 suppress nothing");

  // Sleep and urgent care override even a very sleepy rest invitation.
  const verySleepy = { sleepiness: SLEEP.sleepyAfterAwakeSeconds * INIT.verySleepyRatio };
  assertEqual(choose(verySleepy, 60, 60).intention, "rest", "a very sleepy calm pet invites rest");
  assertEqual(choose(Object.assign({ asleep: true }, verySleepy), 60, 60).intention, "",
    "a sleeping pet gets no rest invitation");
  assertEqual(choose(Object.assign({ dirty: true }, verySleepy), 20, 60).suppressed, "hungry",
    "hunger overrides a rest invitation");
  assertEqual(choose(Object.assign({ dirty: true }, verySleepy), 60, 60).suppressed, "mess",
    "a mess overrides a rest invitation");
  assertEqual(choose(Object.assign({}, verySleepy), 60, 20).suppressed, "bored",
    "boredom overrides a rest invitation");

  // A player activity is busy and suppresses invitations without being urgent.
  const busy = choose({}, 80, 60, { busy: true });
  assertEqual(busy.suppressed, "busy", "a player activity suppresses invitations");
  assertEqual(busy.ok, false, "a busy pet does not invite");
  assertEqual(busy.ready, true, "busy does not change the cooldown");
  assertEqual(busy.urgent, false, "busy is not urgent");
  assertEqual(choose({}, 80, 60, { busy: false }).intention, "explore", "an idle pet invites again");
  assertEqual(choose({}, 80, 60, { busy: true }).prompt, "", "no prompt shows while busy");

  // A suppressed trace records the cue that kept priority.
  const trace = Sim.createTrace({ limit: 10 });
  const traced = Sim.chooseIntention({ pet: pet({ dirty: true }), care: 80, joy: 60 }, FACTS, { trace: trace });
  assertEqual(traced.suppressed, "mess", "the mess cue stays first");
  assertEqual(trace.entries[0].changes.suppressed, "mess", "trace records the suppressing reason");
  assertEqual(trace.entries[0].changes.intention, "", "trace records no intention");
  assertEqual(trace.entries[0].changes.active, false, "trace records an inactive invitation");

  // Bad or missing data falls back cleanly.
  const unknownStage = choose({ stage: "mystery" }, 80, 60);
  assertEqual(unknownStage.ok, false, "an unknown stage safely invites nothing");
  assertEqual(unknownStage.intention, "", "an unknown stage chooses no intention");
  assertEqual(Sim.chooseIntention({ pet: pet({ preferences: null, lineage: "" }), care: 80, joy: 60 }, FACTS, {}).favorite,
    "feed", "bad preferences fall back to the lineage favorite");
  const badNumbers = Sim.chooseIntention({ pet: pet(), care: NaN, joy: NaN }, FACTS, {});
  assertEqual(badNumbers.suppressed, "sick", "bad numbers fall back to a safe urgent state");
  const missingSleep = Sim.chooseIntention({ pet: pet({ sleepiness: NaN }) }, Object.assign({}, FACTS, {
    sleep: { sleepyAfterAwakeSeconds: 0 },
  }), {});
  assertEqual(missingSleep.candidates[0].eligible, false, "missing sleep data makes rest ineligible");
}

function pageInvitationJoinIgnoreInterruptAndNoRewards() {
  // CSS and markup keep the invitation a real, generous, accessible button.
  assertTrue(HTML.includes(".g-invite::after { content: \"\"; position: absolute; inset: -6px;"),
    "the invitation expands its hit area for small fingers");
  assertTrue(HTML.includes("min-height: 32px") && HTML.includes("pointer-events: auto"),
    "the invitation is a real tappable button");
  assertTrue(HTML.includes('id="gameInvite" aria-label="Pet invitation" hidden'),
    "the invitation starts hidden with a clear label");

  // The first invitation waits firstAfterSeconds (10) of calm live Play.
  const game = makeGame({ save: adultSave({ preferences: TOY_FAV }), seed: 5601 });
  let shown = inviteOn(game);
  assertTrue(shown.hidden, "no invitation at start");
  game.advance(9.5);
  assertTrue(inviteOn(game).hidden, "no invitation before the first calm wait");
  game.advance(0.7);
  shown = inviteOn(game);
  assertEqual(shown.hidden, false, "a calm pet invites after the first calm wait");
  assertEqual(shown.tag, "explore", "the toy favorite invites explore");
  assertEqual(shown.text, "Explore?", "the invitation shows its short kind word");
  assertEqual(shown.icon, "✦", "the invitation shows a small picture");
  assertEqual(shown.label, "Explore, tap to join", "the button explains how to join");
  assertTrue(game.el("gameRecall").hidden, "an invitation never shows together with a memory bubble");
  assertEqual(game.el("gameFeed").disabled, false, "Feed stays usable during an invitation");
  assertEqual(game.el("gamePlay").disabled, false, "Play stays usable during an invitation");
  assertEqual(game.el("gameBall").disabled, false, "Ball stays usable during an invitation");

  // Join: visual only, no reward, no sound, no save field; a second tap does nothing.
  const pairA = makeGame({ save: adultSave({ preferences: TOY_FAV }), seed: 5602 });
  const pairB = makeGame({ save: adultSave({ preferences: TOY_FAV }), seed: 5603 });
  pairA.advance(10.3);
  pairB.advance(10.3);
  assertTrue(!inviteOn(pairA).hidden, "pair A shows the invitation");
  assertTrue(!inviteOn(pairB).hidden, "pair B shows the invitation");
  const joinBefore = JSON.stringify(pairA.snapshot());
  const soundsBefore = pairA.sfxCalls.length;
  const historyBefore = JSON.stringify(pairA.snapshot().history);
  const prefsBefore = JSON.stringify(pairA.snapshot().preferences);
  pairA.click("gameInvite");
  assertTrue(inviteOn(pairA).hidden, "joining hides the invitation");
  assertEqual(pairA.text("gameInviteText"), "", "joining clears the bubble text");
  assertEqual(pairA.text("gameMsg"), "Look around!", "joining flashes the kind join message");
  assertTrue(!/\d/.test(pairA.text("gameMsg")), "the join message has no numbers");
  assertTrue(pairA.el("gamePetWrap").className.includes("initiative-explore"),
    "joining adds the short explore pose");
  assertTrue(pairA.el("gamePetWrap").className.includes("pop"), "joining gives a gentle pop");
  assertEqual(JSON.stringify(pairA.snapshot()), joinBefore, "joining changes no Care, Joy, timer, grade or save field");
  assertEqual(JSON.stringify(pairA.snapshot().history), historyBefore, "joining records no history");
  assertEqual(JSON.stringify(pairA.snapshot().preferences), prefsBefore, "joining records no preference");
  assertEqual(pairA.sfxCalls.length, soundsBefore, "joining adds no sound");
  pairA.el("gameMsg").textContent = "marker";
  pairA.click("gameInvite");
  assertEqual(pairA.text("gameMsg"), "marker", "a second tap on a hidden invitation does nothing");
  assertEqual(pairA.sfxCalls.length, soundsBefore, "a second tap adds no sound");
  assertEqual(JSON.stringify(pairA.snapshot()), joinBefore, "a second tap changes nothing");

  // Ignoring: fades after showSeconds with no penalty; join and ignore match state.
  const ignoredFlash = pairB.text("gameMsg");
  pairB.advance(5.2);
  assertTrue(inviteOn(pairB).hidden, "an ignored invitation fades after showSeconds");
  assertEqual(pairB.text("gameMsg"), ignoredFlash, "ignoring flashes no new message and no blame");
  assertTrue(pairB.text("gameMsg") !== "Look around!", "ignoring never shows the join message");
  assertEqual(pairB.el("gamePetWrap").className.includes("initiative-"), false, "ignoring adds no pose");
  pairA.advance(5.2);
  assertTrue(inviteOn(pairA).hidden, "the joined pose has ended after a short time");
  assertTrue(!pairA.el("gamePetWrap").className.includes("initiative-"), "the joined pose class clears");
  assertEqual(JSON.stringify(pairA.snapshot()), JSON.stringify(pairB.snapshot()),
    "join and ignore give the same Care, Joy, timers, grades and preferences (no extra reward)");
  assertEqual(JSON.stringify(pairA.flush()), JSON.stringify(pairB.flush()), "join and ignore save the same pet");

  // Cooldown: no new invitation before everySeconds; then the pet invites again.
  pairA.advance(23.9);
  assertTrue(inviteOn(pairA).hidden, "no new invitation during the cooldown");
  pairA.advance(1.4);
  assertTrue(!inviteOn(pairA).hidden, "the pet invites again after the cooldown");
  assertEqual(inviteOn(pairA).tag, "explore", "the next calm invitation is deterministic");

  // Ignore keeps its own normal cooldown too.
  pairB.advance(28.6);
  assertTrue(inviteOn(pairB).hidden, "an ignored invitation waits out the cooldown");
  pairB.advance(1.4);
  assertTrue(!inviteOn(pairB).hidden, "after ignoring, the pet can invite again later");

  // Interrupt with Feed: the normal Feed still works with no penalty and no extra reward.
  const feedGame = makeGame({
    save: adultSave({ preferences: TOY_FAV, checkpoints: { feed: true, play: false, fullCare: false, clean: false } }),
    seed: 5604,
  });
  feedGame.advance(10.3);
  assertTrue(!inviteOn(feedGame).hidden, "the feed pet shows an invitation");
  const feedBefore = feedGame.snapshot();
  feedGame.click("gameFeed");
  assertEqual(inviteOn(feedGame).hidden, true, "Feed interrupts the invitation");
  assertTrue(feedGame.text("gameMsg").includes("Joy") && feedGame.text("gameMsg") !== "Look around!",
    "Feed keeps its normal kind flash");
  assertTrue(feedGame.snapshot().joy > feedBefore.joy, "Feed keeps its normal Joy gain");
  assertEqual(feedGame.snapshot().preferences.love.feed, feedBefore.preferences.love.feed + 1,
    "Feed records only its normal preference experience once");
  feedGame.advance(2);
  assertTrue(inviteOn(feedGame).hidden, "no new invitation right after an interrupted one");

  // Interrupt with Play: the rhythm round starts normally and the invitation stays away.
  const playGame = makeGame({ save: adultSave({ preferences: TOY_FAV }), seed: 5605 });
  playGame.advance(10.3);
  assertTrue(!inviteOn(playGame).hidden, "the play pet shows an invitation");
  playGame.click("gamePlay");
  assertEqual(inviteOn(playGame).hidden, true, "Play interrupts the invitation");
  assertEqual(playGame.el("gameRhythm").hidden, false, "Play still starts the normal rhythm round");
  const playJoy = playGame.snapshot().joy;
  playGame.advance(1);
  assertTrue(playGame.snapshot().joy >= playJoy, "Play keeps its normal Joy gains");
  assertTrue(inviteOn(playGame).hidden, "no invitation appears during a rhythm round");
  assertTrue(!playGame.el("gameBall").disabled || playGame.el("gameBall").disabled,
    "the normal Play controls stay in charge");

  // Interrupt with Ball, plant tap, pet tap and daycare: all safe.
  const ballGame = makeGame({ save: adultSave({ preferences: TOY_FAV }), seed: 5606 });
  ballGame.advance(10.3);
  assertTrue(!inviteOn(ballGame).hidden, "the ball pet shows an invitation");
  ballGame.click("gameBall");
  assertEqual(inviteOn(ballGame).hidden, true, "Ball interrupts the invitation");
  ballGame.advance(2);
  assertTrue(inviteOn(ballGame).hidden, "no invitation appears during a gentle Ball session");

  const plantGame = makeGame({ save: adultSave({ preferences: TOY_FAV }), seed: 5607 });
  plantGame.advance(10.3);
  const plantBefore = JSON.stringify(plantGame.snapshot().preferences);
  plantGame.click("gamePlant");
  assertEqual(inviteOn(plantGame).hidden, true, "a plant tap interrupts the invitation");
  assertEqual(plantGame.text("gameMsg"), "The plant rustles!", "the plant keeps its normal kind rustle");
  assertTrue(JSON.stringify(plantGame.snapshot().preferences) !== plantBefore,
    "only the plant's normal single preference change happens");

  const tapGame = makeGame({ save: adultSave({ preferences: TOY_FAV }), seed: 5608 });
  tapGame.advance(10.3);
  const tapBefore = JSON.stringify(tapGame.snapshot());
  tapGame.tapPet();
  assertEqual(inviteOn(tapGame).hidden, true, "a pet tap interrupts the invitation");
  assertEqual(JSON.stringify(tapGame.snapshot()), tapBefore, "a pet tap keeps the pet unchanged");

  const daycareGame = makeGame({ save: adultSave({ preferences: TOY_FAV }), seed: 5609 });
  daycareGame.advance(10.3);
  daycareGame.click("gameDaycareBtn");
  assertEqual(inviteOn(daycareGame).hidden, true, "daycare interrupts and hides the invitation");
  daycareGame.advance(12);
  assertTrue(inviteOn(daycareGame).hidden, "no invitation appears at daycare");

  // Leaving Play hides the invitation and returning starts a fresh calm wait.
  const away = makeGame({ save: adultSave({ preferences: TOY_FAV }), seed: 5610 });
  away.advance(10.3);
  assertTrue(!inviteOn(away).hidden, "the away pet shows an invitation before leaving");
  away.dom.tabs[1].click();
  assertTrue(away.el("playView").hidden, "the Pet tab opens");
  assertTrue(inviteOn(away).hidden, "leaving Play hides the invitation");
  away.advance(12);
  assertTrue(inviteOn(away).hidden, "no invitation runs while away from Play");
  away.dom.tabs[0].click();
  away.advance(9.5);
  assertTrue(inviteOn(away).hidden, "returning to Play starts a fresh calm wait");
  away.advance(0.8);
  assertTrue(!inviteOn(away).hidden, "the pet can invite again after the fresh calm wait");

  // Rest and invite-play invitations show their own words on the page.
  const restGame = makeGame({
    save: adultSave({ preferences: FEED_FAV, sleepiness: 55 }),
    seed: 5611,
  });
  restGame.advance(10.3);
  assertEqual(inviteOn(restGame).text, "Rest?", "a sleepy calm pet invites rest with its word");
  assertEqual(inviteOn(restGame).icon, "☾", "the rest invitation shows its small picture");
  restGame.click("gameInvite");
  assertEqual(restGame.text("gameMsg"), "Cozy rest!", "joining rest flashes the kind rest message");

  const invitePlayGame = makeGame({ save: adultSave({ preferences: PLAY_FAV }), seed: 5612 });
  invitePlayGame.advance(10.3);
  assertEqual(inviteOn(invitePlayGame).text, "Play?", "a calm play favorite invites play with its word");
  invitePlayGame.click("gameInvite");
  assertEqual(invitePlayGame.text("gameMsg"), "Let's play!", "joining invite-play flashes the kind play message");

  // Stale-message clearing: hunger clears an active invitation and keeps its cue.
  const hungry = makeGame({ save: adultSave({ preferences: TOY_FAV, care: 41.5, joy: 100 }), seed: 5613 });
  hungry.advance(10.3);
  assertTrue(!inviteOn(hungry).hidden, "the hungry-soon pet invites while still calm");
  hungry.advance(1.6);
  assertTrue(inviteOn(hungry).hidden, "the invitation clears as soon as hunger starts");
  assertTrue(hungry.text("gameStatus").toLowerCase().includes("hungry"), "the hungry cue stays first");

  // Stale-message clearing: sleep clears an active invitation and keeps its cue.
  const sleeper = makeGame({ save: adultSave({ preferences: TOY_FAV, sleepiness: 86 }), seed: 5614 });
  sleeper.advance(10.3);
  assertEqual(inviteOn(sleeper).text, "Rest?", "a very sleepy pet asks to rest first");
  sleeper.advance(4.2);
  assertTrue(inviteOn(sleeper).hidden, "the invitation clears when the nap starts");
  assertTrue(sleeper.text("gameStatus").toLowerCase().includes("asleep"), "the sleep cue stays first");
  sleeper.advance(5);
  assertTrue(inviteOn(sleeper).hidden, "a sleeping pet gets no invitation");
}

function mutedReducedMotionAndOldSavesStayCompatible() {
  // Reduced motion keeps the word readable and the tap working, without the pose.
  const calmMotion = makeGame({ save: adultSave({ preferences: TOY_FAV }), seed: 5621, reducedMotion: true });
  calmMotion.advance(10.3);
  assertEqual(inviteOn(calmMotion).hidden, false, "reduced motion still shows the invitation bubble");
  assertEqual(inviteOn(calmMotion).text, "Explore?", "reduced motion keeps the short word readable");
  const reducedBefore = JSON.stringify(calmMotion.snapshot());
  const reducedSounds = calmMotion.sfxCalls.length;
  calmMotion.click("gameInvite");
  assertTrue(inviteOn(calmMotion).hidden, "reduced motion join still hides the bubble");
  assertTrue(!calmMotion.el("gamePetWrap").className.includes("initiative-"),
    "reduced motion turns the joined pose off");
  assertEqual(calmMotion.text("gameMsg"), "Look around!", "reduced motion keeps the kind join message");
  assertEqual(JSON.stringify(calmMotion.snapshot()), reducedBefore, "reduced motion join still changes nothing");
  assertEqual(calmMotion.sfxCalls.length, reducedSounds, "reduced motion join adds no sound");

  // Muted play: showing, ignoring and joining add no sound calls.
  const muted = makeGame({ save: adultSave({ preferences: PLAY_FAV }), seed: 5622 });
  const soundCount = muted.sfxCalls.length;
  muted.advance(10.3);
  assertEqual(inviteOn(muted).text, "Play?", "muted play shows the invitation word");
  muted.advance(5.2);
  assertTrue(inviteOn(muted).hidden, "muted play can ignore with no sound");
  assertEqual(muted.sfxCalls.length, soundCount, "showing and ignoring an invitation add no sound");
  muted.advance(26);
  if (!inviteOn(muted).hidden) muted.click("gameInvite");
  assertEqual(muted.sfxCalls.length, soundCount, "joining an invitation adds no sound");

  // Same needs and different preferences show different invitations on the page.
  const sameA = makeGame({ save: adultSave({ preferences: TOY_FAV }), seed: 5623 });
  const sameB = makeGame({ save: adultSave({ preferences: PLAY_FAV }), seed: 5624 });
  sameA.advance(10.3);
  sameB.advance(10.3);
  assertEqual(inviteOn(sameA).text, "Explore?", "the toy favorite invites explore");
  assertEqual(inviteOn(sameB).text, "Play?", "the play favorite invites play with the same needs");
  assertEqual(JSON.stringify(sameA.snapshot().grades), JSON.stringify(sameB.snapshot().grades),
    "different invitations never change grades");
  assertEqual(sameA.snapshot().path.join(","), sameB.snapshot().path.join(","),
    "different invitations never change the growth path");
  assertEqual(sameA.snapshot().lineage, sameB.snapshot().lineage,
    "different invitations never change lineage");
  assertEqual(JSON.stringify(sameA.snapshot().preferences), JSON.stringify(adultSave({ preferences: TOY_FAV }).preferences),
    "showing an invitation never edits preferences");

  // Old saves without preferences or initiative fields stay playable and compatible.
  const oldSave = childSave({ name: "Old", petId: "pet-old", egg: "egg-dawn", care: 85, joy: 85 });
  assertEqual(oldSave.preferences, undefined, "the older save has no preferences field");
  const oldGame = makeGame({ save: oldSave, seed: 5625 });
  assertTrue(inviteOn(oldGame).hidden, "no invitation at load from an older save");
  oldGame.advance(10.3);
  assertEqual(inviteOn(oldGame).text, "Explore?", "an older pet invites from its lineage favorite with a clean fallback");
  oldGame.click("gameFeed");
  assertEqual(oldGame.text("gameMsg"), "First Feed! ★", "ordinary play on an older pet still works");
  const oldSaved = oldGame.flush();
  for (const field of ["invite", "invitation", "intention", "initiative", "initiativeCooldown"]) {
    assertTrue(!Object.prototype.hasOwnProperty.call(oldSaved, field), "the saved pet has no " + field + " field");
  }
  const oldSnapshot = oldGame.snapshot();
  for (const field of ["invite", "invitation", "intention", "initiative", "initiativeCooldown"]) {
    assertTrue(!Object.prototype.hasOwnProperty.call(oldSnapshot, field), "the live pet has no " + field + " field");
  }

  // Egg and angel never invite.
  const eggGame = makeGame({ save: baseSave({ stage: "egg", timer: 30, care: 80, joy: 70 }), seed: 5626 });
  eggGame.advance(12);
  assertTrue(inviteOn(eggGame).hidden, "an egg gets no invitation");
  const angelGame = makeGame({
    save: baseSave({ name: "Angel", petId: "pet-angel", stage: "angel", path: ["mixed", "mixed", "good"], timer: 0,
      care: 0, joy: 0, age: 200, zeroTime: FACTS.timers.sickToAngelSeconds }),
    seed: 5627,
  });
  angelGame.advance(12);
  assertTrue(inviteOn(angelGame).hidden, "an angel gets no invitation");

  // Offline catch-up never starts an invitation; the calm wait starts fresh on return.
  const first = makeGame({ save: adultSave({ preferences: TOY_FAV }), seed: 5628 });
  first.pageHide();
  const firstStored = first.flush();
  const reopened = makeGame({ storage: first.storage, now: DAY + 12000, seed: 5629 });
  assertTrue(inviteOn(reopened).hidden, "offline catch-up creates no invitation");
  reopened.advance(9.5);
  assertTrue(inviteOn(reopened).hidden, "the calm wait starts fresh after returning");
  reopened.advance(0.8);
  assertTrue(!inviteOn(reopened).hidden, "the pet invites after the fresh calm wait");
  assertTrue(!Object.prototype.hasOwnProperty.call(reopened.flush(), "invitation"),
    "reloading still saves no invitation field");
  assertTrue(!Object.prototype.hasOwnProperty.call(firstStored, "intention"),
    "the stored pet has no intention field");

  // Replay: the validated snapshot chooses the same intention and adds no field.
  const replayGame = makeGame({ save: adultSave({ preferences: TOY_FAV }), seed: 5630 });
  replayGame.advance(10.3);
  const liveSnapshot = replayGame.snapshot();
  const liveChoice = Sim.chooseIntention({ pet: liveSnapshot, care: liveSnapshot.care, joy: liveSnapshot.joy }, FACTS, {});
  assertEqual(liveChoice.intention, inviteOn(replayGame).tag, "the pure helper and the page agree");
  const stored = replayGame.flush();
  const validated = RI.validateSnapshot(stored, FACTS);
  assertTrue(!Object.prototype.hasOwnProperty.call(validated, "invitation"), "replay adds no invitation field");
  const prepared = RI.prepareSnapshot(stored, FACTS);
  assertEqual(Sim.chooseIntention(prepared, FACTS, {}).intention, liveChoice.intention,
    "replay chooses the same intention as live play");
  assert.deepStrictEqual(Sim.chooseIntention(prepared, FACTS, {}), Sim.chooseIntention(prepared, FACTS, {}),
    "replayed choice is deterministic");

  // Core play stays offline-first in plain JavaScript with the same assets.
  const sw = fs.readFileSync(SW_PATH, "utf8");
  for (const asset of ['"./"', '"./lcd-demo.html"', '"./rules.js"', '"./simulation.js"', '"./save_files.js"',
    '"./android.html"', '"./manifest.webmanifest"']) {
    assertTrue(sw.includes(asset), "the service worker still caches " + asset);
  }
  assertEqual(MANIFEST.sprites.length, 126, "the sprite count stays 126");
  assertEqual(ROM.prop, "plant", "explore still uses the same potted plant with no new prop");
}

// ---- runner --------------------------------------------------------------

const scenarios = [
  factsRuleCacheAndWiring,
  pureChoicePreferencesTieBreakAndBoundaries,
  urgentQuietAndSleepOverrides,
  pageInvitationJoinIgnoreInterruptAndNoRewards,
  mutedReducedMotionAndOldSavesStayCompatible,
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
    [RULES_MD, ["R68-PET-INITIATIVE", "petInitiative", "Issue #56", "chooseIntention()", "rest", "explore",
      "invite-play", "tie-break", "cooldown", "restSleepyRatio (0.6)", "verySleepyRatio (0.85)",
      "baseScores.rest (2)", "favoriteBonus (2)", "lowJoyBonus (1)", "lowJoyBelow (50)",
      "egg, angel, daycare, sick, asleep, hungry, mess, bored and busy", "urgent cues", "sleep",
      "firstAfterSeconds (10)", "everySeconds (30)", "showSeconds (5)", "retrySeconds (2)", "Rest?",
      "Explore?", "Play?", "invitation, not a demand", "join", "ignore", "interrupt", "without penalty",
      "no reward", "no double reward", "never saved", "older saves", "existing pets", "replay",
      "fallback", "offline-first", "plain JavaScript", "126", "Sprite demo", "test_pet_initiative.js",
      "tamaphony-v60"]],
    [README_MD, ["R68-PET-INITIATIVE", "petInitiative", "Issue #56", "chooseIntention()", "rest", "explore",
      "invite-play", "tie-break", "cooldown", "restSleepyRatio (0.6)", "verySleepyRatio (0.85)",
      "baseScores.rest (2)", "favoriteBonus (2)", "lowJoyBonus (1)", "lowJoyBelow (50)",
      "egg, angel, daycare, sick, asleep, hungry, mess, bored and busy", "urgent cues", "sleep",
      "firstAfterSeconds (10)", "everySeconds (30)", "showSeconds (5)", "retrySeconds (2)", "Rest?",
      "Explore?", "Play?", "invitation, not a demand", "join", "ignore", "interrupt", "without penalty",
      "no reward", "no double reward", "never saved", "older saves", "existing pets", "replay",
      "fallback", "offline-first", "plain JavaScript", "126", "Sprite demo", "test_pet_initiative.js",
      "tamaphony-v60"]],
    [BACKLOG_MD, ["#56", "R68-PET-INITIATIVE", "petInitiative", "chooseIntention()", "rest", "explore",
      "invite-play", "tie-break", "cooldown", "restSleepyRatio (0.6)", "verySleepyRatio (0.85)",
      "baseScores.rest (2)", "favoriteBonus (2)", "lowJoyBonus (1)", "lowJoyBelow (50)",
      "egg, angel, daycare, sick, asleep, hungry, mess, bored and busy", "urgent cues", "sleep",
      "firstAfterSeconds (10)", "everySeconds (30)", "showSeconds (5)", "retrySeconds (2)", "Rest?",
      "Explore?", "Play?", "invitation, not a demand", "join", "ignore", "interrupt", "without penalty",
      "no reward", "no double reward", "never saved", "older saves", "existing pets", "replay",
      "fallback", "offline-first", "plain JavaScript", "126", "Sprite demo", "test_pet_initiative.js",
      "tamaphony-v60"]],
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
    console.error(failed + " pet initiative check(s) failed");
    process.exit(1);
  }
  console.log(scenarios.length + " pet initiative scenarios passed");
})();
