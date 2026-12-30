#!/usr/bin/env node
// Discovery album regression tests for Issue #45 (R59-DISCOVERY-ALBUM).
//
// Run from the repository root:
//   node files/tamaphony/test_discovery_album.js

"use strict";
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { createGame, makeStorage, RULES, MANIFEST, SAVE_KEY } = require("./game_harness.js");
const SF = require("./save_files.js");

const FACTS = RULES.facts;
const ALBUM_FACTS = FACTS.discoveryAlbum;
const SAVE_FILES = FACTS.saveFiles;
const COLLECTION_KEY = SAVE_FILES.collectionKey;
const RECOVERY_KEY = SAVE_FILES.recoveryKey;
const DAY = 1700000000000;
const HTML = fs.readFileSync(path.join(__dirname, "lcd-demo.html"), "utf8");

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

function collectionOf(game) {
  const raw = game.storage.getItem(COLLECTION_KEY);
  if (!raw) return { v: 1, forms: [], visits: {} };
  try {
    const parsed = JSON.parse(raw);
    return {
      v: parsed.v,
      forms: Array.isArray(parsed.forms) ? parsed.forms : [],
      visits: parsed.visits && typeof parsed.visits === "object" ? parsed.visits : {},
    };
  } catch (e) {
    return { v: 1, forms: [], visits: {} };
  }
}

function recoveryStore(game) {
  const raw = game.storage.getItem(RECOVERY_KEY);
  return raw ? JSON.parse(raw) : { v: 1, snapshots: [] };
}

function allText(node) {
  if (!node) return "";
  let out = node.textContent ? String(node.textContent) : "";
  (node.children || []).forEach((child) => { out += " " + allText(child); });
  return out.trim();
}

function openAlbum(game) {
  game.click("petAlbumBtn");
  assertEqual(game.el("albumView").hidden, false, "album opens from the Pet screen button");
  assertEqual(game.el("playView").hidden, true, "Play hides while the album is open");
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
  return new Promise((resolve) => setImmediate(resolve))
    .then(() => new Promise((resolve) => setImmediate(resolve)));
}

const scenarios = [];
function scenario(name, fn) {
  scenarios.push({ name, fn });
}

// ---- scenarios -----------------------------------------------------------

function formsCountAndFamilies() {
  // 121 forms and 40 per lineage: 3 eggs, 3 babies, 9 children, 27 teens,
  // 78 adult forms and the shared secret Monarch.
  const game = createGame({ storage: makeStorage(), clock: { ms: DAY }, seed: 4501 });
  openAlbum(game);
  const families = game.el("albumFamilies").children;
  assertEqual(families.length, 4, "three lineage families plus the secret family");
  const counts = families.map((box) => box.children[0].children[1].textContent);
  assertEqual(counts.join("|"), "1 of 40 found|0 of 40 found|0 of 40 found|0 of 1 found",
    "family progress shows 40 per lineage and 1 secret form");
  const tiles = [];
  families.forEach((box) => box.children[2].children.forEach((tile) => tiles.push(tile)));
  assertEqual(tiles.length, ALBUM_FACTS.totalForms, "album lists 121 reachable forms");
  assertEqual(tiles.length, 121, "121 forms and 40 per lineage");
  const ids = tiles.map((tile) => tile.dataset.form);
  assertEqual(new Set(ids).size, ids.length, "album form ids are unique");
  const manifestIds = new Map(MANIFEST.sprites.map((sprite) => [sprite.id, sprite]));
  ids.forEach((id) => {
    assertTrue(manifestIds.has(id), "album form is in manifest.json: " + id);
    assertTrue(!manifestIds.get(id).stage.includes("state"), "state sprites are not album forms: " + id);
    assertTrue(!/-good-good-good$/.test(id), "perfect all-good adults are shown as the shared Monarch: " + id);
  });
  assertTrue(ids.includes(ALBUM_FACTS.secretForm), "secret Monarch is in the album once");
  assertEqual(ids.filter((id) => id === ALBUM_FACTS.secretForm).length, 1, "Monarch is a shared form");
  const lineageCounts = families.slice(0, 3).map((box) => box.children[2].children.length);
  assertEqual(lineageCounts.join(","), "40,40,40", "each lineage family has 40 forms");
  assertEqual(families[3].children[2].children.length, 1, "secret family has one shared form");
}

