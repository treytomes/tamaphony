// Test-only snapshot interface for Tamaphony (Issue #34).
//
// This module is not part of the web build, the service worker or the Android
// app. Tests use it to validate an explicit persisted snapshot and start the
// real Play page exactly at that state without the normal save loader,
// offline catch-up or an initial storage write.
//
// Snapshot fields fall into three groups:
//   persisted - written by saveGame() and accepted in a snapshot fixture
//   derived   - rebuilt from egg, stage and path; never accepted in a fixture
//   transient - page clock, UI and session state; never saved or injected
//
// validateSnapshot() throws SnapshotError with every problem it finds.
// prepareSnapshot() returns a fresh { pet, care, joy } session for the harness.

"use strict";

const Sim = require("./simulation.js");

const PERSISTED_FIELDS = Object.freeze([
  "v",
  "egg",
  "petId",
  "name",
  "stage",
  "timer",
  "path",
  "careSum",
  "careTime",
  "zeroTime",
  "dirty",
  "feedCount",
  "messAwakeTime",
  "callReason",
  "callTime",
  "callCooldown",
  "fullness",
  "stuffyTimer",
  "playCooldown",
  "asleep",
  "sleepTimer",
  "sleepiness",
  "stagePlayed",
  "shyBonus",
  "giftTimer",
  "checkpoints",
  "age",
  "memorial",
  "daycare",
  "daycareSince",
  "hobby",
  "history",
  "preferences",
  "care",
  "joy",
  "savedAt",
]);

// savedAt is saved for normal resume/offline catch-up. Explicit snapshots may
// include it for compatibility, but the injection path ignores it. R60: daycare
// and daycareSince are optional in older snapshots; fixtures may add them.
// R61: hobby is optional too; older fixtures load with no paintings.
// R65: history is optional too; older fixtures load with an empty bounded history.
// R66: preferences are optional too; older fixtures start from the lineage favorite.
const OPTIONAL_SNAPSHOT_FIELDS = Object.freeze(["savedAt", "daycare", "daycareSince", "hobby", "history", "preferences"]);
const REQUIRED_SNAPSHOT_FIELDS = Object.freeze(
  PERSISTED_FIELDS.filter((field) => !OPTIONAL_SNAPSHOT_FIELDS.includes(field))
);

const DERIVED_FIELDS = Object.freeze(["lineage", "sprite", "grades", "perfect"]);

const TRANSIENT_FIELDS = Object.freeze([
  "gLast",
  "lastSave",
  "shown",
  "lessonShown",
  "sickWarned",
  "offline",
  "faceTimer",
  "happyTimer",
  "dreamTimer",
  "rhythm",
  "hopTimer",
  "bowlTimer",
  "move",
  "pendingNewEgg",
  "currentView",
  "demoReturn",
]);

class SnapshotError extends Error {
  constructor(errors) {
    const list = Array.isArray(errors) ? errors : [String(errors)];
    super("Invalid snapshot:\n- " + list.join("\n- "));
    this.name = "SnapshotError";
    this.errors = list.slice();
  }
}

