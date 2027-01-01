#!/usr/bin/env node
// Friendly explanations regression tests for Issue #60.
//
// Run from the repository root:
//   node files/tamaphony/test_friendly_explanations.js

"use strict";
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { createGame, makeStorage, RULES, MANIFEST, SAVE_KEY } = require("./game_harness.js");
const Sim = require("./simulation.js");
const RI = require("./replay_interface.js");

const FACTS = RULES.facts;
const FRIENDLY = FACTS.friendlyExplanations;
const ROOT = path.join(__dirname, "..", "..");
const HTML = fs.readFileSync(path.join(__dirname, "lcd-demo.html"), "utf8");
const SIM_SOURCE = fs.readFileSync(path.join(__dirname, "simulation.js"), "utf8");
const SW_PATH = path.join(__dirname, "sw.js");
const RULES_MD = path.join(__dirname, "RULES.md");
const README_MD = path.join(ROOT, "README.md");
const BACKLOG_MD = path.join(__dirname, "BACKLOG.md");
const WORKFLOW = path.join(ROOT, ".github", "workflows", "web.yml");
const DAY = 1700000000000;
const GRADE_WORDS = /\b(good|mixed|poor)\b/i;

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
    grades: { baby: null, child: null, teen: null },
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

function stateOf(overrides, care, joy) {
  const pet = childSave(overrides || {});
  return {
    pet: pet,
    care: care === undefined ? pet.care : care,
    joy: joy === undefined ? pet.joy : joy,
  };
}

function explain(state, context) {
  return Sim.explainFriendly(state, FACTS, context || {});
}

function makeGame(options) {
  options = options || {};
  const storage = options.storage || makeStorage();
  if (options.save) storage.setItem(SAVE_KEY, JSON.stringify(options.save));
  return createGame({
    storage: storage,
    clock: { ms: options.now === undefined ? DAY : options.now },
    seed: options.seed === undefined ? 60 : options.seed,
    reducedMotion: options.reducedMotion === true,
    trace: options.trace,
  });
}

function bubble(game) {
  return {
    hidden: game.el("gameThought").hidden,
    kind: game.el("gameThought").dataset.kind || "",
    text: game.text("gameThoughtText"),
    pic: game.el("gameThoughtPic").dataset.icon || "",
    picHtml: game.el("gameThoughtPic").innerHTML || "",
    closeLabel: game.el("gameThoughtClose").getAttribute("aria-label"),
    lcd: game.el("gameLcd").dataset.thought || "",
  };
}

function oneSentence(text, label) {
  assertTrue(typeof text === "string" && text.length > 0, label + ": text is present");
  assertTrue(text.endsWith("!"), label + ": text ends as one short kind sentence");
  const stops = text.match(/[.!?]/g) || [];
  assertEqual(stops.length, 1, label + ": exactly one sentence");
  assertTrue(text.length <= FRIENDLY.maxTextLength, label + ": text stays short");
  assertTrue(!GRADE_WORDS.test(text), label + ": no internal grade word is exposed");
}

function topLevelTemplates() {
  const out = [];
  for (const kind of Object.keys(FRIENDLY.templates)) {
    const group = FRIENDLY.templates[kind];
    for (const key of Object.keys(group)) {
      const entry = group[key];
      if (entry && typeof entry === "object" && typeof entry.text === "string") {
        out.push({ kind: kind, key: kind + "-" + key, entry: entry });
      } else if (entry && typeof entry === "object") {
        for (const sub of Object.keys(entry)) {
          out.push({ kind: kind, key: kind + "-" + key + "-" + sub, entry: entry[sub] });
        }
      }
    }
  }
  return out;
}

// ---- scenarios -----------------------------------------------------------