function newEggCountsAndReloadDoesNotCount() {
  // new egg counts once; growth counts the new form; reload does not count.
  const storage = makeStorage();
  const game = createGame({ storage, clock: { ms: DAY }, seed: 4502 });
  let col = collectionOf(game);
  assertEqual(col.forms.join(","), "egg-dawn", "new egg counts once");
  assertEqual(col.visits["egg-dawn"].count, 1, "new egg visit count starts at 1");
  assertEqual(col.visits["egg-dawn"].firstAt, DAY, "new egg records the discovery date");
  game.advance(10.2);
  assertEqual(game.spriteId(), "baby-ember", "egg hatches to Ember");
  col = collectionOf(game);
  assertEqual(col.forms.join(","), "egg-dawn,baby-ember", "hatch adds the baby form once");
  assertEqual(col.visits["baby-ember"].count, 1, "baby visit count is 1");
  const firstBabyAt = col.visits["baby-ember"].firstAt;
  assertTrue(firstBabyAt >= DAY, "baby discovery date uses the clock");
  game.flush();

  const reload = createGame({ storage, clock: { ms: game.clock.ms }, seed: 4503 });
  assertEqual(reload.spriteId(), "baby-ember", "pet reloads in the same form");
  col = collectionOf(reload);
  assertEqual(col.forms.join(","), "egg-dawn,baby-ember", "reload does not count a new form");
  assertEqual(col.visits["egg-dawn"].count, 1, "reload keeps the egg count");
  assertEqual(col.visits["baby-ember"].count, 1, "reload keeps the baby count");
  assertEqual(col.visits["baby-ember"].firstAt, firstBabyAt, "reload keeps the discovery date");
  reload.advance(0.2);
  col = collectionOf(reload);
  assertEqual(col.visits["baby-ember"].count, 1, "staying in a form does not add visits");
}

function growthCountsEachFormOnce() {
  // Age/hatch and stage growth each count one visit; the loaded form is not counted.
  const hatch = createGame({
    storage: (() => { const s = makeStorage(); s.setItem(SAVE_KEY, JSON.stringify(baseSave({ stage: "egg", timer: 0.05, age: 0 }))); return s; })(),
    clock: { ms: DAY }, seed: 4504,
  });
  assertEqual(collectionOf(hatch).forms.length, 0, "loading an egg does not count it again");
  hatch.advance(0.2);
  assertEqual(hatch.spriteId(), "baby-ember", "loaded egg hatches");
  let col = collectionOf(hatch);
  assertEqual(col.forms.join(","), "baby-ember", "hatch records the baby form");
  assertEqual(col.visits["baby-ember"].count, 1, "hatch counts once");

  const child = createGame({
    storage: (() => {
      const s = makeStorage();
      s.setItem(SAVE_KEY, JSON.stringify(baseSave({
        stage: "baby", timer: 0.05, care: 100, joy: 90, careSum: 1000, careTime: 10, age: 25,
        name: "Dawn", petId: "pet-baby",
      })));
      return s;
    })(),
    clock: { ms: DAY }, seed: 4505,
  });
  child.advance(0.2);
  assertEqual(child.spriteId(), "child-dawn-good", "baby grows to Sunny");
  col = collectionOf(child);
  assertEqual(col.forms.join(","), "child-dawn-good", "growth records the new child form only");
  assertEqual(col.visits["child-dawn-good"].count, 1, "child counts once");

  const teen = createGame({
    storage: (() => {
      const s = makeStorage();
      s.setItem(SAVE_KEY, JSON.stringify(baseSave({
        egg: "egg-moss", stage: "child", path: ["good"], timer: 0.05, care: 100, joy: 90,
        careSum: 1000, careTime: 10, age: 55, name: "Moss", petId: "pet-child",
      })));
      return s;
    })(),
    clock: { ms: DAY }, seed: 4506,
  });
  teen.advance(0.2);
  assertEqual(teen.spriteId(), "teen-moss-good-good", "child grows to Breezy");
  col = collectionOf(teen);
  assertEqual(col.forms.join(","), "teen-moss-good-good", "growth records the new teen form only");
  assertEqual(col.visits["teen-moss-good-good"].count, 1, "teen counts once");

  const adult = createGame({
    storage: (() => {
      const s = makeStorage();
      s.setItem(SAVE_KEY, JSON.stringify(baseSave({
        egg: "egg-star", stage: "teen", path: ["good", "mixed"], timer: 0.05, care: 60, joy: 60,
        careSum: 600, careTime: 10, age: 130, name: "Star", petId: "pet-teen",
      })));
      return s;
    })(),
    clock: { ms: DAY }, seed: 4507,
  });
  adult.advance(0.2);
  assertEqual(adult.spriteId(), "adult-star-good-mixed-mixed", "teen grows to a normal adult form");
  col = collectionOf(adult);
  assertEqual(col.forms.join(","), "adult-star-good-mixed-mixed", "adult form is counted");
  assertEqual(col.visits["adult-star-good-mixed-mixed"].count, 1, "adult counts once");
}