function isPlainObject(value) {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function traitNames(facts) {
  const names = [];
  Object.values(facts.traits).forEach((byGrade) => {
    Object.values(byGrade).forEach((trait) => names.push(trait.name));
  });
  return names;
}

function traitEffectAmount(facts, type) {
  let total = 0;
  Object.values(facts.traits).forEach((byGrade) => {
    Object.values(byGrade).forEach((trait) => {
      if (trait.effect && trait.effect.type === type) total += trait.effect.amount || 0;
    });
  });
  return total;
}

function traitEffect(facts, type) {
  for (const byGrade of Object.values(facts.traits)) {
    for (const trait of Object.values(byGrade)) {
      if (trait.effect && trait.effect.type === type) return trait.effect;
    }
  }
  return null;
}

function parseSnapshot(snapshot, facts) {
  if (!facts || !facts.stages) throw new TypeError("snapshot validation needs rule facts");
  if (!isPlainObject(snapshot)) {
    throw new SnapshotError(["snapshot: must be a plain object (the saved pet fields)"]);
  }

  const errors = [];
  const fail = (field, message) => errors.push(field + ": " + message);
  const gradeScale = facts.grades.scale;
  const routeLength = facts.progression.routeLengthByStage;
  const stageNames = Object.keys(facts.stages);
  const lineageEntry = Object.entries(facts.lineages).find(([, cfg]) => cfg.egg === snapshot.egg);
  const checkNames = facts.checkpoints.events;
  const knownTraits = traitNames(facts);
  const identity = facts.petIdentity;
  const maxCallTime = facts.attentionCall.giveUpSeconds + traitEffectAmount(facts, "callGiveUpDelta");
  const maxSleepTimer = facts.sleep.sleepSeconds + traitEffectAmount(facts, "sleepSecondsDelta");
  const gift = traitEffect(facts, "gift");
  const cushion = traitEffect(facts, "careCushion");

  for (const field of REQUIRED_SNAPSHOT_FIELDS) {
    if (!Object.prototype.hasOwnProperty.call(snapshot, field)) {
      fail(field, "missing required field");
    }
  }
  for (const key of Object.keys(snapshot)) {
    if (PERSISTED_FIELDS.includes(key)) continue;
    if (DERIVED_FIELDS.includes(key)) {
      fail(key, "derived field is rebuilt from egg, stage and path and must not be supplied");
    } else if (TRANSIENT_FIELDS.includes(key)) {
      fail(key, "transient page/session field must not be supplied");
    } else {
      fail(key, "unknown snapshot field");
    }
  }

  if (!errors.length || Object.prototype.hasOwnProperty.call(snapshot, "v")) {
    if (snapshot.v !== facts.save.version) {
      fail("v", "expected save version " + facts.save.version + ", got " + JSON.stringify(snapshot.v));
    }
  }
  if (!lineageEntry) {
    fail("egg", "unknown egg " + JSON.stringify(snapshot.egg));
  }
  if (!stageNames.includes(snapshot.stage)) {
    fail("stage", "unknown stage " + JSON.stringify(snapshot.stage));
  }
  if (snapshot.savedAt !== undefined &&
      (typeof snapshot.savedAt !== "number" || !Number.isFinite(snapshot.savedAt) || snapshot.savedAt < 0)) {
    fail("savedAt", "must be a non-negative finite number when supplied");
  }

  let cleanedPetId = "";
  if (typeof snapshot.petId !== "string" || !snapshot.petId.trim()) {
    fail("petId", "must be a non-empty string");
  } else if (Array.from(snapshot.petId.trim()).length > identity.maxIdLength) {
    fail("petId", "must be at most " + identity.maxIdLength + " characters");
  } else {
    cleanedPetId = snapshot.petId.trim();
  }
  let cleanedName = "";
  if (typeof snapshot.name !== "string" || !snapshot.name.trim()) {
    fail("name", "must be a non-empty string");
  } else if (Array.from(snapshot.name.trim()).length > identity.maxNameLength) {
    fail("name", "must be at most " + identity.maxNameLength + " characters");
  } else {
    cleanedName = snapshot.name.trim();
  }

  const path = snapshot.path;
  let pathValid = Array.isArray(path);
  if (!pathValid) {
    fail("path", "must be an array of grades");
  } else {
    if (path.some((grade) => !gradeScale.includes(grade))) {
      fail("path", "contains an unknown grade; expected one of " + gradeScale.join(", "));
      pathValid = false;
    }
    if (stageNames.includes(snapshot.stage)) {
      const need = routeLength[snapshot.stage];
      if (need !== undefined && path.length !== need) {
        fail("path", "stage " + snapshot.stage + " needs " + need + " grade(s), got " + path.length);
        pathValid = false;
      } else if (need === undefined && path.length > 3) {
        fail("path", "stage " + snapshot.stage + " can have at most 3 grades, got " + path.length);
        pathValid = false;
      }
    }
  }

  function checkNumber(field, min, max, options) {
    if (!Object.prototype.hasOwnProperty.call(snapshot, field)) return false;
    const value = snapshot[field];
    const opts = options || {};
    if (typeof value !== "number" || !Number.isFinite(value)) {
      fail(field, "must be a finite number");
      return false;
    }
    if (opts.integer && !Number.isInteger(value)) {
      fail(field, "must be an integer");
      return false;
    }
    if (value < min || value > max) {
      fail(field, "must be between " + min + " and " + max + ", got " + value);
      return false;
    }
    return true;
  }
  function checkBoolean(field) {
    if (!Object.prototype.hasOwnProperty.call(snapshot, field)) return false;
    if (typeof snapshot[field] !== "boolean") {
      fail(field, "must be true or false");
      return false;
    }
    return true;
  }

  const careOk = checkNumber("care", facts.gauges.care.min, facts.gauges.care.max);
  const joyOk = checkNumber("joy", facts.gauges.joy.min, facts.gauges.joy.max);
  const careTimeOk = checkNumber("careTime", 0, 86400);
  const careSumOk = checkNumber("careSum", 0, facts.gauges.care.max * 86400);
  if (careTimeOk && careSumOk &&
      snapshot.careSum > facts.gauges.care.max * snapshot.careTime + 1e-6) {
    fail("careSum", "must not exceed care max * careTime (" +
      (facts.gauges.care.max * snapshot.careTime) + ")");
  }
  const zeroTimeOk = checkNumber("zeroTime", 0, facts.timers.sickToAngelSeconds);
  checkNumber("age", 0, 86400);
  checkNumber("feedCount", 0, facts.mess.feedsPerMess - 1, { integer: true });
  checkNumber("messAwakeTime", 0, facts.mess.callAfterAwakeSeconds);
  checkNumber("callTime", 0, maxCallTime);
  checkNumber("callCooldown", 0, facts.attentionCall.cooldownSeconds);
  checkNumber("fullness", 0, facts.stomach.capacity);
  checkNumber("stuffyTimer", 0, facts.stuffy.seconds);
  checkNumber("playCooldown", 0, facts.playLimit.cooldownSeconds);
  checkNumber("sleepTimer", 0, maxSleepTimer);
  checkNumber("sleepiness", 0, facts.sleep.sleepyAfterAwakeSeconds);
  checkNumber("giftTimer", 0, gift ? gift.intervalSeconds : 0);

  const stageCfg = stageNames.includes(snapshot.stage) ? facts.stages[snapshot.stage] : null;
  const playSeconds = stageCfg && typeof stageCfg.playSeconds === "number" ? stageCfg.playSeconds : 0;
  if (Object.prototype.hasOwnProperty.call(snapshot, "timer")) {
    if (typeof snapshot.timer !== "number" || !Number.isFinite(snapshot.timer)) {
      fail("timer", "must be a finite number");
    } else if (playSeconds > 0) {
      if (snapshot.timer < 0 || snapshot.timer > playSeconds) {
        fail("timer", "must be between 0 and " + playSeconds + " for stage " + snapshot.stage +
          ", got " + snapshot.timer);
      }
    } else if (snapshot.timer !== 0) {
      fail("timer", "must be 0 for stage " + snapshot.stage + ", got " + snapshot.timer);
    }
  }

  const dirtyOk = checkBoolean("dirty");
  const asleepOk = checkBoolean("asleep");
  if (dirtyOk && !snapshot.dirty &&
      Object.prototype.hasOwnProperty.call(snapshot, "messAwakeTime") && snapshot.messAwakeTime !== 0) {
    fail("messAwakeTime", "must be 0 while the pet is clean");
  }
  const stagePlayedOk = checkBoolean("stagePlayed");
  const shyBonusOk = checkBoolean("shyBonus");
  // R60: daycare fields are optional in older snapshots; keep them valid when supplied.
  checkBoolean("daycare");
  const daycareSinceOk = checkNumber("daycareSince", 0, 8640000000000000);
  if (snapshot.daycare === true && snapshot.stage === "angel") {
    fail("daycare", "must be false in stage angel");
  }
  if (snapshot.daycare !== true && daycareSinceOk && snapshot.daycareSince !== 0) {
    fail("daycareSince", "must be 0 when daycare is off");
  }

  // R61: hobby is optional in older snapshots; validate its saved fields when supplied.
  let yieldedHobby = { active: false, progress: 0, sessions: 0 };
  if (Object.prototype.hasOwnProperty.call(snapshot, "hobby")) {
    const hobbyFacts = facts.hobby || { sessionSeconds: 9 };
    const h = snapshot.hobby;
    if (!isPlainObject(h)) {
      fail("hobby", "must be an object with active, progress and sessions");
    } else {
      for (const key of Object.keys(h)) {
        if (!["active", "progress", "sessions"].includes(key)) fail("hobby." + key, "unknown hobby field");
      }
      if (typeof h.active !== "boolean") fail("hobby.active", "must be true or false");
      if (typeof h.progress !== "number" || !Number.isFinite(h.progress) ||
          h.progress < 0 || h.progress >= hobbyFacts.sessionSeconds) {
        fail("hobby.progress", "must be a finite number from 0 up to " + hobbyFacts.sessionSeconds + " (exclusive)");
      }
      if (!Number.isInteger(h.sessions) || h.sessions < 0 || h.sessions > 999999) {
        fail("hobby.sessions", "must be an integer from 0 to 999999");
      }
      yieldedHobby = {
        active: h.active === true,
        progress: typeof h.progress === "number" ? h.progress : 0,
        sessions: Number.isInteger(h.sessions) ? h.sessions : 0,
      };
      if (stageNames.includes(snapshot.stage)) {
        if (snapshot.stage !== "adult" && yieldedHobby.active) {
          fail("hobby.active", "must be false unless the stage is adult");
        }
        if (snapshot.stage !== "adult" && yieldedHobby.progress !== 0) {
          fail("hobby.progress", "must be 0 unless the stage is adult");
        }
        if (snapshot.stage !== "adult" && snapshot.stage !== "angel" && yieldedHobby.sessions !== 0) {
          fail("hobby.sessions", "must be 0 in stage " + snapshot.stage);
        }
      }
    }
  }

  // R65: history is optional in older snapshots; validate its bounded saved fields when supplied.
  let yieldedHistory = null;
  if (Object.prototype.hasOwnProperty.call(snapshot, "history")) {
    const historyFacts = facts.petHistory;
    const h = snapshot.history;
    if (!isPlainObject(h)) {
      fail("history", "must be an object with v and list");
    } else if (!historyFacts) {
      fail("history", "needs petHistory facts");
    } else {
      for (const key of Object.keys(h)) {
        if (!["v", "list"].includes(key)) fail("history." + key, "unknown history field");
      }
      if (h.v !== historyFacts.version) fail("history.v", "must be " + historyFacts.version);
      if (!Array.isArray(h.list)) {
        fail("history.list", "must be an array");
      } else {
        const knownKinds = historyFacts.kinds || {};
        const seenKinds = new Set();
        if (h.list.length > historyFacts.maxEntries) {
          fail("history.list", "must hold at most " + historyFacts.maxEntries + " entries");
        }
        h.list.forEach((entry, index) => {
          const label = "history.list[" + index + "]";
          if (!isPlainObject(entry)) {
            fail(label, "must be an object with k, n and t");
            return;
          }
          for (const key of Object.keys(entry)) {
            if (!["k", "n", "t"].includes(key)) fail(label + "." + key, "unknown history field");
          }
          if (typeof entry.k !== "string" || !Object.prototype.hasOwnProperty.call(knownKinds, entry.k)) {
            fail(label + ".k", "must be a known history kind");
            return;
          }
          if (seenKinds.has(entry.k)) fail(label + ".k", "duplicate history kind " + entry.k);
          seenKinds.add(entry.k);
          if (knownKinds[entry.k].once === true && entry.n !== 1) {
            fail(label + ".n", "must be 1 for a once kind");
          }
          if (!Number.isInteger(entry.n) || entry.n < 1 || entry.n > historyFacts.maxCount) {
            fail(label + ".n", "must be an integer from 1 to " + historyFacts.maxCount);
          }
          if (!Number.isInteger(entry.t) || entry.t < 0 || entry.t > historyFacts.maxAgeSeconds) {
            fail(label + ".t", "must be an integer from 0 to " + historyFacts.maxAgeSeconds);
          }
        });
        if (snapshot.stage === "angel" && h.list.length > 0) {
          fail("history.list", "must be empty in stage angel");
        }
        yieldedHistory = {
          v: h.v,
          list: h.list.map((entry) => ({ k: entry.k, n: entry.n, t: entry.t })),
        };
      }
    }
  }

  // R66: preferences are optional in older snapshots; validate their bounded saved fields when supplied.
  let yieldedPreferences = null;
  if (Object.prototype.hasOwnProperty.call(snapshot, "preferences")) {
    const prefFacts = facts.petPreferences;
    const p = snapshot.preferences;
    if (!isPlainObject(p)) {
      fail("preferences", "must be an object with v and love");
    } else if (!prefFacts) {
      fail("preferences", "needs petPreferences facts");
    } else {
      for (const key of Object.keys(p)) {
        if (!["v", "love"].includes(key)) fail("preferences." + key, "unknown preferences field");
      }
      if (p.v !== prefFacts.version) fail("preferences.v", "must be " + prefFacts.version);
      if (!isPlainObject(p.love)) {
        fail("preferences.love", "must be an object of activity love");
      } else {
        const knownActivities = Array.isArray(prefFacts.activities) ? prefFacts.activities : [];
        for (const key of Object.keys(p.love)) {
          if (!knownActivities.includes(key)) fail("preferences.love." + key, "unknown activity");
        }
        const love = {};
        for (const activity of knownActivities) {
          if (!Object.prototype.hasOwnProperty.call(p.love, activity)) {
            fail("preferences.love." + activity, "missing activity");
            continue;
          }
          const value = p.love[activity];
          if (!Number.isInteger(value) || value < prefFacts.minLove || value > prefFacts.maxLove) {
            fail("preferences.love." + activity,
              "must be an integer from " + prefFacts.minLove + " to " + prefFacts.maxLove);
            continue;
          }
          love[activity] = value;
        }
        yieldedPreferences = { v: p.v, love: love };
      }
    }
  }

  if (typeof snapshot.callReason !== "string" ||
      (snapshot.callReason !== "" && !facts.attentionCall.reasons.includes(snapshot.callReason))) {
    fail("callReason", "must be empty or one of " + facts.attentionCall.reasons.join(", "));
  }

  let yieldedCheckpoints = null;
  if (Object.prototype.hasOwnProperty.call(snapshot, "checkpoints")) {
    if (!isPlainObject(snapshot.checkpoints)) {
      fail("checkpoints", "must be an object of checkpoint flags");
    } else {
      yieldedCheckpoints = {};
      for (const name of checkNames) {
        if (!Object.prototype.hasOwnProperty.call(snapshot.checkpoints, name)) {
          fail("checkpoints." + name, "missing required checkpoint flag");
        } else if (typeof snapshot.checkpoints[name] !== "boolean") {
          fail("checkpoints." + name, "must be true or false");
        } else {
          yieldedCheckpoints[name] = snapshot.checkpoints[name];
        }
      }
      for (const key of Object.keys(snapshot.checkpoints)) {
        if (!checkNames.includes(key)) fail("checkpoints." + key, "unknown checkpoint flag");
      }
    }
  }

  let yieldedMemorial = null;
  if (Object.prototype.hasOwnProperty.call(snapshot, "memorial") && snapshot.memorial !== null) {
    if (!isPlainObject(snapshot.memorial)) {
      fail("memorial", "must be null or an object");
    } else {
      const mem = snapshot.memorial;
      if (typeof mem.name !== "string" || !mem.name.trim() || mem.name.trim().length > 40) {
        fail("memorial.name", "must be a non-empty string of at most 40 characters");
      }
      if (!Array.isArray(mem.traits) || mem.traits.length > 3 ||
          mem.traits.some((name) => !knownTraits.includes(name))) {
        fail("memorial.traits", "must be an array of at most 3 known trait names");
      }
      if (typeof mem.lifespanSeconds !== "number" || !Number.isFinite(mem.lifespanSeconds) ||
          mem.lifespanSeconds < 0 || mem.lifespanSeconds > 86400) {
        fail("memorial.lifespanSeconds", "must be a finite number between 0 and 86400");
      }
      for (const key of Object.keys(mem)) {
        if (!["name", "traits", "lifespanSeconds"].includes(key)) {
          fail("memorial." + key, "unknown memorial field");
        }
      }
      if (snapshot.stage !== "egg") fail("memorial", "must be null unless the stage is egg");
      yieldedMemorial = {
        name: typeof mem.name === "string" ? mem.name.trim() : "",
        traits: Array.isArray(mem.traits) ? mem.traits.slice() : [],
        lifespanSeconds: mem.lifespanSeconds,
      };
    }
  } else if (snapshot.stage === "egg") {
    yieldedMemorial = null;
  }

  if (stageNames.includes(snapshot.stage)) {
    const st = snapshot.stage;
    const feedAllowed = !!facts.stages[st].feedAllowed;
    if (st === "egg" || st === "angel") {
      if (dirtyOk && snapshot.dirty) fail("dirty", "must be false in stage " + st);
      if (Object.prototype.hasOwnProperty.call(snapshot, "feedCount") && snapshot.feedCount !== 0) {
        fail("feedCount", "must be 0 in stage " + st);
      }
      if (Object.prototype.hasOwnProperty.call(snapshot, "messAwakeTime") && snapshot.messAwakeTime !== 0) {
        fail("messAwakeTime", "must be 0 in stage " + st);
      }
      if (snapshot.callReason !== "") fail("callReason", "must be empty in stage " + st);
      if (Object.prototype.hasOwnProperty.call(snapshot, "callTime") && snapshot.callTime !== 0) {
        fail("callTime", "must be 0 in stage " + st);
      }
      if (Object.prototype.hasOwnProperty.call(snapshot, "callCooldown") && snapshot.callCooldown !== 0) {
        fail("callCooldown", "must be 0 in stage " + st);
      }
      if (Object.prototype.hasOwnProperty.call(snapshot, "fullness") && snapshot.fullness !== 0) {
        fail("fullness", "must be 0 in stage " + st);
      }
      if (Object.prototype.hasOwnProperty.call(snapshot, "stuffyTimer") && snapshot.stuffyTimer !== 0) {
        fail("stuffyTimer", "must be 0 in stage " + st);
      }
      if (Object.prototype.hasOwnProperty.call(snapshot, "playCooldown") && snapshot.playCooldown !== 0) {
        fail("playCooldown", "must be 0 in stage " + st);
      }
      if (asleepOk && snapshot.asleep) fail("asleep", "must be false in stage " + st);
      if (Object.prototype.hasOwnProperty.call(snapshot, "sleepTimer") && snapshot.sleepTimer !== 0) {
        fail("sleepTimer", "must be 0 in stage " + st);
      }
      if (Object.prototype.hasOwnProperty.call(snapshot, "sleepiness") && snapshot.sleepiness !== 0) {
        fail("sleepiness", "must be 0 in stage " + st);
      }
      if (stagePlayedOk && snapshot.stagePlayed) fail("stagePlayed", "must be false in stage " + st);
      if (shyBonusOk && snapshot.shyBonus) fail("shyBonus", "must be false in stage " + st);
      if (Object.prototype.hasOwnProperty.call(snapshot, "giftTimer") && snapshot.giftTimer !== 0) {
        fail("giftTimer", "must be 0 in stage " + st);
      }
    }
    if (st === "egg") {
      if (zeroTimeOk && snapshot.zeroTime !== 0) fail("zeroTime", "must be 0 for an egg");
      if (snapshot.checkpoints && checkNames.some((name) => snapshot.checkpoints[name] === true)) {
        fail("checkpoints", "all checkpoint flags must be false for an egg");
      }
    }
    if (st === "angel") {
      if (careOk && snapshot.care !== 0) fail("care", "must be 0 for an angel");
      if (zeroTimeOk && snapshot.zeroTime !== facts.timers.sickToAngelSeconds) {
        fail("zeroTime", "must be " + facts.timers.sickToAngelSeconds + " for an angel");
      }
      if (Object.prototype.hasOwnProperty.call(snapshot, "timer") && snapshot.timer !== 0) {
        fail("timer", "must be 0 for an angel");
      }
    }
    if (st !== "egg" && st !== "angel" && zeroTimeOk && careOk) {
      if (snapshot.care > 0 && snapshot.zeroTime !== 0) {
        fail("zeroTime", "must be 0 while Care is above 0");
      }
    }
    if (st !== "egg" && st !== "angel" && typeof snapshot.callReason === "string") {
      // R69: replay validation reads the same derived facts as the simulation and the display.
      const derived = Sim.deriveFacts({
        pet: {
          stage: st,
          daycare: snapshot.daycare === true,
          asleep: snapshot.asleep === true,
          dirty: snapshot.dirty === true,
          fullness: snapshot.fullness,
          playCooldown: snapshot.playCooldown,
          messAwakeTime: snapshot.messAwakeTime,
          stuffyTimer: snapshot.stuffyTimer,
          sleepiness: snapshot.sleepiness,
          zeroTime: snapshot.zeroTime,
        },
        care: snapshot.care,
        joy: snapshot.joy,
      }, facts);
      if (snapshot.care <= 0 && snapshot.callReason !== "") {
        fail("callReason", "must be empty while Care is 0");
      }
      if (snapshot.callReason === "hungry" && careOk && !derived.hungry) {
        fail("callReason", "cannot be hungry at Care " + snapshot.care +
          " (warn line is " + facts.gauges.care.warnBelow + ")");
      }
      if (snapshot.callReason === "bored" && joyOk && !derived.bored) {
        fail("callReason", "cannot be bored at Joy " + snapshot.joy +
          " (warn line is " + facts.gauges.joy.warnBelow + ")");
      }
      if (snapshot.callReason === "mess") {
        if (dirtyOk && !derived.observed.dirty) {
          fail("callReason", "cannot be mess while the pet is clean");
        } else if (Object.prototype.hasOwnProperty.call(snapshot, "messAwakeTime") && !derived.messReady) {
          fail("callReason", "cannot be mess before " + facts.mess.callAfterAwakeSeconds +
            " dirty awake seconds (messAwakeTime is " + snapshot.messAwakeTime + ")");
        }
        if (Object.prototype.hasOwnProperty.call(snapshot, "callTime") && snapshot.callTime !== 0) {
          fail("callTime", "must be 0 during a mess call");
        }
      }
      if (snapshot.callReason === "" &&
          Object.prototype.hasOwnProperty.call(snapshot, "callTime") && snapshot.callTime !== 0) {
        fail("callTime", "must be 0 when there is no call");
      }
    }
    if (asleepOk && snapshot.asleep) {
      if (!feedAllowed) fail("asleep", "must be false in stage " + st);
      if (careOk && snapshot.care <= 0) fail("asleep", "cannot be asleep at Care 0");
      if (Object.prototype.hasOwnProperty.call(snapshot, "sleepTimer") && snapshot.sleepTimer <= 0) {
        fail("sleepTimer", "must be above 0 while asleep");
      }
      if (Object.prototype.hasOwnProperty.call(snapshot, "sleepiness") && snapshot.sleepiness !== 0) {
        fail("sleepiness", "must be 0 while asleep");
      }
    } else if (asleepOk && !snapshot.asleep) {
      if (Object.prototype.hasOwnProperty.call(snapshot, "sleepTimer") && snapshot.sleepTimer !== 0) {
        fail("sleepTimer", "must be 0 while awake");
      }
    }
    if (st !== "egg" && st !== "angel") {
      const learnedCushion = pathValid && snapshot.path.some((grade, index) => {
        const stageKey = facts.progression.traitStages[index];
        return stageKey && facts.traits[stageKey] &&
          facts.traits[stageKey][grade] &&
          facts.traits[stageKey][grade].effect.type === "careCushion";
      });
      if (shyBonusOk && snapshot.shyBonus && !learnedCushion) {
        fail("shyBonus", "cannot be true without a learned care cushion trait");
      }
      const learnedGift = pathValid && snapshot.path.some((grade, index) => {
        const stageKey = facts.progression.traitStages[index];
        return stageKey && facts.traits[stageKey] &&
          facts.traits[stageKey][grade] &&
          facts.traits[stageKey][grade].effect.type === "gift";
      });
      if (!learnedGift && Object.prototype.hasOwnProperty.call(snapshot, "giftTimer") &&
          snapshot.giftTimer !== 0) {
        fail("giftTimer", "must be 0 without a learned gift trait");
      }
    }
  }

  if (errors.length) throw new SnapshotError(errors);

  const lineageKey = lineageEntry[0];
  const lineage = lineageEntry[1];
  const pathOut = path.slice();
  const perfect = (snapshot.stage === "adult" || (snapshot.stage === "angel" && pathOut.length === 3)) &&
    pathOut.length === 3 && pathOut.every((grade) => grade === "good");
  let sprite;
  if (snapshot.stage === "egg") {
    sprite = snapshot.egg;
  } else if (snapshot.stage === "baby") {
    sprite = lineage.baby;
  } else if (snapshot.stage === "child" || snapshot.stage === "teen") {
    sprite = [snapshot.stage, lineageKey].concat(pathOut).join("-");
  } else if (snapshot.stage === "adult") {
    sprite = perfect ? facts.special.monarch.sprite : ["adult", lineageKey].concat(pathOut).join("-");
  } else if (pathOut.length === 0) {
    sprite = lineage.baby;
  } else if (pathOut.length === 1) {
    sprite = ["child", lineageKey].concat(pathOut).join("-");
  } else if (pathOut.length === 2) {
    sprite = ["teen", lineageKey].concat(pathOut).join("-");
  } else {
    sprite = pathOut.every((grade) => grade === "good")
      ? facts.special.monarch.sprite
      : ["adult", lineageKey].concat(pathOut).join("-");
  }

  const checkpoints = {};
  for (const name of checkNames) checkpoints[name] = yieldedCheckpoints ? yieldedCheckpoints[name] : false;

  // R66: older snapshots without preferences start from the lineage favorite.
  const prefFacts = facts.petPreferences || {};
  const prefActivities = Array.isArray(prefFacts.activities) ? prefFacts.activities : [];
  const prefDefaultLove = {};
  for (const activity of prefActivities) {
    prefDefaultLove[activity] = prefFacts.byLineage && prefFacts.byLineage[lineageKey] === activity
      ? prefFacts.baseLove : prefFacts.minLove;
  }
  const preferencesOut = yieldedPreferences
    ? { v: yieldedPreferences.v, love: Object.assign({}, yieldedPreferences.love) }
    : { v: prefFacts.version || 1, love: prefDefaultLove };

  const pet = {
    egg: snapshot.egg,
    petId: cleanedPetId,
    name: cleanedName,
    lineage: lineageKey,
    stage: snapshot.stage,
    sprite: sprite,
    timer: snapshot.timer,
    grades: { baby: pathOut[0] || null, child: pathOut[1] || null, teen: pathOut[2] || null },
    path: pathOut,
    careSum: snapshot.careSum,
    careTime: snapshot.careTime,
    zeroTime: snapshot.zeroTime,
    dirty: snapshot.dirty,
    feedCount: snapshot.feedCount,
    messAwakeTime: snapshot.messAwakeTime,
    callReason: snapshot.callReason,
    callTime: snapshot.callTime,
    callCooldown: snapshot.callCooldown,
    fullness: snapshot.fullness,
    stuffyTimer: snapshot.stuffyTimer,
    playCooldown: snapshot.playCooldown,
    asleep: snapshot.asleep,
    sleepTimer: snapshot.sleepTimer,
    sleepiness: snapshot.sleepiness,
    stagePlayed: snapshot.stagePlayed,
    shyBonus: snapshot.shyBonus,
    giftTimer: snapshot.giftTimer,
    checkpoints: checkpoints,
    age: snapshot.age,
    memorial: yieldedMemorial,
    daycare: snapshot.daycare === true,
    daycareSince: snapshot.daycare === true ? (snapshot.daycareSince || 0) : 0,
    hobby: { active: yieldedHobby.active, progress: yieldedHobby.progress, sessions: yieldedHobby.sessions },
    history: yieldedHistory
      ? { v: yieldedHistory.v, list: yieldedHistory.list.map((entry) => ({ k: entry.k, n: entry.n, t: entry.t })) }
      : { v: (facts.petHistory && facts.petHistory.version) || 1, list: [] },
    preferences: preferencesOut,
    perfect: perfect,
  };

  const persisted = {};
  for (const field of PERSISTED_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(snapshot, field)) {
      persisted[field] = field === "path" ? pathOut.slice() :
        field === "petId" ? cleanedPetId :
        field === "name" ? cleanedName :
        field === "checkpoints" ? Object.assign({}, checkpoints) :
        field === "memorial" ? (yieldedMemorial ? {
          name: yieldedMemorial.name,
          traits: yieldedMemorial.traits.slice(),
          lifespanSeconds: yieldedMemorial.lifespanSeconds,
        } : null) :
        field === "hobby" ? Object.assign({}, yieldedHobby) :
        field === "history" ? (yieldedHistory
          ? { v: yieldedHistory.v, list: yieldedHistory.list.map((entry) => ({ k: entry.k, n: entry.n, t: entry.t })) }
          : { v: (facts.petHistory && facts.petHistory.version) || 1, list: [] }) :
        field === "preferences" ? { v: preferencesOut.v, love: Object.assign({}, preferencesOut.love) } :
        snapshot[field];
    }
  }
  return { persisted: persisted, pet: pet, care: snapshot.care, joy: snapshot.joy };
}

function validateSnapshot(snapshot, facts) {
  return parseSnapshot(snapshot, facts).persisted;
}

function prepareSnapshot(snapshot, facts) {
  const parsed = parseSnapshot(snapshot, facts);
  return { pet: parsed.pet, care: parsed.care, joy: parsed.joy };
}

module.exports = {
  PERSISTED_FIELDS,
  REQUIRED_SNAPSHOT_FIELDS,
  DERIVED_FIELDS,
  TRANSIENT_FIELDS,
  SnapshotError,
  validateSnapshot,
  prepareSnapshot,
};
