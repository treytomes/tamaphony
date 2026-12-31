#!/usr/bin/env node
// Learned pet preferences regression tests for Issue #54.
//
// Run from the repository root:
//   node files/tamaphony/test_pet_preferences.js

"use strict";
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { createGame, makeStorage, RULES, MANIFEST, SAVE_KEY } = require("./game_harness.js");
const Sim = require("./simulation.js");
const SF = require("./save_files.js");
const RI = require("./replay_interface.js");

const FACTS = RULES.facts;
const PREFS = FACTS.petPreferences;
const SP = FACTS.saveFiles;
const PROFILES = FACTS.petProfiles;
const MEM_KEY = FACTS.memories.storageKey;
const RECOVERY_KEY = SP.recoveryKey;
const PROFILE_KEY = PROFILES.storageKey;
const DAY = 1700000000000;
const ROOT = path.join(__dirname, "..", "..");
const HTML_PATH = path.join(__dirname, "lcd-demo.html");
const HTML = fs.readFileSync(HTML_PATH, "utf8");
const SIM_SOURCE = fs.readFileSync(path.join(__dirname, "simulation.js"), "utf8");
const SW_PATH = path.join(__dirname, "sw.js");
const RULES_MD = path.join(__dirname, "RULES.md");
const README_MD = path.join(ROOT, "README.md");
const BACKLOG_MD = path.join(__dirname, "BACKLOG.md");
const WORKFLOW = path.join(ROOT, ".github", "workflows", "web.yml");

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

function prefs(love) {
  return { v: PREFS.version, love: Object.assign({}, love) };
}

function fresh(lineage) {
  return Sim.freshPreferences(FACTS, lineage || "dawn");
}