function repeatDiscoveriesShareOneForm() {
  // repeat discoveries share one form: another pet adds a visit count, not a duplicate.
  const game = createGame({ storage: makeStorage(), clock: { ms: DAY }, seed: 4508 });
  game.advance(10.2);
  game.dom.eggs[0].click();
  assertEqual(game.el("newEggConfirm").hidden, false, "a new egg asks first while a pet is alive");
  game.click("newEggOk");
  let col = collectionOf(game);
  assertEqual(col.forms.join(","), "egg-dawn,baby-ember", "repeat discoveries share one form");
  assertEqual(col.visits["egg-dawn"].count, 2, "a second Dawn egg adds one egg visit");
  assertEqual(col.visits["egg-dawn"].firstAt, DAY, "the first discovery date is kept");
  assertEqual(col.visits["baby-ember"].count, 1, "the baby count is unchanged");
  game.advance(10.2);
  col = collectionOf(game);
  assertEqual(col.forms.join(","), "egg-dawn,baby-ember", "a second hatch keeps one baby form");
  assertEqual(col.visits["baby-ember"].count, 2, "the second hatch adds one baby visit");
  game.dom.eggs[1].click();
  game.click("newEggOk");
  col = collectionOf(game);
  assertEqual(col.forms.join(","), "egg-dawn,baby-ember,egg-moss", "a different egg adds its own form");
  assertEqual(col.visits["egg-moss"].count, 1, "Moss egg visit count is 1");
  assertEqual(new Set(col.forms).size, col.forms.length, "collection has no duplicate forms");
  assertTrue(col.forms.length <= SAVE_FILES.maxFileBytes, "collection stays bounded");
}