function factsRuleCacheAndWiring() {
  assertEqual(FRIENDLY.issue, 60, "friendlyExplanations records Issue #60");
  assertEqual(FRIENDLY.version, 1, "friendlyExplanations version is 1");
  assertEqual(FRIENDLY.rule, "R71-FRIENDLY-EXPLANATIONS", "friendlyExplanations names its rule");
  assertEqual(FRIENDLY.kinds.join(","), "need,refusal,evolution", "three starting explanation kinds");
  assertEqual(FRIENDLY.optional, true, "the thought bubble is optional");
  assertEqual(FRIENDLY.dismissible, true, "the thought bubble is dismissible");
  assertEqual(FRIENDLY.dismissLabel, "Dismiss thought", "dismiss label is friendly");
  assertEqual(FRIENDLY.maxSentences, 1, "one short sentence only");
  assertEqual(FRIENDLY.staleClearing, true, "stale messages clear");
  assertEqual(FRIENDLY.gradesExposed, false, "internal grades are never exposed");
  assertEqual(FRIENDLY.usesActualOutcome, true, "explanations use the actual outcome");
  assertEqual(FRIENDLY.cappedEffectsReported, true, "capped effects are reported");
  assertEqual(FRIENDLY.network, false, "no network is used");
  assertEqual(FRIENDLY.languageModel, false, "no language model is used");
  assertEqual(FRIENDLY.saved, false, "the bubble is never saved");
  assertEqual(FRIENDLY.offlineFirst, true, "explanations stay offline-first");
  assertEqual(FRIENDLY.plainJavaScript, true, "explanations use plain JavaScript");
  assertEqual(FRIENDLY.showSeconds.need, 8, "need bubble time");
  assertEqual(FRIENDLY.showSeconds.refusal, 5, "refusal bubble time");
  assertEqual(FRIENDLY.showSeconds.evolution, 9, "evolution bubble time");
  for (const kind of ["need", "refusal", "evolution"]) {
    assertTrue(FRIENDLY.templates[kind] && typeof FRIENDLY.templates[kind] === "object",
      "templates exist for " + kind);
  }
  for (const key of ["hungry", "mess", "bored"]) {
    assertTrue(FRIENDLY.templates.need[key], "need template exists for " + key);
  }
  for (const key of ["feed-full", "feed-sleeping", "feed-resting", "feed-locked-egg", "feed-locked-angel",
    "play-hungry", "play-cooldown", "play-sick", "play-sleeping", "play-resting",
    "play-locked-egg", "play-locked-angel"]) {
    assertTrue(FRIENDLY.templates.refusal[key], "refusal template exists for " + key);
  }
  for (const key of ["firstPlayJoyBonus", "playJoyDelta", "playCareCostDelta", "sleepSecondsDelta",
    "playRefuseDelta", "gift", "callGiveUpDelta", "joyDecayDelta", "adultMonarch", "default"]) {
    assertTrue(FRIENDLY.templates.evolution[key], "evolution template exists for " + key);
  }
  for (const key of ["applied", "capped", "full"]) {
    assertTrue(FRIENDLY.templates.evolution.careCushion[key], "careCushion template exists for " + key);
  }
  const seenIcons = new Set();
  for (const item of topLevelTemplates()) {
    const text = item.entry.text.replace(/\{stage\}/g, "New stage");
    oneSentence(text, item.key);
    assertTrue(typeof item.entry.suggestion === "string" && item.entry.suggestion.length > 0,
      item.key + ": has an actionable suggestion");
    assertTrue(typeof item.entry.icon === "string" && item.entry.icon.length > 0,
      item.key + ": has a picture key");
    seenIcons.add(item.entry.icon);
  }
  for (const icon of seenIcons) {
    assertTrue(HTML.includes(icon + ": '<svg viewBox"), "the page draws the picture " + icon);
  }

  const note = FRIENDLY.note.toLowerCase();
  for (const token of ["issue #60", "r71-friendly-explanations", "local templates", "actual decision facts",
    "need", "refusal", "evolution", "one short, kind sentence", "picture", "actionable suggestion",
    "explainfriendly()", "derivefacts()", "resolveattention()", "selected rule", "actual outcome",
    "capped effects", "#40", "shy start care cushion", "without a network", "language model",
    "extra simulation change", "optional", "non-blocking", "dismissible", "ignore it and still play",
    "stale messages clear", "never exposes internal grades", "no sound", "new gauge", "save field",
    "126 sprites", "older saves", "existing pets", "offline-first", "plain javascript", "replay and ui agree",
    "sprite demo", "tamaphony-v63", "test_friendly_explanations.js"]) {
    assertTrue(note.includes(token), "friendlyExplanations.note must state: " + token);
  }

  const rule = RULES.rules.find((item) => item.id === "R71-FRIENDLY-EXPLANATIONS");
  assertTrue(!!rule, "R71-FRIENDLY-EXPLANATIONS exists");
  assertEqual(rule.scope, "play", "R71 scope is play");
  assertEqual(rule.refs.join(","), "60,57,41", "R71 references #60, #57 and #41");
  const ruleText = JSON.stringify(rule).toLowerCase();
  for (const token of ["issue #60", "r71-friendly-explanations", "optional", "local", "offline-first",
    "plain javascript", "no network", "language model", "no extra simulation change", "explainfriendly()",
    "one short, kind sentence", "picture", "actionable suggestion", "derivefacts()", "resolveattention()",
    "feedrefusal", "playrefusal", "evolve event", "need explanations", "r70-attention-priority",
    "hungry asks to tap feed", "mess asks to tap the mess", "bored asks to tap play", "refusal explanations",
    "r09-feed", "r31-refuse-play", "r34-trait-effects", "stubborn streak", "r42-play-cooldown",
    "r10-play-action", "r27-sleep-effects", "r60-daycare", "actual outcome", "changes no care",
    "evolution explanations", "r05-grow-stage", "capped effects", "issue #40", "shy start care cushion",
    "actual trait outcome", "cap at 100", "no internal grade", "gamethought", "non-blocking",
    "close/dismiss button", "ignore it and still play", "no sound", "reward", "gauge", "save field",
    "leaving play", "daycare", "sickness", "loading", "restoring", "new egg", "no alert repeats",
    "never saved", "older saves", "existing pets", "replay", "126 sprites", "sprite demo",
    "tamaphony-v63", "test_friendly_explanations.js", "child play check"]) {
    assertTrue(ruleText.includes(token), "R71 must state: " + token);
  }
  for (const token of ["explainFriendly()", "deriveFacts()", "resolveAttention()", "evolve()", "step()",
    "showThought()", "hideThought()", "thoughtStep()", "renderGame()", "showRefusalThought()",
    "showEvolutionThought()", "feed()", "playWithPet()", "test_friendly_explanations.js"]) {
    assertTrue(rule.source.includes(token), "R71 source names " + token);
  }

  assertEqual(typeof Sim.explainFriendly, "function", "simulation.js exports explainFriendly()");
  for (const token of ["function friendlyExplanationsConfig(facts)",
    "function explainFriendly(state, facts, context)",
    'rule: cfg.rule || "R71-FRIENDLY-EXPLANATIONS"',
    "explainFriendly: explainFriendly",
    "sourceRule = attention.rule || \"R70-ATTENTION-PRIORITY\"",
    "\"feed-full\": [\"R09-FEED\", [\"R09-FEED\"]]",
    "\"play-hungry\": [\"R31-REFUSE-PLAY\", [\"R31-REFUSE-PLAY\", \"R10-PLAY-ACTION\"]]",
    "\"play-cooldown\": [\"R42-PLAY-COOLDOWN\", [\"R42-PLAY-COOLDOWN\", \"R10-PLAY-ACTION\"]]",
    "\"play-sick\": [\"R10-PLAY-ACTION\", [\"R10-PLAY-ACTION\", \"R31-REFUSE-PLAY\"]]",
    "rules.push(\"R34-TRAIT-EFFECTS\")",
    "sourceRule = \"R05-GROW-STAGE\"",
    "careCapped: capped",
    "careApplied: applied",
    "gradesExposed: false",
    "saved: false",
    "network: false",
    "languageModel: false"]) {
    assertTrue(SIM_SOURCE.includes(token), "simulation.js contains " + token);
  }
  assertTrue(!SIM_SOURCE.includes("fetch(") && !SIM_SOURCE.includes("localStorage"),
    "explanations use no network or browser storage");
  for (const token of ["careBefore: careBeforeCushion", "careAfter: state.care",
    "careNominal: learned.type === \"careCushion\" ? learned.amount : 0",
    "careApplied: careApplied", "careCapped: learned.type === \"careCushion\" && careApplied < learned.amount"]) {
    assertTrue(SIM_SOURCE.includes(token), "evolve() records actual outcome metadata: " + token);
  }

  for (const token of ['id="gameThought"', 'id="gameThoughtPic"', 'id="gameThoughtText"',
    'id="gameThoughtClose"', 'role="note" aria-live="polite"', 'aria-label="Dismiss thought"',
    "const EXPLANATIONS = F.friendlyExplanations ||", "const thoughtEl = $(\"gameThought\")",
    "let thought = { current:", "function thoughtAllowed()", "function needThoughtAllowed()",
    "function hideThought()", "function resetThought()", "function showThought(res)",
    "function thoughtStep(dt)", "function showRefusalThought(action, refusal)",
    "function showEvolutionThought(event)", "THOUGHT_PICS", "Sim.explainFriendly(",
    ".g-thought {", ".g-thought[hidden]", ".g-thought-close::after", "inset: -8px",
    "pointer-events: none", "data-kind=\"refusal\"", "data-kind=\"evolution\"",
    "showRefusalThought(\"feed\", d.feedRefusal || \"full\")",
    "showRefusalThought(\"play\", \"hungry\")", "showRefusalThought(\"play\", \"cooldown\")",
    "showRefusalThought(\"play\", \"sick\")", "showEvolutionThought(event)",
    "if (!offline) thoughtStep(dt);", "if (thought.current) {",
    "hideThought(); // R71: leaving Play hides the thought bubble and clears stale text.",
    "hideThought(); // R71: daycare pauses play and clears a stale thought.",
    "hideThought(); // R71: sickness clears a stale friendly thought.",
    "hideThought(); // R71: sleep clears a stale friendly thought.",
    "hideThought(); // R71: the angel clears any friendly thought.",
    "thoughtCloseEl.addEventListener(\"click\"", "EXPLANATIONS.tip", "const thoughtNow = thought.current ? \"1\" : \"0\";",
    ".game-lcd[data-thought=\"1\"] .g-recall"]) {
    assertTrue(HTML.includes(token), "lcd-demo.html contains " + token);
  }
  assertTrue(HTML.indexOf('id="gameLcd"') < HTML.indexOf('id="gameThought"') &&
    HTML.indexOf('id="gameThought"') < HTML.indexOf('id="petView"'),
    "the thought bubble lives in Play, not on the Pet screen");
  assertTrue(!HTML.includes('id="thoughtPanel"'), "no extra thought panel is added");
  assertTrue(!HTML.includes("id=\"thoughtGauge\""), "no thought gauge is added");
  assertTrue(!HTML.includes("http://") && !HTML.includes("https://api."),
    "the page adds no network call for explanations");

  const sw = fs.readFileSync(SW_PATH, "utf8");
  assertTrue(sw.includes("tamaphony-v63"), "service worker cache is v63");
  assertTrue(!sw.includes('const CACHE = "tamaphony-v62"'), "service worker cache moved past v62");
  const workflow = fs.readFileSync(WORKFLOW, "utf8");
  assertTrue(workflow.includes("node files/tamaphony/test_friendly_explanations.js"),
    "CI runs the friendly explanations test");
  assertEqual(MANIFEST.sprites.length, 126, "Sprite demo stays unchanged; no new sprites were added (126 sprites)");
  assertTrue(HTML.includes("A small optional thought bubble may explain a need"),
    "the Guide explains the optional thought bubble");
}