function loved(preferences, lineage) {
  return Sim.preferredActivity(preferences, FACTS, lineage || "dawn");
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

function mossChildSave(overrides) {
  return baseSave(Object.assign({
    egg: "egg-moss", name: "Moss", petId: "pet-moss", stage: "child", path: ["mixed"], timer: 50,
    care: 80, joy: 50, age: 60, checkpoints: { feed: true, play: true, fullCare: true, clean: true },
  }, overrides || {}));
}

function adultSave(overrides) {
  return baseSave(Object.assign({
    name: "Painter", petId: "pet-painter", stage: "adult", path: ["mixed", "mixed", "good"], timer: 0,
    care: 90, joy: 80, age: 200,
  }, overrides || {}));
}

function makeGame(options) {
  options = options || {};
  const storage = options.storage || makeStorage();
  if (options.save) storage.setItem(SAVE_KEY, JSON.stringify(options.save));
  if (options.memories) storage.setItem(MEM_KEY, JSON.stringify({ v: FACTS.memories.version, list: options.memories }));
  return createGame({
    storage: storage,
    clock: { ms: options.now === undefined ? DAY : options.now },
    seed: options.seed === undefined ? 54 : options.seed,
  });
}

function storedSave(game) {
  return game.flush();
}

function prefsOf(game) {
  return game.snapshot().preferences;
}

function openGrownup(game) {
  game.click("menuGrownup");
  assertEqual(game.el("grownupView").hidden, false, "Grown-up area opens");
}

function openPetTab(game) {
  game.dom.tabs[1].click();
}

function lastDownload(game) {
  assertTrue(game.downloads.length > 0, "a download was started");
  return game.downloads[game.downloads.length - 1];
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

function profilesOf(game) {
  const raw = game.storage.getItem(PROFILE_KEY);
  return raw ? JSON.parse(raw) : null;
}

function cardElements(game) {
  return game.el("profileList").children;
}

function cardByName(game, name) {
  return cardElements(game).find((card) => card.children[1] && card.children[1].textContent === name);
}

function confirmSwitch(game, name) {
  const card = cardByName(game, name);
  assertTrue(!!card, "a profile card exists for " + name);
  card.click();
  assertEqual(game.el("profileSwitch").hidden, false, "switch preview opens for " + name);
  game.click("profileSwitchConfirm");
}

function sequence(list, lineage) {
  let current = fresh(lineage || "dawn");
  const favorites = [];
  for (const activity of list) {
    const result = Sim.recordPreference(current, FACTS, activity, lineage || "dawn");
    current = result.preferences;
    favorites.push(result.favorite);
  }
  return { preferences: current, favorites: favorites };
}

// ---- scenarios -----------------------------------------------------------

function factsRuleCacheAndKindWiring() {
  assertEqual(PREFS.issue, 54, "petPreferences records Issue #54");
  assertEqual(PREFS.version, 1, "preferences version is 1");
  assertEqual(PREFS.saveField, "preferences", "preferences live in the pet save field preferences");
  assertEqual(PREFS.activities.join(","), "feed,play,ball,paint,toy", "five learned activities");
  assertEqual(PREFS.byLineage.dawn, "feed", "Dawn starts with feed as favorite");
  assertEqual(PREFS.byLineage.moss, "play", "Moss starts with play as favorite");
  assertEqual(PREFS.byLineage.star, "play", "Star starts with play as favorite");
  assertEqual(PREFS.baseLove, 2, "lineage favorite starts at baseLove 2");
  assertEqual(PREFS.stepLove, 1, "stepLove is 1");
  assertEqual(PREFS.coolStep, 1, "coolStep is 1");
  assertEqual(PREFS.minLove, 0, "minLove is 0");
  assertEqual(PREFS.maxLove, 6, "maxLove is 6");
  assertEqual(PREFS.maxBytes, 256, "maxBytes is 256");
  assertEqual(PREFS.showsScores, false, "preferences never show scores");
  assertEqual(PREFS.changesLineage, false, "preferences never change lineage");
  assertEqual(PREFS.changesGrades, false, "preferences never change grades");
  assertEqual(PREFS.offlineFirst, true, "preferences stay offline-first");
  assertEqual(PREFS.plainJavaScript, true, "preferences use plain JavaScript");
  assertEqual(PREFS.startsFromLineageFavorites, true, "preferences start from lineage favorites");

  for (const activity of PREFS.activities) {
    assertTrue(typeof PREFS.labels[activity] === "string" && PREFS.labels[activity].length > 0,
      activity + " has a label");
  }
  for (const activity of ["feed", "play", "ball", "paint"]) {
    const message = PREFS.messages[activity];
    assertTrue(typeof message === "string" && message.includes("{name}") && message.length > 0,
      activity + " has a friendly message");
    assertTrue(!/\d/.test(message), activity + " favorite message has no numbers");
  }
  const copy = Object.values(PREFS.messages).concat([PREFS.tip]).join(" ").toLowerCase();
  for (const bad of ["dislike", "hate", "refuse", "bad pet", "naughty", "score", "miss you", "guilty", "shame", "neglect"]) {
    assertTrue(!copy.includes(bad), "preference copy has no " + bad + " wording");
  }
  assertTrue(PREFS.tip.includes("never in numbers"), "Guide tip says likes never show numbers");
  assertTrue(PREFS.tip.includes("Every toy and activity stays welcoming"), "Guide tip keeps every activity welcoming");
  assertTrue(PREFS.note.includes("tamaphony-pet-v1") && PREFS.note.includes("maxLove (6)") &&
    PREFS.note.includes("126 sprites") && PREFS.note.includes("preferences ({v:1, love:{feed, play, ball, paint, toy}})"),
    "petPreferences note records save, bounds and sprite invariant");

  const rule = RULES.rules.find((item) => item.id === "R66-PET-PREFERENCES");
  assertTrue(!!rule, "R66-PET-PREFERENCES rule exists");
  assertEqual(rule.scope, "play", "R66 scope");
  const ruleWhen = rule.when.join(" ");
  const ruleThen = rule.then.join(" ");
  assertTrue(ruleWhen.includes("Feed") && ruleWhen.includes("painting") && ruleWhen.includes("plant") &&
    ruleWhen.includes("switches pets"), "R66 when covers experiences and saving");
  for (const token of ["pet save field preferences", "{v:1, love:{feed, play, ball, paint, toy}}", "5 activities",
    "minLove (0)", "maxLove (6)", "baseLove (2)", "stepLove (1)", "coolStep (1)", "ties keep the lineage favorite first",
    "no dislikes or refusals", "never change lineage", "grades", "older saves", "cleared when a pet becomes an angel",
    "126 sprites", "tamaphony-v58", "test_pet_preferences.js"]) {
    assertTrue(ruleThen.includes(token), "R66 then mentions " + token);
  }
  assertTrue(rule.source.includes("test_pet_preferences.js") && rule.source.includes("recordPreference()"),
    "R66 source names the preference helpers and test");

  for (const name of ["freshPreferences", "normalizePreferences", "preferredActivity", "recordPreference"]) {
    assertEqual(typeof Sim[name], "function", "simulation.js exports " + name + "()");
  }
  assertTrue(SIM_SOURCE.includes('rule: "R66-PET-PREFERENCES"'), "simulation.js trace uses R66-PET-PREFERENCES");
  assertTrue(SIM_SOURCE.includes("clonePet") && SIM_SOURCE.includes("next.preferences"), "clonePet clones preferences");

  for (const token of ["const PREFERENCES = F.petPreferences || {",
    "function normalizePetPreferences(raw, stage, lineage)", "function preferredActivity()",
    "function prefer(activity)", "function favoriteMessage(activity)", "function clearPreferences()",
    'prefer("feed")', 'prefer("play")', 'prefer("ball")', 'prefer("paint")', 'prefer("toy")',
    "preferences: normalizePetPreferences(pet.preferences, pet.stage, pet.lineage)",
    "const preferences = normalizePetPreferences(s.preferences, s.stage, lin);",
    'preferences: normalizePetPreferences(null, "egg", info.lin)',
    "g.preferences = normalizePetPreferences(g.preferences, g.stage, g.lineage)",
    "clearPreferences();", 'preferredActivity() === "play"', "PREFERENCES.tip",
    'favoriteMessage("paint")', 'favoriteMessage("play")', 'favoriteMessage("ball")', 'favoriteMessage("feed")',
    "let ballFavorite = false;"]) {
    assertTrue(HTML.includes(token), "lcd-demo.html contains " + token);
  }
  assertTrue(!HTML.includes('id="petPreferences"'), "the Pet screen has no preference score panel");
  assertTrue(HTML.includes(PREFS.tip), "generated Guide shows the pet preferences tip");
  const spritesSource = fs.readFileSync(path.join(__dirname, "build_sprites.py"), "utf8");
  assertTrue(spritesSource.includes("pet_preferences") && spritesSource.includes('pet_preferences["tip"]'),
    "build_sprites.py includes the petPreferences tip in the Guide");

  const sw = fs.readFileSync(SW_PATH, "utf8");
  assertTrue(sw.includes("tamaphony-v60"), "service worker cache is v60");
  assertTrue(!sw.includes("tamaphony-v58"), "service worker cache moved past v58");
  const workflow = fs.readFileSync(WORKFLOW, "utf8");
  assertTrue(workflow.includes("node files/tamaphony/test_pet_preferences.js"), "CI runs the pet preferences test");
  assertEqual(MANIFEST.sprites.length, 126, "no new sprites were added for preferences (126 sprites)");
}

function purePreferencesAreBoundedDeterministicAndNonMutating() {
  assert.deepStrictEqual(fresh("dawn"), prefs({ feed: 2, play: 0, ball: 0, paint: 0, toy: 0 }),
    "Dawn starts with feed at baseLove and the rest at minLove");
  assert.deepStrictEqual(fresh("moss"), prefs({ feed: 0, play: 2, ball: 0, paint: 0, toy: 0 }),
    "Moss starts with play at baseLove");
  assert.deepStrictEqual(fresh("star"), prefs({ feed: 0, play: 2, ball: 0, paint: 0, toy: 0 }),
    "Star starts with play at baseLove");
  assertEqual(loved(fresh("dawn"), "dawn"), "feed", "Dawn's first favorite is feed");
  assertEqual(loved(fresh("moss"), "moss"), "play", "Moss's first favorite is play");
  assertEqual(loved(fresh("star"), "star"), "play", "Star's first favorite is play");
  assert.throws(() => Sim.freshPreferences({}, "dawn"), /need rule facts/, "freshPreferences needs rule facts");
  assert.throws(() => Sim.preferredActivity(fresh("dawn"), {}, "dawn"), /need rule facts/,
    "preferredActivity needs rule facts");
  assert.throws(() => Sim.recordPreference(fresh("dawn"), FACTS, "dance", "dawn"), /unknown pet activity/,
    "recordPreference rejects unknown activities");

  for (const bad of [null, undefined, {}, { v: 2, love: { feed: 6 } }, { v: 1, love: "nope" }, { v: 1, love: [] }, []]) {
    assert.deepStrictEqual(Sim.normalizePreferences(bad, FACTS, "dawn"), fresh("dawn"),
      "bad preferences normalize to the lineage start");
  }
  const raw = { v: 1, love: { feed: -5, play: 99, ball: "x", paint: 2.7, toy: null, mystery: 4 } };
  const rawCopy = JSON.stringify(raw);
  const norm = Sim.normalizePreferences(raw, FACTS, "dawn");
  assertEqual(JSON.stringify(raw), rawCopy, "normalizePreferences does not mutate its input");
  assertEqual(JSON.stringify(norm), JSON.stringify(prefs({ feed: 2, play: 6, ball: 0, paint: 3, toy: 0 })),
    "normalizePreferences clamps values, keeps the lineage floor and drops unknown activities");
  assertEqual(JSON.stringify(Sim.normalizePreferences(raw, FACTS, "dawn")),
    JSON.stringify(Sim.normalizePreferences(raw, FACTS, "dawn")), "normalization is deterministic");
  assert.deepStrictEqual(Sim.normalizePreferences(prefs({ feed: 1, play: 9 }), FACTS, "moss"),
    prefs({ feed: 1, play: 6, ball: 0, paint: 0, toy: 0 }),
    "Moss keeps play at or above its lineage floor and clamps the rest");

  const start = fresh("dawn");
  const startCopy = JSON.stringify(start);
  const feed1 = Sim.recordPreference(start, FACTS, "feed", "dawn");
  assertEqual(JSON.stringify(start), startCopy, "recordPreference does not mutate its input");
  assert.notStrictEqual(feed1.preferences, start, "recordPreference returns a copied preference object");
  assertEqual(feed1.ok, true, "a first experience changes love");
  assertEqual(feed1.favorite, "feed", "feeding keeps feed as favorite");
  assert.deepStrictEqual(feed1.preferences, prefs({ feed: 3, play: 0, ball: 0, paint: 0, toy: 0 }),
    "a feed raises feed by stepLove");
  assert.deepStrictEqual(
    Sim.recordPreference(fresh("dawn"), FACTS, "toy", "dawn").preferences,
    Sim.recordPreference(fresh("dawn"), FACTS, "toy", "dawn").preferences,
    "the same experience gives the same preferences"
  );

  const toy3 = sequence(["toy", "toy", "toy"], "dawn");
  assert.deepStrictEqual(toy3.preferences, prefs({ feed: 2, play: 0, ball: 0, paint: 0, toy: 3 }),
    "three toy moments raise toy while feed cools only to its lineage floor");
  assertEqual(toy3.favorites.join(","), "feed,feed,toy", "toy becomes the favorite after three happy rustles");

  let capped = fresh("dawn");
  for (let i = 0; i < 30; i += 1) capped = Sim.recordPreference(capped, FACTS, "toy", "dawn").preferences;
  assert.deepStrictEqual(capped, prefs({ feed: 2, play: 0, ball: 0, paint: 0, toy: 6 }),
    "love never passes maxLove and the lineage floor holds");
  const atLimit = Sim.recordPreference(capped, FACTS, "toy", "dawn");
  assertEqual(atLimit.ok, false, "an experience at maxLove with everything else at its floor changes nothing");
  assertTrue(JSON.stringify(atLimit.preferences).length <= PREFS.maxBytes, "saved preferences stay under maxBytes");

  const lineageTie = prefs({ feed: 2, play: 2, ball: 0, paint: 0, toy: 0 });
  assertEqual(loved(lineageTie, "dawn"), "feed", "a tie keeps the lineage favorite first for Dawn");
  assertEqual(loved(prefs({ feed: 2, play: 2, ball: 0, paint: 0, toy: 0 }), "moss"), "play",
    "a tie keeps the lineage favorite first for Moss");
  assertEqual(loved(prefs({ feed: 2, play: 0, ball: 3, paint: 3, toy: 3 }), "dawn"), "ball",
    "a tie outside the lineage favorite follows the fixed activity order");
  assert.deepStrictEqual(sequence(["play", "play", "play"], "dawn").preferences,
    prefs({ feed: 2, play: 3, ball: 0, paint: 0, toy: 0 }),
    "play can overtake the Dawn lineage favorite");

  const trace = Sim.createTrace({ limit: 10 });
  const traced = Sim.recordPreference(fresh("dawn"), FACTS, "toy", "dawn", { trace: trace, time: 7 });
  assertEqual(trace.entries.length, 1, "recordPreference adds an opt-in trace entry");
  const entry = trace.entries[0];
  assertEqual(entry.rule, "R66-PET-PREFERENCES", "trace names R66-PET-PREFERENCES");
  assertEqual(entry.phase, "pet-preferences", "trace phase is pet-preferences");
  assertEqual(entry.changes.favorite, "feed", "trace records the favorite");
  assertEqual(entry.changes.favoriteChanged, false, "trace records whether the favorite changed");
  assertEqual(entry.changes.lineageChanged, false, "trace records no lineage change");
  assertEqual(entry.changes.gradesChanged, false, "trace records no grade change");
  assertEqual(traced.favorite, "feed", "a first toy moment does not yet change the favorite");

  function longRun() {
    let current = fresh("dawn");
    let seed = 54054;
    const rnd = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    for (let i = 0; i < 6000; i += 1) {
      const activity = PREFS.activities[Math.floor(rnd() * PREFS.activities.length)];
      current = Sim.recordPreference(current, FACTS, activity, "dawn").preferences;
      if (JSON.stringify(current).length > PREFS.maxBytes) throw new Error("preferences exceeded maxBytes at step " + i);
      for (const key of PREFS.activities) {
        const value = current.love[key];
        if (!Number.isInteger(value) || value < PREFS.minLove || value > PREFS.maxLove) {
          throw new Error("love out of bounds at step " + i);
        }
      }
      if (current.love.feed < PREFS.baseLove) throw new Error("Dawn's feed floor was lost at step " + i);
      if (!PREFS.activities.includes(loved(current, "dawn"))) throw new Error("unknown favorite at step " + i);
    }
    return JSON.stringify(current);
  }
  const longA = longRun();
  const longB = longRun();
  assertEqual(longA, longB, "a long run replays identically");
  assertTrue(longA.length <= PREFS.maxBytes, "a long run stays within maxBytes");
}

function twoPetsWithSameGradesAndDifferentHistories() {
  // Two Moss pets with the same grades and lineage get different happy
  // experiences. Their likes diverge without changing lineage or grades.
  const options = { stage: "child", path: ["mixed"], timer: 50, care: 80, joy: 50, age: 60 };
  const ballPet = makeGame({ save: mossChildSave(options), seed: 5401 });
  const plantPet = makeGame({ save: mossChildSave(options), seed: 5401 });
  const gradesBefore = JSON.stringify(ballPet.snapshot().grades);
  const pathBefore = ballPet.snapshot().path.join(",");

  // Ball pet: three Joy pats then one more next session; the third pat is the
  // kind cap flash, and the next session pat shows the learned Ball favorite.
  ballPet.click("gameBall");
  assertEqual(ballPet.text("gameMsg"), FACTS.gentlePlay.startMessage, "Ball starts");
  ballPet.tapPet();
  assertEqual(ballPet.text("gameMsg"), FACTS.gentlePlay.patMessage, "first pat is the normal kind pat");
  assertEqual(prefsOf(ballPet).love.ball, 1, "first Joy pat raises Ball love");
  ballPet.advance(2.6);
  ballPet.tapPet();
  assertEqual(prefsOf(ballPet).love.ball, 2, "second Joy pat raises Ball love");
  ballPet.advance(2.6);
  ballPet.tapPet();
  assertEqual(ballPet.text("gameMsg"), FACTS.gentlePlay.capMessage, "the session cap keeps its kind flash");
  assertEqual(prefsOf(ballPet).love.ball, 3, "third Joy pat makes Ball the favorite");
  assertEqual(loved(prefsOf(ballPet), "moss"), "ball", "Ball is now Moss's favorite");
  ballPet.click("gameBallStop");
  ballPet.click("gameBall");
  ballPet.advance(2.6);
  ballPet.tapPet();
  assertEqual(ballPet.text("gameMsg"), "Moss loves Ball!", "a favorite Ball pat shows the kind learned favorite line");
  assertTrue(!/\d/.test(ballPet.text("gameMsg")), "the learned favorite line has no numbers");
  assertTrue(ballPet.el("gamePetWrap").className.includes("happy"), "a favorite pat makes the pet bounce");
  assertEqual(prefsOf(ballPet).love.ball, 4, "the new session pat raises Ball love again");
  ballPet.click("gameBallStop");

  // Plant pet: three happy plant rustles make the plant the favorite and the
  // pet bounces while the plant keeps its own kind message.
  for (let i = 0; i < 2; i += 1) plantPet.click("gamePlant");
  assertEqual(loved(prefsOf(plantPet), "moss"), "play", "two rustles are not yet a new favorite");
  plantPet.click("gamePlant");
  assertEqual(plantPet.text("gameMsg"), "The plant rustles!", "the plant keeps its kind rustle message");
  assertTrue(plantPet.el("gamePetWrap").className.includes("happy"), "the favorite plant makes the pet bounce");
  assertEqual(prefsOf(plantPet).love.toy, 3, "three rustles raise toy love");
  assertEqual(loved(prefsOf(plantPet), "moss"), "toy", "the plant becomes the pet's favorite");

  assertTrue(loved(prefsOf(ballPet), "moss") !== loved(prefsOf(plantPet), "moss"),
    "two pets with the same grades and different histories like different things");
  assertEqual(JSON.stringify(ballPet.snapshot().grades), gradesBefore, "Ball likes never change grades");
  assertEqual(JSON.stringify(plantPet.snapshot().grades), gradesBefore, "plant likes never change grades");
  assertEqual(ballPet.snapshot().path.join(","), pathBefore, "Ball likes never change the growth path");
  assertEqual(plantPet.snapshot().path.join(","), pathBefore, "plant likes never change the growth path");
  assertEqual(ballPet.snapshot().lineage, "moss", "Ball likes never change lineage");
  assertEqual(plantPet.snapshot().lineage, "moss", "plant likes never change lineage");
  assertEqual(JSON.stringify(ballPet.snapshot().grades), JSON.stringify(plantPet.snapshot().grades),
    "saved grades stay the same for both pets");
  assertEqual(storedSave(ballPet).path.join(","), pathBefore, "saved Ball path stays unchanged");
  assertEqual(storedSave(plantPet).path.join(","), pathBefore, "saved plant path stays unchanged");
  assertTrue(!HTML.includes("love:") || !HTML.includes('id="preferencesCard"'),
    "the page adds no numeric preference card");
}

function behaviorOnlyCuesAndKindMessages() {
  // A Moss feed favorite raises joy by the normal feed gain only (3), with a
  // number-free kind line and happy bounce instead of a score.
  const feedSave = mossChildSave({ preferences: prefs({ feed: 4, play: 2, ball: 0, paint: 0, toy: 0 }) });
  const feedPet = makeGame({ save: feedSave, seed: 5411 });
  feedPet.click("gameFeed");
  assertEqual(feedPet.text("gameMsg"), "Moss loves mealtime!", "a favorite Feed shows the kind learned favorite line");
  assertTrue(!/\d/.test(feedPet.text("gameMsg")), "the favorite Feed line has no numbers");
  assertTrue(feedPet.el("gamePetWrap").className.includes("happy"), "a favorite Feed makes the pet bounce");
  near(feedPet.snapshot().joy, feedSave.joy + FACTS.play.feed.joyGain, 1e-6,
    "a learned favorite Feed keeps the normal Joy gain with no extra number");
  assertEqual(prefsOf(feedPet).love.feed, 5, "an accepted Feed raises feed love");

  // A paint favorite flashes its kind line on a finished painting, not a score.
  const paintSave = adultSave({ preferences: prefs({ feed: 2, play: 0, ball: 0, paint: 4, toy: 0 }) });
  const paintPet = makeGame({ save: paintSave, seed: 5412 });
  paintPet.click("petHobbyBtn");
  paintPet.advance(9.1);
  assertEqual(paintPet.text("gameMsg"), "Painter loves painting!", "a favorite painting shows its kind line");
  assertTrue(!/\d/.test(paintPet.text("gameMsg")), "the favorite painting line has no numbers");
  assertTrue(paintPet.el("gameMsg").className.includes("cheer"), "the painting finish is celebrated");
  assertEqual(prefsOf(paintPet).love.paint, 5, "a finished painting raises paint love");

  // A Dawn favorite Play flashes the learned line when play is the current favorite.
  const playSave = adultSave({ egg: "egg-dawn", name: "Dawn", petId: "pet-dawn", care: 100, joy: 50,
    preferences: prefs({ feed: 2, play: 4, ball: 0, paint: 0, toy: 0 }) });
  const playPet = makeGame({ save: playSave, seed: 5413 });
  playPet.click("gamePlay");
  playPet.advance(4.0);
  assertEqual(playPet.text("gameMsg"), "Dawn loves playtime!", "a favorite Play shows its kind line");
  assertTrue(!/\d/.test(playPet.text("gameMsg")), "the favorite Play line has no numbers");
  assertEqual(prefsOf(playPet).love.play, 5, "one finished rhythm round raises play love once");
  assertTrue(playPet.el("gamePetWrap").className.includes("happy"), "a favorite Play makes the pet bounce");

  // Every activity counts once per happy experience, and refused or quiet
  // actions count nothing.
  const countSave = childSave();
  const count = makeGame({ save: countSave, seed: 5414 });
  count.click("gameFeed");
  assert.deepStrictEqual(prefsOf(count), prefs({ feed: 3, play: 0, ball: 0, paint: 0, toy: 0 }),
    "a Feed raises only feed love");
  count.click("gamePlant");
  assert.deepStrictEqual(prefsOf(count), prefs({ feed: 2, play: 0, ball: 0, paint: 0, toy: 1 }),
    "a plant rustle raises toy love and cools feed by one");
  count.click("gamePlay");
  count.advance(0.7);
  assertEqual(prefsOf(count).love.play, 0, "an unfinished rhythm round adds no play love");
  count.advance(3.5);
  assertEqual(prefsOf(count).love.play, 1, "a finished rhythm round adds play love once, not every beat");

  const full = makeGame({ save: childSave({ fullness: FACTS.stomach.capacity - 1 }), seed: 5415 });
  const fullBefore = JSON.stringify(prefsOf(full));
  full.click("gameFeed");
  assertEqual(full.text("gameMsg"), "Too full...", "a too-full Feed is refused");
  assertEqual(JSON.stringify(prefsOf(full)), fullBefore, "a refused Feed adds no preference experience");

  const cooldown = makeGame({ save: childSave({ playCooldown: 5 }), seed: 5416 });
  const cooldownBefore = JSON.stringify(prefsOf(cooldown));
  cooldown.click("gamePlay");
  assertEqual(cooldown.text("gameMsg"), FACTS.playLimit.message, "a Play in cooldown is refused");
  assertEqual(JSON.stringify(prefsOf(cooldown)), cooldownBefore, "a refused Play adds no preference experience");

  const asleep = makeGame({ save: childSave({ asleep: true, sleepTimer: 20 }), seed: 5417 });
  const asleepBefore = JSON.stringify(prefsOf(asleep));
  asleep.click("gamePlant");
  assertEqual(JSON.stringify(prefsOf(asleep)), asleepBefore, "a quiet asleep plant sway adds no toy love");

  const sick = makeGame({ save: childSave({ care: 0, zeroTime: 0 }), seed: 5418 });
  const sickBefore = JSON.stringify(prefsOf(sick));
  sick.click("gamePlant");
  assertEqual(JSON.stringify(prefsOf(sick)), sickBefore, "a quiet sick plant sway adds no toy love");

  const rest = makeGame({ save: childSave(), seed: 5419 });
  rest.click("gameDaycareBtn");
  const restBefore = JSON.stringify(prefsOf(rest));
  rest.click("gamePlant");
  assertEqual(JSON.stringify(prefsOf(rest)), restBefore, "a pet at daycare learns nothing from the plant");

  const ballRest = makeGame({ save: mossChildSave({ joy: 50 }), seed: 5420 });
  ballRest.click("gameBall");
  ballRest.tapPet();
  ballRest.tapPet();
  assertEqual(prefsOf(ballRest).love.ball, 1, "a pat during the rest adds no Ball love");
  assertEqual(ballRest.text("gameMsg"), FACTS.gentlePlay.patMessage, "a rest pat keeps the normal kind line");

  // The Guide explains likes without numbers, and the DOM shows no score list.
  const guide = makeGame({ save: childSave(), seed: 5421 });
  assertTrue(guide.el("gameTip").innerHTML.includes(PREFS.tip), "the Guide explains behavior-only likes");
  assertTrue(!guide.el("petView").innerHTML.includes("preferences"), "the Pet screen shows no preference score card");
}

async function saveReplayOldSavesAndPersistence() {
  const game = makeGame({ save: childSave({ name: "Ada", petId: "pet-ada" }), seed: 5425 });
  for (let i = 0; i < 2; i += 1) game.click("gamePlant");
  game.click("gameFeed");
  const livePrefs = JSON.stringify(prefsOf(game));
  assertEqual(loved(prefsOf(game), "dawn"), "feed", "Ada keeps feed as favorite after two rustles and a feed");

  // Reproducibility: the same sequence gives the same preferences.
  assertEqual(JSON.stringify(sequence(["toy", "toy", "feed"], "dawn").preferences),
    livePrefs, "the same page sequence and pure sequence give the same preferences");
  assertEqual(JSON.stringify(sequence(["toy", "toy", "feed"], "dawn").preferences),
    JSON.stringify(sequence(["toy", "toy", "feed"], "dawn").preferences),
    "preference learning is reproducible");

  // Persistence across reload.
  game.pageHide();
  const reopened = makeGame({ storage: game.storage, now: game.clock.ms + 1000, seed: 5426 });
  assertEqual(JSON.stringify(prefsOf(reopened)), livePrefs, "reload keeps the learned preferences");
  assertEqual(reopened.text("gamePetName"), "Ada", "reload opens the same pet");
  assertEqual(JSON.stringify(storedSave(reopened).preferences), livePrefs, "the saved pet keeps its preferences");

  // Export, import, recovery copies and replay keep preferences.
  openGrownup(reopened);
  reopened.click("saveExportBtn");
  const text = reopened.blobText(lastDownload(reopened).href);
  const exported = JSON.parse(text);
  assertEqual(JSON.stringify(exported.pet.preferences), livePrefs, "an export keeps the learned preferences");

  const target = makeGame({
    save: childSave({ name: "Other", petId: "pet-other", path: ["good"] }),
    seed: 5427,
  });
  const targetFresh = JSON.stringify(prefsOf(target));
  assertEqual(targetFresh, JSON.stringify(fresh("dawn")), "the target pet starts from the lineage favorite");
  openGrownup(target);
  await pickFile(target, text, { name: "ada-prefs.json" });
  assertEqual(target.el("savePreview").hidden, false, "the save preview opens");
  target.click("savePreviewConfirm");
  assertEqual(JSON.stringify(prefsOf(target)), livePrefs, "importing a pet brings its preferences");
  assertEqual(JSON.stringify(storedSave(target).preferences), livePrefs, "the imported preferences are saved locally");
  const recovery = JSON.parse(target.storage.getItem(RECOVERY_KEY));
  assertTrue(recovery.snapshots.length >= 1, "importing keeps a recovery copy");
  assertEqual(JSON.stringify(recovery.snapshots[0].pet.preferences), targetFresh,
    "the recovery copy keeps the old pet's preferences");

  const secondText = text.replace('"name": "Ada"', '"name": "Ada Again"');
  await pickFile(target, secondText, { name: "ada-again.json" });
  assertEqual(target.el("savePreview").hidden, false, "the second preview opens");
  target.click("savePreviewConfirm");
  const recovery2 = JSON.parse(target.storage.getItem(RECOVERY_KEY));
  assertTrue(recovery2.snapshots.some((snap) => JSON.stringify(snap.pet.preferences) === livePrefs),
    "a recovery copy keeps learned preferences");

  const savedPet = storedSave(target);
  const validated = RI.validateSnapshot(savedPet, FACTS);
  assertEqual(JSON.stringify(validated.preferences), livePrefs, "replay validation accepts and keeps preferences");
  const prepared = RI.prepareSnapshot(savedPet, FACTS);
  assertEqual(JSON.stringify(prepared.pet.preferences), livePrefs, "replay prepare keeps preferences");

  const oldSnapshot = Object.assign({}, savedPet);
  delete oldSnapshot.preferences;
  const oldPrepared = RI.prepareSnapshot(oldSnapshot, FACTS);
  assertEqual(JSON.stringify(oldPrepared.pet.preferences), JSON.stringify(fresh("dawn")),
    "older replay snapshots default to the lineage favorite");
  assert.throws(() => RI.validateSnapshot(Object.assign({}, savedPet, {
    preferences: { v: 1, love: { feed: 2, play: 0, ball: 0, paint: 0, toy: 0, dance: 1 } },
  }), FACTS), /unknown activity/, "replay rejects unknown preference activities");
  assert.throws(() => RI.validateSnapshot(Object.assign({}, savedPet, {
    preferences: { v: 1, love: { feed: 2 } },
  }), FACTS), /missing activity/, "replay rejects missing preference activities");
  assert.throws(() => RI.validateSnapshot(Object.assign({}, savedPet, {
    preferences: { v: 1, love: { feed: 9, play: 0, ball: 0, paint: 0, toy: 0 } },
  }), FACTS), /from 0 to 6/, "replay rejects out-of-range love");
  assert.throws(() => RI.validateSnapshot(Object.assign({}, savedPet, {
    preferences: { v: 1, love: { feed: 2.5, play: 0, ball: 0, paint: 0, toy: 0 } },
  }), FACTS), /integer/, "replay rejects fractional love");
  assert.throws(() => RI.validateSnapshot(Object.assign({}, savedPet, {
    preferences: { v: 2, love: { feed: 2, play: 0, ball: 0, paint: 0, toy: 0 } },
  }), FACTS), /preferences\.v/, "replay rejects a wrong preference version");

  // Older saves without preferences load with the lineage start and keep playing.
  const oldStorage = makeStorage();
  const oldSave = childSave({ name: "Old", petId: "pet-old" });
  assertEqual(oldSave.preferences, undefined, "the older save has no preferences field");
  oldStorage.setItem(SAVE_KEY, JSON.stringify(oldSave));
  const oldGame = makeGame({ storage: oldStorage, seed: 5428 });
  assertEqual(JSON.stringify(prefsOf(oldGame)), JSON.stringify(fresh("dawn")),
    "an older save loads with the lineage favorite");
  assertEqual(oldGame.snapshot().stage, "child", "the older pet stays playable");
  oldGame.click("gamePlant");
  assertEqual(prefsOf(oldGame).love.toy, 1, "an older pet starts learning preferences from new moments");

  // Bad saved preferences normalize instead of breaking the pet.
  const badStorage = makeStorage();
  const badSave = childSave({
    name: "Bad", petId: "pet-bad",
    preferences: { v: 1, love: { feed: -5, play: 99, ball: "x", paint: 2.7, toy: null, mystery: 4 } },
  });
  badStorage.setItem(SAVE_KEY, JSON.stringify(badSave));
  const badGame = makeGame({ storage: badStorage, seed: 5429 });
  assertEqual(JSON.stringify(prefsOf(badGame)), JSON.stringify(prefs({ feed: 2, play: 6, ball: 0, paint: 3, toy: 0 })),
    "bad saved preferences clamp to bounds, keep the lineage floor and drop unknown activities");
  assertEqual(Object.keys(prefsOf(badGame).love).join(","), PREFS.activities.join(","),
    "normalized preferences keep the fixed activity order");
}

function reversibilityAndEarlyPreferenceRecovery() {
  // An early preference for feeding can recover, move back, and change again.
  const journey = sequence([
    "feed", "feed", "paint", "paint", "paint",
    "feed", "feed", "paint", "paint", "paint",
  ], "dawn");
  assertEqual(journey.favorites.join(","),
    "feed,feed,feed,feed,paint,feed,feed,feed,paint,paint",
    "repeated experiences recover from the early feed preference and reverse when feeding resumes");
  const threePaints = Sim.recordPreference(
    Sim.recordPreference(
      Sim.recordPreference(fresh("dawn"), FACTS, "paint", "dawn").preferences,
      FACTS, "paint", "dawn"
    ).preferences,
    FACTS, "paint", "dawn"
  );
  assertEqual(threePaints.favorite, "paint", "three early paintings make painting the favorite");
  assertEqual(threePaints.previousFavorite, "feed", "painting had to recover from the early feed favorite");
  assert.deepStrictEqual(threePaints.preferences, prefs({ feed: 2, play: 0, ball: 0, paint: 3, toy: 0 }),
    "early paintings cool feed down to its floor");

  const reversed = Sim.recordPreference(
    Sim.recordPreference(threePaints.preferences, FACTS, "feed", "dawn").preferences,
    FACTS, "feed", "dawn"
  );
  assertEqual(reversed.favorite, "feed", "feeding again reverses the new painting preference");
  assert.deepStrictEqual(reversed.preferences, prefs({ feed: 4, play: 0, ball: 0, paint: 1, toy: 0 }),
    "feeding cools painting while feed rises");

  // An early toy preference recovers too, and a toy can come back.
  const earlyToy = sequence(["toy", "toy", "toy"], "dawn");
  assertEqual(earlyToy.favorites[2], "toy", "three early rustles make toy the favorite");
  const backToFeed = Sim.recordPreference(earlyToy.preferences, FACTS, "feed", "dawn");
  assertEqual(backToFeed.favorite, "feed", "one feed recovers from the early toy preference");
  assert.deepStrictEqual(backToFeed.preferences, prefs({ feed: 3, play: 0, ball: 0, paint: 0, toy: 2 }),
    "the feed raises feed and cools toy");
  const toyAgain = Sim.recordPreference(backToFeed.preferences, FACTS, "toy", "dawn");
  assertEqual(toyAgain.favorite, "toy", "one more rustle brings the toy preference back");
  assert.deepStrictEqual(toyAgain.preferences, prefs({ feed: 2, play: 0, ball: 0, paint: 0, toy: 3 }),
    "returning to toy restores its love");

  // A lineage favorite cannot lock the pet: any activity can become favorite.
  let mossFeed = fresh("moss");
  for (let i = 0; i < 3; i += 1) mossFeed = Sim.recordPreference(mossFeed, FACTS, "feed", "moss").preferences;
  assert.deepStrictEqual(mossFeed, prefs({ feed: 3, play: 2, ball: 0, paint: 0, toy: 0 }),
    "repeated meals raise feed above Moss's starting play favorite");
  assertEqual(loved(mossFeed, "moss"), "feed", "a Moss pet can learn to love feeding");
  const mossPlayAgain = Sim.recordPreference(
    Sim.recordPreference(mossFeed, FACTS, "play", "moss").preferences, FACTS, "play", "moss"
  );
  assertEqual(mossPlayAgain.favorite, "play", "two plays recover the starting play preference");
}

async function preferencesAreIsolatedPerProfileAndNewEgg() {
  const storage = makeStorage();
  const game = makeGame({
    storage: storage,
    save: childSave({ name: "Ada", petId: "pet-ada", care: 80, joy: 70 }),
    seed: 5431,
  });
  for (let i = 0; i < 3; i += 1) game.click("gamePlant");
  const adaPrefs = JSON.stringify(prefsOf(game));
  assertEqual(loved(prefsOf(game), "dawn"), "toy", "Ada learned to love the plant");
  game.pageHide();

  openPetTab(game);
  game.dom.eggs[1].click(); // Moss
  assertEqual(game.el("newEggConfirm").hidden, false, "a new egg asks before starting");
  game.click("newEggOk");
  assertEqual(profilesOf(game).profiles.length, 2, "the new egg adds a profile");
  assertEqual(JSON.stringify(prefsOf(game)), JSON.stringify(fresh("moss")),
    "the new pet starts from its own lineage favorite");
  game.advance(10.3);
  assertEqual(game.text("gamePetName"), "Moss", "the new pet is Moss");
  game.click("gameFeed");
  const mossPrefs = JSON.stringify(prefsOf(game));
  assertEqual(loved(prefsOf(game), "moss"), "play", "one feed does not change Moss's starting favorite");
  assertTrue(mossPrefs !== adaPrefs, "the two pets learn different preferences");

  const store = profilesOf(game);
  const adaSlot = store.profiles.find((slot) => slot.pet.petId === "pet-ada");
  const mossSlot = store.profiles.find((slot) => slot.pet.petId !== "pet-ada");
  assertEqual(JSON.stringify(adaSlot.pet.preferences), adaPrefs, "Ada's profile slot keeps Ada's preferences");
  assertEqual(JSON.stringify(mossSlot.pet.preferences), mossPrefs, "Moss's profile slot keeps Moss's preferences");

  confirmSwitch(game, "Ada");
  assertEqual(JSON.stringify(prefsOf(game)), adaPrefs, "switching back restores Ada's preferences");
  game.pageHide();
  const reopened = makeGame({ storage: storage, now: game.clock.ms + 1000, seed: 5432 });
  assertEqual(reopened.text("gamePetName"), "Ada", "reload opens the active pet");
  assertEqual(JSON.stringify(prefsOf(reopened)), adaPrefs, "reload keeps the active pet's preferences");
  confirmSwitch(reopened, "Moss");
  assertEqual(JSON.stringify(prefsOf(reopened)), mossPrefs, "reload keeps the other pet's preferences separate");

  // Start fresh replaces the active pet inside its own slot with fresh lineage preferences.
  reopened.click("gameFresh");
  assertEqual(reopened.el("newEggConfirm").hidden, false, "Start fresh asks first");
  reopened.click("newEggOk");
  assertEqual(JSON.stringify(prefsOf(reopened)), JSON.stringify(fresh("moss")),
    "Start fresh resets learned preferences to the lineage favorite");
  const adaSlotAfter = profilesOf(reopened).profiles.find((slot) => slot.pet.petId === "pet-ada");
  assertEqual(JSON.stringify(adaSlotAfter.pet.preferences), adaPrefs, "Start fresh leaves Ada's preferences safe");
}

function angelClearsPreferencesAndCorePlayStaysOfflineFirst() {
  const storage = makeStorage();
  const game = makeGame({
    storage: storage,
    save: childSave({
      name: "Memory", petId: "pet-memory", care: 0, joy: 70,
      zeroTime: FACTS.timers.sickToAngelSeconds - 0.2,
      preferences: prefs({ feed: 2, play: 0, ball: 0, paint: 0, toy: 6 }),
    }),
    seed: 5441,
  });
  assertEqual(loved(prefsOf(game), "dawn"), "toy", "the living pet starts with its learned preference");
  game.advance(0.5);
  assertEqual(game.snapshot().stage, "angel", "the pet becomes an angel");
  assertEqual(JSON.stringify(prefsOf(game)), JSON.stringify(fresh("dawn")),
    "an angel clears the living pet's learned preferences");
  const saved = storedSave(game);
  assertEqual(JSON.stringify(saved.preferences), JSON.stringify(fresh("dawn")),
    "the saved angel has no learned preferences of its own");
  const memories = JSON.parse(game.storage.getItem(MEM_KEY));
  assertEqual(memories.list.length, 1, "the angel memorial list still records the pet");
  assertTrue(!JSON.stringify(memories).includes("preferences") && !JSON.stringify(memories).includes("toy"),
    "angel memories do not store preferences");

  openPetTab(game);
  game.dom.eggs[1].click();
  if (!game.el("newEggConfirm").hidden) game.click("newEggOk");
  assertEqual(game.snapshot().stage, "egg", "a new egg can start after an angel");
  assertEqual(JSON.stringify(prefsOf(game)), JSON.stringify(fresh("moss")),
    "the new Moss egg starts from its own lineage favorite");

  // Core play stays offline-first in plain JavaScript with the same offline assets.
  const sw = fs.readFileSync(SW_PATH, "utf8");
  for (const asset of ['"./"', '"./lcd-demo.html"', '"./rules.js"', '"./simulation.js"', '"./save_files.js"',
    '"./android.html"', '"./manifest.webmanifest"']) {
    assertTrue(sw.includes(asset), "the service worker still caches " + asset);
  }
  assertTrue(!SIM_SOURCE.includes("fetch(") && !SIM_SOURCE.includes("localStorage"),
    "the preference helpers use no network or browser storage");
  assertTrue(PREFS.offlineFirst === true && PREFS.plainJavaScript === true,
    "preferences stay offline-first in plain JavaScript");
  assertEqual(MANIFEST.sprites.length, 126, "the sprite count stays 126");
}

// ---- runner --------------------------------------------------------------

const scenarios = [
  factsRuleCacheAndKindWiring,
  purePreferencesAreBoundedDeterministicAndNonMutating,
  twoPetsWithSameGradesAndDifferentHistories,
  behaviorOnlyCuesAndKindMessages,
  saveReplayOldSavesAndPersistence,
  reversibilityAndEarlyPreferenceRecovery,
  preferencesAreIsolatedPerProfileAndNewEgg,
  angelClearsPreferencesAndCorePlayStaysOfflineFirst,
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
    [RULES_MD, ["R66-PET-PREFERENCES", "petPreferences", "Issue #54", "preferences",
      "{v:1, love:{feed, play, ball, paint, toy}}", "baseLove (2)", "stepLove (1)", "coolStep (1)",
      "maxLove (6)", "offline-first", "plain JavaScript", "126", "Sprite demo", "tamaphony-v58",
      "test_pet_preferences.js"]],
    [README_MD, ["R66-PET-PREFERENCES", "petPreferences", "Issue #54", "preferences",
      "{v:1, love:{feed, play, ball, paint, toy}}", "baseLove (2)", "stepLove (1)", "coolStep (1)",
      "maxLove (6)", "offline-first", "plain JavaScript", "126", "Sprite demo", "tamaphony-v58",
      "test_pet_preferences.js"]],
    [BACKLOG_MD, ["#54", "R66-PET-PREFERENCES", "petPreferences", "preferences",
      "{v:1, love:{feed, play, ball, paint, toy}}", "baseLove (2)", "stepLove (1)", "coolStep (1)",
      "maxLove (6)", "tamaphony-v58", "test_pet_preferences.js"]],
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
    console.error(failed + " pet preferences check(s) failed");
    process.exit(1);
  }
  console.log(scenarios.length + " pet preferences scenarios passed");
})();