function sharedMonarchCountsOnceAcrossLineages() {
  // shared Monarch counts once across lineages; it stays a surprise before discovery.
  const storage = makeStorage();
  storage.setItem(SAVE_KEY, JSON.stringify(baseSave({
    egg: "egg-dawn", stage: "teen", path: ["good", "good"], timer: 0.05,
    care: 100, joy: 90, careSum: 2000, careTime: 20, age: 150, name: "Dawny", petId: "pet-dawn-teen",
  })));
  const dawnGame = createGame({ storage, clock: { ms: DAY }, seed: 4509 });
  assertEqual(collectionOf(dawnGame).forms.length, 0, "loading a teen form does not count");
  dawnGame.advance(0.2);
  assertEqual(dawnGame.spriteId(), "adult-monarch", "perfect Dawn teen grows to the shared Monarch");
  let col = collectionOf(dawnGame);
  assertEqual(col.forms.join(","), "adult-monarch", "Monarch is recorded once");
  assertEqual(col.visits["adult-monarch"].count, 1, "Monarch visit count is 1");
  const firstAt = col.visits["adult-monarch"].firstAt;
  dawnGame.flush();

  storage.setItem(SAVE_KEY, JSON.stringify(baseSave({
    egg: "egg-moss", stage: "teen", path: ["good", "good"], timer: 0.05,
    care: 100, joy: 90, careSum: 2000, careTime: 20, age: 150, name: "Mossy", petId: "pet-moss-teen",
  })));
  const mossGame = createGame({ storage, clock: { ms: dawnGame.clock.ms }, seed: 4510 });
  mossGame.advance(0.2);
  assertEqual(mossGame.spriteId(), "adult-monarch", "perfect Moss teen grows to the shared Monarch");
  col = collectionOf(mossGame);
  assertEqual(col.forms.join(","), "adult-monarch", "shared Monarch counts once across lineages");
  assertEqual(col.visits["adult-monarch"].count, 2, "the second lineage adds one shared visit");
  assertEqual(col.visits["adult-monarch"].firstAt, firstAt, "the shared first discovery date is kept");

  openAlbum(mossGame);
  assertEqual(mossGame.text("albumSummary"), "1 of 121 forms found", "shared form counts once in the summary");
  const foundText = allText(mossGame.el("albumFound"));
  assertTrue(foundText.includes("Monarch"), "discovered Monarch shows its name");
  assertTrue(foundText.includes("Raised 2 times"), "discovered Monarch shows its shared count");
  assertTrue(foundText.includes("Perfect care friend"), "discovered Monarch shows its secret family text");
  const families = mossGame.el("albumFamilies").children;
  assertEqual(families[0].children[0].children[1].textContent, "0 of 40 found", "Dawn family progress");
  assertEqual(families[1].children[0].children[1].textContent, "0 of 40 found", "Moss family progress");
  assertEqual(families[3].children[0].children[1].textContent, "1 of 1 found", "Secret family progress");
  const secretTile = families[3].children[2].children[0];
  assertEqual(secretTile.dataset.form, "adult-monarch", "secret tile is the Monarch");
  assertTrue(secretTile.className.includes("found"), "secret tile is marked found");
  assertTrue(allText(secretTile).includes("Monarch"), "secret tile shows its name after discovery");
  assertTrue(!secretTile.children[0].className.includes("album-silhouette"), "secret tile shows its picture after discovery");

  mossGame.dom.eggs[1].click();
  mossGame.click("newEggOk");
  col = collectionOf(mossGame);
  assertTrue(col.forms.includes("egg-moss"), "a new Moss egg adds the Moss egg form");
}