function pureNeedExplanationsMatchSelectedAttention() {
  assert.throws(() => Sim.explainFriendly({}, FACTS), /needs a pet/,
    "explainFriendly needs a pet");
  assert.throws(() => Sim.explainFriendly({ pet: childSave() }, {}), /need rule facts/,
    "explainFriendly needs rule facts");
  assert.throws(() => Sim.explainFriendly({ pet: childSave() }, FACTS, { kind: "other" }),
    /kind must be need, refusal or evolution/, "unknown kind is rejected");

  const calmState = stateOf({}, 60, 60);
  const calmCopy = JSON.stringify(calmState);
  const calm = explain(calmState, { kind: "need" });
  assertEqual(calm.rule, "R71-FRIENDLY-EXPLANATIONS", "result names its rule");
  assertEqual(calm.kind, "need", "result names its kind");
  assertEqual(calm.active, false, "a calm pet gets no need explanation");
  assertEqual(calm.text, "", "calm text is empty");
  assertEqual(calm.outcome && Object.keys(calm.outcome).length, 0, "calm outcome is empty");
  assertEqual(JSON.stringify(calmState), calmCopy, "explainFriendly never mutates its input");

  const cases = [
    { name: "hungry", overrides: { care: 25, joy: 60 }, care: 25, joy: 60,
      code: "need-hungry", icon: "apple", suggestion: "Tap Feed", action: "feed" },
    { name: "mess", overrides: { dirty: true, messAwakeTime: 100 }, care: 60, joy: 60,
      code: "need-mess", icon: "sparkle", suggestion: "Tap the mess", action: "clean" },
    { name: "bored", overrides: { joy: 25 }, care: 60, joy: 25,
      code: "need-bored", icon: "ball", suggestion: "Tap Play", action: "play" },
  ];
  for (const item of cases) {
    const state = stateOf(item.overrides, item.care, item.joy);
    const derived = Sim.deriveFacts(state, FACTS);
    const attention = Sim.resolveAttention(state, FACTS, { derived: derived });
    assertEqual(attention.selected, item.name, item.name + ": attention selects the need");
    const res = explain(state, { kind: "need", derived: derived, attention: attention });
    assertEqual(res.active, true, item.name + ": explanation is active");
    assertEqual(res.code, item.code, item.name + ": code matches the need");
    assertEqual(res.sourceRule, "R70-ATTENTION-PRIORITY", item.name + ": source rule is R70");
    assertEqual(res.rules.join(","), "R70-ATTENTION-PRIORITY", item.name + ": rules list R70 only");
    assertEqual(res.icon, item.icon, item.name + ": picture matches");
    assertEqual(res.suggestion, item.suggestion, item.name + ": suggestion matches");
    assertEqual(res.outcome.need, item.name, item.name + ": outcome matches the need");
    assertEqual(res.outcome.action, item.action, item.name + ": next action matches");
    assertEqual(res.outcome.gaugesChanged, false, item.name + ": no gauge change");
    assertEqual(res.text, FRIENDLY.templates.need[item.name].text, item.name + ": uses the local template");
    assertEqual(res.optional, true, item.name + ": optional");
    assertEqual(res.dismissible, true, item.name + ": dismissible");
    assertEqual(res.saved, false, item.name + ": never saved");
    assertEqual(res.gradesExposed, false, item.name + ": no grades exposed");
    oneSentence(res.text, item.name);
  }

  // Concurrent needs: the explanation must match the selected winner, not a lower need.
  const all = stateOf({ dirty: true, messAwakeTime: 100, callReason: "" }, 25, 25);
  const allAttention = Sim.resolveAttention(all, FACTS);
  assertEqual(allAttention.selected, "hungry", "hungry wins when all three needs compete");
  assertEqual(explain(all, { kind: "need" }).code, "need-hungry",
    "the explanation explains the attention winner, not a suppressed need");
  const messAndBored = stateOf({ dirty: true, messAwakeTime: 100 }, 60, 25);
  assertEqual(Sim.resolveAttention(messAndBored, FACTS).selected, "mess", "mess outranks bored");
  assertEqual(explain(messAndBored, { kind: "need" }).code, "need-mess",
    "the explanation follows the selected mess rule");

  for (const paused of [
    { name: "egg", save: baseSave({ stage: "egg", timer: 5 }), care: 25, joy: 25 },
    { name: "angel", save: baseSave({ stage: "angel", timer: 0 }), care: 25, joy: 25 },
    { name: "daycare", save: childSave({ daycare: true }), care: 25, joy: 25 },
    { name: "asleep", save: childSave({ asleep: true }), care: 25, joy: 25 },
    { name: "sick", save: childSave(), care: 0, joy: 25 },
  ]) {
    const state = { pet: paused.save, care: paused.care, joy: paused.joy };
    const res = explain(state, { kind: "need" });
    assertEqual(res.active, false, paused.name + ": no need bubble while paused");
    assertEqual(res.text, "", paused.name + ": paused text is empty");
  }

  // Recompute after an action: Care rises and the hunger explanation clears.
  const before = stateOf({ joy: 60 }, 25, 60);
  assertEqual(explain(before, { kind: "need" }).code, "need-hungry", "hungry before care rises");
  const after = stateOf({ joy: 60 }, 60, 60);
  assertEqual(explain(after, { kind: "need" }).active, false, "no stale hungry explanation after care rises");

  // Trace is opt-in and never changes the result.
  const tracedState = stateOf({ care: 25, joy: 60 }, 25, 60);
  const trace = Sim.createTrace({ limit: 10 });
  const traced = explain(tracedState, { kind: "need", trace: trace, time: 7 });
  assertEqual(trace.entries.length, 1, "one opt-in trace entry is added");
  assertEqual(trace.entries[0].rule, "R71-FRIENDLY-EXPLANATIONS", "trace names R71");
  assertEqual(trace.entries[0].phase, "friendly-explanation", "trace phase is friendly-explanation");
  assertEqual(trace.entries[0].changes.code, "need-hungry", "trace records the explanation code");
  assertEqual(trace.entries[0].changes.sourceRule, "R70-ATTENTION-PRIORITY",
    "trace records the selected source rule");
  assertEqual(trace.entries[0].changes.saved, false, "trace records saved false");
  assertEqual(trace.entries[0].changes.gaugesChanged, false, "trace records no gauge change");
  const quiet = Sim.createTrace({ limit: 10 });
  explain(tracedState, { kind: "need" });
  assertEqual(quiet.entries.length, 0, "no trace entry without asking");
  assertEqual(JSON.stringify(explain(stateOf({ care: 25, joy: 60 }, 25, 60), { kind: "need" })),
    JSON.stringify(explain(stateOf({ care: 25, joy: 60 }, 25, 60), { kind: "need" })),
    "explanations are deterministic");
}

