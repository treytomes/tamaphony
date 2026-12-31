#!/usr/bin/env node
// Local pet profile regression tests for Issue #51.
//
// Run from the repository root:
//   node files/tamaphony/test_pet_profiles.js

"use strict";
const fs = require("fs");
const path = require("path");
const { createGame, makeStorage, RULES, SAVE_KEY } = require("./game_harness.js");
const SF = require("./save_files.js");

const FACTS = RULES.facts;
const PROFILES = FACTS.petProfiles;
const MEM_KEY = FACTS.memories.storageKey;
const COLLECTION_KEY = FACTS.saveFiles.collectionKey;
const RECOVERY_KEY = FACTS.saveFiles.recoveryKey;
const PENDING_KEY = FACTS.saveFiles.pendingKey;
const PROFILE_KEY = PROFILES.storageKey;
const LEGACY_KEY = FACTS.save.legacyKey;
const DAY = 1700000000000;
const HERE = __dirname;

function assertTrue(value, label) {
  if (!value) throw new Error(label);
}

function assertEqual(actual, expected, label) {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

function near(actual, expected, tolerance, label) {
  if (typeof actual !== "number" || Math.abs(actual - expected) > tolerance) {
    throw new Error(`${label}: expected ${expected} ± ${tolerance}, got ${actual}`);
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
    daycare: false,
    daycareSince: 0,
    hobby: { active: false, progress: 0, sessions: 0 },
    savedAt: DAY,
  }, overrides || {});
}

function memory(name, given) {
  return {
    name: name,
    lineage: "dawn",
    traits: ["Sunny Start"],
    lifespanSeconds: 40,
    given: given === true,
  };
}

function makeGame(options) {
  options = options || {};
  const storage = options.storage || makeStorage();
  const saveKey = options.legacy ? LEGACY_KEY : SAVE_KEY;
  if (options.save) storage.setItem(saveKey, JSON.stringify(options.save));
  if (options.memories) storage.setItem(MEM_KEY, JSON.stringify({ v: FACTS.memories.version, list: options.memories }));
  if (options.collection) storage.setItem(COLLECTION_KEY, JSON.stringify(options.collection));
  return createGame({
    storage: storage,
    clock: { ms: options.now === undefined ? DAY : options.now },
    seed: options.seed === undefined ? 51 : options.seed,
  });
}

function profilesOf(game) {
  const raw = game.storage.getItem(PROFILE_KEY);
  return raw ? JSON.parse(raw) : null;
}

function activeSlot(game) {
  const store = profilesOf(game);
  return store ? store.profiles.find((slot) => slot.id === store.activeId) : null;
}

function cardElements(game) {
  return game.el("profileList").children;
}

function cardByName(game, name) {
  return cardElements(game).find((card) => card.children[1] && card.children[1].textContent === name);
}

function cardImage(card) {
  return card.children[0] ? card.children[0].src : "";
}

function openPetTab(game) {
  game.dom.tabs[1].click();
}

function clickProfileCard(game, name) {
  const card = cardByName(game, name);
  assertTrue(!!card, "a profile card exists for " + name);
  card.click();
}

function confirmSwitch(game, name) {
  clickProfileCard(game, name);
  assertEqual(game.el("profileSwitch").hidden, false, "switch preview opens for " + name);
  game.click("profileSwitchConfirm");
}

function openGrownup(game) {
  game.click("menuGrownup");
  assertEqual(game.el("grownupView").hidden, false, "Grown-up area opens");
}

function lastDownload(game) {
  assertTrue(game.downloads.length > 0, "a browser download was started");
  return game.downloads[game.downloads.length - 1];
}

function pickFile(game, text) {
  const file = {
    name: "save.json",
    size: text.length,
    text() { return Promise.resolve(text); },
  };
  const input = game.el("importFile");
  input.files = [file];
  input.dispatch("change");
  return wait();
}

function wait() {
  return new Promise((resolve) => setImmediate(resolve)).then(() => new Promise((resolve) => setImmediate(resolve)));
}

function recoveryStore(game) {
  const raw = game.storage.getItem(RECOVERY_KEY);
  return raw ? JSON.parse(raw) : { v: 1, snapshots: [] };
}

const scenarios = [];
function scenario(name, fn) {
  scenarios.push({ name: name, fn: fn });
}

// ---- scenarios -----------------------------------------------------------