async function backupsKeepDiscoveryDatesAndCounts() {
  // backups keep discovery dates and counts across export, import and recovery copies.
  const game = createGame({ storage: makeStorage(), clock: { ms: DAY }, seed: 4511 });
  game.advance(10.2);
  const col = collectionOf(game);
  assertEqual(col.visits["baby-ember"].count, 1, "hatch count before backup");
  const hatchAt = col.visits["baby-ember"].firstAt;
  game.click("menuGrownup");
  game.click("saveExportBtn");
  const download = game.downloads[game.downloads.length - 1];
  const envelope = JSON.parse(game.blobText(download.href));
  assertEqual(envelope.collection.forms.join(","), "egg-dawn,baby-ember", "export keeps discovered forms");
  assertEqual(envelope.collection.visits["egg-dawn"].count, 1, "export keeps the egg count");
  assertEqual(envelope.collection.visits["baby-ember"].count, 1, "export keeps the baby count");
  assertEqual(envelope.collection.visits["baby-ember"].firstAt, hatchAt, "export keeps the discovery date");

  const store = recoveryStore(game);
  assertTrue(store.snapshots.length >= 1, "hatch keeps a recovery copy");
  const hatchCopy = store.snapshots[store.snapshots.length - 1];
  assertEqual(hatchCopy.reason, "hatch", "recovery copy is the hatch milestone");
  assertEqual(hatchCopy.collection.forms.join(","), "egg-dawn,baby-ember", "recovery copy keeps discovered forms");
  assertEqual(hatchCopy.collection.visits["baby-ember"].count, 1, "recovery copy keeps the visit count");
  assertEqual(hatchCopy.collection.visits["baby-ember"].firstAt, hatchAt, "recovery copy keeps the discovery date");

  const other = createGame({ storage: makeStorage(), clock: { ms: DAY + 5000 }, seed: 4512 });
  const otherDawnBefore = collectionOf(other).visits["egg-dawn"].count;
  other.click("menuGrownup");
  await pickFile(other, game.blobText(download.href));
  assertEqual(other.el("savePreview").hidden, false, "preview opens for the backup file");
  assertTrue(other.text("savePreviewIncomingMemories").includes("2 unlocked forms"), "preview shows album count");
  other.click("savePreviewConfirm");
  let loaded = collectionOf(other);
  assertEqual(loaded.forms.join(","), "egg-dawn,baby-ember", "import keeps the album forms");
  assertEqual(loaded.visits["baby-ember"].count, 1, "import keeps the discovery count");
  assertEqual(loaded.visits["baby-ember"].firstAt, hatchAt, "import keeps the discovery date");
  assertTrue(otherDawnBefore >= 1, "the replaced pet had its own album first");

  const reload = createGame({ storage: other.storage, clock: { ms: other.clock.ms }, seed: 4513 });
  loaded = collectionOf(reload);
  assertEqual(loaded.visits["baby-ember"].count, 1, "reload after import does not count the loaded form");
  assertEqual(loaded.visits["baby-ember"].firstAt, hatchAt, "reload after import keeps the discovery date");

  assertEqual(SF.cleanCollection({ v: 1, forms: ["baby-ember", "baby-ember", "child-dawn-good"] }).forms.join(","),
    "baby-ember,child-dawn-good", "cleanCollection deduplicates and keeps old forms");
  const cleaned = SF.cleanCollection({
    v: 1, forms: ["baby-ember"],
    visits: { "baby-ember": { count: 7, firstAt: DAY } },
  });
  assertEqual(cleaned.visits["baby-ember"].count, 7, "cleanCollection keeps the visit count");
  assertEqual(cleaned.visits["baby-ember"].firstAt, DAY, "cleanCollection keeps the discovery date");
  const clamped = SF.cleanCollection({
    v: 1, forms: ["baby-ember"],
    visits: { "baby-ember": { count: SF.MAX_VISIT_COUNT + 50, firstAt: -5 } },
  });
  assertEqual(clamped.visits["baby-ember"].count, SF.MAX_VISIT_COUNT, "visit count is capped");
  assertEqual(clamped.visits["baby-ember"].firstAt, 0, "negative dates become 0 (found earlier)");
  const built = SF.buildExport({
    pet: baseSave(),
    memories: { v: 1, list: [] },
    collection: { v: 1, forms: ["baby-ember"], visits: { "baby-ember": { count: 3, firstAt: DAY } } },
  }, DAY);
  const parsed = SF.parseExportText(SF.serializeExport(built));
  assertTrue(parsed.ok, "export with album dates parses");
  assertEqual(parsed.envelope.collection.visits["baby-ember"].count, 3, "parsed export keeps the count");
  assertEqual(parsed.envelope.collection.visits["baby-ember"].firstAt, DAY, "parsed export keeps the date");
  const badVisits = SF.parseExportText(JSON.stringify({
    format: "tamaphony-save", formatVersion: 1, pet: baseSave(), collection: { v: 1, forms: [], visits: [] },
  }));
  assertTrue(!badVisits.ok && badVisits.error.includes("collection in this file is not valid"),
    "bad collection visits are rejected");
}

