#!/usr/bin/env node
// Bounded per-pet experience history regression tests for Issue #53.
//
// Run from the repository root:
//   node files/tamaphony/test_pet_history.js

"use strict";
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { createGame, makeStorage, RULES, MANIFEST, SAVE_KEY } = require("./game_harness.js");
const Sim = require("./simulation.js");
const SF = require("./save_files.js");
const RI = require("./replay_interface.js");

const FACTS = RULES.facts;
const HISTORY = FACTS.petHistory;
const RECALL = HISTORY.recall;
const MEM_KEY = FACTS.memories.storageKey;
const RECOVERY_KEY = FACTS.saveFiles.recoveryKey;
const DAY = 1700000000000;
const ROOT = path.join(__dirname, "..", "..");
const HTML_PATH = path.join(__dirname, "lcd-demo.html");
const HTML = fs.readFileSync(HTML_PATH, "utf8");
const SW_PATH = path.join(__dirname, "sw.js");
const RULES_MD = path.join(__dirname, "RULES.md");
const README_MD = path.join(ROOT, "README.md");
const BACKLOG_MD = path.join(__dirname, "BACKLOG.md");
const WORKFLOW = path.join(ROOT, ".github", "workflows", "web.yml");
const TEST_PATH = path.join(__dirname, "test_pet_history.js");

function assertTrue(value, label) {
  if (!value) throw new Error(label);
}

function assertEqual(actual, expected, label) {
  if (actual !== expected) {
    throw new Error(label + ": expected " + JSON.stringify(expected) + ", got " + JSON.stringify(actual));
  }
}