function factsRuleCacheAndKindWiring() {
  assertEqual(PROFILES.issue, 51, "petProfiles records Issue #51");
  assertEqual(PROFILES.version, 1, "profile store version is 1");
  assertEqual(PROFILES.storageKey, "tamaphony-profiles-v1", "profile store key");
  assertEqual(PROFILES.activeSaveKey, SAVE_KEY, "active pet mirror key stays tamaphony-pet-v1");
  assertEqual(PROFILES.activeMemoriesKey, MEM_KEY, "active memory mirror key stays tamaphony-angels-v1");
  assertEqual(PROFILES.sharedCollectionKey, COLLECTION_KEY, "collection key stays shared");
  assertEqual(PROFILES.maxProfiles, 8, "profile cap is 8");
  assertTrue(PROFILES.oneActive === true, "one active pet");
  assertTrue(PROFILES.inactiveFrozen === true, "inactive pets are frozen");
  assertTrue(PROFILES.profileMemories === true && PROFILES.sharedDiscoveries === true,
    "memories are per profile and discoveries are shared");
  assertTrue(PROFILES.migratesSingleSave === true && PROFILES.switchPreview === true &&
    PROFILES.switchKeepsBothPets === true && PROFILES.recoverOtherProfiles === true &&
    PROFILES.offlineFirst === true && PROFILES.plainJavaScript === true,
    "profile facts record migration, preview, recovery, offline-first and plain JavaScript");

  const rule = RULES.rules.find((item) => item.id === "R64-PET-PROFILES");
  assertTrue(!!rule, "R64-PET-PROFILES exists");
  assertEqual(rule.scope, "play", "profile rule scope is play");
  const ruleText = JSON.stringify(rule).toLowerCase();
  for (const token of [
    "r64-pet-profiles", "issue #51", "tamaphony-profiles-v1", "tamaphony-pet-v1",
    "tamaphony-angels-v1", "tamaphony-collection-v1", "migrates", "portrait and name",
    "cancel", "switch pet", "savedat", "inactive elapsed time", "never replaces or deletes",
    "own memory list", "shared", "other profiles", "offline-first", "plain javascript",
    "126 sprites", "sprite demo", "tamaphony-v56", "test_pet_profiles.js",
  ]) {
    assertTrue(ruleText.includes(token), "R64-PET-PROFILES must state: " + token);
  }

  const html = fs.readFileSync(path.join(HERE, "lcd-demo.html"), "utf8");
  for (const token of [
    'id="profilesCard"', 'id="profileList"', 'id="profileCount"', 'id="profileMsg"',
    'id="profileSwitch"', 'id="profileSwitchTitle"', 'id="profileSwitchCurrentImg"',
    'id="profileSwitchIncomingImg"', 'id="profileSwitchCancel"', 'id="profileSwitchConfirm"',
    "function renderProfiles()", "function openProfileSwitchPreview(slotId)",
    "function closeProfileSwitch()", "function switchToProfile(slotId)",
    "function confirmProfileSwitch()", "function suspendActiveProfile(now)",
    "normalizeProfileStore(raw)", "PROFILES.tip", "tamaphony-profiles-v1",
  ]) {
    assertTrue(html.includes(token), "lcd-demo.html must contain: " + token);
  }
  const cancelAt = html.indexOf('id="profileSwitchCancel"');
  const switchAt = html.indexOf('id="profileSwitchConfirm"');
  assertTrue(cancelAt > 0 && switchAt > cancelAt, "Cancel comes first in the switch preview");
  const switchStart = html.indexOf('<div class="name-pop" id="profileSwitch"');
  const switchEnd = html.indexOf('<div class="name-pop" id="savePreview"');
  const switchCopy = html.slice(switchStart, switchEnd).toLowerCase();
  for (const token of ["cancel", "switch pet", "both pets stay safe", "waits until you come back"]) {
    assertTrue(switchCopy.includes(token), "switch preview copy includes: " + token);
  }
  assertTrue(!/delete|replace|erase|remove|lost|fail|shame/.test(switchCopy),
    "switch preview copy stays separate from replacement or deletion");

  const sw = fs.readFileSync(path.join(HERE, "sw.js"), "utf8");
  assertTrue(sw.includes("tamaphony-v62"), "service worker cache is tamaphony-v62 or newer");
  const guide = fs.readFileSync(path.join(HERE, "lcd-demo.html"), "utf8");
  assertTrue(guide.includes(PROFILES.tip), "the Guide explains My pets");
  const testSource = fs.readFileSync(path.join(HERE, "test_pet_profiles.js"), "utf8");
  for (const token of [
    "migratesExistingSingleSaveWithoutDataLoss", "newEggAddsProfileAndPreviewKeepsBothPets",
    "inactiveTimeIsFrozenAndIndependentProgress", "profilesKeepMemoriesSeparateAndAlbumShared",
    "backupAndRecoveryKeepOtherProfilesSafe", "tamaphony-v56", "R64-PET-PROFILES",
  ]) {
    assertTrue(testSource.includes(token), "test_pet_profiles.js covers: " + token);
  }
}