function refusalExplanationsMatchSelectedRuleAndOutcome() {
  const fullState = stateOf({ fullness: 70 }, 60, 60);
  const fullDerived = Sim.deriveFacts(fullState, FACTS);
  assertEqual(fullDerived.feedRefusal, "full", "fullness 70 + 32 > 96 is refused as full");
  const full = explain(fullState, { kind: "refusal", action: "feed" });
  assertEqual(full.active, true, "too full Feed has a refusal explanation");
  assertEqual(full.code, "refusal-feed-full", "too full Feed code");
  assertEqual(full.sourceRule, "R09-FEED", "too full Feed source rule is R09-FEED");
  assertEqual(full.icon, "bowl", "too full Feed picture");
  assertTrue(full.text.includes("Tummy is full"), "too full Feed text matches the outcome");
  assertEqual(full.outcome.accepted, false, "refused Feed is not accepted");
  assertEqual(full.outcome.changed, false, "refused Feed changes nothing");
  assertEqual(full.outcome.careDelta, 0, "refused Feed changes no Care");
  assertEqual(full.outcome.joyDelta, 0, "refused Feed changes no Joy");
  assertEqual(full.outcome.fullnessDelta, 0, "refused Feed changes no fullness");
  oneSentence(full.text, "feed-full");

  const hungryState = stateOf({ care: 20, joy: 60 }, 20, 60);
  const hungry = explain(hungryState, { kind: "refusal", action: "play" });
  assertEqual(hungry.code, "refusal-play-hungry", "hungry Play refusal code");
  assertEqual(hungry.sourceRule, "R31-REFUSE-PLAY", "hungry Play refusal source is R31");
  assertEqual(hungry.rules.join(","), "R31-REFUSE-PLAY,R10-PLAY-ACTION",
    "hungry Play refusal rules list R31 and R10");
  assertEqual(hungry.suggestion, "Tap Feed", "hungry Play refusal suggests Feed");
  assertTrue(hungry.text.includes("Too hungry to play"), "hungry Play refusal text");
  assertEqual(hungry.outcome.refusal, "hungry", "outcome records the hungry refusal");
  oneSentence(hungry.text, "play-hungry");

  // Stubborn Streak raises the refusal line to Care 33; the explanation names R34.
  const stubbornState = stateOf({
    stage: "child", path: ["good", "poor"], grades: { baby: "good", child: "poor", teen: null },
    care: 32, joy: 60,
  }, 32, 60);
  const stubbornDerived = Sim.deriveFacts(stubbornState, FACTS);
  assertEqual(stubbornDerived.playRefusal, "hungry", "Stubborn Streak refuses Play at Care 32");
  const stubborn = explain(stubbornState, { kind: "refusal", action: "play", derived: stubbornDerived });
  assertEqual(stubborn.sourceRule, "R31-REFUSE-PLAY", "Stubborn Streak still uses R31");
  assertTrue(stubborn.rules.includes("R34-TRAIT-EFFECTS"),
    "Stubborn Streak refusal explanation includes R34");
  assertEqual(stubborn.outcome.refusal, "hungry", "Stubborn Streak refusal outcome is still hungry");
  const stubbornOkState = stateOf({
    stage: "child", path: ["good", "poor"], grades: { baby: "good", child: "poor", teen: null },
    care: 33, joy: 60,
  }, 33, 60);
  assertEqual(Sim.deriveFacts(stubbornOkState, FACTS).playRefusal, "",
    "Stubborn Streak allows Play at Care 33");
  assertEqual(explain(stubbornOkState, { kind: "refusal", action: "play" }).active, false,
    "an accepted Play has no refusal explanation");

  const cooldownState = stateOf({ playCooldown: 2.5 }, 60, 60);
  const cooldown = explain(cooldownState, { kind: "refusal", action: "play" });
  assertEqual(cooldown.code, "refusal-play-cooldown", "Play cooldown refusal code");
  assertEqual(cooldown.sourceRule, "R42-PLAY-COOLDOWN", "Play cooldown source is R42");
  assertTrue(cooldown.text.includes("Catching my breath"), "Play cooldown refusal text");
  assertEqual(cooldown.suggestion, "Try Play in a moment", "Play cooldown suggests trying again");
  assertEqual(cooldown.outcome.refusal, "cooldown", "outcome records cooldown");
  describeState(cooldown, "play-cooldown");
  const noCooldown = stateOf({ playCooldown: 0 }, 60, 60);
  assertEqual(explain(noCooldown, { kind: "refusal", action: "play" }).active, false,
    "Play with no cooldown has no refusal explanation");

  const sickState = stateOf({}, 0, 60);
  assertEqual(Sim.deriveFacts(sickState, FACTS).playRefusal, "sick", "Care 0 refuses Play as sick");
  const sick = explain(sickState, { kind: "refusal", action: "play" });
  assertEqual(sick.code, "refusal-play-sick", "sick Play refusal code");
  assertEqual(sick.sourceRule, "R10-PLAY-ACTION", "sick Play source is R10");
  assertTrue(sick.text.includes("Too weak to play"), "sick Play refusal text");
  assertTrue(sick.rules.includes("R31-REFUSE-PLAY"), "sick Play explanation also names R31");
  oneSentence(sick.text, "play-sick");

  const sleeping = explain(stateOf({ asleep: true }, 60, 60), { kind: "refusal", action: "play" });
  assertEqual(sleeping.code, "refusal-play-sleeping", "sleeping Play refusal code");
  assertEqual(sleeping.sourceRule, "R27-SLEEP-EFFECTS", "sleeping refusal source is R27");
  assertTrue(sleeping.suggestion.includes("Tap the pet"), "sleeping refusal suggests waking the pet");
  const resting = explain(stateOf({ daycare: true }, 60, 60), { kind: "refusal", action: "feed" });
  assertEqual(resting.code, "refusal-feed-resting", "daycare Feed refusal code");
  assertEqual(resting.sourceRule, "R60-DAYCARE", "daycare refusal source is R60");
  assertTrue(resting.suggestion.includes("Tap Resume"), "daycare refusal suggests Resume");
  const egg = explain({ pet: baseSave({ stage: "egg", timer: 5 }), care: 60, joy: 60 },
    { kind: "refusal", action: "play" });
  assertEqual(egg.code, "refusal-play-locked-egg", "egg Play refusal code");
  assertTrue(egg.text.includes("Still hatching"), "egg refusal text is kind");
  const angel = explain({ pet: baseSave({ stage: "angel", timer: 0 }), care: 60, joy: 60 },
    { kind: "refusal", action: "feed" });
  assertEqual(angel.code, "refusal-feed-locked-angel", "angel Feed refusal code");
  assertTrue(angel.text.includes("angel"), "angel refusal text is kind");
  assert.throws(() => Sim.explainFriendly({ pet: childStateForError(), care: 60, joy: 60 }, FACTS,
    { kind: "refusal", action: "clean" }), /action must be feed or play/,
    "unknown refusal action is rejected");

  // The live page shows the same refusal, changes nothing, and clears stale text.
  const fullGame = makeGame({
    save: childSave({ fullness: 70, care: 60, joy: 60 }),
    seed: 6001,
  });
  const fullBefore = fullGame.snapshot();
  fullGame.click("gameFeed");
  const fullAfter = fullGame.snapshot();
  assertEqual(fullAfter.care, fullBefore.care, "refused Feed on the page changes no Care");
  assertEqual(fullAfter.joy, fullBefore.joy, "refused Feed on the page changes no Joy");
  assertEqual(fullAfter.fullness, fullBefore.fullness, "refused Feed on the page changes no fullness");
  assertEqual(fullGame.text("gameMsg"), "Too full...", "the existing refusal flash is kept");
  let view = bubble(fullGame);
  assertEqual(view.hidden, false, "the page shows the too full thought bubble");
  assertEqual(view.kind, "refusal", "the page marks a refusal thought");
  assertEqual(view.text, FRIENDLY.templates.refusal["feed-full"].text,
    "the page uses the same too full template");
  assertEqual(view.pic, "bowl", "the page shows the too full picture");
  assertTrue(view.picHtml.includes("<svg"), "the picture is rendered as a picture");
  assertEqual(view.closeLabel, "Dismiss thought", "the bubble has a dismiss label");
  assertEqual(view.lcd, "1", "the display marks the thought bubble visible");
  fullGame.click("gameThoughtClose");
  view = bubble(fullGame);
  assertEqual(view.hidden, true, "the dismiss button closes the bubble");
  assertEqual(view.text, "", "dismiss clears the bubble text");
  assertEqual(view.kind, "", "dismiss clears the bubble kind");
  assertEqual(view.lcd, "0", "dismiss clears the display marker");
  const fullSave = fullGame.flush();
  for (const key of ["thought", "friendlyExplanation", "explanation", "thoughtText"]) {
    assertTrue(!Object.prototype.hasOwnProperty.call(fullSave, key),
      "the refused Feed does not save " + key);
  }

  // Play refused hungry on the page changes nothing and clears once Care rises.
  const hungryGame = makeGame({
    save: childSave({ care: 20, joy: 60 }),
    seed: 6002,
  });
  assertEqual(bubble(hungryGame).kind, "need", "a hungry pet first explains its need");
  const hungryBefore = hungryGame.snapshot();
  hungryGame.click("gamePlay");
  const hungryAfter = hungryGame.snapshot();
  assertEqual(hungryAfter.care, hungryBefore.care, "refused Play changes no Care");
  assertEqual(hungryAfter.joy, hungryBefore.joy, "refused Play changes no Joy");
  assertEqual(hungryAfter.playCooldown, hungryBefore.playCooldown, "refused Play starts no cooldown");
  view = bubble(hungryGame);
  assertEqual(view.hidden, false, "hungry Play refusal shows a thought bubble");
  assertEqual(view.text, FRIENDLY.templates.refusal["play-hungry"].text,
    "hungry Play refusal uses the matching template");
  assertEqual(view.kind, "refusal", "hungry Play refusal is marked refusal");
  hungryGame.click("gameFeed");
  hungryGame.advance(2.2);
  assertTrue(hungryGame.snapshot().care > 30, "digestion raises Care above the hungry line");
  view = bubble(hungryGame);
  assertEqual(view.hidden, true, "the stale refused-Play bubble clears when Care rises");
  assertEqual(view.text, "", "the stale refused-Play text clears");

  // Play cooldown refusal shows and clears when the cooldown ends (before timeout).
  const cooldownGame = makeGame({
    save: childSave({ care: 60, joy: 60, playCooldown: 3 }),
    seed: 6003,
  });
  const cdBefore = cooldownGame.snapshot();
  cooldownGame.click("gamePlay");
  const cdAfter = cooldownGame.snapshot();
  assertEqual(cdAfter.joy, cdBefore.joy, "cooldown refusal changes no Joy");
  assertEqual(cdAfter.playCooldown, cdBefore.playCooldown, "cooldown refusal keeps the cooldown");
  assertEqual(bubble(cooldownGame).text, FRIENDLY.templates.refusal["play-cooldown"].text,
    "cooldown refusal uses the matching template");
  cooldownGame.advance(3.2);
  view = bubble(cooldownGame);
  assertEqual(view.hidden, true, "the cooldown bubble clears when Play is allowed again");
  assertEqual(view.text, "", "the stale cooldown text clears");

  // Ball refused while sick shows the sick refusal instead of starting a session.
  const sickGame = makeGame({
    save: childSave({ care: 0, joy: 60 }),
    seed: 6004,
  });
  const sickBefore = sickGame.snapshot();
  sickGame.click("gameBall");
  view = bubble(sickGame);
  assertEqual(sickBefore.joy, sickGame.snapshot().joy, "refused Ball changes no Joy");
  assertEqual(view.hidden, false, "sick Ball refusal shows a thought bubble");
  assertEqual(view.text, FRIENDLY.templates.refusal["play-sick"].text,
    "sick Ball refusal uses the sick Play template");
}