function oldCollectionListsMigrate() {
  // old collection lists migrate and old pets stay compatible; reload does not count.
  const oldCollection = {
    v: 1,
    forms: ["baby-ember", "child-dawn-good", "not-a-form", "state-angel", "adult-dawn-good-good-good", "baby-ember"],
  };
  const oldPet = baseSave({
    stage: "child", path: ["good"], timer: FACTS.stages.child.playSeconds,
    care: 70, joy: 70, careSum: 700, careTime: 10, age: 50,
  });
  const storage = makeStorage();
  storage.setItem(SAVE_KEY, JSON.stringify(oldPet));
  storage.setItem(COLLECTION_KEY, JSON.stringify(oldCollection));
  const game = createGame({ storage, clock: { ms: DAY }, seed: 4514 });
  let col = collectionOf(game);
  assertEqual(col.forms.join(","), "baby-ember,child-dawn-good", "old collection lists migrate and drop unknown forms");
  assertEqual(col.visits["baby-ember"].count, 1, "old forms start at count 1");
  assertEqual(col.visits["baby-ember"].firstAt, 0, "old forms have no discovery date");
  assertEqual(col.visits["child-dawn-good"].count, 1, "second old form count is 1");
  assertEqual(game.spriteId(), "child-dawn-good", "older pet save still loads");
  const before = JSON.stringify(col);
  const reload = createGame({ storage, clock: { ms: DAY }, seed: 4515 });
  assertEqual(JSON.stringify(collectionOf(reload)), before, "reload does not count an existing pet form");

  openAlbum(reload);
  const foundText = allText(reload.el("albumFound"));
  assertTrue(foundText.includes("Found earlier"), "old forms show as found earlier");
  assertTrue(foundText.includes("Raised once"), "old forms show count 1");
  assertTrue(foundText.includes("Sunny"), "old child form shows its name");
  const tilesText = allText(reload.el("albumFamilies"));
  assertTrue(!foundText.includes("Monarch") && !tilesText.includes("Monarch"),
    "secret stays hidden before it is discovered");

  const badStorage = makeStorage();
  badStorage.setItem(SAVE_KEY, JSON.stringify(oldPet));
  badStorage.setItem(COLLECTION_KEY, "{bad");
  const badGame = createGame({ storage: badStorage, clock: { ms: DAY }, seed: 4516 });
  openAlbum(badGame);
  assertEqual(badGame.text("albumSummary"), "0 of 121 forms found", "bad collection storage loads as empty");
  badGame.advance(0.1);
  assertTrue(!!badGame.spriteId(), "play still works with a bad collection store");
}

function picturesFirstOptionalNoFailureWords() {
  // pictures come first, the album is optional and keeps no failure wording.
  const html = HTML;
  assertTrue(html.indexOf('id="albumFound"') < html.indexOf('id="albumFamilies"'),
    "pictures come first in the album markup");
  const game = createGame({ storage: makeStorage(), clock: { ms: DAY }, seed: 4517 });
  const tabs = game.document.querySelectorAll(".tab-btn");
  assertEqual(tabs.length, 3, "the album is optional and adds no bottom tab");
  assertEqual(game.el("petAlbumBtn").hidden, false, "the Pet screen has an optional Open album button");
  openAlbum(game);
  assertEqual(game.text("albumSummary"), "1 of 121 forms found", "summary shows the first form");
  const found = game.el("albumFound");
  assertEqual(found.children.length, 1, "one discovered picture card");
  const card = found.children[0];
  assertEqual(card.dataset.form, "egg-dawn", "found card is the Dawn egg");
  assertEqual(card.children[0].src, "sprites/egg-dawn.svg", "found card shows the picture");
  assertEqual(card.children[0].alt, "Dawn Egg", "found card picture has the form name");
  const cardText = allText(card);
  assertTrue(cardText.includes("Dawn Egg"), "found card shows the form name");
  assertTrue(cardText.includes("Egg · Dawn line"), "found card shows stage and lineage");
  assertTrue(cardText.includes("Found " + SF.formatDate(DAY).slice(0, 10)), "found card shows the discovery date");
  assertTrue(cardText.includes("Raised once"), "found card shows the visit count");
  assertTrue(cardText.includes("Traits: none yet"), "found card shows the trait line");

  const families = game.el("albumFamilies").children;
  const tiles = [];
  families.forEach((box) => box.children[2].children.forEach((tile) => tiles.push(tile)));
  assertEqual(tiles.length, 121, "family grids list all 121 forms");
  const byForm = new Map(tiles.map((tile) => [tile.dataset.form, tile]));
  const eggTile = byForm.get("egg-dawn");
  assertTrue(eggTile.className.includes("found"), "found tile is marked found");
  assertTrue(!eggTile.children[0].className.includes("album-silhouette"), "found tile shows its picture");
  assertEqual(eggTile.children[1].textContent, "Dawn Egg", "found tile shows its name");
  const hiddenChild = byForm.get("child-dawn-good");
  assertTrue(hiddenChild.className.includes("silhouette-tile"), "undiscovered form shows a silhouette");
  assertTrue(hiddenChild.children[0].className.includes("album-silhouette"), "undiscovered picture is silhouetted");
  assertEqual(hiddenChild.children[1].textContent, "?", "undiscovered form name is hidden");
  assertTrue(!allText(hiddenChild).includes("Sunny"), "undiscovered name is not shown");
  const secretTile = byForm.get("adult-monarch");
  assertEqual(secretTile.children[1].textContent, "Secret friend", "secret form uses the secret label");
  assertEqual(secretTile.children[0].src, "sprites/egg-dawn.svg", "secret form uses a generic silhouette");
  assertTrue(secretTile.children[0].className.includes("album-silhouette"), "secret picture is silhouetted");
  assertTrue(!allText(secretTile).includes("Monarch"), "secret name stays hidden before discovery");

  const albumText = [
    game.text("albumSummary"), game.text("albumLead"), allText(found), allText(game.el("albumFamilies")),
  ].join(" ").toLowerCase();
  ["fail", "failure", "failed", "missed", "bad", "wrong", "lost", "poor"].forEach((word) => {
    assertTrue(!albumText.includes(word), "no failure wording in the album: " + word);
  });
  assertTrue(!albumText.includes("monarch"), "secret name is not in the album text before discovery");

  const timerBefore = game.snapshot().timer;
  game.advance(0.5);
  assertTrue(game.snapshot().timer < timerBefore, "the pet keeps playing while the album is open");
  game.click("albumBack");
  assertEqual(game.el("albumView").hidden, true, "Back closes the album");
  assertEqual(game.el("playView").hidden, false, "Back returns to Play");
  game.click("menuAlbum");
  assertEqual(game.el("albumView").hidden, false, "top menu opens the album");
  game.click("albumBack");
  game.click("tabPet");
  assertEqual(game.text("petAlbumCount"), "1 of 121 forms found", "Pet screen shows the album count");
}