function migratesExistingSingleSaveWithoutDataLoss() {
  const storage = makeStorage();
  const game = makeGame({
    storage: storage,
    save: baseSave({
      name: "Pip",
      petId: "pet-pip",
      stage: "adult",
      path: ["good", "mixed", "good"],
      timer: 0,
      care: 73,
      joy: 51,
      careTime: 20,
      careSum: 1400,
      daycare: true,
      daycareSince: DAY - 1000,
      hobby: { active: false, progress: 4, sessions: 2 },
      age: 200,
    }),
    memories: [memory("Old Friend", false)],
    collection: {
      v: 1,
      forms: ["egg-dawn", "baby-ember"],
      visits: {
        "egg-dawn": { count: 2, firstAt: DAY - 5000 },
        "baby-ember": { count: 1, firstAt: DAY - 2000 },
      },
    },
  });

  const store = profilesOf(game);
  assertTrue(!!store, "a profile store is created on first open");
  assertEqual(store.v, 1, "profile store version");
  assertEqual(store.profiles.length, 1, "one existing save becomes one profile");
  const slot = activeSlot(game);
  assertTrue(!!slot, "the migrated profile is active");
  assertEqual(store.activeId, slot.id, "active id points at the migrated slot");
  assertEqual(slot.pet.petId, "pet-pip", "petId is kept");
  assertEqual(slot.pet.name, "Pip", "name is kept");
  assertEqual(slot.pet.stage, "adult", "stage is kept");
  assertEqual(slot.pet.path.join(","), "good,mixed,good", "growth path is kept");
  near(slot.pet.care, 73, 1e-6, "Care is kept");
  near(slot.pet.joy, 51, 1e-6, "Joy is kept");
  assertEqual(slot.pet.daycare, true, "daycare is kept");
  assertEqual(slot.pet.daycareSince, DAY - 1000, "daycareSince is kept");
  assertEqual(slot.pet.hobby.progress, 4, "hobby progress is kept");
  assertEqual(slot.pet.hobby.sessions, 2, "hobby sessions are kept");
  assertEqual(slot.memories.list.length, 1, "profile memories are migrated");
  assertEqual(slot.memories.list[0].name, "Old Friend", "memory name is kept");
  assertEqual(JSON.parse(storage.getItem(MEM_KEY)).list[0].name, "Old Friend", "active memory mirror stays");
  const col = JSON.parse(storage.getItem(COLLECTION_KEY));
  assertEqual(col.forms.join(","), "egg-dawn,baby-ember", "shared collection is kept");
  assertEqual(col.visits["egg-dawn"].count, 2, "collection visit count is kept");
  assertEqual(game.text("gamePetName"), "Pip", "the migrated pet is on screen");
  const cards = cardElements(game);
  assertEqual(cards.length, 1, "My pets shows one card");
  assertEqual(cards[0].children[1].textContent, "Pip", "card shows the pet name");
  assertTrue(cardImage(cards[0]).endsWith("/adult-dawn-good-mixed-good.svg"), "card shows the pet portrait");
  assertEqual(cards[0].getAttribute("aria-current"), "true", "active card is marked");
  assertEqual(game.text("profileCount"), "1 pet", "profile count text");
  assertEqual(storage.getItem(LEGACY_KEY), null, "legacy save key is cleared after migration");

  // An older save under the legacy key (no petId or name) still migrates cleanly.
  const legacyStorage = makeStorage();
  const oldSave = baseSave({ stage: "baby", name: undefined, petId: undefined });
  delete oldSave.name;
  delete oldSave.petId;
  const legacyGame = makeGame({ storage: legacyStorage, save: oldSave, legacy: true });
  assertTrue(!!profilesOf(legacyGame), "legacy save creates a profile store");
  assertEqual(profilesOf(legacyGame).profiles.length, 1, "legacy save becomes one profile");
  const legacySlot = activeSlot(legacyGame);
  assertEqual(legacySlot.pet.name, "Ember", "legacy save keeps its visible short form name");
  assertTrue(typeof legacySlot.pet.petId === "string" && legacySlot.pet.petId.startsWith("pet-"),
    "legacy save gets a petId");
  assertTrue(legacyStorage.getItem(SAVE_KEY) !== null, "legacy save is mirrored under the current key");
  assertEqual(legacyStorage.getItem(LEGACY_KEY), null, "legacy key is removed");
}