function childStateForError() {
  return childSave();
}

function describeState(res, label) {
  assertEqual(res.outcome.action, "play", label + ": outcome action is play");
  assertEqual(res.outcome.accepted, false, label + ": outcome is refused");
  assertEqual(res.outcome.changed, false, label + ": outcome changed nothing");
  oneSentence(res.text, label);
}

function evolutionExplanationsUseActualOutcomeIncludingCap() {
  // Baby mixed, high Care near the cap: Shy Start +2 is capped at 100.
  const cappedPet = baseSave({
    stage: "baby", timer: 0.05, care: 99.4, joy: 60,
    careSum: 600, careTime: 10, age: 20,
  });
  const cappedStep = Sim.step({ pet: cappedPet, care: cappedPet.care, joy: cappedPet.joy }, FACTS, 0.1, {});
  const cappedPetState = cappedStep.state.pet;
  assertEqual(cappedPetState.stage, "child", "the baby grows to child");
  assertEqual(cappedPetState.grades.baby, "mixed", "care history grades the baby mixed");
  const cappedEvent = cappedStep.events.find((item) => item.type === "evolve");
  assertTrue(!!cappedEvent, "one evolve event is emitted");
  assertEqual(cappedEvent.trait, "Shy Start", "Shy Start is learned");
  assertEqual(cappedEvent.careNominal, 2, "the nominal Shy Start cushion is 2");
  close(cappedEvent.careAfter, 100, 1e-9, "the Shy Start cushion caps Care at 100");
  close(cappedEvent.careAfter - cappedEvent.careBefore, cappedEvent.careApplied, 1e-9,
    "careApplied matches the actual before/after change");
  assertTrue(cappedEvent.careApplied > 0 && cappedEvent.careApplied < 2,
    "the capped cushion applied more than 0 and less than nominal 2");
  assertEqual(cappedEvent.careCapped, true, "the evolve event marks the cushion capped");
  close(cappedStep.state.care, cappedEvent.careAfter, 1e-9, "evolve event careAfter matches state care");

  const cappedState = { pet: cappedPetState, care: cappedStep.state.care, joy: cappedStep.state.joy };
  const cappedJson = JSON.stringify(cappedState);
  const capped = explain(cappedState, { kind: "evolution", event: cappedEvent });
  assertEqual(capped.active, true, "the capped evolution gets a friendly explanation");
  assertEqual(capped.kind, "evolution", "the capped explanation is an evolution kind");
  assertEqual(capped.code, "evolution-careCushion-capped", "the capped branch is reported");
  assertEqual(capped.sourceRule, "R05-GROW-STAGE", "the evolution source rule is R05");
  assertEqual(capped.rules.join(","), "R05-GROW-STAGE,R34-TRAIT-EFFECTS",
    "the evolution explanation names R05 and R34");
  assertEqual(capped.icon, "star", "the evolution picture is present");
  assertEqual(capped.outcome.trait, "Shy Start", "the outcome names the learned trait");
  assertEqual(capped.outcome.effectType, "careCushion", "the outcome names the effect type");
  assertEqual(capped.outcome.careNominal, 2, "the outcome keeps nominal and actual separate");
  close(capped.outcome.careApplied, cappedEvent.careApplied, 1e-9,
    "the explanation reports the actual applied Care change (#40)");
  close(capped.outcome.careApplied, cappedEvent.careAfter - cappedEvent.careBefore, 1e-9,
    "the explanation outcome matches the real Care change");
  assertEqual(capped.outcome.careCapped, true, "the explanation marks the cap");
  assertTrue(capped.outcome.careApplied < capped.outcome.careNominal,
    "the capped outcome is not the nominal +2");
  assertTrue(capped.text.includes("topped up Care as far as it goes"),
    "the capped text explains the cap kindly without a grade");
  assertEqual(capped.suggestion, "Tap Play or Feed", "the capped suggestion stays useful");
  oneSentence(capped.text, "capped evolution");
  assertEqual(JSON.stringify(cappedState), cappedJson, "the evolution explanation never mutates state");
  const eventCopy = JSON.stringify(cappedEvent);
  explain(cappedState, { kind: "evolution", event: cappedEvent });
  assertEqual(JSON.stringify(cappedEvent), eventCopy, "the evolution explanation never mutates the event");

  // Baby mixed, lower Care: the full +2 cushion applies.
  const openPet = baseSave({
    stage: "baby", timer: 0.05, care: 60, joy: 60,
    careSum: 600, careTime: 10, age: 20,
  });
  const openStep = Sim.step({ pet: openPet, care: openPet.care, joy: openPet.joy }, FACTS, 0.1, {});
  const openEvent = openStep.events.find((item) => item.type === "evolve");
  assertEqual(openEvent.grade, "mixed", "the uncapped pet also learns Shy Start");
  close(openEvent.careApplied, 2, 1e-9, "the uncapped cushion applies the full +2");
  assertEqual(openEvent.careCapped, false, "the uncapped cushion is not marked capped");
  const open = explain(
    { pet: openStep.state.pet, care: openStep.state.care, joy: openStep.state.joy },
    { kind: "evolution", event: openEvent }
  );
  assertEqual(open.code, "evolution-careCushion-applied", "the uncapped branch is reported");
  close(open.outcome.careApplied, 2, 1e-9, "the uncapped explanation reports +2");
  assertEqual(open.outcome.careCapped, false, "the uncapped explanation is not capped");
  assertTrue(open.text.includes("cozy Care top-up"), "the uncapped text is kind");
  assertEqual(open.suggestion, "Tap Feed or Play", "the uncapped suggestion stays useful");
  oneSentence(open.text, "uncapped evolution");

  // A synthetic full-Care cushion reports zero applied and keeps its suggestion valid.
  const full = explain({ pet: cappedPetState, care: 100, joy: 60 }, {
    kind: "evolution",
    event: {
      type: "evolve", from: "baby", stage: "child", grade: "mixed", trait: "Shy Start",
      careBefore: 100, careAfter: 100, careNominal: 2, careApplied: 0, careCapped: true,
    },
  });
  assertEqual(full.code, "evolution-careCushion-full", "the full Care branch is reported");
  assertEqual(full.outcome.careApplied, 0, "the full branch reports zero applied");
  assertEqual(full.outcome.careCapped, true, "the full branch still records the cap");
  assertTrue(full.text.includes("Care already full"), "the full text matches the actual outcome");
  assertEqual(full.suggestion, "Tap Play", "the full Care suggestion avoids suggesting Feed");
  oneSentence(full.text, "full evolution");

  // Other evolution effects use their own local templates and actual effect facts.
  const sunnyPet = baseSave({
    stage: "baby", timer: 0.05, care: 85, joy: 60,
    careSum: 850, careTime: 10, age: 20,
  });
  const sunnyStep = Sim.step({ pet: sunnyPet, care: sunnyPet.care, joy: sunnyPet.joy }, FACTS, 0.1, {});
  const sunnyEvent = sunnyStep.events.find((item) => item.type === "evolve");
  assertEqual(sunnyEvent.grade, "good", "the high average baby is good");
  assertEqual(sunnyEvent.trait, "Sunny Start", "Sunny Start is learned");
  const sunny = explain(
    { pet: sunnyStep.state.pet, care: sunnyStep.state.care, joy: sunnyStep.state.joy },
    { kind: "evolution", event: sunnyEvent }
  );
  assertEqual(sunny.code, "evolution-firstPlayJoyBonus", "the Sunny Start branch is reported");
  assertEqual(sunny.outcome.effectType, "firstPlayJoyBonus", "the effect type is recorded");
  assertEqual(sunny.outcome.effectAmount, 2, "the effect amount is recorded");
  assertEqual(sunny.suggestion, "Tap Play", "Sunny Start suggests Play");
  assertTrue(sunny.text.includes("Sunny Start"), "the text names the learned trait");
  oneSentence(sunny.text, "Sunny Start evolution");

  // Adult perfect path becomes the secret Monarch without showing a grade judgment.
  const teenPet = baseSave({
    stage: "teen", path: ["good", "good"], grades: { baby: "good", child: "good", teen: null },
    timer: 0.05, care: 85, joy: 60, careSum: 900, careTime: 10, age: 150,
  });
  const teenStep = Sim.step({ pet: teenPet, care: teenPet.care, joy: teenPet.joy }, FACTS, 0.1, {});
  const teenEvent = teenStep.events.find((item) => item.type === "evolve");
  assertEqual(teenEvent.stage, "adult", "the teen grows to adult");
  assertEqual(teenEvent.perfect, true, "the all-good path becomes perfect");
  const teen = explain(
    { pet: teenStep.state.pet, care: teenStep.state.care, joy: teenStep.state.joy },
    { kind: "evolution", event: teenEvent }
  );
  assertEqual(teen.code, "evolution-gift", "the Kind Heart effect code is kept");
  assertTrue(teen.text.includes("secret Monarch"), "the Monarch outcome is named kindly");
  assertEqual(teen.outcome.perfect, true, "the actual perfect outcome is recorded");
  assertTrue(!("grade" in teen.outcome), "no internal grade is exposed in the explanation outcome");
  oneSentence(teen.text, "Monarch evolution");

  // No extra simulation change: explanations do not alter a trace-on/off step.
  const probe = baseSave({ stage: "baby", timer: 0.05, care: 99.4, joy: 60, careSum: 600, careTime: 10, age: 20 });
  const withoutTrace = Sim.step({ pet: probe, care: probe.care, joy: probe.joy }, FACTS, 0.1, {});
  const trace = Sim.createTrace({ limit: 100 });
  const withTrace = Sim.step({ pet: probe, care: probe.care, joy: probe.joy }, FACTS, 0.1, { trace: trace });
  assertEqual(JSON.stringify(withTrace.state), JSON.stringify(withoutTrace.state),
    "trace-on and trace-off runs keep identical state");
  assertEqual(JSON.stringify(withTrace.events), JSON.stringify(withoutTrace.events),
    "trace-on and trace-off runs keep identical events");
  assertTrue(trace.entries.some((entry) => entry.rule === "R05-GROW-STAGE"),
    "the ordinary R05 trace still runs");
}

