#!/usr/bin/env node
// Save file, preview and recovery copy regression tests for Issue #44.
//
// Run from the repository root:
//   node files/tamaphony/test_save_files.js

"use strict";
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { createGame, makeStorage, RULES, SAVE_KEY } = require("./game_harness.js");
const SF = require("./save_files.js");

const FACTS = RULES.facts;
const SAVE_FILES = FACTS.saveFiles;
const MEM_KEY = FACTS.memories.storageKey;
const RECOVERY_KEY = SAVE_FILES.recoveryKey;
const PENDING_KEY = SAVE_FILES.pendingKey;
const COLLECTION_KEY = SAVE_FILES.collectionKey;
const DAY = 1700000000000;
const MAX_FILE = SAVE_FILES.maxFileBytes;
const MAIN_ACTIVITY = path.join(__dirname, "..", "android", "app", "src", "main",
  "java", "com", "treytomes", "tamaphony", "MainActivity.java");

function assertTrue(value, label) {
  if (!value) throw new Error(label);
}

function assertEqual(actual, expected, label) {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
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

function memory(name, lineage) {
  return {
    name: name,
    lineage: lineage || "dawn",
    traits: ["Sunny Start"],
    lifespanSeconds: 40,
    given: false,
  };
}

function makeGame(options) {
  options = options || {};
  const storage = options.storage || makeStorage();
  if (options.save) storage.setItem(SAVE_KEY, JSON.stringify(options.save));
  if (options.memories) storage.setItem(MEM_KEY, JSON.stringify({ v: FACTS.memories.version, list: options.memories }));
  if (options.collection) storage.setItem(COLLECTION_KEY, JSON.stringify(options.collection));
  return createGame({
    storage: storage,
    clock: { ms: options.now === undefined ? DAY : options.now },
    seed: options.seed === undefined ? 44 : options.seed,
    androidFiles: options.androidFiles,
  });
}

function envelopeFor(pet, memories, collection) {
  const built = SF.buildExport({
    pet: pet,
    memories: { v: 1, list: memories || [] },
    collection: collection || { v: 1, forms: [] },
  }, DAY);
  return built;
}

function openGrownup(game) {
  game.click("menuGrownup");
  assertEqual(game.el("grownupView").hidden, false, "Grown-up area opens");
  assertEqual(game.el("playView").hidden, true, "Play hides while the Grown-up area is open");
}

function pickFile(game, text, options) {
  options = options || {};
  const file = {
    name: options.name || "save.json",
    size: options.size === undefined ? text.length : options.size,
    text() { return options.reject ? Promise.reject(new Error("read failed")) : Promise.resolve(text); },
  };
  const input = game.el("importFile");
  input.files = options.cancel ? [] : [file];
  input.dispatch("change");
  return wait();
}

function wait() {
  return new Promise((resolve) => setImmediate(resolve)).then(() => new Promise((resolve) => setImmediate(resolve)));
}

function lastDownload(game) {
  assertTrue(game.downloads.length > 0, "a browser download was started");
  return game.downloads[game.downloads.length - 1];
}

function recoveryStore(game) {
  const raw = game.storage.getItem(RECOVERY_KEY);
  return raw ? JSON.parse(raw) : { v: 1, snapshots: [] };
}

function recoveryButton(game, index) {
  const list = game.el("recoveryList");
  const item = list.children[index];
  assertTrue(!!item, "recovery item " + index + " exists");
  return item.children.find((child) => child.tagName === "BUTTON");
}

const scenarios = [];
function scenario(name, fn) {
  scenarios.push({ name: name, fn: fn });
}

// ---- scenarios -----------------------------------------------------------

async function exportRoundTripAndPreview() {
  const gameA = makeGame({
    save: baseSave({ name: "Pip", petId: "pet-pip", stage: "child", path: ["good"], timer: FACTS.stages.child.playSeconds, careTime: 10, careSum: 700 }),
    memories: [memory("Old Friend", "dawn")],
    collection: { v: 1, forms: ["baby-ember", "child-dawn-good", "not-a-form", "baby-ember"] },
  });
  openGrownup(gameA);
  gameA.click("saveExportBtn");
  const download = lastDownload(gameA);
  assertTrue(/^tamaphony-save-\d{8}-\d{4}\.json$/.test(download.download), "export file name is dated JSON");
  const text = gameA.blobText(download.href);
  const envelope = JSON.parse(text);
  assertEqual(envelope.format, "tamaphony-save", "export format");
  assertEqual(envelope.formatVersion, 1, "export formatVersion");
  assertEqual(envelope.exportedAt, DAY, "export time uses the clock");
  assertEqual(envelope.pet.name, "Pip", "export keeps the saved name");
  assertEqual(envelope.pet.petId, "pet-pip", "export keeps petId");
  assertEqual(envelope.memories.list.length, 1, "export keeps memories");
  assertEqual(envelope.memories.list[0].name, "Old Friend", "memory name");
  assertEqual(envelope.collection.forms.join(","), "baby-ember,child-dawn-good", "export keeps unlocked forms once");
  assertTrue(gameA.text("saveExportMsg").includes(download.download), "export shows the file name");

  const gameB = makeGame({
    save: baseSave({ name: "Bop", petId: "pet-bop", stage: "baby" }),
    memories: [memory("Bop Memory", "moss"), memory("Second", "star")],
    collection: { v: 1, forms: ["baby-sprout"] },
  });
  const before = gameB.storage.getItem(SAVE_KEY);
  openGrownup(gameB);
  await pickFile(gameB, text, { name: "pip-save.json" });

  const preview = gameB.el("savePreview");
  assertEqual(preview.hidden, false, "preview opens after a valid file");
  assertEqual(gameB.el("savePreviewTitle").textContent, "Load this save file?", "file preview title");
  assertTrue(gameB.text("savePreviewCurrent").includes("Bop · Baby · Dawn line"), "preview shows the pet to replace");
  assertTrue(gameB.text("savePreviewIncoming").includes("Pip · Child · Dawn line"), "preview shows the pet in the file");
  assertTrue(gameB.text("savePreviewCurrentMemories").includes("2 memories"), "preview shows current memory count");
  assertTrue(gameB.text("savePreviewIncomingMemories").includes("1 memory"), "preview shows file memory count");
  assertTrue(gameB.text("savePreviewIncomingMemories").includes("2 unlocked forms"), "preview shows collection count");
  assertTrue(gameB.text("savePreviewNote").includes("recovery copy"), "preview promises a recovery copy");
  assertEqual(gameB.el("savePreviewConfirm").textContent, "Replace pet", "confirm label");
  assertEqual(gameB.storage.getItem(SAVE_KEY), before, "preview does not replace anything");
  assertEqual(recoveryStore(gameB).snapshots.length, 0, "preview keeps no backup yet");

  gameB.click("savePreviewCancel");
  assertEqual(preview.hidden, true, "Cancel closes the preview");
  assertEqual(gameB.storage.getItem(SAVE_KEY), before, "Cancel keeps the current pet");
  assertEqual(recoveryStore(gameB).snapshots.length, 0, "Cancel keeps no backup");

  await pickFile(gameB, text, { name: "pip-save.json" });
  gameB.click("savePreviewConfirm");
  assertEqual(preview.hidden, true, "confirm closes the preview");
  const loaded = JSON.parse(gameB.storage.getItem(SAVE_KEY));
  assertEqual(loaded.name, "Pip", "confirm loads the file pet name");
  assertEqual(loaded.petId, "pet-pip", "confirm loads petId");
  assertEqual(loaded.stage, "child", "confirm loads the stage");
  assertEqual(loaded.savedAt, DAY, "confirm resumes from now");
  assertEqual(JSON.parse(gameB.storage.getItem(MEM_KEY)).list[0].name, "Old Friend", "confirm replaces memories");
  assertEqual(JSON.parse(gameB.storage.getItem(COLLECTION_KEY)).forms.join(","), "baby-ember,child-dawn-good", "confirm replaces collection");
  assertEqual(gameB.storage.getItem(PENDING_KEY), null, "confirm clears the pending marker");
  assertEqual(gameB.text("gamePetName"), "Pip", "live pet name changes after confirm");
  assertTrue(gameB.text("gameStatus").includes("Pip"), "live status uses the loaded pet");
  assertEqual(gameB.text("saveImportMsg"), "Loaded Pip.", "grown-up area reports the load");
  const copies = recoveryStore(gameB).snapshots;
  assertEqual(copies.length, 1, "confirm keeps one recovery copy");
  assertEqual(copies[0].reason, "before-import", "recovery reason");
  assertEqual(copies[0].pet.name, "Bop", "recovery copy keeps the old pet");
  assertEqual(copies[0].memories.list.length, 2, "recovery copy keeps the old memories");
  assertEqual(copies[0].collection.forms[0], "baby-sprout", "recovery copy keeps the old collection");
}

async function badFilesChangeNothing() {
  const game = makeGame({
    save: baseSave({ name: "Safe", petId: "pet-safe" }),
    memories: [memory("Keep Me", "dawn")],
  });
  const before = game.storage.getItem(SAVE_KEY);
  const memoriesBefore = game.storage.getItem(MEM_KEY);
  openGrownup(game);

  const cases = [
    { text: "{not json", label: "bad JSON", expect: "not valid JSON" },
    { text: JSON.stringify({ format: "other", formatVersion: 1, pet: baseSave() }), label: "wrong format", expect: "not a Tamaphony save file" },
    { text: JSON.stringify({ format: "tamaphony-save", formatVersion: 99, pet: baseSave() }), label: "newer version", expect: "newer version" },
    { text: JSON.stringify({ format: "tamaphony-save", pet: baseSave() }), label: "missing version", expect: "no format version" },
    { text: JSON.stringify({ format: "tamaphony-save", formatVersion: 1 }), label: "missing pet", expect: "no pet" },
    { text: JSON.stringify({ format: "tamaphony-save", formatVersion: 1, pet: baseSave({ v: 9 }) }), label: "pet save version", expect: "unsupported save version" },
    { text: JSON.stringify({ format: "tamaphony-save", formatVersion: 1, pet: baseSave({ stage: "child", path: [] }) }), label: "bad pet route", expect: "pet in this file is not valid" },
    { text: JSON.stringify({ format: "tamaphony-save", formatVersion: 1, pet: baseSave(), memories: [] }), label: "bad memories", expect: "memories in this file are not valid" },
    { text: JSON.stringify({ format: "tamaphony-save", formatVersion: 1, pet: baseSave(), collection: { v: 1, forms: "nope" } }), label: "bad collection", expect: "collection in this file is not valid" },
    { text: "x".repeat(MAX_FILE + 1), label: "too large text", expect: "too large" },
  ];
  for (const item of cases) {
    await pickFile(game, item.text);
    assertEqual(game.el("savePreview").hidden, true, item.label + ": no preview");
    assertTrue(game.text("saveImportMsg").includes(item.expect), item.label + ": clear message (" + game.text("saveImportMsg") + ")");
    assertEqual(game.storage.getItem(SAVE_KEY), before, item.label + ": save unchanged");
    assertEqual(game.storage.getItem(MEM_KEY), memoriesBefore, item.label + ": memories unchanged");
    assertEqual(game.storage.getItem(PENDING_KEY), null, item.label + ": no pending marker");
    assertEqual(recoveryStore(game).snapshots.length, 0, item.label + ": no recovery copy");
  }

  await pickFile(game, JSON.stringify(envelopeFor(baseSave({ name: "Next" }))), { size: MAX_FILE + 1 });
  assertTrue(game.text("saveImportMsg").includes("too large"), "oversized file is rejected by size");
  assertEqual(game.el("savePreview").hidden, true, "oversized file opens no preview");

  await pickFile(game, JSON.stringify(envelopeFor(baseSave({ name: "Next" }))), { reject: true });
  assertTrue(game.text("saveImportMsg").includes("Could not read"), "read error is clear");
  assertEqual(game.storage.getItem(SAVE_KEY), before, "read error keeps the current pet");

  await pickFile(game, "", { cancel: true });
  assertEqual(game.el("savePreview").hidden, true, "cancelled file picker opens nothing");
  assertEqual(game.storage.getItem(SAVE_KEY), before, "cancelled file picker changes nothing");
}

async function olderPetSavesMigrate() {
  const oldPet = baseSave({ stage: "baby", timer: 20, age: 15 });
  delete oldPet.petId;
  delete oldPet.name;
  const envelope = {
    format: "tamaphony-save",
    formatVersion: 1,
    exportedAt: 0,
    pet: oldPet,
  };
  const game = makeGame({ save: baseSave({ name: "Current", petId: "pet-current" }) });
  openGrownup(game);
  await pickFile(game, JSON.stringify(envelope));
  assertEqual(game.el("savePreview").hidden, false, "migrated file opens preview");
  assertTrue(game.text("savePreviewIncoming").includes("Ember · Baby · Dawn line"), "preview shows the migrated name");
  assertTrue(game.text("savePreviewNote").includes("No memories"), "preview notes the missing memories");
  game.click("savePreviewConfirm");
  const save = JSON.parse(game.storage.getItem(SAVE_KEY));
  assertTrue(typeof save.petId === "string" && save.petId.length > 0, "old pet gets a petId");
  assertEqual(save.name, "Ember", "old pet keeps its visible short form name");
  assertEqual(JSON.parse(game.storage.getItem(MEM_KEY)).list.length, 0, "missing memories migrate to empty");
  assertEqual(game.el("nameEditor").hidden, true, "import opens no name prompt");
  assertEqual(game.text("gamePetName"), "Ember", "migrated pet is live");
}

async function recoveryCopiesRotate() {
  const game = makeGame({ save: baseSave({ name: "A", petId: "pet-a" }) });
  openGrownup(game);
  assertEqual(game.el("recoveryList").children.length, 0, "no recovery copies at first");
  assertEqual(game.el("recoveryEmpty").hidden, false, "empty recovery note shows");

  const nextEnvelope = (name, id) => JSON.stringify(envelopeFor(baseSave({ name: name, petId: id }), [memory(name + " memory", "dawn")]));
  for (const item of [["B", "pet-b"], ["C", "pet-c"], ["D", "pet-d"], ["E", "pet-e"]]) {
    await pickFile(game, nextEnvelope(item[0], item[1]));
    game.click("savePreviewConfirm");
  }
  const store = recoveryStore(game);
  assertEqual(store.snapshots.length, SAVE_FILES.maxSnapshots, "recovery store is bounded to 3");
  assertEqual(store.snapshots.map((snap) => snap.pet.name).join(","), "B,C,D", "oldest recovery copy is dropped");
  assertEqual(store.snapshots.map((snap) => snap.reason).join(","), "before-import,before-import,before-import", "import backups rotate");
  assertEqual(game.el("recoveryList").children.length, 3, "recovery list shows 3 copies");
  assertTrue(game.el("recoveryList").children[0].children[0].children[0].textContent.startsWith("D ·"), "newest recovery copy is first");

  const hatchGame = makeGame({ save: baseSave({ name: "Hatchy", stage: "egg", timer: 0.05, path: [], age: 0 }), now: DAY });
  hatchGame.advance(0.2);
  const hatchStore = recoveryStore(hatchGame);
  assertEqual(hatchStore.snapshots.length, 1, "hatch keeps a recovery copy");
  assertEqual(hatchStore.snapshots[0].reason, "hatch", "hatch recovery reason");
  assertTrue(hatchStore.snapshots[0].summary.includes("Hatchy"), "hatch copy has the pet summary");
  assertTrue(hatchStore.snapshots[0].pet.stage === "baby", "hatch copy stores the hatched pet");
}

async function restorePreviewAndBackup() {
  const game = makeGame({
    save: baseSave({ name: "A", petId: "pet-a" }),
    memories: [memory("A memory", "dawn")],
    collection: { v: 1, forms: ["baby-ember"] },
  });
  openGrownup(game);
  await pickFile(game, JSON.stringify(envelopeFor(baseSave({ name: "B", petId: "pet-b" }), [memory("B memory", "moss")], { v: 1, forms: ["baby-sprout"] })));
  game.click("savePreviewConfirm");
  assertEqual(JSON.parse(game.storage.getItem(SAVE_KEY)).name, "B", "B loaded before restore");

  const previewBtn = recoveryButton(game, 0);
  previewBtn.click();
  assertEqual(game.el("savePreviewTitle").textContent, "Restore this recovery copy?", "restore preview title");
  assertEqual(game.el("savePreviewConfirm").textContent, "Restore copy", "restore confirm label");
  assertTrue(game.text("savePreviewCurrent").includes("B · Baby · Dawn line"), "restore preview shows current pet B");
  assertTrue(game.text("savePreviewIncoming").includes("A · Baby · Dawn line"), "restore preview shows copy pet A");
  assertTrue(game.text("savePreviewIncomingLabel").includes("copy"), "restore preview label says copy");
  game.click("savePreviewCancel");
  assertEqual(JSON.parse(game.storage.getItem(SAVE_KEY)).name, "B", "Cancel keeps B");

  recoveryButton(game, 0).click();
  game.click("savePreviewConfirm");
  const restored = JSON.parse(game.storage.getItem(SAVE_KEY));
  assertEqual(restored.name, "A", "restore brings back A");
  assertEqual(JSON.parse(game.storage.getItem(MEM_KEY)).list[0].name, "A memory", "restore brings back the old memories");
  assertEqual(JSON.parse(game.storage.getItem(COLLECTION_KEY)).forms[0], "baby-ember", "restore brings back the old collection");
  assertEqual(game.storage.getItem(PENDING_KEY), null, "restore clears the pending marker");
  assertEqual(game.text("saveRestoreMsg"), "Restored A.", "restore reports success");
  const store = recoveryStore(game);
  assertEqual(store.snapshots[store.snapshots.length - 1].reason, "before-restore", "restore first keeps a backup");
  assertEqual(store.snapshots[store.snapshots.length - 1].pet.name, "B", "before-restore copy is pet B");
  assertTrue(store.snapshots.length <= SAVE_FILES.maxSnapshots, "restore keeps the recovery store bounded");
}

async function interruptedWritesRecover() {
  // A write error mid-replace rolls back to the old data.
  const base = makeStorage();
  let failed = false;
  const flaky = {
    getItem: (key) => base.getItem(key),
    setItem(key, value) {
      // Fail only in the middle of a replace, after the pending marker is written.
      if (key === MEM_KEY && base.getItem(PENDING_KEY) !== null && !failed) {
        failed = true;
        throw new Error("storage full");
      }
      base.setItem(key, value);
    },
    removeItem: (key) => base.removeItem(key),
    dump: () => base.dump(),
  };
  const game = makeGame({
    storage: flaky,
    save: baseSave({ name: "Stable", petId: "pet-stable" }),
    memories: [memory("Stable memory", "dawn")],
    collection: { v: 1, forms: ["baby-ember"] },
  });
  openGrownup(game);
  await pickFile(game, JSON.stringify(envelopeFor(baseSave({ name: "Newcomer", petId: "pet-new" }), [memory("New memory", "star")], { v: 1, forms: ["baby-twinkle"] })));
  game.click("savePreviewConfirm");
  assertEqual(game.el("savePreview").hidden, false, "failed write keeps the preview open");
  assertTrue(game.text("savePreviewError").includes("not changed"), "failed write explains that nothing changed");
  assertTrue(game.el("savePreviewError").hidden === false, "failed write shows the error line");
  assertEqual(JSON.parse(base.getItem(SAVE_KEY)).name, "Stable", "failed write rolls back the pet");
  assertEqual(JSON.parse(base.getItem(MEM_KEY)).list[0].name, "Stable memory", "failed write rolls back memories");
  assertEqual(JSON.parse(base.getItem(COLLECTION_KEY)).forms[0], "baby-ember", "failed write rolls back collection");
  assertEqual(base.getItem(PENDING_KEY), null, "failed write clears the pending marker");
  assertEqual(game.text("gamePetName"), "Stable", "failed write keeps the live pet");
  game.click("savePreviewCancel");

  // A pending marker left behind is repaired from its recovery copy on the next open.
  const storage = makeStorage();
  const petA = baseSave({ name: "Before Crash", petId: "pet-crash-a" });
  const memoriesA = { v: 1, list: [memory("Crash memory", "dawn")] };
  const collectionA = { v: 1, forms: ["baby-ember"] };
  const snapshot = SF.buildRecoverySnapshot({
    id: "copy-a",
    reason: "before-import",
    savedAt: DAY,
    summary: "Before Crash · Baby · Dawn line",
    pet: petA,
    memories: memoriesA,
    collection: collectionA,
  });
  storage.setItem(RECOVERY_KEY, JSON.stringify({ v: 1, snapshots: [snapshot] }));
  storage.setItem(SAVE_KEY, JSON.stringify(baseSave({ name: "Half Written", petId: "pet-half" })));
  storage.setItem(MEM_KEY, JSON.stringify({ v: 1, list: [] }));
  storage.setItem(COLLECTION_KEY, JSON.stringify({ v: 1, forms: [] }));
  storage.setItem(PENDING_KEY, JSON.stringify({ v: 1, backupId: "copy-a", startedAt: DAY }));
  const reopened = makeGame({ storage: storage, now: DAY });
  assertEqual(JSON.parse(storage.getItem(SAVE_KEY)).name, "Before Crash", "pending marker restores the recovery copy");
  assertEqual(JSON.parse(storage.getItem(MEM_KEY)).list[0].name, "Crash memory", "pending marker restores memories");
  assertEqual(JSON.parse(storage.getItem(COLLECTION_KEY)).forms[0], "baby-ember", "pending marker restores collection");
  assertEqual(storage.getItem(PENDING_KEY), null, "pending marker is cleared after recovery");
  assertEqual(reopened.text("gamePetName"), "Before Crash", "recovered pet is live");
}

async function unavailableStorage() {
  const failing = {
    getItem() { throw new Error("blocked"); },
    setItem() { throw new Error("blocked"); },
    removeItem() { throw new Error("blocked"); },
    clear() { throw new Error("blocked"); },
  };
  const game = createGame({ storage: failing, clock: { ms: DAY }, seed: 44 });
  game.advance(10.2);
  assertTrue(game.text("gameLive") !== "HATCHING", "the game still hatches with storage unavailable");
  assertTrue(game.text("gamePetName") === "Dawn", "the pet still plays with storage unavailable");

  openGrownup(game);
  assertTrue(game.text("recoveryEmpty").includes("need browser storage"), "grown-up area explains missing storage");
  game.click("saveExportBtn");
  const download = lastDownload(game);
  const exported = JSON.parse(game.blobText(download.href));
  assertEqual(exported.pet.name, "Dawn", "export still works from the live pet");
  assertEqual(exported.memories.list.length, 0, "export has no memories when storage is blocked");

  await pickFile(game, JSON.stringify(envelopeFor(baseSave({ name: "Saved Elsewhere" }))));
  assertEqual(game.el("savePreview").hidden, false, "preview still shows the file");
  assertTrue(game.text("savePreviewCurrent").includes("Dawn"), "preview uses the live pet when storage is blocked");
  game.click("savePreviewConfirm");
  assertTrue(game.text("savePreviewError").includes("storage is unavailable"), "blocked storage refuses the import");
  assertTrue(game.text("savePreviewError").includes("Nothing was changed"), "blocked storage keeps everything unchanged");
  assertEqual(game.text("gamePetName"), "Dawn", "blocked storage keeps the live pet");
  game.click("savePreviewCancel");
  game.click("gameFeed");
  assertTrue(game.text("gameStatus").length > 0, "game controls still work after the refused import");
}

function androidBridgeAndBrowserHandoff() {
  const calls = [];
  const bridge = {
    saveFile(name, text) {
      calls.push({ name: name, text: text });
      return true;
    },
  };
  const game = makeGame({
    save: baseSave({ name: "Bridge", petId: "pet-bridge" }),
    androidFiles: bridge,
  });
  openGrownup(game);
  game.click("saveExportBtn");
  assertEqual(calls.length, 1, "Android bridge receives the save file");
  assertTrue(/^tamaphony-save-.*\.json$/.test(calls[0].name), "bridge gets the dated file name");
  const envelope = JSON.parse(calls[0].text);
  assertEqual(envelope.format, "tamaphony-save", "bridge gets the same versioned JSON");
  assertEqual(envelope.pet.name, "Bridge", "bridge file has the pet");
  assertEqual(game.downloads.length, 0, "bridge path skips the browser download");
  assertTrue(game.text("saveExportMsg").includes("Choose where to save"), "bridge asks for a folder");
  game.sandbox.tamaphonyFileResult(true, calls[0].name);
  assertEqual(game.text("saveExportMsg"), "Saved " + calls[0].name + ".", "bridge reports a saved file");
  game.sandbox.tamaphonyFileResult(false, calls[0].name);
  assertTrue(game.text("saveExportMsg").includes("cancelled"), "bridge reports a cancelled save");

  const main = fs.readFileSync(MAIN_ACTIVITY, "utf8");
  for (const token of [
    'addJavascriptInterface(new SaveFileBridge(), "TamaphonyFiles")',
    'onShowFileChooser', 'ACTION_OPEN_DOCUMENT', 'ACTION_CREATE_DOCUMENT',
    'onActivityResult', 'pendingFileCallback.onReceiveValue', 'window.tamaphonyFileResult',
    'StandardCharsets.UTF_8', 'EXTRA_LOCAL_ONLY', 'setAllowContentAccess(true)',
  ]) {
    assertTrue(main.includes(token), "MainActivity must implement Android file handoff: " + token);
  }
  assertTrue(!main.includes("uses-permission"), "Android shell adds no permission");
}

function saveFilesModuleValidation() {
  const good = envelopeFor(baseSave({ name: "Unit" }), [memory("Unit memory")], { v: 1, forms: ["baby-ember", "baby-ember"] });
  const text = SF.serializeExport(good);
  const parsed = SF.parseExportText(text, { maxBytes: MAX_FILE });
  assertEqual(parsed.ok, true, "valid export text parses");
  assertEqual(parsed.envelope.pet.name, "Unit", "round trip keeps the pet");
  assertEqual(parsed.envelope.collection.forms.length, 1, "collection forms are deduplicated");
  assertEqual(parsed.envelope.memories.list.length, 1, "round trip keeps memories");
  assertEqual(SF.parseExportText("", {}).ok, false, "empty file is rejected");
  assertEqual(SF.parseExportText("x".repeat(MAX_FILE + 1), { maxBytes: MAX_FILE }).ok, false, "oversized file is rejected");
  assertEqual(SF.parseExportText(JSON.stringify(good), { maxBytes: 20 }).ok, false, "small size limit is enforced");

  const snapA = SF.buildRecoverySnapshot({ id: "a", reason: "hatch", savedAt: 1, summary: "A", pet: baseSave({ name: "A" }), memories: { v: 1, list: [] }, collection: { v: 1, forms: [] } });
  const snapB = SF.buildRecoverySnapshot({ id: "b", reason: "evolve", savedAt: 2, summary: "B", pet: baseSave({ name: "B" }), memories: { v: 1, list: [] }, collection: { v: 1, forms: [] } });
  const snapC = SF.buildRecoverySnapshot({ id: "c", reason: "angel", savedAt: 3, summary: "C", pet: baseSave({ name: "C" }), memories: { v: 1, list: [] }, collection: { v: 1, forms: [] } });
  assertEqual(SF.buildRecoverySnapshot({ id: "x", reason: "not-a-reason", savedAt: 1, pet: baseSave() }).reason, "before-import", "unknown reason falls back safely");
  let store = SF.rotateRecovery(SF.freshRecoveryStore(), snapA, 3);
  store = SF.rotateRecovery(store, snapB, 3);
  store = SF.rotateRecovery(store, snapC, 3);
  store = SF.rotateRecovery(store, SF.buildRecoverySnapshot({ id: "d", reason: "before-import", savedAt: 4, summary: "D", pet: baseSave({ name: "D" }), memories: { v: 1, list: [] }, collection: { v: 1, forms: [] } }), 3);
  assertEqual(store.snapshots.map((snap) => snap.id).join(","), "b,c,d", "rotation keeps the newest 3");
  const damaged = { v: 1, snapshots: [snapA, { id: "bad" }, snapB, snapC, { id: "old", reason: "hatch", pet: baseSave(), memories: { v: 1, list: [] }, collection: { v: 1, forms: [] } }] };
  const clean = SF.parseRecoveryStore(JSON.stringify(damaged), 3);
  assertEqual(clean.snapshots.map((snap) => snap.id).join(","), "b,c,old", "damaged entries are skipped and the store stays bounded");
  assertEqual(SF.parseRecoveryStore("{bad", 3).snapshots.length, 0, "bad recovery JSON loads empty");
  assertTrue(/^tamaphony-save-\d{8}-\d{4}\.json$/.test(SF.exportFilename(DAY, "tamaphony-save-")), "file stamp format");
}

scenario("versioned export round trip and preview before replacing", exportRoundTripAndPreview);
scenario("bad, oversized and cancelled files change nothing", badFilesChangeNothing);
scenario("older pet saves migrate inside an imported file", olderPetSavesMigrate);
scenario("recovery copies rotate, stay bounded and show in the grown-up area", recoveryCopiesRotate);
scenario("restore preview and confirm keep a backup of the current pet", restorePreviewAndBackup);
scenario("interrupted writes roll back and recover on open", interruptedWritesRecover);
scenario("unavailable storage keeps the game playable and refuses replacement", unavailableStorage);
scenario("Android bridge and browser handoff", androidBridgeAndBrowserHandoff);
scenario("save file helpers validate and bound recovery data", saveFilesModuleValidation);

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
    console.error(`\n${failed} of ${scenarios.length} save file scenarios failed.`);
    process.exit(1);
  }
  console.log(`\nAll ${scenarios.length} save file scenarios passed.`);
})();