function newEggAddsProfileAndPreviewKeepsBothPets() {
  const storage = makeStorage();
  const game = makeGame({
    storage: storage,
    save: baseSave({ name: "Ada", petId: "pet-ada", care: 80, joy: 70 }),
  });
  openPetTab(game);
  assertEqual(cardElements(game).length, 1, "My pets starts with one card");

  // Picking an egg adds a second pet profile and keeps Ada safe.
  game.dom.eggs[1].click(); // Moss
  assertEqual(game.el("newEggConfirm").hidden, false, "a new egg asks first while Ada is alive");
  assertTrue(game.text("newEggConfirmText").includes("stays safe in My pets"), "new egg copy keeps the old pet safe");
  assertEqual(game.text("newEggOk"), "Hatch egg", "new profile confirm label");
  game.click("newEggOk");
  let store = profilesOf(game);
  assertEqual(store.profiles.length, 2, "picking a new egg adds a profile");
  const adaSlot = store.profiles.find((slot) => slot.pet.petId === "pet-ada");
  assertTrue(!!adaSlot, "Ada keeps her profile slot");
  assertEqual(adaSlot.pet.name, "Ada", "Ada keeps her name");
  near(adaSlot.pet.care, 80, 1e-6, "Ada keeps her Care while inactive");
  let mossSlot = activeSlot(game);
  assertTrue(!!mossSlot && mossSlot.id !== adaSlot.id, "the new egg has its own active slot");
  assertEqual(mossSlot.pet.egg, "egg-moss", "the new egg is Moss");
  assertEqual(mossSlot.pet.name, "Moss", "the new egg gets the friendly default name");
  assertTrue(mossSlot.pet.petId !== "pet-ada", "the new egg gets a distinct petId");
  assertEqual(game.text("gamePetName"), "Moss", "the new egg is live");
  const cardsAfterEgg = cardElements(game);
  assertEqual(cardsAfterEgg.length, 2, "My pets now shows both pets");
  assertTrue(!!cardByName(game, "Ada") && !!cardByName(game, "Moss"), "both cards show portrait and name");
  assertTrue(cardImage(cardByName(game, "Ada")).endsWith("/baby-ember.svg"), "Ada portrait matches her form");
  assertTrue(cardImage(cardByName(game, "Moss")).endsWith("/egg-moss.svg"), "Moss portrait matches the egg");
  assertEqual(cardByName(game, "Moss").getAttribute("aria-current"), "true", "Moss is marked active");
  assertEqual(cardByName(game, "Ada").getAttribute("aria-pressed"), "false", "Ada card is ready to switch");

  // Start fresh replaces the pet inside its own slot without touching Ada.
  const mossSlotId = mossSlot.id;
  const mossPetId = mossSlot.pet.petId;
  game.click("gameFresh");
  assertEqual(game.el("newEggConfirm").hidden, false, "Start fresh still asks first");
  assertTrue(game.text("newEggConfirmText").includes("will be replaced by a new egg"), "Start fresh says it replaces");
  game.click("newEggOk");
  store = profilesOf(game);
  assertEqual(store.profiles.length, 2, "Start fresh does not add a profile");
  assertEqual(activeSlot(game).id, mossSlotId, "Start fresh keeps the same profile slot");
  assertTrue(activeSlot(game).pet.petId !== mossPetId, "Start fresh gives the new egg a new petId");
  assertEqual(store.profiles.find((slot) => slot.id === adaSlot.id).pet.petId, "pet-ada", "Ada is still safe");

  // Preview a switch: destination is shown by portrait and name, Cancel and Escape change nothing.
  const before = {
    profile: storage.getItem(PROFILE_KEY),
    save: storage.getItem(SAVE_KEY),
    mem: storage.getItem(MEM_KEY),
    collection: storage.getItem(COLLECTION_KEY),
  };
  clickProfileCard(game, "Ada");
  assertEqual(game.el("profileSwitch").hidden, false, "switch preview opens");
  assertEqual(game.text("profileSwitchTitle"), "Switch to Ada?", "preview title names the destination");
  assertTrue(game.text("profileSwitchIncoming").includes("Ada · Baby · Dawn line"), "preview shows the destination pet");
  assertTrue(game.text("profileSwitchCurrent").includes("Moss · Egg · Moss line"), "preview shows the current pet");
  assertTrue(game.el("profileSwitchIncomingImg").src.endsWith("/baby-ember.svg"), "preview destination portrait");
  assertTrue(game.el("profileSwitchCurrentImg").src.endsWith("/egg-moss.svg"), "preview current portrait");
  assertTrue(game.text("profileSwitchNote").includes("Moss waits until you come back"), "preview note is kind");
  assertEqual(game.text("profileSwitchCancel"), "Cancel", "Cancel label");
  assertEqual(game.text("profileSwitchConfirm"), "Switch pet", "Switch pet label");
  game.click("profileSwitchCancel");
  assertEqual(game.el("profileSwitch").hidden, true, "Cancel closes the preview");
  assertEqual(storage.getItem(PROFILE_KEY), before.profile, "Cancel changes no profile data");
  assertEqual(storage.getItem(SAVE_KEY), before.save, "Cancel changes no active pet");
  assertEqual(storage.getItem(MEM_KEY), before.mem, "Cancel changes no memory mirror");
  assertEqual(storage.getItem(COLLECTION_KEY), before.collection, "Cancel changes no collection");

  clickProfileCard(game, "Ada");
  game.document.dispatch("keydown", { key: "Escape" });
  assertEqual(game.el("profileSwitch").hidden, true, "Escape closes the preview");
  assertEqual(storage.getItem(PROFILE_KEY), before.profile, "Escape changes no profile data");
  assertEqual(activeSlot(game).pet.name, "Moss", "Cancel and Escape keep the same active pet");

  // Confirm switches to Ada and keeps both pets safe; switching records no discovery visit.
  const visitsBefore = JSON.stringify(JSON.parse(storage.getItem(COLLECTION_KEY)).visits);
  confirmSwitch(game, "Ada");
  assertEqual(game.el("profileSwitch").hidden, true, "Switch pet closes the preview");
  assertEqual(game.text("gamePetName"), "Ada", "Ada is now the active pet");
  const switched = profilesOf(game);
  assertEqual(switched.activeId, adaSlot.id, "active id points at Ada");
  assertEqual(switched.profiles.length, 2, "switching keeps both profiles");
  assertTrue(!!switched.profiles.find((slot) => slot.id === mossSlotId), "Moss keeps her own slot");
  assertEqual(activeSlot(game).pet.petId, "pet-ada", "active mirror is Ada");
  assertEqual(JSON.parse(storage.getItem(SAVE_KEY)).name, "Ada", "SAVE_KEY mirrors Ada");
  near(activeSlot(game).pet.care, 80, 1e-6, "Ada resumes without inactive catch-up");
  assertEqual(JSON.stringify(JSON.parse(storage.getItem(COLLECTION_KEY)).visits), visitsBefore,
    "switching records no extra discovery visit");
  assertEqual(game.text("profileMsg"), "Switched to Ada.", "the Pet screen confirms the switch");

  // Reload keeps both profiles and the active choice, and still does not count a visit.
  game.pageHide();
  const reopened = makeGame({ storage: storage, now: game.clock.ms + 1000 });
  const reopenedStore = profilesOf(reopened);
  assertEqual(reopenedStore.profiles.length, 2, "reload keeps both profiles");
  assertEqual(reopenedStore.activeId, adaSlot.id, "reload keeps Ada active");
  assertEqual(reopened.text("gamePetName"), "Ada", "reload opens the active pet");
  assertTrue(!!cardByName(reopened, "Ada") && !!cardByName(reopened, "Moss"), "reload shows both portraits and names");
  assertEqual(cardByName(reopened, "Ada").getAttribute("aria-current"), "true", "Ada stays marked active");
  assertEqual(JSON.stringify(JSON.parse(storage.getItem(COLLECTION_KEY)).visits), visitsBefore,
    "reload does not count a discovery visit");
}