function pageBubbleIsOptionalDismissibleAndClearsStaleMessages() {
  // A need bubble appears for an actual need, with a picture and close control.
  const needGame = makeGame({ save: childSave({ care: 25, joy: 60 }), seed: 6010 });
  let view = bubble(needGame);
  assertEqual(view.hidden, false, "a hungry pet shows a need thought bubble on Play");
  assertEqual(view.kind, "need", "the need bubble kind");
  assertEqual(view.text, FRIENDLY.templates.need.hungry.text, "the need bubble text matches the template");
  assertEqual(view.pic, "apple", "the need bubble shows its picture");
  assertTrue(view.picHtml.includes("<svg"), "the picture is inline SVG with no new sprite");
  assertEqual(view.closeLabel, "Dismiss thought", "the close button is labeled for everyone");
  assertEqual(needGame.sfxCalls.length, 0, "showing a thought bubble adds no sound");
  const snap = needGame.snapshot();
  for (const key of ["thought", "friendlyExplanation", "explanation", "thoughtText", "showThought"]) {
    assertTrue(!Object.prototype.hasOwnProperty.call(snap, key), "the live snapshot does not add " + key);
  }
  const saved = needGame.flush();
  for (const key of ["thought", "friendlyExplanation", "explanation", "thoughtText", "showThought"]) {
    assertTrue(!Object.prototype.hasOwnProperty.call(saved, key),
      "the saved pet does not add " + key);
  }
  assertTrue(RI.validateSnapshot(saved, FACTS) !== null, "the saved pet passes replay validation");
  const prepared = RI.prepareSnapshot(saved, FACTS);
  assertTrue(!!prepared && !!prepared.pet, "replay prepareSnapshot accepts the pet");

  // Dismiss hides it; the same ongoing need does not immediately re-open it.
  needGame.click("gameThoughtClose");
  view = bubble(needGame);
  assertEqual(view.hidden, true, "dismiss hides the need bubble");
  assertEqual(view.text, "", "dismiss clears the need text");
  assertEqual(view.lcd, "0", "dismiss clears the visible marker");
  needGame.advance(2);
  view = bubble(needGame);
  assertEqual(view.hidden, true, "the dismissed need does not re-open while it remains");
  assertEqual(view.text, "", "the dismissed need text stays clear");

  // The bubble auto-hides after its short show time and does not repeat for the same need.
  const timeoutGame = makeGame({ save: childSave({ care: 25, joy: 60 }), seed: 6011 });
  assertEqual(bubble(timeoutGame).hidden, false, "the timeout pet starts with a need bubble");
  timeoutGame.advance(FRIENDLY.showSeconds.need + 0.5);
  view = bubble(timeoutGame);
  assertEqual(view.hidden, true, "the need bubble hides after its short show time");
  assertEqual(view.text, "", "the hidden need bubble clears its text");
  timeoutGame.advance(2);
  view = bubble(timeoutGame);
  assertEqual(view.hidden, true, "the same ongoing need does not repeat after the timeout");

  // Changing needs replaces the bubble with the new selected need, never stale text.
  const mixedNeed = makeGame({
    save: childSave({ care: 60, joy: 25, dirty: true, messAwakeTime: 100, callReason: "mess", callTime: 0 }),
    seed: 6012,
  });
  view = bubble(mixedNeed);
  assertEqual(view.hidden, false, "messy bored pet shows a thought bubble");
  assertEqual(view.text, FRIENDLY.templates.need.mess.text, "mess outranks bored in the bubble");
  mixedNeed.tapMess();
  view = bubble(mixedNeed);
  assertEqual(view.hidden, false, "after cleaning, the next need explains itself");
  assertEqual(view.kind, "need", "the next need is still a need thought");
  assertEqual(view.text, FRIENDLY.templates.need.bored.text,
    "the stale mess bubble is replaced by the bored bubble");
  assertEqual(view.pic, "ball", "the picture updates to the bored picture");

  // Leaving Play hides the bubble; a new pet load resets it; daycare hides it too.
  const leaveGame = makeGame({ save: childSave({ care: 25, joy: 60 }), seed: 6013 });
  assertEqual(bubble(leaveGame).hidden, false, "the leaving pet starts with a bubble");
  leaveGame.dom.tabs[1].click();
  assertEqual(bubble(leaveGame).hidden, true, "leaving Play hides the thought bubble");
  assertEqual(bubble(leaveGame).text, "", "leaving Play clears the bubble text");
  leaveGame.dom.tabs[0].click();
  assertEqual(bubble(leaveGame).hidden, true, "returning to Play does not repeat the same need alert");

  const daycareGame = makeGame({ save: childSave({ care: 25, joy: 60 }), seed: 6014 });
  assertEqual(bubble(daycareGame).hidden, false, "the daycare pet starts with a need bubble");
  daycareGame.click("gameDaycareBtn");
  assertEqual(bubble(daycareGame).hidden, true, "starting daycare clears the thought bubble");
  assertEqual(bubble(daycareGame).text, "", "starting daycare clears the thought text");

  // Reduced motion keeps the words readable and adds no sound.
  const calmMotion = makeGame({ save: childSave({ care: 25, joy: 60 }), seed: 6015, reducedMotion: true });
  view = bubble(calmMotion);
  assertEqual(view.hidden, false, "reduced motion still shows the thought bubble");
  assertEqual(view.text, FRIENDLY.templates.need.hungry.text, "reduced motion keeps the kind sentence");
  assertEqual(calmMotion.sfxCalls.length, 0, "reduced motion still adds no sound");

  // Older saves without newer fields load, explain the current need and stay compatible.
  const oldSave = childSave({ care: 25, joy: 60 });
  delete oldSave.callCooldown;
  delete oldSave.callTime;
  delete oldSave.fullness;
  delete oldSave.playCooldown;
  delete oldSave.sleepiness;
  delete oldSave.stuffiness;
  delete oldSave.stuffyTimer;
  const oldGame = makeGame({ save: oldSave, seed: 6016 });
  view = bubble(oldGame);
  assertEqual(view.hidden, false, "an older hungry save gets the current need bubble");
  assertEqual(view.text, FRIENDLY.templates.need.hungry.text, "the older save uses the same template");
  const oldSaved = oldGame.flush();
  assertTrue(RI.validateSnapshot(oldSaved, FACTS) !== null, "the older save still passes replay validation");
  for (const key of ["thought", "friendlyExplanation", "explanation"]) {
    assertTrue(!Object.prototype.hasOwnProperty.call(oldSaved, key), "the older save adds no " + key);
  }

  // A capped evolution on the page shows the capped outcome, then clears and stays unsaved.
  const evoGame = makeGame({
    save: baseSave({ stage: "baby", timer: 0.05, care: 99.4, joy: 60, careSum: 600, careTime: 10, age: 20 }),
    seed: 6017,
  });
  evoGame.advance(0.1);
  assertEqual(evoGame.snapshot().stage, "child", "the page grows the pet to child");
  close(evoGame.snapshot().care, 100, 1e-9, "the page caps Shy Start Care at 100");
  view = bubble(evoGame);
  assertEqual(view.hidden, false, "the page shows the evolution thought bubble");
  assertEqual(view.kind, "evolution", "the page marks the evolution thought");
  assertEqual(view.text, FRIENDLY.templates.evolution.careCushion.capped.text.replace("{stage}", "New stage"),
    "the page shows the capped evolution outcome");
  assertEqual(view.pic, "star", "the evolution picture is shown");
  assertEqual(evoGame.snapshot().stagePlayed, false, "the bubble changes no stagePlayed flag");
  const evoSaved = evoGame.flush();
  assertTrue(RI.validateSnapshot(evoSaved, FACTS) !== null, "the grown pet still passes replay validation");
  for (const key of ["thought", "friendlyExplanation", "explanation"]) {
    assertTrue(!Object.prototype.hasOwnProperty.call(evoSaved, key), "the grown pet does not save " + key);
  }
  evoGame.click("gameThoughtClose");
  assertEqual(bubble(evoGame).hidden, true, "the evolution bubble can be dismissed");
  evoGame.advance(FRIENDLY.showSeconds.evolution + 0.5);
  assertEqual(bubble(evoGame).hidden, true, "the dismissed evolution bubble stays hidden");

  // A fresh uncapped evolution auto-clears after its show time.
  const evoClear = makeGame({
    save: baseSave({ stage: "baby", timer: 0.05, care: 60, joy: 60, careSum: 600, careTime: 10, age: 20 }),
    seed: 6018,
  });
  evoClear.advance(0.1);
  view = bubble(evoClear);
  assertEqual(view.kind, "evolution", "the uncapped evolution shows a bubble");
  assertEqual(view.text, FRIENDLY.templates.evolution.careCushion.applied.text.replace("{stage}", "New stage"),
    "the uncapped evolution text matches the actual outcome");
  evoClear.advance(FRIENDLY.showSeconds.evolution + 0.5);
  view = bubble(evoClear);
  assertEqual(view.hidden, true, "the evolution bubble clears after its show time");
  assertEqual(view.text, "", "the stale evolution text clears");
}