function spriteDemoNeverCounts() {
  // Sprite demo never counts: the demo script has its own isolated pet and no album code.
  const marker = "(() => {\n  const $ = (id) => document.getElementById(id);";
  const playStart = HTML.indexOf(marker);
  assertTrue(playStart > 0, "the Play script is in lcd-demo.html");
  const demoPart = HTML.slice(0, playStart);
  ["recordDiscovery", "saveCollection", "tamaphony-collection-v1", "collectionKey", "localStorage"].forEach((token) => {
    assertTrue(!demoPart.includes(token), "the Sprite demo and page shell must not touch the album: " + token);
  });
  assertTrue(HTML.includes("if (!demoView.hidden || !g)"), "only the Sprite demo pauses the Play clock");
  const game = createGame({ storage: makeStorage(), clock: { ms: DAY }, seed: 4518 });
  const before = collectionOf(game);
  game.click("menuDemo");
  assertEqual(game.el("demoView").hidden, false, "Sprite demo opens");
  game.advance(0.5);
  const after = collectionOf(game);
  assertEqual(JSON.stringify(after), JSON.stringify(before), "opening Sprite demo and waiting adds no discovery");
  game.click("demoBack");
  assertEqual(game.el("playView").hidden, false, "Back returns to Play from Sprite demo");
}

scenario("121 forms and 40 per lineage", formsCountAndFamilies);
scenario("new egg counts once and reload does not count", newEggCountsAndReloadDoesNotCount);
scenario("growth counts each new form once", growthCountsEachFormOnce);
scenario("repeat discoveries share one form", repeatDiscoveriesShareOneForm);
scenario("shared Monarch counts once across lineages", sharedMonarchCountsOnceAcrossLineages);
scenario("backups keep discovery dates and counts", backupsKeepDiscoveryDatesAndCounts);
scenario("old collection lists migrate and old pets stay compatible", oldCollectionListsMigrate);
scenario("pictures come first, album is optional and has no failure wording", picturesFirstOptionalNoFailureWords);
scenario("Sprite demo never counts", spriteDemoNeverCounts);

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
    console.error(`\n${failed} of ${scenarios.length} discovery album scenarios failed.`);
    process.exit(1);
  }
  console.log(`\nAll ${scenarios.length} discovery album scenarios passed.`);
})();