function inactiveTimeIsFrozenAndIndependentProgress() {
  const storage = makeStorage();
  const game = makeGame({
    storage: storage,
    save: baseSave({ name: "Ada", petId: "pet-ada", care: 80, joy: 70, stage: "baby" }),
  });
  near(game.snapshot().care, 80, 1e-6, "Ada starts at Care 80");

  // Add Moss and let Moss hatch and live for a few seconds while Ada is inactive.
  game.dom.eggs[1].click();
  game.click("newEggOk");
  const mossSlotId = activeSlot(game).id;
  game.advance(10.2);
  assertEqual(game.snapshot().stage, "baby", "Moss hatches to baby");
  game.advance(3);
  const mossCareAfterPlay = game.snapshot().care;
  assertTrue(mossCareAfterPlay < FACTS.gauges.care.playStart - 1, "Moss loses a little Care while active");
  let store = profilesOf(game);
  const adaWhileInactive = store.profiles.find((slot) => slot.pet.petId === "pet-ada");
  near(adaWhileInactive.pet.care, 80, 1e-6, "Ada loses no Care while inactive");
  near(adaWhileInactive.pet.joy, 70, 1e-6, "Ada loses no Joy while inactive");
  assertEqual(adaWhileInactive.pet.age, 20, "Ada's age does not advance while inactive");

  // Switch back to Ada: the 13+ seconds Moss was active do not count for Ada.
  confirmSwitch(game, "Ada");
  near(game.snapshot().care, 80, 1e-6, "Ada has no catch-up for inactive elapsed time");
  near(game.snapshot().joy, 70, 1e-6, "Ada has no inactive Joy loss");
  near(profilesOf(game).profiles.find((slot) => slot.id === mossSlotId).pet.care, mossCareAfterPlay, 1e-6,
    "Moss keeps her live care when the switch freezes her");
  game.advance(5);
  const adaCareAfterActive = game.snapshot().care;
  assertTrue(adaCareAfterActive < 80 - 1, "Ada loses Care while active");
  store = profilesOf(game);
  near(store.profiles.find((slot) => slot.id === mossSlotId).pet.care, mossCareAfterPlay, 1e-6,
    "Moss loses no Care while Ada is active");

  // Reload with Ada active after two closed minutes: only Ada gets offline catch-up.
  game.pageHide();
  const reopened = makeGame({ storage: storage, now: game.clock.ms + 120000 });
  const adaCareAfterOffline = reopened.snapshot().care;
  near(adaCareAfterOffline, adaCareAfterActive - 12, 1.5, "only the active pet gets offline decay");
  const reopenedStore = profilesOf(reopened);
  near(reopenedStore.profiles.find((slot) => slot.id === mossSlotId).pet.care, mossCareAfterPlay, 1e-6,
    "inactive Moss gets no offline decay");

  // Switching to Moss after the long break still gives no catch-up for the time Moss was inactive.
  confirmSwitch(reopened, "Moss");
  near(reopened.snapshot().care, mossCareAfterPlay, 1e-6, "Moss has no catch-up for inactive time");
  reopened.advance(2);
  assertTrue(reopened.snapshot().care < mossCareAfterPlay - 0.5, "Moss runs on the live clock after switching");
  const afterMoss = profilesOf(reopened);
  near(afterMoss.profiles.find((slot) => slot.pet.petId === "pet-ada").pet.care, adaCareAfterOffline, 1e-6,
    "Ada stays frozen while Moss is active");
}