function near(actual, expected, tolerance, label) {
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

function hist(list) {
  return { v: HISTORY.version, list: list || [] };
}

function makeGame(options) {
  options = options || {};
  const storage = options.storage || makeStorage();
  if (options.save) storage.setItem(SAVE_KEY, JSON.stringify(options.save));
  if (options.memories) storage.setItem(MEM_KEY, JSON.stringify({ v: FACTS.memories.version, list: options.memories }));
  return createGame({
    storage: storage,
    clock: { ms: options.now === undefined ? DAY : options.now },
    seed: options.seed === undefined ? 53 : options.seed,
  });
}

function storedSave(game) {
  return game.flush();
}

function historyList(game) {
  return game.snapshot().history.list;
}

function entry(list, kind) {
  return list.find((item) => item.k === kind) || null;
}

function countOf(list, kind) {
  const found = entry(list, kind);
  return found ? found.n : 0;
}

function openGrownup(game) {
  game.click("menuGrownup");
  assertEqual(game.el("grownupView").hidden, false, "Grown-up area opens");
}

function openPetTab(game) {
  game.dom.tabs[1].click();
}

function profilesOf(game) {
  const raw = game.storage.getItem(FACTS.petProfiles.storageKey);
  return raw ? JSON.parse(raw) : { v: FACTS.petProfiles.version, activeId: "", profiles: [] };
}

function memoriesOf(game) {
  const raw = game.storage.getItem(MEM_KEY);
  return raw ? JSON.parse(raw) : { v: FACTS.memories.version, list: [] };
}

function profileCard(game, name) {
  return game.el("profileList").children.find((card) => card.children[1] && card.children[1].textContent === name);
}

function confirmSwitch(game, name) {
  openPetTab(game);
  const card = profileCard(game, name);
  assertTrue(!!card, "profile card for " + name + " exists");
  card.click();
  assertEqual(game.el("profileSwitch").hidden, false, "switch preview opens for " + name);
  game.click("profileSwitchConfirm");
  assertTrue(game.text("gamePetName") === name, "active pet is " + name);
}

function wait() {
  return new Promise((resolve) => setImmediate(resolve)).then(() => new Promise((resolve) => setImmediate(resolve)));
}

function pickFile(game, text, options) {
  options = options || {};
  const file = {
    name: options.name || "save.json",
    size: text.length,
    text() { return Promise.resolve(text); },
  };
  const input = game.el("importFile");
  input.files = [file];
  input.dispatch("change");
  return wait();
}

function lastDownload(game) {
  assertTrue(game.downloads.length > 0, "a download was started");
  return game.downloads[game.downloads.length - 1];
}

function calmAdultSave(history) {
  return baseSave({
    name: "Calm",
    petId: "pet-calm",
    stage: "adult",
    path: ["mixed", "mixed", "good"],
    timer: 0,
    care: 100,
    joy: 100,
    age: 160,
    history: history,
  });
}

const scenarios = [];
function scenario(name, fn) {
  scenarios.push({ name: name, fn: fn });
}

// ---- scenarios -----------------------------------------------------------

scenario("facts, rule, cache and kind wiring describe pet history", () => {
  assertEqual(HISTORY.issue, 53, "petHistory names Issue #53");
  assertEqual(HISTORY.version, 1, "petHistory version");
  assertEqual(HISTORY.saveField, "history", "history lives in the pet save field history");
  assertEqual(HISTORY.maxEntries, 14, "petHistory maxEntries");
  assertEqual(HISTORY.maxCount, 99, "petHistory maxCount");
  assertEqual(HISTORY.maxAgeSeconds, 86400, "petHistory maxAgeSeconds");
  assertEqual(HISTORY.maxBytes, 2048, "petHistory maxBytes");
  assertEqual(HISTORY.separateFromAngelMemories, true, "history stays separate from angel memorials");
  assertEqual(HISTORY.offlineFirst, true, "history is offline-first");
  assertEqual(HISTORY.plainJavaScript, true, "history uses plain JavaScript");
  assertEqual(HISTORY.noPlayerInfo, true, "history stores no player information");
  assertEqual(HISTORY.logsTicks, false, "history does not log every tick");

  const kinds = Object.keys(HISTORY.kinds);
  const onceKinds = kinds.filter((kind) => HISTORY.kinds[kind].once);
  const repeatKinds = kinds.filter((kind) => !HISTORY.kinds[kind].once);
  assertEqual(kinds.length, 17, "17 recorded experience kinds");
  assertEqual(onceKinds.join(","), HISTORY.onceKinds.join(","), "once kinds match the kind table");
  assertEqual(repeatKinds.join(","), HISTORY.repeatKinds.join(","), "repeat kinds match the kind table");
  assertEqual(HISTORY.onceKinds.length, 9, "nine once kinds");
  assertEqual(HISTORY.repeatKinds.length, 8, "eight repeat kinds");
  for (const kind of kinds) {
    const info = HISTORY.kinds[kind];
    assertTrue(typeof info.label === "string" && info.label.length > 0, kind + " has a label");
    assertTrue(typeof info.once === "boolean", kind + " has an once flag");
    assertTrue(["first", "enjoyable", "outcome"].includes(info.group), kind + " has a group");
  }

  assertEqual(RECALL.minStage, "baby", "recall starts at baby stage");
  assertEqual(RECALL.firstAfterSeconds, 12, "recall first calm wait");
  assertEqual(RECALL.everySeconds, 45, "recall calm wait between bubbles");
  assertEqual(RECALL.showSeconds, 3, "recall bubble hides after a short time");
  assertEqual(RECALL.happyKinds.slice().sort().join(","), kinds.slice().sort().join(","), "recall covers every happy kind");
  for (const kind of RECALL.happyKinds) {
    assertTrue(!!HISTORY.kinds[kind], kind + " is a known happy kind");
    const line = RECALL.lines[kind];
    assertTrue(typeof line === "string" && line.length > 0 && line.length <= 40, kind + " has a short recall line");
    assertTrue(line.includes("Remember"), kind + " recall line recalls a shared moment");
  }
  const recallCopy = Object.keys(RECALL.lines).map((kind) => RECALL.lines[kind]).concat([HISTORY.tip]).join(" ").toLowerCase();
  for (const bad of ["miss you", "missed", "lonely", "sorry", "guilt", "neglect", "shame", "bad pet", "punish", "starving", "smelly"]) {
    assertTrue(!recallCopy.includes(bad), "recall copy has no " + bad + " phrasing");
  }
  assertTrue(HISTORY.tip.includes("Each pet keeps a short, private history"), "Guide tip explains the bonded pet history");
  assertTrue(HISTORY.tip.includes("Angel memories stay separate"), "Guide tip explains the angel memorial separation");
  assertTrue(HISTORY.note.includes("tamaphony-pet-v1") && HISTORY.note.includes("maxEntries (14)") && HISTORY.note.includes("126 sprites"), "petHistory note records save, limits and sprite invariant");

  const rule = RULES.rules.find((item) => item.id === "R65-PET-HISTORY");
  assertTrue(!!rule, "R65-PET-HISTORY rule exists");
  assertEqual(rule.scope, "play", "R65 scope");
  const ruleWhen = rule.when.join(" ");
  const ruleThen = rule.then.join(" ");
  assertTrue(ruleWhen.includes("hatches") && ruleWhen.includes("calm"), "R65 when covers records and calm recall");
  for (const token of ["pet save field history", "17 kinds", "maxEntries (14)", "maxCount (99)", "86400",
    "no tick is logged", "repeatable entry with the lowest count", "once entries are never forgotten",
    "R39", "firstAfterSeconds (12 s)", "everySeconds (45 s)", "showSeconds (3 s)", "adds no sound",
    "offline-first", "older saves", "126 sprites", "tamaphony-v57", "test_pet_history.js"]) {
    assertTrue(ruleThen.includes(token), "R65 then mentions " + token);
  }
  assertTrue(rule.source.includes("test_pet_history.js"), "R65 source names the pet history test");

  for (const name of ["freshHistory", "normalizeHistory", "recordExperience", "pickRecall"]) {
    assertEqual(typeof Sim[name], "function", "simulation.js exports " + name + "()");
  }
  const simSource = fs.readFileSync(path.join(__dirname, "simulation.js"), "utf8");
  assertTrue(simSource.includes('rule: "R65-PET-HISTORY"'), "simulation.js trace uses R65-PET-HISTORY");
  for (const token of ['id="gameRecall"', 'id="gameRecallText"', 'role="note" aria-live="polite" hidden',
    "const HISTORY = F.petHistory || {", "function normalizePetHistory(raw, stage)", "function resetRecall()",
    "function hideRecall()", "function showRecall(line)", "function remember(kind)", "function clearHistory()",
    "function recallStep(dt)", 'g.history = normalizePetHistory(null, "egg")', "history: normalizePetHistory(pet.history, pet.stage)",
    'remember("hatch")', 'remember("feed")', 'remember("clean")', 'remember("play")', 'remember("pat")',
    'remember("toy")', 'remember("first-toy")', 'remember("paint")', 'remember("daycare")', 'remember("first-hobby")',
    'remember("first-keepsake")', 'remember("first-daycare")', 'remember("first-ball")', 'remember("recovered")',
    "remember(growthKind)", "clearHistory();", "recordMemory();", "recallStep(dt)", "hideRecall();", "resetRecall();"]) {
    assertTrue(HTML.includes(token), "lcd-demo.html contains " + token);
  }
  assertTrue(!HTML.includes('id="petHistory"'), "Pet screen has no history log list");
  assertTrue(HTML.indexOf('id="gameRecall"') < HTML.indexOf('id="petView"'), "recall bubble lives in Play, not on the Pet screen");
  assertTrue(HTML.includes(HISTORY.tip), "generated Guide shows the pet history tip");
  const spritesSource = fs.readFileSync(path.join(__dirname, "build_sprites.py"), "utf8");
  assertTrue(spritesSource.includes("pet_history") && spritesSource.includes("pet_history[\"tip\"]"), "build_sprites.py includes the petHistory tip in the Guide");

  const sw = fs.readFileSync(SW_PATH, "utf8");
  assertTrue(sw.includes("tamaphony-v62"), "service worker cache is v62");
  assertTrue(!sw.includes("tamaphony-v60"), "service worker cache moved past v60");

  const workflow = fs.readFileSync(WORKFLOW, "utf8");
  assertTrue(workflow.includes("node files/tamaphony/test_pet_history.js"), "CI runs the pet history test");
  assertEqual(MANIFEST.sprites.length, 126, "no new sprites were added for history or recall (126 sprites)");
});

scenario("pure history summarizes, forgets deterministically and stays bounded", () => {
  assert.deepStrictEqual(Sim.freshHistory(FACTS), hist(), "freshHistory starts empty");
  assert.throws(() => Sim.freshHistory({}), /needs rule facts/, "freshHistory needs facts");

  for (const bad of [null, undefined, {}, { v: 2, list: [] }, { v: 1, list: "nope" }, []]) {
    assert.deepStrictEqual(Sim.normalizeHistory(bad, FACTS), hist(), "bad history normalizes to empty");
  }

  const raw = {
    v: 1,
    list: [
      { k: "toy", n: 500, t: 999999, extra: true },
      { k: "hatch", n: 9, t: 12 },
      { k: "mystery", n: 1, t: 1 },
      null,
      { k: "toy", n: 3, t: 20 },
      { k: "feed", n: -4, t: -9 },
      "bad",
    ],
  };
  const rawCopy = JSON.stringify(raw);
  const norm = Sim.normalizeHistory(raw, FACTS);
  assertEqual(JSON.stringify(raw), rawCopy, "normalizeHistory does not mutate its input");
  assertEqual(norm.list.map((item) => item.k).join(","), "toy,hatch,feed", "normalizeHistory keeps known kinds once");
  assertEqual(entry(norm.list, "toy").n, 99, "normalizeHistory caps counts at maxCount");
  assertEqual(entry(norm.list, "toy").t, 20, "normalizeHistory keeps the earliest clamped age");
  assertEqual(entry(norm.list, "hatch").n, 1, "normalizeHistory forces once kinds to one");
  assertEqual(entry(norm.list, "hatch").t, 12, "normalizeHistory keeps a once age");
  assertEqual(entry(norm.list, "feed").n, 1, "normalizeHistory clamps a bad count to one");
  assertEqual(entry(norm.list, "feed").t, 0, "normalizeHistory clamps a bad age to zero");
  assertEqual(Object.keys(norm.list[0]).sort().join(","), "k,n,t", "entries are compact triples");

  const firstFeed = Sim.recordExperience(Sim.freshHistory(FACTS), FACTS, "feed", { age: 12.6 });
  assertEqual(firstFeed.ok, true, "first record succeeds");
  assertEqual(firstFeed.history.list[0].t, 13, "recordExperience rounds pet age to whole seconds");
  const firstBefore = JSON.stringify(firstFeed.history);
  const nextRecord = Sim.recordExperience(firstFeed.history, FACTS, "play", { age: 30 });
  assertEqual(JSON.stringify(firstFeed.history), firstBefore, "recordExperience does not mutate its input");
  assert.notStrictEqual(nextRecord.history, firstFeed.history, "recordExperience returns a copied history");
  assert.deepStrictEqual(
    Sim.recordExperience(Sim.freshHistory(FACTS), FACTS, "toy", { age: 5 }).history,
    Sim.recordExperience(Sim.freshHistory(FACTS), FACTS, "toy", { age: 5 }).history,
    "the same record input gives the same history"
  );
  assert.throws(() => Sim.recordExperience(Sim.freshHistory(FACTS), FACTS, "unknown", { age: 1 }), /unknown pet history kind/, "recordExperience rejects unknown kinds");

  const once1 = Sim.recordExperience(Sim.freshHistory(FACTS), FACTS, "hatch", { age: 3 });
  const once2 = Sim.recordExperience(once1.history, FACTS, "hatch", { age: 4 });
  assertEqual(once1.ok, true, "first once event records");
  assertEqual(once2.ok, false, "a once event is not recorded again");
  assertEqual(JSON.stringify(once2.history), JSON.stringify(once1.history), "a repeated once event changes nothing");

  let counted = Sim.freshHistory(FACTS);
  for (let i = 0; i < 150; i += 1) counted = Sim.recordExperience(counted, FACTS, "feed", { age: i }).history;
  assertEqual(counted.list.length, 1, "repeated feeds stay one summary entry");
  assertEqual(counted.list[0].n, 99, "feed count caps at maxCount");
  assertEqual(counted.list[0].t, 0, "feed keeps the first age");

  const traceEntries = [];
  const traced = Sim.recordExperience(Sim.freshHistory(FACTS), FACTS, "toy", { age: 7, trace: traceEntries, time: 42 });
  assertEqual(traceEntries.length, 1, "recordExperience can record an opt-in trace entry");
  assertEqual(traceEntries[0].rule, "R65-PET-HISTORY", "history trace uses R65");
  assertEqual(traced.history.list[0].k, "toy", "traced record still changes history");

  let forgetHistory = Sim.freshHistory(FACTS);
  for (let i = 0; i < HISTORY.onceKinds.length; i += 1) {
    forgetHistory = Sim.recordExperience(forgetHistory, FACTS, HISTORY.onceKinds[i], { age: i + 1 }).history;
  }
  assertEqual(forgetHistory.list.length, 9, "nine once kinds recorded");
  for (let i = 0; i < 3; i += 1) forgetHistory = Sim.recordExperience(forgetHistory, FACTS, "feed", { age: 10 }).history;
  forgetHistory = Sim.recordExperience(forgetHistory, FACTS, "play", { age: 20 }).history;
  for (let i = 0; i < 2; i += 1) forgetHistory = Sim.recordExperience(forgetHistory, FACTS, "clean", { age: 30 }).history;
  forgetHistory = Sim.recordExperience(forgetHistory, FACTS, "pat", { age: 40 }).history;
  for (let i = 0; i < 5; i += 1) forgetHistory = Sim.recordExperience(forgetHistory, FACTS, "paint", { age: 50 }).history;
  assertEqual(forgetHistory.list.length, 14, "history fills to maxEntries without dropping a once kind");
  const toyStep = Sim.recordExperience(forgetHistory, FACTS, "toy", { age: 60 });
  assertEqual(toyStep.forgotten, "play", "forgetting drops the lowest count, then the earliest first age");
  forgetHistory = toyStep.history;
  const patStep = Sim.recordExperience(forgetHistory, FACTS, "daycare", { age: 70 });
  assertEqual(patStep.forgotten, "pat", "forgetting repeats with the next lowest count");
  forgetHistory = patStep.history;
  const daycareStep = Sim.recordExperience(forgetHistory, FACTS, "recovered", { age: 80 });
  assertEqual(daycareStep.forgotten, "toy", "forgetting keeps the tie-break deterministic");
  forgetHistory = daycareStep.history;
  assertEqual(forgetHistory.list.length, HISTORY.maxEntries, "history stays at maxEntries");
  const forgetKinds = forgetHistory.list.map((item) => item.k);
  for (const kind of HISTORY.onceKinds) assertTrue(forgetKinds.includes(kind), "once kind " + kind + " is never forgotten");
  for (const kind of ["play", "pat", "toy"]) assertTrue(!forgetKinds.includes(kind), "repeat kind " + kind + " was forgotten");
  for (const kind of ["feed", "clean", "paint", "daycare", "recovered"]) assertTrue(forgetKinds.includes(kind), "kept repeat kind " + kind);
  assertEqual(entry(forgetHistory.list, "feed").n, 3, "kept count is preserved");
  assertEqual(entry(forgetHistory.list, "paint").n, 5, "kept higher count is preserved");

  const smallFacts = { petHistory: Object.assign({}, HISTORY, { maxEntries: 3 }) };
  let tied = Sim.freshHistory(smallFacts);
  for (const kind of ["toy", "pat", "paint"]) tied = Sim.recordExperience(tied, smallFacts, kind, { age: 5 }).history;
  const tiedStep = Sim.recordExperience(tied, smallFacts, "feed", { age: 5 });
  assertEqual(tiedStep.forgotten, "toy", "equal counts and ages forget the oldest list slot");
  assertEqual(tiedStep.history.list.map((item) => item.k).join(","), "pat,paint,feed", "the oldest slot goes first on a full tie");

  const emptyPick = Sim.pickRecall(Sim.freshHistory(FACTS), FACTS, 0);
  assertEqual(emptyPick.ok, false, "an empty history has nothing to recall");
  assertEqual(emptyPick.line, "", "an empty pick has no line");
  const mixed = hist([{ k: "toy", n: 2, t: 1 }, { k: "hatch", n: 1, t: 2 }, { k: "pat", n: 1, t: 3 }]);
  const mixedCopy = JSON.stringify(mixed);
  const p0 = Sim.pickRecall(mixed, FACTS, 0);
  assertEqual(p0.ok, true, "a happy history gives a recall");
  assertEqual(p0.kind, "toy", "first recall picks the first happy moment");
  assertEqual(p0.line, RECALL.lines.toy, "first recall uses the toy line");
  assertEqual(p0.nextCursor, 1, "recall cursor advances");
  assertEqual(JSON.stringify(mixed), mixedCopy, "pickRecall does not mutate history");
  assert.deepStrictEqual(Sim.pickRecall(mixed, FACTS, 0), p0, "pickRecall is deterministic");
  assertEqual(Sim.pickRecall(mixed, FACTS, p0.nextCursor).kind, "hatch", "second recall rotates to the next moment");
  assertEqual(Sim.pickRecall(mixed, FACTS, 2).kind, "pat", "third recall rotates again");
  assertEqual(Sim.pickRecall(mixed, FACTS, 3).kind, "toy", "recall cursor wraps around");
  const noLinesFacts = { petHistory: Object.assign({}, HISTORY, { recall: Object.assign({}, RECALL, { lines: {} }) }) };
  assertEqual(Sim.pickRecall(mixed, noLinesFacts, 0).line, RECALL.message, "missing recall lines fall back to the message");
  const onlyPaintFacts = { petHistory: Object.assign({}, HISTORY, { recall: Object.assign({}, RECALL, { happyKinds: ["paint"] }) }) };
  assertEqual(Sim.pickRecall(mixed, onlyPaintFacts, 0).ok, false, "a history without a happy listed kind stays quiet");

  function longRun() {
    let current = Sim.freshHistory(FACTS);
    let seed = 53053;
    const rnd = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    for (let i = 0; i < 6000; i += 1) {
      const kind = i < HISTORY.onceKinds.length
        ? HISTORY.onceKinds[i]
        : HISTORY.repeatKinds[Math.floor(rnd() * HISTORY.repeatKinds.length)];
      current = Sim.recordExperience(current, FACTS, kind, { age: i * 7 }).history;
      if (current.list.length > HISTORY.maxEntries) throw new Error("history exceeded maxEntries at step " + i);
      if (JSON.stringify(current).length > HISTORY.maxBytes) throw new Error("history exceeded maxBytes at step " + i);
      for (const item of current.list) {
        if (!HISTORY.kinds[item.k]) throw new Error("unknown kind at step " + i);
        if (!(item.n >= 1 && item.n <= HISTORY.maxCount)) throw new Error("count out of bounds at step " + i);
        if (!(item.t >= 0 && item.t <= HISTORY.maxAgeSeconds)) throw new Error("age out of bounds at step " + i);
      }
    }
    return JSON.stringify(current);
  }
  const longA = longRun();
  const longB = longRun();
  assertEqual(longA, longB, "a long run replays identically");
  assertTrue(longA.length <= HISTORY.maxBytes, "a long run stays within maxBytes");
  const longParsed = JSON.parse(longA);
  assertTrue(longParsed.list.length <= HISTORY.maxEntries, "a long run stays within maxEntries");
  for (const item of longParsed.list) assertTrue(Object.keys(item).sort().join(",") === "k,n,t", "long-run entries stay compact");
});

scenario("page records firsts, happy moments and outcomes without logging ticks", () => {
  const eggGame = makeGame({
    save: baseSave({ name: "Sunrise", petId: "pet-sunrise", stage: "egg", timer: 0.2, path: [], age: 0, care: 80, joy: 70 }),
  });
  assertEqual(eggGame.snapshot().stage, "egg", "starts as an egg");
  assertEqual(historyList(eggGame).length, 0, "a fresh egg has empty history");
  eggGame.advance(0.3);
  assertEqual(eggGame.snapshot().stage, "baby", "egg hatches");
  assertEqual(countOf(historyList(eggGame), "hatch"), 1, "hatching is recorded once");
  eggGame.advance(1);
  assertEqual(historyList(eggGame).length, 1, "calm baby ticks add no history entries");

  const game = makeGame({
    save: baseSave({ name: "Ada", petId: "pet-ada", stage: "child", path: ["mixed"], timer: 55, care: 80, joy: 70, age: 50 }),
  });
  assertEqual(historyList(game).length, 0, "an existing pet starts with empty history");
  game.click("gameFeed");
  game.click("gameFeed");
  let list = historyList(game);
  assertEqual(list.length, 1, "two feeds summarize into one entry");
  assertEqual(countOf(list, "feed"), 2, "feed count is two");
  const firstFeedAge = entry(list, "feed").t;

  game.advance(0.4);
  game.click("gamePlant");
  game.click("gamePlant");
  list = historyList(game);
  assertEqual(countOf(list, "toy"), 2, "plant taps summarize");
  assertEqual(countOf(list, "first-toy"), 1, "the first plant rustle is kept once");

  game.click("gamePlay");
  game.advance(3.1);
  list = historyList(game);
  assertEqual(countOf(list, "play"), 1, "a finished rhythm round is recorded");
  assertEqual(game.el("gameRhythm").hidden, true, "the rhythm round ended");

  game.click("gameBall");
  game.tapPet();
  game.tapPet();
  list = historyList(game);
  assertEqual(countOf(list, "pat"), 1, "only rewarded Ball pats count");
  assertEqual(countOf(list, "first-ball"), 1, "first Ball pat is kept once");
  game.click("gameBallStop");

  game.click("gameDaycareBtn");
  assertEqual(historyList(game).some((item) => item.k === "daycare"), false, "starting daycare alone adds no moment");
  game.click("gameResume");
  list = historyList(game);
  assertEqual(countOf(list, "daycare"), 1, "returning from daycare records a happy moment");
  assertEqual(countOf(list, "first-daycare"), 1, "first daycare rest is kept once");

  game.click("gameFeed");
  assertEqual(game.snapshot().dirty, true, "the third feed leaves a mess");
  game.tapMess();
  list = historyList(game);
  assertEqual(countOf(list, "clean"), 1, "cleaning a mess records a tidy-up");
  game.advance(10);
  game.click("gameFeed");
  game.click("gameFeed");
  list = historyList(game);
  assertEqual(countOf(list, "feed"), 5, "more feeds keep one summary count");
  assertEqual(entry(list, "feed").t, firstFeedAge, "a summary keeps its first age");
  assertEqual(countOf(list, "first-daycare"), 1, "once kinds never increment");

  assertTrue(!JSON.stringify(list).includes("Ada"), "history stores no pet or player name");
  for (const item of list) assertEqual(Object.keys(item).sort().join(","), "k,n,t", "saved entries are compact triples");
  const saved = game.flush();
  assertEqual(JSON.stringify(saved.history), JSON.stringify(game.snapshot().history), "autosave keeps the same history");

  const quietBefore = JSON.stringify(historyList(game));
  game.advance(1.5);
  assertEqual(JSON.stringify(historyList(game)), quietBefore, "calm Play time logs no ticks");

  const grow = makeGame({
    save: baseSave({ name: "Grow", petId: "pet-grow", stage: "child", path: ["mixed"], timer: 0.2, care: 85, joy: 80, age: 80 }),
  });
  grow.advance(0.3);
  assertEqual(grow.snapshot().stage, "teen", "child grows to teen");
  assertEqual(countOf(historyList(grow), "grew-teen"), 1, "growth outcome is recorded once");
  grow.advance(1);
  assertEqual(countOf(historyList(grow), "grew-teen"), 1, "growth outcome stays once");

  const sick = makeGame({
    save: baseSave({ name: "Recover", petId: "pet-recover", stage: "child", path: ["mixed"], timer: 50, care: 0.05, joy: 80, age: 80 }),
  });
  sick.advance(0.2);
  assertEqual(sick.snapshot().care, 0, "Care reaches zero");
  sick.click("gameFeed");
  sick.advance(0.5);
  assertTrue(sick.snapshot().care > 0, "Feed helps Care recover");
  assertEqual(countOf(historyList(sick), "recovered"), 1, "recovering from sickness is recorded");

  const adult = makeGame({
    save: baseSave({ name: "Painter", petId: "pet-painter", stage: "adult", path: ["mixed", "mixed", "good"], timer: 0, care: 95, joy: 80, age: 200 }),
  });
  adult.click("petHobbyBtn");
  adult.advance(9.1);
  list = historyList(adult);
  assertEqual(countOf(list, "paint"), 1, "a finished painting is recorded");
  assertEqual(countOf(list, "first-hobby"), 1, "first painting is kept once");
  assertEqual(entry(list, "first-keepsake"), null, "no keepsake before three paintings");
  for (let i = 0; i < 2; i += 1) {
    adult.click("petHobbyBtn");
    adult.advance(9.1);
  }
  list = historyList(adult);
  assertEqual(countOf(list, "paint"), 3, "finished paintings summarize");
  assertEqual(countOf(list, "first-keepsake"), 1, "first keepsake is kept once");
});

scenario("save, replay and old saves keep history compatible", async () => {
  const game = makeGame({
    save: baseSave({ name: "Ada", petId: "pet-ada", stage: "child", path: ["mixed"], timer: 50, care: 80, joy: 70, age: 60 }),
  });
  game.click("gamePlant");
  game.click("gameFeed");
  const liveHistory = JSON.stringify(game.snapshot().history);
  openGrownup(game);
  game.click("saveExportBtn");
  const download = lastDownload(game);
  const text = game.blobText(download.href);
  const exported = JSON.parse(text);
  assertEqual(JSON.stringify(exported.pet.history), liveHistory, "an export keeps the pet history");

  const target = makeGame({
    save: baseSave({ name: "Other", petId: "pet-other", stage: "child", path: ["good"], timer: 60, care: 80, joy: 70, age: 60 }),
  });
  assertEqual(historyList(target).length, 0, "the target pet starts without history");
  openGrownup(target);
  await pickFile(target, text, { name: "ada-save.json" });
  assertEqual(target.el("savePreview").hidden, false, "the save preview opens");
  target.click("savePreviewConfirm");
  assertEqual(JSON.stringify(target.snapshot().history), liveHistory, "importing a pet brings its history");
  assertEqual(JSON.stringify(storedSave(target).history), liveHistory, "the imported history is saved locally");

  const recovery = JSON.parse(target.storage.getItem(RECOVERY_KEY));
  assertTrue(recovery.snapshots.length >= 1, "importing a pet keeps a recovery copy");
  const recoveryPet = recovery.snapshots[0].pet;
  assertEqual(JSON.stringify(recoveryPet.history || hist()), JSON.stringify(hist()), "the recovery copy keeps the old pet's empty history");

  const secondText = text.replace('"name": "Ada"', '"name": "Ada Again"');
  await pickFile(target, secondText, { name: "ada-again.json" });
  assertEqual(target.el("savePreview").hidden, false, "the second preview opens");
  target.click("savePreviewConfirm");
  const recovery2 = JSON.parse(target.storage.getItem(RECOVERY_KEY));
  assertTrue(recovery2.snapshots.some((snap) => JSON.stringify(snap.pet.history) === liveHistory), "a recovery copy keeps pet history");

  const savedPet = storedSave(target);
  const validated = RI.validateSnapshot(savedPet, FACTS);
  assertEqual(JSON.stringify(validated.history), liveHistory, "replay validation accepts and keeps saved history");
  const prepared = RI.prepareSnapshot(savedPet, FACTS);
  assertEqual(JSON.stringify(prepared.pet.history), liveHistory, "replay prepare keeps pet history");
  const oldSnapshot = Object.assign({}, savedPet);
  delete oldSnapshot.history;
  const oldPrepared = RI.prepareSnapshot(oldSnapshot, FACTS);
  assertEqual(JSON.stringify(oldPrepared.pet.history), JSON.stringify(hist()), "older replay snapshots default to empty history");
  assert.throws(() => RI.validateSnapshot(Object.assign({}, savedPet, {
    history: hist([{ k: "mystery", n: 1, t: 0 }]),
  }), FACTS), /history/, "replay rejects unknown history kinds");
  assert.throws(() => RI.validateSnapshot(Object.assign({}, savedPet, {
    history: hist([{ k: "feed", n: 1, t: 0 }, { k: "feed", n: 2, t: 1 }]),
  }), FACTS), /duplicate/, "replay rejects duplicate history kinds");
  const allKinds = Object.keys(HISTORY.kinds).map((kind, index) => ({ k: kind, n: 1, t: index }));
  assert.throws(() => RI.validateSnapshot(Object.assign({}, savedPet, {
    history: hist(allKinds),
  }), FACTS), /at most/, "replay rejects more than maxEntries history entries");

  const oldStorage = makeStorage();
  const oldSave = baseSave({ name: "Old", petId: "pet-old", stage: "child", path: ["mixed"], timer: 50, care: 80, joy: 70, age: 60 });
  assertEqual(oldSave.history, undefined, "the old save has no history field");
  oldStorage.setItem(SAVE_KEY, JSON.stringify(oldSave));
  const oldGame = makeGame({ storage: oldStorage });
  assertEqual(JSON.stringify(oldGame.snapshot().history), JSON.stringify(hist()), "an old save loads with empty history");
  assertEqual(oldGame.snapshot().stage, "child", "the old pet stays playable");
  oldGame.click("gameFeed");
  assertEqual(countOf(historyList(oldGame), "feed"), 1, "an old pet starts recording new moments");

  const badStorage = makeStorage();
  const badSave = baseSave({
    name: "Bad", petId: "pet-bad", stage: "child", path: ["mixed"], timer: 50, care: 80, joy: 70, age: 60,
    history: { v: 1, list: [
      { k: "toy", n: 500, t: 999999 },
      { k: "hatch", n: 9, t: 12 },
      { k: "mystery", n: 1, t: 1 },
      "oops",
      { k: "toy", n: 3, t: 20 },
      { k: "feed", n: -4, t: -9 },
    ] },
  });
  badStorage.setItem(SAVE_KEY, JSON.stringify(badSave));
  const badGame = makeGame({ storage: badStorage });
  const badList = historyList(badGame);
  assertTrue(!badList.some((item) => item.k === "mystery"), "unknown saved kinds are dropped");
  assertEqual(badList.map((item) => item.k).join(","), "toy,hatch,feed", "bad history keeps known kinds once");
  assertEqual(entry(badList, "toy").n, 99, "bad saved counts clamp to maxCount");
  assertEqual(entry(badList, "toy").t, 20, "bad saved ages keep the earliest clamped age");
  assertEqual(entry(badList, "hatch").n, 1, "bad saved once kinds clamp to one");
  assertEqual(badGame.snapshot().stage, "child", "a pet with bad history still loads");
  const cleanGame = makeGame({
    storage: makeStorage(),
    save: baseSave({ name: "Bad", petId: "pet-bad", stage: "child", path: ["mixed"], timer: 50, care: 80, joy: 70, age: 60 }),
  });
  assertEqual(badGame.snapshot().care, cleanGame.snapshot().care, "bad history does not change Care");
  assertEqual(badGame.snapshot().joy, cleanGame.snapshot().joy, "bad history does not change Joy");
  assertEqual(badGame.snapshot().stage, cleanGame.snapshot().stage, "bad history does not change growth");
});

scenario("history is isolated for each pet profile", () => {
  const storage = makeStorage();
  const game = makeGame({
    storage: storage,
    save: baseSave({ name: "Ada", petId: "pet-ada", stage: "child", path: ["mixed"], timer: 50, care: 80, joy: 70, age: 60 }),
  });
  game.click("gamePlant");
  game.click("gameFeed");
  game.click("gameFeed");
  const adaHistory = JSON.stringify(game.snapshot().history);
  assertEqual(countOf(historyList(game), "toy"), 1, "Ada has her own toy moment");
  assertEqual(countOf(historyList(game), "feed"), 2, "Ada has her own feed summary");

  openPetTab(game);
  game.dom.eggs[1].click();
  assertEqual(game.el("newEggConfirm").hidden, false, "a new egg asks before starting");
  game.click("newEggOk");
  assertEqual(profilesOf(game).profiles.length, 2, "the new egg adds a profile");
  assertEqual(JSON.stringify(game.snapshot().history), JSON.stringify(hist()), "the new pet starts with empty history");
  game.advance(10.3);
  let mossList = historyList(game);
  assertEqual(game.text("gamePetName"), "Moss", "the new pet is Moss");
  assertEqual(countOf(mossList, "hatch"), 1, "Moss records her own hatch");
  assertTrue(!mossList.some((item) => item.k === "toy" || item.k === "feed"), "Moss inherits none of Ada's moments");
  game.click("gameFeed");
  mossList = historyList(game);
  assertEqual(countOf(mossList, "feed"), 1, "Moss keeps her own feed count");
  const mossHistory = JSON.stringify(game.snapshot().history);
  assertTrue(adaHistory !== mossHistory, "the two pets have different histories");

  const store = profilesOf(game);
  const adaSlot = store.profiles.find((slot) => slot.pet.petId === "pet-ada");
  const mossSlot = store.profiles.find((slot) => slot.pet.petId !== "pet-ada");
  assertEqual(JSON.stringify(adaSlot.pet.history), adaHistory, "Ada's profile slot keeps Ada's history");
  assertEqual(JSON.stringify(mossSlot.pet.history), mossHistory, "Moss's profile slot keeps Moss's history");

  confirmSwitch(game, "Ada");
  assertEqual(JSON.stringify(game.snapshot().history), adaHistory, "switching back restores Ada's history");
  assertTrue(!JSON.stringify(historyList(game)).includes("hatch"), "Ada gains no hatch from Moss");
  game.pageHide();
  const reopened = makeGame({ storage: storage, now: game.clock.ms + 1000 });
  assertEqual(reopened.text("gamePetName"), "Ada", "reload opens the active pet");
  assertEqual(JSON.stringify(reopened.snapshot().history), adaHistory, "reload keeps the active pet's history");
  confirmSwitch(reopened, "Moss");
  assertEqual(JSON.stringify(reopened.snapshot().history), mossHistory, "reload keeps the other pet's history separate");
  assertEqual(countOf(historyList(reopened), "feed"), 1, "Moss's summary survives a switch");
});

scenario("an angel clears living history while angel memories stay separate", async () => {
  const game = makeGame({
    save: baseSave({
      name: "Memory", petId: "pet-memory", stage: "child", path: ["mixed"], timer: 50, care: 0, joy: 70, age: 60,
      zeroTime: FACTS.timers.sickToAngelSeconds - 0.2,
      history: hist([{ k: "toy", n: 2, t: 60 }, { k: "first-toy", n: 1, t: 60 }, { k: "feed", n: 1, t: 60 }]),
    }),
  });
  assertEqual(historyList(game).length, 3, "the living pet starts with its history");
  game.advance(0.5);
  assertEqual(game.snapshot().stage, "angel", "the pet becomes an angel");
  assertEqual(JSON.stringify(game.snapshot().history), JSON.stringify(hist()), "an angel clears the living pet history");
  const saved = game.flush();
  assertEqual(JSON.stringify(saved.history), JSON.stringify(hist()), "the saved angel has empty history");
  const memories = memoriesOf(game);
  assertEqual(memories.list.length, 1, "the angel memorial list still records the pet");
  assertEqual(memories.list[0].name, "Memory", "the angel memory keeps the pet name");
  assertTrue(!JSON.stringify(memories).includes("first-toy"), "angel memories do not store experience kinds");

  openPetTab(game);
  game.dom.eggs[0].click();
  if (!game.el("newEggConfirm").hidden) game.click("newEggOk");
  assertEqual(game.snapshot().stage, "egg", "a new egg can start after an angel");
  assertEqual(JSON.stringify(game.snapshot().history), JSON.stringify(hist()), "the new egg starts with empty history");

  const angelPet = Object.assign({}, saved, {
    stage: "angel",
    timer: FACTS.stages.angel.timer,
    zeroTime: FACTS.timers.sickToAngelSeconds,
    history: hist([{ k: "toy", n: 1, t: 1 }]),
  });
  const envelope = SF.buildExport({
    pet: angelPet,
    memories: { v: 1, list: [] },
    collection: { v: 1, forms: [] },
  }, DAY);
  const target = makeGame({
    save: baseSave({ name: "Plain", petId: "pet-plain", stage: "child", path: ["good"], timer: 50, care: 80, joy: 70, age: 60 }),
  });
  openGrownup(target);
  await pickFile(target, SF.serializeExport(envelope), { name: "angel-save.json" });
  assertEqual(target.el("savePreview").hidden, false, "the angel save preview opens");
  target.click("savePreviewConfirm");
  assertEqual(target.snapshot().stage, "angel", "an imported angel loads as an angel");
  assertEqual(JSON.stringify(target.snapshot().history), JSON.stringify(hist()), "an imported angel ignores saved living history");
});

scenario("recall is an occasional kind visual reaction", () => {
  const happyHistory = hist([{ k: "toy", n: 2, t: 150 }, { k: "pat", n: 1, t: 155 }, { k: "feed", n: 3, t: 158 }]);
  const game = makeGame({ save: calmAdultSave(happyHistory), seed: 5301 });
  assertEqual(game.el("gameRecall").hidden, true, "no recall bubble at start");
  game.advance(11.5);
  assertEqual(game.el("gameRecall").hidden, true, "no recall before the first calm wait");
  const beforeTrigger = JSON.stringify(historyList(game));
  game.advance(0.7);
  assertEqual(game.el("gameRecall").hidden, false, "a calm pet recalls a happy moment");
  assertEqual(game.text("gameRecallText"), RECALL.lines.toy, "the first recall shares the plant memory");
  assertTrue(game.el("gamePetWrap").className.includes("pop"), "the pet gives a small happy pop");
  assertEqual(JSON.stringify(historyList(game)), beforeTrigger, "showing a recall does not edit history");
  assertTrue(HTML.includes('id="gameRecall" role="note" aria-live="polite" hidden'), "recall is a quiet hidden note for assistive tech");

  const pairA = makeGame({ save: calmAdultSave(happyHistory), seed: 5302 });
  const pairB = makeGame({ save: calmAdultSave(hist()), seed: 5302 });
  const pairAHistory = JSON.stringify(pairA.snapshot().history);
  for (let i = 0; i < 130; i += 1) {
    pairA.advance(0.1);
    pairB.advance(0.1);
  }
  near(pairA.snapshot().care, pairB.snapshot().care, 1e-9, "recall changes no Care");
  near(pairA.snapshot().joy, pairB.snapshot().joy, 1e-9, "recall changes no Joy");
  assertEqual(pairA.el("gameRecall").hidden, false, "the pet with happy history recalls");
  assertEqual(pairB.el("gameRecall").hidden, true, "a pet with no history stays quiet");
  assertEqual(pairA.text("gameRecallText"), RECALL.lines.toy, "the recall choice is deterministic");
  assertEqual(JSON.stringify(pairA.snapshot().history), pairAHistory, "recall never writes history");
  assertEqual(JSON.stringify(pairB.snapshot().history), JSON.stringify(hist()), "a quiet pet's history stays empty");

  game.advance(3.2);
  assertEqual(game.el("gameRecall").hidden, true, "the recall bubble hides after a short time");
  assertEqual(game.text("gameRecallText"), "", "the bubble text clears");
  game.advance(4.6);
  game.click("gameFeed");
  game.advance(20);
  game.click("gameFeed");
  game.advance(10);
  assertEqual(game.el("gameRecall").hidden, true, "no recall during the calm wait");
  game.advance(10.6);
  assertEqual(game.el("gameRecall").hidden, false, "the next recall comes after the calm wait");
  assertEqual(game.text("gameRecallText"), RECALL.lines.pat, "the next recall rotates to another happy moment");
  game.advance(3.2);
  assertEqual(game.el("gameRecall").hidden, true, "the second bubble hides too");

  const dirty = makeGame({ save: Object.assign({}, calmAdultSave(happyHistory), { dirty: true }), seed: 5303 });
  dirty.advance(13);
  assertEqual(dirty.el("gameRecall").hidden, true, "a dirty pet gets no recall");

  const sleeping = makeGame({
    save: Object.assign({}, calmAdultSave(happyHistory), { asleep: true, sleepTimer: 30 }),
    seed: 5304,
  });
  sleeping.advance(13);
  assertEqual(sleeping.el("gameRecall").hidden, true, "a sleeping pet gets no recall");

  const daycare = makeGame({ save: calmAdultSave(happyHistory), seed: 5305 });
  daycare.click("gameDaycareBtn");
  daycare.advance(13);
  assertEqual(daycare.el("gameRecall").hidden, true, "a pet at daycare gets no recall");

  const gentle = makeGame({ save: calmAdultSave(happyHistory), seed: 5306 });
  gentle.click("gameBall");
  gentle.advance(13);
  assertEqual(gentle.el("gameRecall").hidden, true, "an active Ball session gets no recall");
  gentle.click("gameBallStop");

  const angel = makeGame({
    save: baseSave({ name: "Angel", petId: "pet-angel", stage: "angel", path: ["mixed"], timer: 0, care: 0, joy: 0, age: 80, zeroTime: FACTS.timers.sickToAngelSeconds, history: happyHistory }),
    seed: 5307,
  });
  angel.advance(13);
  assertEqual(angel.el("gameRecall").hidden, true, "an angel gets no recall");

  const away = makeGame({ save: calmAdultSave(happyHistory), seed: 5308 });
  away.advance(4);
  away.dom.tabs[1].click();
  assertEqual(away.el("playView").hidden, true, "the Pet tab opens");
  away.advance(15);
  assertEqual(away.el("gameRecall").hidden, true, "leaving Play hides and pauses recall");
  away.dom.tabs[0].click();
  assertEqual(away.el("playView").hidden, false, "Play opens again");
  away.advance(11.8);
  assertEqual(away.el("gameRecall").hidden, true, "returning to Play waits again before a recall");
  away.advance(0.6);
  assertEqual(away.el("gameRecall").hidden, false, "returning to Play can recall after the calm wait");
});

// ---- runner --------------------------------------------------------------

(async () => {
  let failed = 0;
  for (const item of scenarios) {
    try {
      await item.fn();
      console.log("ok - " + item.name);
    } catch (error) {
      failed += 1;
      console.error("not ok - " + item.name);
      console.error(error && error.stack ? error.stack : error);
    }
  }
  const docs = [
    [RULES_MD, ["R65-PET-HISTORY", "pet history", "petHistory"]],
    [README_MD, ["R65-PET-HISTORY", "pet history", "test_pet_history.js", "tamaphony-v57"]],
    [BACKLOG_MD, ["#53", "R65-PET-HISTORY", "pet history"]],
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
    console.error(failed + " pet history check(s) failed");
    process.exit(1);
  }
  console.log(scenarios.length + " pet history scenarios passed");
})();
