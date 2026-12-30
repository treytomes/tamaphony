// Save files and recovery copies for Tamaphony (Issue #44, R58-SAVE-FILES).
//
// Plain JavaScript with no DOM, storage, sound, network or wall clock of its
// own. The Play page passes plain data in and gets plain data back, so the
// same checks run in the browser, in the Android WebView and in Node tests.
//
// Export file shape (formatVersion 1):
//   {
//     format: "tamaphony-save",
//     formatVersion: 1,
//     exportedAt: <ms>,
//     pet: <pet save v1>,
//     memories: { v: 1, list: [...] },
//     collection: { v: 1, forms: [...], visits: { <id>: { count, firstAt } } }
//   }
//
// Issue #45: `forms` stays the discovery list in discovery order. `visits`
// keeps the visit count and first discovery time for each form. Older save
// files with only `forms` still load, with count 1 and no date (firstAt 0).

(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.TamaphonySaveFiles = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const FORMAT = "tamaphony-save";
  const FORMAT_VERSION = 1;
  const PET_SAVE_VERSION = 1;
  const MEMORIES_VERSION = 1;
  const COLLECTION_VERSION = 1;
  const RECOVERY_VERSION = 1;
  const MAX_FILE_BYTES = 262144;
  const MAX_RECOVERY_BYTES = 524288;
  const MAX_SNAPSHOTS = 3;
  const MAX_MEMORIES = 20;
  const MAX_COLLECTION_FORMS = 126;
  const MAX_VISIT_COUNT = 1000000;
  const MAX_ID_LENGTH = 64;
  const MAX_REASON_LENGTH = 40;
  const MAX_SUMMARY_LENGTH = 120;
  const REASONS = ["hatch", "evolve", "angel", "before-new-egg", "before-import", "before-restore"];

  function isPlainObject(value) {
    return !!value && typeof value === "object" && !Array.isArray(value);
  }

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function freshMemories() {
    return { v: MEMORIES_VERSION, list: [] };
  }

  function freshCollection() {
    return { v: COLLECTION_VERSION, forms: [], visits: {} };
  }

  function cleanMemories(value) {
    if (!isPlainObject(value) || !Array.isArray(value.list)) return freshMemories();
    const list = [];
    value.list.forEach((entry) => {
      if (!isPlainObject(entry)) return;
      list.push(clone(entry));
    });
    return { v: MEMORIES_VERSION, list: list.slice(-MAX_MEMORIES) };
  }

  function cleanCollection(value) {
    if (!isPlainObject(value)) return freshCollection();
    const forms = [];
    if (Array.isArray(value.forms)) {
      value.forms.forEach((form) => {
        if (typeof form !== "string") return;
        const id = form.trim();
        if (!id || forms.includes(id) || forms.length >= MAX_COLLECTION_FORMS) return;
        forms.push(id);
      });
    }
    const rawVisits = isPlainObject(value.visits) ? value.visits : {};
    const visits = {};
    forms.forEach((id) => {
      const item = rawVisits[id];
      let count = 1;
      let firstAt = 0;
      if (isPlainObject(item)) {
        if (typeof item.count === "number" && Number.isFinite(item.count) && item.count >= 1) {
          count = Math.min(MAX_VISIT_COUNT, Math.floor(item.count));
        }
        if (typeof item.firstAt === "number" && Number.isFinite(item.firstAt) && item.firstAt > 0) {
          firstAt = Math.min(8640000000000000, Math.round(item.firstAt));
        }
      }
      visits[id] = { count: count, firstAt: firstAt };
    });
    return { v: COLLECTION_VERSION, forms: forms, visits: visits };
  }

  function buildExport(input, now) {
    if (!isPlainObject(input) || !isPlainObject(input.pet)) return null;
    const stamp = typeof now === "number" && Number.isFinite(now) ? Math.max(0, Math.round(now)) : 0;
    return {
      format: FORMAT,
      formatVersion: FORMAT_VERSION,
      exportedAt: stamp,
      pet: clone(input.pet),
      memories: cleanMemories(input.memories),
      collection: cleanCollection(input.collection),
    };
  }

  function serializeExport(envelope) {
    return JSON.stringify(envelope, null, 2) + "\n";
  }

  function fail(error) {
    return { ok: false, error: error };
  }

  function parseExportText(text, options) {
    const maxChars = options && Number.isFinite(options.maxBytes) ? options.maxBytes : MAX_FILE_BYTES;
    if (typeof text !== "string") return fail("This file is not text.");
    if (!text.trim()) return fail("This file is empty.");
    if (text.length > maxChars) return fail("This file is too large to be a Tamaphony save file.");
    let raw;
    try {
      raw = JSON.parse(text);
    } catch (error) {
      return fail("This file is not valid JSON.");
    }
    if (!isPlainObject(raw) || raw.format !== FORMAT) {
      return fail("This file is not a Tamaphony save file.");
    }
    if (!Number.isInteger(raw.formatVersion)) {
      return fail("This save file has no format version.");
    }
    if (raw.formatVersion > FORMAT_VERSION) {
      return fail("This save file is from a newer version of Tamaphony. Update the game before loading it.");
    }
    if (raw.formatVersion < 1) {
      return fail("This save file version is not supported.");
    }
    if (!isPlainObject(raw.pet)) {
      return fail("This save file has no pet to load.");
    }
    if (raw.pet.v !== PET_SAVE_VERSION) {
      return fail("The pet in this file uses an unsupported save version.");
    }
    let pet;
    try {
      pet = clone(raw.pet);
    } catch (error) {
      return fail("The pet in this file is not valid.");
    }
    const warnings = [];
    let memories = freshMemories();
    if (raw.memories !== undefined) {
      if (!isPlainObject(raw.memories)) return fail("The memories in this file are not valid.");
      if (raw.memories.v !== undefined && raw.memories.v !== MEMORIES_VERSION) {
        return fail("The memories in this file use an unsupported format.");
      }
      if (raw.memories.list !== undefined && !Array.isArray(raw.memories.list)) {
        return fail("The memories list in this file is not valid.");
      }
    } else {
      warnings.push("No memories in this file; the memory list will be empty.");
    }
    memories = cleanMemories(raw.memories);
    let collection = freshCollection();
    if (raw.collection !== undefined) {
      if (!isPlainObject(raw.collection)) return fail("The collection in this file is not valid.");
      if (raw.collection.v !== undefined && raw.collection.v !== COLLECTION_VERSION) {
        return fail("The collection in this file uses an unsupported format.");
      }
      if (raw.collection.forms !== undefined && !Array.isArray(raw.collection.forms)) {
        return fail("The collection in this file is not valid.");
      }
      if (raw.collection.visits !== undefined && !isPlainObject(raw.collection.visits)) {
        return fail("The collection in this file is not valid.");
      }
    } else {
      warnings.push("No collection in this file; unlocked forms will be empty.");
    }
    collection = cleanCollection(raw.collection);
    const exportedAt = typeof raw.exportedAt === "number" && Number.isFinite(raw.exportedAt)
      ? Math.max(0, Math.round(raw.exportedAt))
      : 0;
    return {
      ok: true,
      envelope: {
        format: FORMAT,
        formatVersion: FORMAT_VERSION,
        exportedAt: exportedAt,
        pet: pet,
        memories: memories,
        collection: collection,
      },
      warnings: warnings,
    };
  }

  function buildRecoverySnapshot(input) {
    if (!isPlainObject(input) || !isPlainObject(input.pet)) return null;
    const stamp = typeof input.savedAt === "number" && Number.isFinite(input.savedAt)
      ? Math.max(0, Math.round(input.savedAt))
      : 0;
    const reason = typeof input.reason === "string" ? input.reason.trim().slice(0, MAX_REASON_LENGTH) : "";
    const id = typeof input.id === "string" ? input.id.trim().slice(0, MAX_ID_LENGTH) : "";
    return {
      id: id,
      reason: REASONS.includes(reason) ? reason : "before-import",
      savedAt: stamp,
      summary: typeof input.summary === "string" ? input.summary.trim().slice(0, MAX_SUMMARY_LENGTH) : "",
      pet: clone(input.pet),
      memories: cleanMemories(input.memories),
      collection: cleanCollection(input.collection),
    };
  }

  function freshRecoveryStore() {
    return { v: RECOVERY_VERSION, snapshots: [] };
  }

  function validSnapshot(item) {
    if (!isPlainObject(item)) return false;
    if (typeof item.id !== "string" || !item.id.trim()) return false;
    if (typeof item.reason !== "string" || !REASONS.includes(item.reason)) return false;
    if (!isPlainObject(item.pet) || item.pet.v !== PET_SAVE_VERSION) return false;
    if (!isPlainObject(item.memories) || !Array.isArray(item.memories.list)) return false;
    if (!isPlainObject(item.collection) || !Array.isArray(item.collection.forms)) return false;
    return true;
  }

  function parseRecoveryStore(text, maxSnapshots) {
    const limit = Number.isInteger(maxSnapshots) && maxSnapshots > 0 ? maxSnapshots : MAX_SNAPSHOTS;
    if (typeof text !== "string" || !text.trim() || text.length > MAX_RECOVERY_BYTES) {
      return freshRecoveryStore();
    }
    let raw;
    try {
      raw = JSON.parse(text);
    } catch (error) {
      return freshRecoveryStore();
    }
    if (!isPlainObject(raw) || raw.v !== RECOVERY_VERSION || !Array.isArray(raw.snapshots)) {
      return freshRecoveryStore();
    }
    const snapshots = [];
    raw.snapshots.forEach((item) => {
      if (!validSnapshot(item)) return;
      try {
        snapshots.push({
          id: item.id.trim().slice(0, MAX_ID_LENGTH),
          reason: item.reason,
          savedAt: typeof item.savedAt === "number" && Number.isFinite(item.savedAt)
            ? Math.max(0, Math.round(item.savedAt))
            : 0,
          summary: typeof item.summary === "string" ? item.summary.trim().slice(0, MAX_SUMMARY_LENGTH) : "",
          pet: clone(item.pet),
          memories: cleanMemories(item.memories),
          collection: cleanCollection(item.collection),
        });
      } catch (error) {
        // Skip a damaged snapshot; keep the other copies.
      }
    });
    return { v: RECOVERY_VERSION, snapshots: snapshots.slice(-limit) };
  }

  function rotateRecovery(store, snapshot, maxSnapshots) {
    const limit = Number.isInteger(maxSnapshots) && maxSnapshots > 0 ? maxSnapshots : MAX_SNAPSHOTS;
    if (!isPlainObject(snapshot) || !validSnapshot(snapshot)) {
      return parseRecoveryStore(JSON.stringify(store || freshRecoveryStore()), limit);
    }
    const current = isPlainObject(store) && Array.isArray(store.snapshots)
      ? store.snapshots.filter(validSnapshot)
      : [];
    const list = current.concat([snapshot]).slice(-limit);
    return { v: RECOVERY_VERSION, snapshots: list };
  }

  function pad2(value) {
    return String(value).padStart(2, "0");
  }

  function fileStamp(now) {
    const date = new Date(typeof now === "number" && Number.isFinite(now) ? now : Date.now());
    if (Number.isNaN(date.getTime())) return "unknown";
    return date.getFullYear() + pad2(date.getMonth() + 1) + pad2(date.getDate()) +
      "-" + pad2(date.getHours()) + pad2(date.getMinutes());
  }

  function exportFilename(now, prefix) {
    const head = typeof prefix === "string" && prefix ? prefix : "tamaphony-save-";
    return head + fileStamp(now) + ".json";
  }

  function formatDate(now) {
    const date = new Date(typeof now === "number" && Number.isFinite(now) ? now : NaN);
    if (Number.isNaN(date.getTime())) return "";
    return date.getFullYear() + "-" + pad2(date.getMonth() + 1) + "-" + pad2(date.getDate()) +
      " " + pad2(date.getHours()) + ":" + pad2(date.getMinutes());
  }

  return {
    FORMAT: FORMAT,
    FORMAT_VERSION: FORMAT_VERSION,
    PET_SAVE_VERSION: PET_SAVE_VERSION,
    MEMORIES_VERSION: MEMORIES_VERSION,
    COLLECTION_VERSION: COLLECTION_VERSION,
    RECOVERY_VERSION: RECOVERY_VERSION,
    MAX_FILE_BYTES: MAX_FILE_BYTES,
    MAX_RECOVERY_BYTES: MAX_RECOVERY_BYTES,
    MAX_SNAPSHOTS: MAX_SNAPSHOTS,
    MAX_MEMORIES: MAX_MEMORIES,
    MAX_COLLECTION_FORMS: MAX_COLLECTION_FORMS,
    MAX_VISIT_COUNT: MAX_VISIT_COUNT,
    REASONS: REASONS,
    cleanCollection: cleanCollection,
    freshMemories: freshMemories,
    freshCollection: freshCollection,
    freshRecoveryStore: freshRecoveryStore,
    buildExport: buildExport,
    serializeExport: serializeExport,
    parseExportText: parseExportText,
    buildRecoverySnapshot: buildRecoverySnapshot,
    parseRecoveryStore: parseRecoveryStore,
    rotateRecovery: rotateRecovery,
    exportFilename: exportFilename,
    formatDate: formatDate,
  };
});