function profilesKeepMemoriesSeparateAndAlbumShared() {
  const storage = makeStorage();
  const game = makeGame({
    storage: storage,
    save: baseSave({ name: "Ada", petId: "pet-ada", care: 80 }),
    memories: [memory("Grandpa", true)],
    collection: {
      v: 1,
      forms: ["egg-dawn"],
      visits: { "egg-dawn": { count: 2, firstAt: DAY - 5000 } },
    },
  });
  assertEqual(JSON.parse(storage.getItem(MEM_KEY)).list.length, 1, "Ada starts with her own memory list");
  assertEqual(game.el("petMemories").children.length, 1, "Ada's Pet screen shows her memory");

  game.dom.eggs[1].click(); // Moss adds a new profile
  game.click("newEggOk");
  let store = profilesOf(game);
  const adaSlot = store.profiles.find((slot) => slot.pet.petId === "pet-ada");
  const mossSlot = activeSlot(game);
  assertEqual(adaSlot.memories.list.length, 1, "Ada keeps her memory");
  assertEqual(mossSlot.memories.list.length, 0, "the new profile has its own empty memory list");
  assertEqual(JSON.parse(storage.getItem(MEM_KEY)).list.length, 0, "Moss memory mirror is empty");
  assertEqual(game.el("petMemories").children.length, 0, "Moss's Pet screen does not show Ada's memory");
  assertEqual(game.el("petMemoriesEmpty").hidden, false, "Moss shows the empty memory note");
  const colAfterEgg = JSON.parse(storage.getItem(COLLECTION_KEY));
  assertTrue(colAfterEgg.forms.includes("egg-dawn") && colAfterEgg.forms.includes("egg-moss"),
    "the shared Discovery album keeps both forms");
  assertEqual(colAfterEgg.visits["egg-dawn"].count, 2, "sharing the album does not change old counts");
  assertEqual(game.text("petAlbumCount"), "2 of 121 forms found", "album count is shared across profiles");

  confirmSwitch(game, "Ada");
  assertEqual(JSON.parse(storage.getItem(MEM_KEY)).list.length, 1, "switching to Ada shows her memory mirror");
  assertEqual(game.el("petMemories").children.length, 1, "Ada's memory returns on switch");
  assertEqual(game.el("petMemories").children[0].children[0].textContent, "Grandpa", "Ada's memory name");
  assertEqual(profilesOf(game).profiles.find((slot) => slot.id === mossSlot.id).memories.list.length, 0,
    "Moss keeps her own empty list");
  assertEqual(game.text("petAlbumCount"), "2 of 121 forms found", "album stays shared after switching");
  confirmSwitch(game, "Moss");
  assertEqual(game.el("petMemories").children.length, 0, "switching to Moss does not show Ada's memory");
  const colAfterSwitches = JSON.parse(storage.getItem(COLLECTION_KEY));
  assertEqual(colAfterSwitches.visits["egg-dawn"].count, 2, "switching does not count the egg form again");
  assertEqual(colAfterSwitches.visits["egg-moss"].count, 1, "switching does not count Moss's egg again");

  // A memory head start follows the active profile and the used memory stays with the new profile.
  const headStorage = makeStorage();
  const headGame = makeGame({
    storage: headStorage,
    save: baseSave({ name: "Ada", petId: "pet-ada", care: 80 }),
    memories: [memory("Grandpa", false)],
  });
  headGame.dom.eggs[1].click();
  headGame.click("newEggOk");
  near(headGame.snapshot().joy, FACTS.gauges.joy.playStart + FACTS.memories.headStartJoy, 1e-6,
    "a new profile egg gets the memory head start");
  assertTrue(headGame.text("gameMsg").includes("In memory of Grandpa!"), "the memory flash is shown");
  const headStore = profilesOf(headGame);
  const headAda = headStore.profiles.find((slot) => slot.pet.petId === "pet-ada");
  const headMoss = activeSlot(headGame);
  assertEqual(headAda.memories.list.length, 1, "the old profile keeps its memory history");
  assertEqual(headAda.memories.list[0].given, true, "the old profile marks the memory as given");
  assertEqual(headMoss.memories.list.length, 1, "the new profile starts with the used memory");
  assertEqual(headMoss.memories.list[0].name, "Grandpa", "the new profile keeps only the used memory");
  assertEqual(headMoss.memories.list[0].given, true, "the copied memory is already given");
}