// ---- runner --------------------------------------------------------------

const scenarios = [
  factsRuleCacheAndWiring,
  pureNeedExplanationsMatchSelectedAttention,
  refusalExplanationsMatchSelectedRuleAndOutcome,
  evolutionExplanationsUseActualOutcomeIncludingCap,
  pageBubbleIsOptionalDismissibleAndClearsStaleMessages,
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
    [RULES_MD, ["R71-FRIENDLY-EXPLANATIONS", "friendlyExplanations", "Issue #60", "explainFriendly()",
      "need", "refusal", "evolution", "selected rule", "actual outcome", "capped effects", "#40",
      "Shy Start", "optional", "dismissible", "stale", "one short, kind sentence", "picture",
      "actionable suggestion", "grades", "tamaphony-v63", "test_friendly_explanations.js"]],
    [README_MD, ["R71-FRIENDLY-EXPLANATIONS", "friendlyExplanations", "Issue #60", "explainFriendly()",
      "need", "refusal", "evolution", "selected rule", "actual outcome", "capped effects", "#40",
      "Shy Start", "optional", "dismissible", "stale", "one short, kind sentence", "picture",
      "actionable suggestion", "grades", "126", "tamaphony-v63", "test_friendly_explanations.js"]],
    [BACKLOG_MD, ["R71-FRIENDLY-EXPLANATIONS", "friendlyExplanations", "#60", "explainFriendly()",
      "need", "refusal", "evolution", "selected rule", "actual outcome", "capped effects", "#40",
      "Shy Start", "optional", "dismissible", "stale", "one short, kind sentence", "picture",
      "actionable suggestion", "grades", "126", "tamaphony-v63", "test_friendly_explanations.js"]],
  ];
  for (const [file, tokens] of docs) {
    const content = fs.readFileSync(file, "utf8").toLowerCase();
    for (const token of tokens) {
      if (!content.includes(token.toLowerCase())) {
        failed += 1;
        console.error("not ok - " + path.basename(file) + " mentions " + token);
      }
    }
  }
  if (failed > 0) {
    console.error(failed + " friendly explanation check(s) failed");
    process.exit(1);
  }
  console.log(scenarios.length + " friendly explanation scenarios passed");
})();