async function backupAndRecoveryKeepOtherProfilesSafe() {
  const storage = makeStorage();
  const game = makeGame({
    storage: storage,
    save: baseSave({ name: "Ada", petId: "pet-ada", care: 80 }),
  });
  game.dom.eggs[1].click();
  game.click("newEggOk");
  const mossSlot = activeSlot(game);
  const adaSlot = profilesOf(game).profiles.find((slot) => slot.pet.petId === "pet-ada");
  assertTrue(!!mossSlot && !!adaSlot, "both profiles exist before backup");

  // Export the active pet, then import a changed copy of that file.
  openGrownup(game);
  game.click("saveExportBtn");
  const download = lastDownload(game);
  const exported = JSON.parse(game.blobText(download.href));
  assertEqual(exported.pet.name, "Moss", "the save file holds the active pet");
  assertEqual(exported.pet.petId, mossSlot.pet.petId, "the save file holds the active petId");
  assertEqual(profilesOf(game).profiles.length, 2, "export keeps every profile");

  exported.pet.name = "Moss Two";
  exported.pet.petId = "pet-moss-two";
  await pickFile(game, JSON.stringify(exported));
  assertEqual(game.el("savePreview").hidden, false, "import preview opens");
  assertTrue(game.text("savePreviewIncoming").includes("Moss Two"), "preview shows the imported pet");
  game.click("savePreviewConfirm");
  assertEqual(game.text("gamePetName"), "Moss Two", "import replaces the active pet");
  let store = profilesOf(game);
  assertEqual(store.profiles.length, 2, "import keeps the other profile");
  assertEqual(activeSlot(game).pet.petId, "pet-moss-two", "the active profile holds the imported pet");
  const adaAfterImport = store.profiles.find((slot) => slot.id === adaSlot.id);
  assertEqual(adaAfterImport.pet.petId, "pet-ada", "Ada stays safe after import");
  assertEqual(adaAfterImport.pet.name, "Ada", "Ada keeps her name after import");
  near(adaAfterImport.pet.care, 80, 1e-6, "Ada keeps her Care after import");
  const copies = recoveryStore(game).snapshots;
  assertTrue(copies.length >= 1, "import keeps a recovery copy");
  assertEqual(copies[copies.length - 1].pet.name, "Moss", "the recovery copy keeps the old active pet");

  // Restore the newest recovery copy: the active profile returns to Moss, Ada stays safe.
  game.click("menuGrownup");
  const firstItem = game.el("recoveryList").children[0];
  const previewButton = firstItem.children.find((child) => child.tagName === "BUTTON");
  assertTrue(!!previewButton, "the newest recovery copy has a Preview button");
  previewButton.click();
  assertEqual(game.el("savePreview").hidden, false, "recovery preview opens");
  assertTrue(game.text("savePreviewIncoming").includes("Moss"), "recovery preview shows the saved pet");
  game.click("savePreviewConfirm");
  assertEqual(game.text("gamePetName"), "Moss", "restore brings back the active pet");
  store = profilesOf(game);
  assertEqual(store.profiles.length, 2, "restore keeps the other profile");
  assertEqual(activeSlot(game).pet.name, "Moss", "active profile is restored");
  assertEqual(store.profiles.find((slot) => slot.id === adaSlot.id).pet.petId, "pet-ada",
    "Ada stays safe after restore");
  near(store.profiles.find((slot) => slot.id === adaSlot.id).pet.care, 80, 1e-6,
    "Ada keeps her Care after restore");

  // Pending-write recovery on the next open restores only the active slot and keeps Ada.
  const newest = recoveryStore(game).snapshots;
  const target = newest[newest.length - 1];
  storage.setItem(PENDING_KEY, JSON.stringify({ v: 1, backupId: target.id, startedAt: game.clock.ms }));
  storage.setItem(SAVE_KEY, JSON.stringify(baseSave({ name: "Half Written", petId: "pet-half" })));
  const recovered = makeGame({ storage: storage, now: game.clock.ms + 1000 });
  assertEqual(storage.getItem(PENDING_KEY), null, "pending marker is cleared after recovery");
  assertEqual(recovered.text("gamePetName"), target.pet.name, "the active slot recovers the linked copy");
  const recoveredStore = profilesOf(recovered);
  assertEqual(recoveredStore.profiles.length, 2, "pending recovery keeps the other profile");
  const adaAfterRecovery = recoveredStore.profiles.find((slot) => slot.id === adaSlot.id);
  assertTrue(!!adaAfterRecovery, "Ada still has a profile after pending recovery");
  assertEqual(adaAfterRecovery.pet.petId, "pet-ada", "Ada's petId survives pending recovery");
  near(adaAfterRecovery.pet.care, 80, 1e-6, "Ada's Care survives pending recovery");
}

scenario("facts, rule, cache and kind wiring describe pet profiles", factsRuleCacheAndKindWiring);
scenario("migratesExistingSingleSaveWithoutDataLoss", migratesExistingSingleSaveWithoutDataLoss);
scenario("newEggAddsProfileAndPreviewKeepsBothPets", newEggAddsProfileAndPreviewKeepsBothPets);
scenario("inactiveTimeIsFrozenAndIndependentProgress", inactiveTimeIsFrozenAndIndependentProgress);
scenario("profilesKeepMemoriesSeparateAndAlbumShared", profilesKeepMemoriesSeparateAndAlbumShared);
scenario("backupAndRecoveryKeepOtherProfilesSafe", backupAndRecoveryKeepOtherProfilesSafe);

// ---- runner --------------------------------------------------------------

(async () => {
  let failed = 0;
  for (const item of scenarios) {
    try {
      await item.fn();
      console.log("PASS " + item.name);
    } catch (error) {
      failed += 1;
      console.error("FAIL " + item.name);
      console.error("  " + (error && error.message ? error.message : error));
    }
  }
  if (failed) {
    console.error(`\n${failed} of ${scenarios.length} pet profile scenarios failed.`);
    process.exit(1);
  }
  console.log(`\nAll ${scenarios.length} pet profile scenarios passed.`);
})();
