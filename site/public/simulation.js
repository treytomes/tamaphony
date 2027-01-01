// Plain JavaScript simulation for Tamaphony. No DOM, storage, audio or clock.
//
// This second slice owns the whole hatched Play tick: age, Care and Joy decay,
// mess Joy drain, digestion, stuffy and Play cooldown timers, Care sampling,
// stage growth and the stage grade, then sickness, angel, sleep, dream wake,
// gifts and attention calls. The page keeps actions, UI, save and sound.
// The tick uses context.random for the R33 dream wake and makes no other draws.
//
// State shape:
//   { pet: { ...game state... }, care: number, joy: number }
//
// step(state, facts, elapsed, context) returns { state, events } and never
// changes the state or facts passed in. context.offline is true during catch-up.
// context.random is used for the R33 dream wake roll; it defaults to Math.random.
//
// An opt-in trace is passed as context.trace. It is off by default. A trace can
// be a sink function, an array, or an object from createTrace(). Entries mark
// rule references as descriptive labels, separate from the fact data that was
// actually read in the evaluated list.
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.TamaphonySimulation = factory();
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  function cloneEntry(value) {
    return JSON.parse(JSON.stringify(value));
  }

  // Bounded in-memory trace with an optional stream to a caller. No console,
  // telemetry or storage is used. The default cap is 5000 entries.
  function createTrace(options) {
    const opts = options || {};
    const limit = opts.limit === undefined ? 5000 : opts.limit;
    if (typeof limit !== "number" || !Number.isFinite(limit) || limit < 0) {
      throw new TypeError("trace limit must be a non-negative finite number");
    }
    if (opts.sink !== undefined && typeof opts.sink !== "function") {
      throw new TypeError("trace sink must be a function when supplied");
    }
    const max = Math.floor(limit);
    const sink = opts.sink || null;
    const entries = [];
    let time = 0;
    let nextSeq = 1;
    let dropped = 0;

    function add(entry) {
      const seq = nextSeq++;
      if (entries.length >= max) {
        dropped += 1;
        return;
      }
      const record = cloneEntry(entry || {});
      record.seq = seq;
      entries.push(record);
      if (sink) sink(record);
    }

    function advance(seconds) {
      if (!Number.isFinite(seconds) || seconds < 0) {
        throw new TypeError("trace time step must be a non-negative finite number");
      }
      time += seconds;
    }

    return {
      entries: entries,
      limit: max,
      get dropped() { return dropped; },
      now() { return time; },
      advance: advance,
      add: add,
    };
  }

  function addTrace(trace, entry) {
    if (!trace) return;
    if (typeof trace === "function") {
      trace(entry);
    } else if (Array.isArray(trace)) {
      trace.push(entry);
    } else if (typeof trace.add === "function") {
      trace.add(entry);
    } else {
      throw new TypeError("trace must be a function, array, or an object with add()");
    }
  }

  function makeStepTrace(trace, elapsed, mode, context) {
    if (!trace) return null;
    if (typeof trace !== "function" && !Array.isArray(trace) &&
        !(trace && typeof trace.add === "function")) {
      throw new TypeError("trace must be a function, array, or an object with add()");
    }
    let time;
    if (trace && typeof trace.advance === "function") {
      trace.advance(elapsed);
      time = typeof trace.now === "function" ? trace.now() : elapsed;
    } else {
      const base = context && Number.isFinite(context.time) ? context.time : 0;
      time = base + elapsed;
    }
    return function record(entry) {
      addTrace(trace, Object.assign({
        time: time,
        elapsed: elapsed,
        mode: mode,
        ruleRef: "descriptive",
      }, entry));
    };
  }

  function clonePet(pet) {
    const next = Object.assign({}, pet);
    next.path = Array.isArray(pet.path) ? pet.path.slice() : [];
    next.grades = Object.assign({}, pet.grades || {});
    if (pet.checkpoints && typeof pet.checkpoints === "object") {
      next.checkpoints = Object.assign({}, pet.checkpoints);
    }
    if (pet.memorial && typeof pet.memorial === "object") {
      next.memorial = Object.assign({}, pet.memorial);
      if (Array.isArray(pet.memorial.traits)) next.memorial.traits = pet.memorial.traits.slice();
    }
    // R61: the adult hobby is nested pet data; clone it so step never shares it with the input.
    if (pet.hobby && typeof pet.hobby === "object") {
      next.hobby = Object.assign({}, pet.hobby);
    }
    // R65: clone the bounded pet history so step never shares its list with the input.
    if (pet.history && typeof pet.history === "object") {
      next.history = Object.assign({}, pet.history, {
        list: Array.isArray(pet.history.list)
          ? pet.history.list.map(function (entry) {
            return { k: entry.k, n: entry.n, t: entry.t };
          })
          : [],
      });
    }
    // R66: clone the compact learned preferences so step never shares the love map.
    if (pet.preferences && typeof pet.preferences === "object") {
      next.preferences = Object.assign({}, pet.preferences, {
        love: Object.assign({}, pet.preferences.love || {}),
      });
    }
    return next;
  }

  function cloneState(state) {
    return Object.assign({}, state, { pet: clonePet(state.pet) });
  }

  // R63 (Issue #50): evaluate one low-pressure gentle ball action. The session
  // shape is passed in context.session ({ active, joyGained, joyCooldown }); this
  // function never changes the state, facts or session passed in. It checks the
  // stage and state, returns the exact Joy gain and the next rest timer, and can
  // record an opt-in trace entry. Care, sleepiness and Play cooldown never change.
  function gentlePlay(state, facts, action, context) {
    if (!state || !state.pet) throw new TypeError("gentle play needs a pet");
    if (!facts || !facts.gentlePlay) throw new TypeError("gentle play needs rule facts");
    const ctx = context || {};
    const cfg = facts.gentlePlay;
    const act = action || "tick";
    const pet = state.pet;
    const sess = ctx.session || {};
    const active = sess.active === true;
    const joyGained = Number.isFinite(sess.joyGained) ? Math.max(0, sess.joyGained) : 0;
    let joyCooldown = Number.isFinite(sess.joyCooldown) ? Math.max(0, sess.joyCooldown) : 0;
    let joyGainedAfter = joyGained;
    const elapsed = Number.isFinite(ctx.elapsed) ? Math.max(0, ctx.elapsed) : 0;
    const stages = Array.isArray(cfg.stages) ? cfg.stages : [];
    const stageFacts = facts.stages && facts.stages[pet.stage];
    const stageAllowed = stages.indexOf(pet.stage) >= 0 && !!(stageFacts && stageFacts.playAllowed);
    const resting = pet.daycare === true;
    const asleep = pet.asleep === true;
    const care = typeof state.care === "number" ? state.care : 0;
    const sick = care <= 0;
    const blocked = resting ? "resting" : !stageAllowed ? "locked" : asleep ? "sleeping" : sick ? "sick" : "";
    const joyPerPat = typeof cfg.joyPerPat === "number" ? cfg.joyPerPat : 0;
    const maxJoy = typeof cfg.maxJoyPerSession === "number" ? cfg.maxJoyPerSession : 0;
    const patCooldown = typeof cfg.patJoyCooldownSeconds === "number" ? Math.max(0, cfg.patJoyCooldownSeconds) : 0;
    let ok = false;
    let reason = "";
    let activeAfter = active;
    let joyGain = 0;
    let rewarded = false;
    let reaction = "";
    let message = "";
    if (act === "tick") {
      if (joyCooldown > 0) joyCooldown = Math.max(0, joyCooldown - elapsed);
      if (active && blocked) {
        activeAfter = false;
        joyGainedAfter = 0;
        reason = blocked;
      } else {
        ok = true;
        reason = active ? "ticking" : "idle";
      }
    } else if (act === "start") {
      if (active) reason = "active";
      else if (ctx.busy) reason = "busy";
      else if (blocked) reason = blocked;
      else {
        ok = true;
        activeAfter = true;
        joyGainedAfter = 0;
        reason = "started";
        reaction = "start";
        message = cfg.startMessage || "Ball time!";
      }
    } else if (act === "pat") {
      if (!active) reason = "idle";
      else if (blocked) {
        activeAfter = false;
        joyGainedAfter = 0;
        reason = blocked;
      } else {
        ok = true;
        reaction = "pat";
        message = cfg.patMessage || "Pat pat!";
        if (joyGained >= maxJoy) {
          reason = "cap";
        } else if (joyCooldown > 0) {
          reason = "rest";
        } else {
          const room = Math.max(0, maxJoy - joyGained);
          joyGain = Math.max(0, Math.min(joyPerPat, room));
          joyGainedAfter = joyGained + joyGain;
          joyCooldown = patCooldown;
          rewarded = joyGain > 0;
          reason = rewarded ? "rewarded" : "cap";
          if (rewarded && joyGainedAfter >= maxJoy) message = cfg.capMessage || message;
        }
      }
    } else if (act === "stop") {
      if (!active) reason = "idle";
      else {
        ok = true;
        activeAfter = false;
        joyGainedAfter = 0;
        reason = "stopped";
        reaction = "stop";
        message = cfg.stopMessage || "All done!";
      }
    } else {
      throw new TypeError("unknown gentle play action: " + act);
    }
    if (ctx.trace) {
      const traceTime = ctx.trace && typeof ctx.trace.now === "function" ? ctx.trace.now()
        : Number.isFinite(ctx.time) ? ctx.time : 0;
      addTrace(ctx.trace, {
        time: traceTime,
        mode: "action",
        ruleRef: "descriptive",
        rule: "R63-GENTLE-PLAY",
        phase: "gentle-play",
        inputs: {
          action: act,
          stage: pet.stage,
          asleep: asleep,
          sick: sick,
          daycare: resting,
          active: active,
          joyGained: joyGained,
          joyCooldown: joyCooldown,
          care: state.care,
          joy: state.joy,
        },
        evaluated: [
          { path: "facts.gentlePlay.stages", value: stages.slice() },
          { path: "facts.gentlePlay.joyPerPat", value: joyPerPat },
          { path: "facts.gentlePlay.maxJoyPerSession", value: maxJoy },
          { path: "facts.gentlePlay.patJoyCooldownSeconds", value: patCooldown },
        ],
        decision: act + ": " + (ok ? reason : "ignored (" + reason + ")"),
        changes: {
          active: activeAfter,
          joyGain: joyGain,
          joyGained: joyGainedAfter,
          joyCooldown: joyCooldown,
          careChanged: false,
          gaugesChanged: joyGain > 0,
        },
      });
    }
    return {
      ok: ok,
      reason: reason,
      action: act,
      stage: pet.stage,
      active: activeAfter,
      joyGain: joyGain,
      joyGained: joyGainedAfter,
      joyCooldown: joyCooldown,
      rewarded: rewarded,
      reaction: reaction,
      message: message,
      careCost: typeof cfg.careCost === "number" ? cfg.careCost : 0,
      sleepiness: typeof cfg.sleepiness === "number" ? cfg.sleepiness : 0,
      playCooldown: typeof cfg.playCooldownSeconds === "number" ? cfg.playCooldownSeconds : 0,
      careChanged: false,
      gaugesChanged: joyGain > 0,
    };
  }

  // R62 (Issue #49): report one tap on the room toy to the simulation. The potted
  // plant is the one contextual toy. This is a pure interaction report: it checks
  // the stage and daycare, never changes Care, Joy, timers or any gauge, and can
  // record an opt-in trace entry. A sleeping or sick pet gets a quiet sway only.
  function roomToy(state, facts, propId, context) {
    if (!state || !state.pet) throw new TypeError("room toy needs a pet");
    if (!facts || !facts.roomToy) throw new TypeError("room toy needs rule facts");
    const ctx = context || {};
    const toy = facts.roomToy;
    const prop = propId === undefined ? toy.prop : propId;
    const pet = state.pet;
    const stages = Array.isArray(toy.stages) ? toy.stages : [];
    const isToy = prop === toy.prop;
    const derived = deriveFacts(state, facts);
    const resting = derived.resting;
    const unlocked = isToy && stages.indexOf(pet.stage) >= 0;
    const stageFacts = facts.stages && facts.stages[pet.stage];
    const sick = derived.sick;
    const asleep = derived.observed.asleep;
    let ok = false;
    let reason = "";
    if (!isToy) reason = "not-toy";
    else if (resting) reason = "resting";
    else if (!unlocked) reason = "locked";
    else ok = true;
    const quiet = ok && (asleep || sick);
    const reaction = ok ? (quiet ? (toy.quietReaction || "sway") : (toy.reaction || "rustle")) : "";
    const message = ok && !quiet ? (toy.message || "") : "";
    if (ctx.trace) {
      const traceTime = ctx.trace && typeof ctx.trace.now === "function" ? ctx.trace.now()
        : Number.isFinite(ctx.time) ? ctx.time : 0;
      addTrace(ctx.trace, {
        time: traceTime,
        mode: "action",
        ruleRef: "descriptive",
        rule: "R62-ROOM-TOY",
        phase: "room-toy",
        inputs: {
          stage: pet.stage,
          prop: prop,
          asleep: asleep,
          sick: sick,
          daycare: resting,
          care: state.care,
          joy: state.joy,
        },
        evaluated: [
          { path: "facts.roomToy.prop", value: toy.prop },
          { path: "facts.roomToy.stages", value: stages.slice() },
          { path: "facts.roomProps.levelByStage." + pet.stage,
            value: facts.roomProps && facts.roomProps.levelByStage ? facts.roomProps.levelByStage[pet.stage] : undefined },
        ],
        decision: ok
          ? (quiet ? "plant toy tap: quiet sway (pet asleep or sick)" : "plant toy tap: brief rustle; no gauge changes")
          : "plant toy tap ignored: " + reason,
        changes: { gaugesChanged: false, care: state.care, joy: state.joy, reaction: reaction },
      });
    }
    return {
      ok: ok,
      reason: reason,
      prop: prop,
      stage: pet.stage,
      reaction: reaction,
      quiet: quiet,
      message: message,
    };
  }

  // R65 (Issue #53): bounded per-pet history of meaningful experiences. These
  // pure helpers keep a compact list of known kinds for one living pet, separate
  // from the angel memory list. No DOM, storage, clock or player information is
  // used, and no tick is logged. recordExperience() and pickRecall() never change
  // the history passed in.
  function historyFacts(facts) {
    if (!facts || !facts.petHistory) throw new TypeError("pet history needs rule facts");
    return facts.petHistory;
  }

  function historyInt(value, lo, hi, fallback) {
    if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
    return Math.max(lo, Math.min(hi, Math.round(value)));
  }

  function historyKindKnown(cfg, kind) {
    return typeof kind === "string" && !!cfg.kinds &&
      Object.prototype.hasOwnProperty.call(cfg.kinds, kind);
  }

  function freshHistory(facts) {
    const cfg = historyFacts(facts);
    return { v: cfg.version, list: [] };
  }

  // Deterministic forgetting: only repeatable moments are forgotten. Prefer the
  // lowest count, then the earliest first-seen age, then the oldest list slot.
  function forgetHistoryEntry(list, cfg) {
    let victim = -1;
    for (let i = 0; i < list.length; i += 1) {
      const kind = cfg.kinds[list[i].k];
      if (kind && kind.once === true) continue;
      if (victim < 0) { victim = i; continue; }
      const cur = list[victim];
      if (list[i].n < cur.n || (list[i].n === cur.n && list[i].t < cur.t)) victim = i;
    }
    if (victim < 0 && list.length > 0) victim = list.length - 1;
    if (victim < 0) return null;
    return list.splice(victim, 1)[0];
  }

  function trimHistory(list, cfg) {
    const maxEntries = Math.max(1, historyInt(cfg.maxEntries, 1, 1000, 14));
    const forgotten = [];
    while (list.length > maxEntries) {
      const dropped = forgetHistoryEntry(list, cfg);
      if (!dropped) break;
      forgotten.push(dropped.k);
    }
    return forgotten;
  }

  // Validate and bound a saved history. Missing or bad data loads as an empty
  // history, unknown kinds are dropped, counts and ages are clamped, duplicates
  // merge and the same deterministic forgetting applies.
  function normalizeHistory(raw, facts) {
    const cfg = historyFacts(facts);
    const out = freshHistory(facts);
    if (!raw || typeof raw !== "object" || raw.v !== out.v || !Array.isArray(raw.list)) return out;
    const maxCount = Math.max(1, historyInt(cfg.maxCount, 1, 100000, 99));
    const maxAge = Math.max(0, historyInt(cfg.maxAgeSeconds, 0, 8640000000000000, 86400));
    for (let i = 0; i < raw.list.length; i += 1) {
      const item = raw.list[i];
      if (!item || typeof item !== "object") continue;
      const kind = typeof item.k === "string" ? item.k : "";
      if (!historyKindKnown(cfg, kind)) continue;
      const once = cfg.kinds[kind].once === true;
      const age = historyInt(item.t, 0, maxAge, 0);
      const existing = out.list.find(function (entry) { return entry.k === kind; });
      if (existing) {
        if (!once) existing.n = Math.min(maxCount, existing.n + historyInt(item.n, 1, maxCount, 1));
        existing.t = Math.min(existing.t, age);
        continue;
      }
      out.list.push({
        k: kind,
        n: once ? 1 : historyInt(item.n, 1, maxCount, 1),
        t: age,
      });
    }
    trimHistory(out.list, cfg);
    return out;
  }

  // Record one meaningful experience for a living pet. Once kinds stay once;
  // repeat kinds summarize into one count capped at maxCount. Returns a fresh
  // history and reports whether the record changed anything.
  function recordExperience(history, facts, kind, context) {
    const cfg = historyFacts(facts);
    if (!historyKindKnown(cfg, kind)) throw new TypeError("unknown pet history kind: " + kind);
    const base = normalizeHistory(history, facts);
    const ctx = context || {};
    const maxCount = Math.max(1, historyInt(cfg.maxCount, 1, 100000, 99));
    const maxAge = Math.max(0, historyInt(cfg.maxAgeSeconds, 0, 8640000000000000, 86400));
    const age = historyInt(ctx.age, 0, maxAge, 0);
    const once = cfg.kinds[kind].once === true;
    const list = base.list.map(function (entry) { return { k: entry.k, n: entry.n, t: entry.t }; });
    let ok = false;
    let count = 0;
    let forgotten = "";
    const idx = list.findIndex(function (entry) { return entry.k === kind; });
    if (idx >= 0) {
      count = list[idx].n;
      if (!once && list[idx].n < maxCount) {
        list[idx].n += 1;
        ok = true;
        count = list[idx].n;
      }
    } else {
      list.push({ k: kind, n: 1, t: age });
      ok = true;
      count = 1;
      const dropped = trimHistory(list, cfg);
      forgotten = dropped.length ? dropped[0] : "";
    }
    const next = { v: base.v, list: list };
    const bytes = JSON.stringify(next).length;
    if (ctx.trace) {
      const traceTime = ctx.trace && typeof ctx.trace.now === "function" ? ctx.trace.now()
        : Number.isFinite(ctx.time) ? ctx.time : 0;
      addTrace(ctx.trace, {
        time: traceTime,
        mode: "action",
        ruleRef: "descriptive",
        rule: "R65-PET-HISTORY",
        phase: "pet-history",
        inputs: {
          kind: kind,
          age: age,
          entriesBefore: base.list.length,
        },
        evaluated: [
          { path: "facts.petHistory.maxEntries", value: cfg.maxEntries },
          { path: "facts.petHistory.maxCount", value: maxCount },
          { path: "facts.petHistory.kinds." + kind, value: cfg.kinds[kind] },
        ],
        decision: ok
          ? (idx >= 0 ? "summary count for " + kind + " -> " + count : "record first " + kind)
          : (once ? "once kind " + kind + " already kept" : "summary count for " + kind + " is at maxCount"),
        changes: {
          entries: next.list.length,
          count: count,
          forgotten: forgotten,
          bytes: bytes,
          gaugesChanged: false,
        },
      });
    }
    return {
      ok: ok,
      kind: kind,
      count: count,
      forgotten: forgotten,
      entries: next.list.length,
      bytes: bytes,
      history: next,
    };
  }

  // Pick one happy recorded moment for an occasional visual recall. The choice
  // is deterministic for the same history and cursor and never edits history.
  function pickRecall(history, facts, cursor) {
    const cfg = historyFacts(facts);
    const base = normalizeHistory(history, facts);
    const recall = cfg.recall || {};
    const happy = Array.isArray(recall.happyKinds) ? recall.happyKinds : [];
    const lines = recall.lines && typeof recall.lines === "object" ? recall.lines : {};
    const present = base.list.filter(function (entry) { return happy.indexOf(entry.k) >= 0; });
    if (!present.length) {
      return { ok: false, kind: "", line: "", nextCursor: 0, count: 0, entries: 0, history: base };
    }
    const cur = typeof cursor === "number" && Number.isFinite(cursor) ? Math.max(0, Math.floor(cursor)) : 0;
    const idx = cur % present.length;
    const entry = present[idx];
    const line = typeof lines[entry.k] === "string" && lines[entry.k]
      ? lines[entry.k] : (recall.message || "A happy memory!");
    return {
      ok: true,
      kind: entry.k,
      line: line,
      nextCursor: (idx + 1) % present.length,
      count: entry.n,
      entries: present.length,
      history: base,
    };
  }

  // R66 (Issue #54): individual pets learn preferences from repeated happy
  // experiences. Preferences stay bounded (minLove..maxLove), deterministic and
  // explainable: each experience raises its activity and cools the others down
  // to their starting floor, so an early preference can recover and the change
  // is reversible. These helpers never use DOM, storage, clock or player
  // information and never change lineage, grades or growth.
  function preferenceFacts(facts) {
    if (!facts || !facts.petPreferences) throw new TypeError("pet preferences need rule facts");
    return facts.petPreferences;
  }

  function preferenceActivityKnown(cfg, activity) {
    return typeof activity === "string" && Array.isArray(cfg.activities) &&
      cfg.activities.indexOf(activity) >= 0;
  }

  function preferenceBase(cfg, activity, lineage) {
    const min = Math.max(0, historyInt(cfg.minLove, 0, 100, 0));
    const base = Math.max(min, historyInt(cfg.baseLove, 0, 100, 2));
    return cfg.byLineage && cfg.byLineage[lineage] === activity ? base : min;
  }

  function freshPreferences(facts, lineage) {
    const cfg = preferenceFacts(facts);
    const love = {};
    const activities = Array.isArray(cfg.activities) ? cfg.activities : [];
    for (let i = 0; i < activities.length; i += 1) {
      love[activities[i]] = preferenceBase(cfg, activities[i], lineage);
    }
    return { v: cfg.version, love: love };
  }

  // Validate and bound saved preferences. Missing or bad data loads as the
  // lineage starting values; unknown activities are dropped, values are clamped
  // to the starting floor and maxLove, and every known activity is present.
  function normalizePreferences(raw, facts, lineage) {
    const cfg = preferenceFacts(facts);
    const max = Math.max(1, historyInt(cfg.maxLove, 1, 100, 6));
    const out = freshPreferences(facts, lineage);
    const activities = Array.isArray(cfg.activities) ? cfg.activities : [];
    if (!raw || typeof raw !== "object" || raw.v !== out.v ||
        !raw.love || typeof raw.love !== "object" || Array.isArray(raw.love)) return out;
    for (let i = 0; i < activities.length; i += 1) {
      const activity = activities[i];
      const floor = preferenceBase(cfg, activity, lineage);
      const value = raw.love[activity];
      out.love[activity] = value === undefined
        ? floor : Math.max(floor, historyInt(value, 0, max, floor));
    }
    return out;
  }

  // The favorite activity is the one with the highest love. Ties keep the
  // lineage favorite first, then the fixed activity order.
  function preferredActivity(preferences, facts, lineage) {
    const cfg = preferenceFacts(facts);
    const base = normalizePreferences(preferences, facts, lineage);
    const activities = Array.isArray(cfg.activities) ? cfg.activities : [];
    if (!activities.length) return "";
    let top = base.love[activities[0]];
    for (let i = 1; i < activities.length; i += 1) {
      if (base.love[activities[i]] > top) top = base.love[activities[i]];
    }
    const favored = cfg.byLineage ? cfg.byLineage[lineage] : "";
    if (favored && base.love[favored] === top) return favored;
    for (let i = 0; i < activities.length; i += 1) {
      if (base.love[activities[i]] === top) return activities[i];
    }
    return "";
  }

  // Record one happy experience. The activity rises by stepLove up to maxLove;
  // every other activity cools by coolStep down to its starting floor. Returns
  // a fresh preference object and never changes the input.
  function recordPreference(preferences, facts, activity, lineage, context) {
    const cfg = preferenceFacts(facts);
    if (!preferenceActivityKnown(cfg, activity)) {
      throw new TypeError("unknown pet activity: " + activity);
    }
    const base = normalizePreferences(preferences, facts, lineage);
    const ctx = context || {};
    const activities = Array.isArray(cfg.activities) ? cfg.activities : [];
    const max = Math.max(1, historyInt(cfg.maxLove, 1, 100, 6));
    const step = Math.max(1, historyInt(cfg.stepLove, 1, 100, 1));
    const cool = Math.max(0, historyInt(cfg.coolStep, 0, 100, 1));
    const previousFavorite = preferredActivity(base, facts, lineage);
    const love = {};
    let changed = false;
    for (let i = 0; i < activities.length; i += 1) {
      const other = activities[i];
      const before = base.love[other];
      let next;
      if (other === activity) {
        next = Math.min(max, before + step);
      } else {
        next = Math.max(preferenceBase(cfg, other, lineage), before - cool);
      }
      love[other] = next;
      if (next !== before) changed = true;
    }
    const next = { v: base.v, love: love };
    const favorite = preferredActivity(next, facts, lineage);
    const bytes = JSON.stringify(next).length;
    if (ctx.trace) {
      const traceTime = ctx.trace && typeof ctx.trace.now === "function" ? ctx.trace.now()
        : Number.isFinite(ctx.time) ? ctx.time : 0;
      addTrace(ctx.trace, {
        time: traceTime,
        mode: "action",
        ruleRef: "descriptive",
        rule: "R66-PET-PREFERENCES",
        phase: "pet-preferences",
        inputs: {
          activity: activity,
          lineage: lineage,
          previousFavorite: previousFavorite,
        },
        evaluated: [
          { path: "facts.petPreferences.baseLove", value: cfg.baseLove },
          { path: "facts.petPreferences.stepLove", value: step },
          { path: "facts.petPreferences.coolStep", value: cool },
          { path: "facts.petPreferences.maxLove", value: max },
          { path: "facts.petPreferences.byLineage." + lineage, value: cfg.byLineage ? cfg.byLineage[lineage] : "" },
        ],
        decision: changed
          ? "experience with " + activity + ": favorite " + previousFavorite + " -> " + favorite
          : "experience with " + activity + " is already at its limit",
        changes: {
          love: Object.assign({}, love),
          favorite: favorite,
          favoriteChanged: favorite !== previousFavorite,
          changed: changed,
          bytes: bytes,
          lineageChanged: false,
          gradesChanged: false,
        },
      });
    }
    return {
      ok: changed,
      activity: activity,
      favorite: favorite,
      previousFavorite: previousFavorite,
      favoriteChanged: favorite !== previousFavorite,
      love: Object.assign({}, love),
      preferences: next,
      bytes: bytes,
    };
  }

  // R69 (Issue #58): one small pure derivation step shared by simulation,
  // display and explanations. Observed state is copied from the pet and gauges;
  // inferred conclusions (hungry, bored, awake, canEat, canPlay and the cue) come
  // from that observed state and the existing thresholds. Nothing is saved:
  // callers recompute after every action, tick or wake reward.
  function derivedFactsConfig(facts) {
    if (!facts || !facts.derivedFacts) throw new TypeError("derived facts need rule facts");
    return facts.derivedFacts;
  }

  function deriveFacts(state, facts, context) {
    if (!state || !state.pet) throw new TypeError("derived facts need a pet");
    const cfg = derivedFactsConfig(facts);
    const ctx = context || {};
    const pet = state.pet;
    const care = emotionNumber(state.care, 0);
    const joy = emotionNumber(state.joy, 0);
    const stage = pet.stage;
    const stageFacts = facts.stages && facts.stages[stage] ? facts.stages[stage] : null;
    const careCfg = facts.gauges && facts.gauges.care ? facts.gauges.care : {};
    const joyCfg = facts.gauges && facts.gauges.joy ? facts.gauges.joy : {};
    const careWarn = Number.isFinite(careCfg.warnBelow) ? careCfg.warnBelow : 30;
    const joyWarn = Number.isFinite(joyCfg.warnBelow) ? joyCfg.warnBelow : 30;
    const careMin = Number.isFinite(careCfg.min) ? careCfg.min : 0;
    const stomach = facts.stomach || {};
    const capacity = Number.isFinite(stomach.capacity) ? stomach.capacity : 96;
    const mealSize = Number.isFinite(stomach.mealSize) ? stomach.mealSize : 32;
    const refuseCfg = facts.reactions && facts.reactions.refusePlay ? facts.reactions.refusePlay : {};
    const refuseBase = Number.isFinite(refuseCfg.careBelow) ? refuseCfg.careBelow : 30;
    const refuseLine = Math.max(0, refuseBase + traitBonus(pet, facts, "playRefuseDelta"));
    const messAfter = facts.mess && Number.isFinite(facts.mess.callAfterAwakeSeconds)
      ? facts.mess.callAfterAwakeSeconds : 0;
    const fullness = emotionNumber(pet.fullness, 0);
    const playCooldown = emotionNumber(pet.playCooldown, 0);
    const messAwakeTime = emotionNumber(pet.messAwakeTime, 0);
    const asleepObserved = pet.asleep === true;
    const dirtyObserved = pet.dirty === true;
    const resting = pet.daycare === true;
    const stuffyTimer = emotionNumber(pet.stuffyTimer, 0);

    const observed = {
      stage: stage,
      care: care,
      joy: joy,
      asleep: asleepObserved,
      dirty: dirtyObserved,
      resting: resting,
      fullness: fullness,
      playCooldown: playCooldown,
      sleepiness: emotionNumber(pet.sleepiness, 0),
      messAwakeTime: messAwakeTime,
      stuffyTimer: stuffyTimer,
      zeroTime: emotionNumber(pet.zeroTime, 0),
    };

    const egg = stage === "egg";
    const angel = stage === "angel";
    const feedAllowed = !!(stageFacts && stageFacts.feedAllowed);
    const playAllowed = !!(stageFacts && stageFacts.playAllowed);
    const hatched = !egg && !angel && feedAllowed;
    const sick = hatched && !resting && !!stageFacts.canBeSick && care <= careMin;
    const sleeping = hatched && !resting && !sick && asleepObserved;
    const awake = hatched && !resting && !sick && !sleeping;
    const hungry = hatched && care < careWarn;
    const bored = hatched && joy < joyWarn;
    const messy = hatched && !resting && dirtyObserved;
    const messReady = hatched && dirtyObserved && messAwakeTime >= messAfter;
    const stuffy = hatched && !resting && !sick && !sleeping && stuffyTimer > 0;
    const tooFull = hatched && fullness + mealSize > capacity;

    let feedRefusal = "";
    if (resting) feedRefusal = "resting";
    else if (!hatched) feedRefusal = "locked";
    else if (asleepObserved) feedRefusal = "sleeping";
    else if (tooFull) feedRefusal = "full";
    const feedEnabled = hatched && !resting && !asleepObserved;
    const canEat = feedRefusal === "";

    let playRefusal = "";
    if (resting) playRefusal = "resting";
    else if (!playAllowed) playRefusal = "locked";
    else if (asleepObserved) playRefusal = "sleeping";
    else if (sick) playRefusal = "sick";
    else if (care < refuseLine) playRefusal = "hungry";
    else if (playCooldown > 0) playRefusal = "cooldown";
    const playEnabled = playAllowed && !resting && !asleepObserved;
    const canPlay = playRefusal === "";

    let cue = "happy";
    if (resting) cue = "daycare";
    else if (egg) cue = "egg";
    else if (angel) cue = "angel";
    else if (sick) cue = "sick";
    else if (sleeping) cue = "asleep";
    else if (hungry) cue = "hungry";
    else if (bored) cue = "bored";
    else if (stage === "adult") cue = "adult";

    if (ctx.trace) {
      const traceTime = ctx.trace && typeof ctx.trace.now === "function" ? ctx.trace.now()
        : Number.isFinite(ctx.time) ? ctx.time : 0;
      addTrace(ctx.trace, {
        time: traceTime,
        mode: "derived",
        ruleRef: "descriptive",
        rule: "R69-DERIVED-FACTS",
        phase: "derived-facts",
        inputs: Object.assign({}, observed),
        evaluated: [
          { path: "facts.gauges.care.warnBelow", value: careWarn },
          { path: "facts.gauges.joy.warnBelow", value: joyWarn },
          { path: "facts.stomach.capacity", value: capacity },
          { path: "facts.stomach.mealSize", value: mealSize },
          { path: "facts.reactions.refusePlay.careBelow", value: refuseBase },
          { path: "traitBonus(facts, 'playRefuseDelta')", value: refuseLine - refuseBase },
          { path: "facts.mess.callAfterAwakeSeconds", value: messAfter },
        ],
        decision: "cue " + cue + "; awake " + awake + "; hungry " + hungry + "; bored " + bored +
          "; canEat " + canEat + (feedRefusal ? " (" + feedRefusal + ")" : "") +
          "; canPlay " + canPlay + (playRefusal ? " (" + playRefusal + ")" : ""),
        changes: { cue: cue, saved: false, gaugesChanged: false, gradesChanged: false },
      });
    }
    return {
      rule: cfg.rule || "R69-DERIVED-FACTS",
      observed: observed,
      egg: egg,
      angel: angel,
      hatched: hatched,
      resting: resting,
      sick: sick,
      sleeping: sleeping,
      awake: awake,
      hungry: hungry,
      bored: bored,
      messy: messy,
      messReady: messReady,
      stuffy: stuffy,
      tooFull: tooFull,
      feedEnabled: feedEnabled,
      canEat: canEat,
      feedRefusal: feedRefusal,
      playEnabled: playEnabled,
      canPlay: canPlay,
      playRefusal: playRefusal,
      cue: cue,
      refusals: { feed: feedRefusal, play: playRefusal },
      saved: false,
      gaugesChanged: false,
      gradesChanged: false,
    };
  }

  // R70 (Issue #59): narrow attention priority pilot over the existing
  // hungry > mess > bored order. It reads observed fields and shared derived
  // facts, never changes state, never saves and gives one selected reason plus
  // the reasons competing needs lost. Callers recompute after every change.
  function attentionPriorityConfig(facts) {
    if (!facts || !facts.attentionPriority) throw new TypeError("attention priority need rule facts");
    return facts.attentionPriority;
  }

  function resolveAttention(state, facts, context) {
    if (!state || !state.pet) throw new TypeError("attention priority need a pet");
    const cfg = attentionPriorityConfig(facts);
    const ctx = context || {};
    const pet = state.pet;
    const derived = ctx.derived || deriveFacts(state, facts);
    const order = Array.isArray(cfg.priority) && cfg.priority.length > 0
      ? cfg.priority.slice() : ["hungry", "mess", "bored"];
    const cooldownRequired = Array.isArray(cfg.cooldownRequired)
      ? cfg.cooldownRequired : ["hungry", "bored"];
    const awake = derived.awake === true;
    const care = emotionNumber(derived.observed.care, 0);
    const joy = emotionNumber(derived.observed.joy, 0);
    const dirty = derived.observed.dirty === true;
    const messAwakeTime = emotionNumber(derived.observed.messAwakeTime, 0);
    const careWarn = facts.gauges && facts.gauges.care && Number.isFinite(facts.gauges.care.warnBelow)
      ? facts.gauges.care.warnBelow : 30;
    const joyWarn = facts.gauges && facts.gauges.joy && Number.isFinite(facts.gauges.joy.warnBelow)
      ? facts.gauges.joy.warnBelow : 30;
    const messAfter = facts.mess && Number.isFinite(facts.mess.callAfterAwakeSeconds)
      ? facts.mess.callAfterAwakeSeconds : 0;
    const cooldownLimit = facts.attentionCall && Number.isFinite(facts.attentionCall.cooldownSeconds)
      ? facts.attentionCall.cooldownSeconds : 0;
    const cooldown = emotionNumber(pet.callCooldown, 0);
    const current = typeof pet.callReason === "string" && order.includes(pet.callReason)
      ? pet.callReason : "";
    const triggers = {
      hungry: awake && derived.hungry === true,
      mess: awake && (derived.messReady === true || (current === "mess" && dirty)),
      bored: awake && derived.bored === true,
    };
    const activeValid = current !== "" && triggers[current] === true;
    const firstTrigger = order.find((reason) => triggers[reason] === true) || "";
    let selected = "";
    if (activeValid) {
      if (firstTrigger && order.indexOf(firstTrigger) < order.indexOf(current)) selected = firstTrigger;
      else selected = current;
    } else if (firstTrigger) {
      const needsCooldown = cooldownRequired.includes(firstTrigger);
      if (!needsCooldown || cooldown <= 0) selected = firstTrigger;
    }
    let action = "none";
    let clearedFrom = "";
    let replacedFrom = "";
    if (!activeValid && current) clearedFrom = current;
    if (!selected) {
      if (clearedFrom) action = "clear";
    } else if (!activeValid) {
      action = "start";
    } else if (selected !== current) {
      action = "replace";
      replacedFrom = current;
    } else if (selected === "mess") {
      action = "persist";
    } else {
      action = "keep";
    }
    const selectedRank = selected ? order.indexOf(selected) : -1;
    const candidates = order.map((reason) => {
      const rank = order.indexOf(reason);
      let status = "ineligible";
      let blocker = "";
      let why = "";
      if (selected === reason) {
        status = "selected";
        why = activeValid && current === reason ? "kept active" : "highest eligible priority";
      } else if (!awake) {
        status = "paused";
        why = "pet is not awake";
      } else if (triggers[reason] !== true) {
        status = "ineligible";
        why = reason === "hungry" ? "Care " + care + " is not under " + careWarn
          : reason === "mess" ? "dirty awake time " + messAwakeTime + " is under " + messAfter
          : "Joy " + joy + " is not under " + joyWarn;
      } else if (!selected) {
        if (reason === firstTrigger) {
          status = "blocked";
          blocker = "cooldown";
          why = "callCooldown " + cooldown + " > 0";
        } else {
          status = "suppressed";
          blocker = firstTrigger || "higher-priority need";
          why = "higher-priority " + (firstTrigger || "need") + " outranks it";
        }
      } else if (rank < selectedRank) {
        status = "blocked";
        blocker = "cooldown";
        why = "callCooldown " + cooldown + " > 0";
      } else {
        status = "suppressed";
        blocker = selected;
        why = "lower priority than " + selected;
      }
      return { reason: reason, rank: rank, eligible: triggers[reason] === true, status: status,
        blocker: blocker, why: why };
    });
    const suppressed = candidates.filter((item) => item.status === "suppressed")
      .map((item) => item.reason);
    const blocked = candidates.filter((item) => item.status === "blocked")
      .map((item) => item.reason);
    const losses = candidates.filter((item) => item.reason !== selected)
      .map((item) => item.reason + ": " + item.status + " (" + item.why + ")");
    const decision = (selected
      ? "selected " + selected + " (" + action + ")"
      : "selected none (" + action + ")") + (losses.length ? "; " + losses.join("; ") : "");
    const inputs = {
      care: care,
      joy: joy,
      awake: awake,
      dirty: dirty,
      messAwakeTime: messAwakeTime,
      callReason: current,
      callTime: emotionNumber(pet.callTime, 0),
      callCooldown: cooldown,
    };
    const evaluated = [
      { path: "facts.gauges.care.warnBelow", value: careWarn },
      { path: "facts.gauges.joy.warnBelow", value: joyWarn },
      { path: "facts.mess.callAfterAwakeSeconds", value: messAfter },
      { path: "facts.attentionCall.cooldownSeconds", value: cooldownLimit },
    ];
    if (ctx.trace) {
      const traceTime = ctx.trace && typeof ctx.trace.now === "function" ? ctx.trace.now()
        : Number.isFinite(ctx.time) ? ctx.time : 0;
      addTrace(ctx.trace, {
        time: traceTime,
        mode: ctx.mode || "attention",
        ruleRef: "descriptive",
        rule: cfg.rule || "R70-ATTENTION-PRIORITY",
        phase: "attention-priority",
        inputs: inputs,
        evaluated: evaluated,
        decision: decision,
        changes: {
          selected: selected,
          action: action,
          suppressed: suppressed.slice(),
          blocked: blocked.slice(),
          saved: false,
          gaugesChanged: false,
          gradesChanged: false,
        },
      });
    }
    return {
      rule: cfg.rule || "R70-ATTENTION-PRIORITY",
      priority: order.slice(),
      tieBreak: Array.isArray(cfg.tieBreak) ? cfg.tieBreak.slice() : order.slice(),
      eligible: { hungry: triggers.hungry, mess: triggers.mess, bored: triggers.bored },
      candidates: candidates,
      selected: selected,
      active: current,
      activeValid: activeValid,
      action: action,
      clearedFrom: clearedFrom,
      replacedFrom: replacedFrom,
      suppressed: suppressed,
      blocked: blocked,
      decision: decision,
      inputs: inputs,
      evaluated: evaluated,
      saved: false,
      derivedOnly: true,
      gaugesChanged: false,
      gradesChanged: false,
    };
  }

  // R71 (Issue #60): optional friendly explanations built from local templates
  // and the actual decision facts. It never mutates state, changes no gauge and
  // never saves; callers recompute or pass the actual outcome event.
  function friendlyExplanationsConfig(facts) {
    if (!facts || !facts.friendlyExplanations) throw new TypeError("friendly explanations need rule facts");
    return facts.friendlyExplanations;
  }

  function friendlyFill(template, values) {
    const map = values || {};
    return String(template == null ? "" : template).replace(/\{(\w+)\}/g, function (match, key) {
      return Object.prototype.hasOwnProperty.call(map, key) ? String(map[key]) : match;
    });
  }

  function explainFriendly(state, facts, context) {
    if (!state || !state.pet) throw new TypeError("friendly explanation needs a pet");
    const cfg = friendlyExplanationsConfig(facts);
    const ctx = context || {};
    const pet = state.pet;
    const templates = cfg.templates || {};
    const explicitKind = typeof ctx.kind === "string" && ctx.kind
      ? ctx.kind
      : ctx.event ? "evolution" : ctx.action ? "refusal" : "need";
    const kind = explicitKind;
    if (["need", "refusal", "evolution"].indexOf(kind) < 0) {
      throw new TypeError("friendly explanation kind must be need, refusal or evolution");
    }
    let code = "";
    let sourceRule = "";
    let rules = [];
    let icon = "";
    let suggestion = "";
    let text = "";
    let decision = "";
    let outcome = {};
    let active = false;
    const common = {
      rule: cfg.rule || "R71-FRIENDLY-EXPLANATIONS",
      kind: kind,
      optional: cfg.optional !== false,
      dismissible: cfg.dismissible !== false,
      saved: false,
      gradesExposed: false,
      network: false,
      languageModel: false,
      offlineFirst: true,
      plainJavaScript: true,
      gaugesChanged: false,
      gradesChanged: false,
    };

    if (kind === "need") {
      const derived = ctx.derived || deriveFacts(state, facts);
      const attention = ctx.attention || resolveAttention(state, facts, { derived: derived });
      const selected = attention && attention.selected ? attention.selected : "";
      const tpl = selected && templates.need ? templates.need[selected] : null;
      if (selected && derived.awake === true && tpl && tpl.text) {
        active = true;
        code = "need-" + selected;
        sourceRule = attention.rule || "R70-ATTENTION-PRIORITY";
        rules = [sourceRule];
        icon = tpl.icon || "";
        suggestion = tpl.suggestion || "";
        text = friendlyFill(tpl.text, { name: ctx.name || pet.name || "" });
        decision = "need " + selected + " from " + sourceRule + "; suggestion: " + suggestion;
        outcome = {
          need: selected,
          action: selected === "hungry" ? "feed" : selected === "mess" ? "clean" : "play",
          callReason: typeof pet.callReason === "string" ? pet.callReason : "",
          awake: true,
          gaugesChanged: false,
        };
      } else {
        decision = "no need explanation: selected none";
      }
    } else if (kind === "refusal") {
      const action = ctx.action === "feed" ? "feed" : ctx.action === "play" ? "play" : "";
      if (!action) throw new TypeError("refusal explanation action must be feed or play");
      const derived = ctx.derived || deriveFacts(state, facts);
      let refusal = typeof ctx.refusal === "string" ? ctx.refusal
        : action === "feed" ? derived.feedRefusal : derived.playRefusal;
      let key = refusal || "";
      if (key === "locked") key = derived.angel ? "locked-angel" : "locked-egg";
      const tableKey = action + "-" + key;
      const tpl = templates.refusal ? templates.refusal[tableKey] : null;
      if (refusal && tpl && tpl.text) {
        const mapping = {
          "feed-full": ["R09-FEED", ["R09-FEED"]],
          "feed-sleeping": ["R27-SLEEP-EFFECTS", ["R27-SLEEP-EFFECTS"]],
          "feed-resting": ["R60-DAYCARE", ["R60-DAYCARE"]],
          "feed-locked-egg": ["R09-FEED", ["R09-FEED", "R02-PAUSE-CLOCK"]],
          "feed-locked-angel": ["R09-FEED", ["R09-FEED", "R12-ANGEL"]],
          "play-hungry": ["R31-REFUSE-PLAY", ["R31-REFUSE-PLAY", "R10-PLAY-ACTION"]],
          "play-cooldown": ["R42-PLAY-COOLDOWN", ["R42-PLAY-COOLDOWN", "R10-PLAY-ACTION"]],
          "play-sick": ["R10-PLAY-ACTION", ["R10-PLAY-ACTION", "R31-REFUSE-PLAY"]],
          "play-sleeping": ["R27-SLEEP-EFFECTS", ["R27-SLEEP-EFFECTS"]],
          "play-resting": ["R60-DAYCARE", ["R60-DAYCARE"]],
          "play-locked-egg": ["R10-PLAY-ACTION", ["R10-PLAY-ACTION", "R02-PAUSE-CLOCK"]],
          "play-locked-angel": ["R10-PLAY-ACTION", ["R10-PLAY-ACTION", "R12-ANGEL"]],
        };
        const found = mapping[tableKey] || [cfg.rule || "R71-FRIENDLY-EXPLANATIONS", [cfg.rule || "R71-FRIENDLY-EXPLANATIONS"]];
        sourceRule = found[0];
        rules = found[1].slice();
        if (action === "play" && refusal === "hungry" && traitBonus(pet, facts, "playRefuseDelta") !== 0) {
          rules.push("R34-TRAIT-EFFECTS");
        }
        active = true;
        code = "refusal-" + tableKey;
        icon = tpl.icon || "";
        suggestion = tpl.suggestion || "";
        text = friendlyFill(tpl.text, { name: ctx.name || pet.name || "" });
        decision = "refused " + action + " under " + sourceRule + " with " + refusal +
          "; actual outcome: nothing changed";
        outcome = {
          accepted: false,
          changed: false,
          action: action,
          refusal: refusal,
          careDelta: 0,
          joyDelta: 0,
          fullnessDelta: 0,
          timerDelta: 0,
          gaugesChanged: false,
        };
      } else {
        decision = "no refusal explanation: " + action + " is not refused";
      }
    } else {
      const event = ctx.event;
      if (!event || event.type !== "evolve") {
        throw new TypeError("evolution explanation needs an evolve event");
      }
      const fromStage = event.from || "";
      const toStage = event.stage || "";
      const traitFacts = facts.traits && facts.traits[fromStage] && event.grade
        ? facts.traits[fromStage][event.grade] : null;
      const effect = ctx.effect && typeof ctx.effect === "object"
        ? ctx.effect
        : traitFacts && traitFacts.effect ? traitFacts.effect : {};
      const effectType = effect.type || "default";
      const evo = templates.evolution || {};
      let tpl = null;
      let branch = "";
      if (effectType === "careCushion") {
        const nominal = Number.isFinite(effect.amount) ? effect.amount : 0;
        const careBefore = Number.isFinite(event.careBefore) ? event.careBefore : null;
        const careAfter = Number.isFinite(event.careAfter) ? event.careAfter : null;
        let applied = Number.isFinite(event.careApplied) ? event.careApplied
          : careBefore !== null && careAfter !== null ? Math.max(0, careAfter - careBefore) : 0;
        if (!Number.isFinite(applied) || applied < 0) applied = 0;
        const capped = applied < nominal - 1e-9;
        if (applied <= 1e-9) branch = "full";
        else if (capped) branch = "capped";
        else branch = "applied";
        const group = evo.careCushion || {};
        tpl = group[branch] || group.applied || null;
        outcome = {
          stage: toStage,
          from: fromStage,
          trait: event.trait || (traitFacts ? traitFacts.name : ""),
          effectType: effectType,
          careBefore: careBefore,
          careAfter: careAfter,
          careNominal: nominal,
          careApplied: applied,
          careCapped: capped,
          applied: applied,
          capped: capped,
          gaugeChanged: applied > 1e-9,
          gradesChanged: false,
        };
      } else {
        const monarch = toStage === "adult" && event.perfect === true;
        tpl = monarch && evo.adultMonarch ? evo.adultMonarch : evo[effectType] || evo.default || null;
        outcome = {
          stage: toStage,
          from: fromStage,
          trait: event.trait || (traitFacts ? traitFacts.name : ""),
          effectType: effectType,
          effectAmount: Number.isFinite(effect.amount) ? effect.amount : null,
          effectIntervalSeconds: Number.isFinite(effect.intervalSeconds) ? effect.intervalSeconds : null,
          effectJoyGain: Number.isFinite(effect.joyGain) ? effect.joyGain : null,
          perfect: !!event.perfect,
          applied: null,
          capped: false,
          gradesChanged: false,
        };
      }
      if (tpl && tpl.text) {
        active = true;
        code = "evolution-" + effectType + (branch ? "-" + branch : "");
        sourceRule = "R05-GROW-STAGE";
        rules = ["R05-GROW-STAGE", "R34-TRAIT-EFFECTS"];
        icon = tpl.icon || "";
        suggestion = tpl.suggestion || "";
        text = friendlyFill(tpl.text, {
          name: ctx.name || pet.name || "",
          stage: toStage === "adult" ? "All grown up" : "New stage",
        });
        decision = "evolution to " + toStage + " under R05-GROW-STAGE and R34-TRAIT-EFFECTS; trait " +
          (event.trait || outcome.trait || "") + "; actual " +
          (effectType === "careCushion"
            ? "care applied " + outcome.careApplied + " of nominal " + outcome.careNominal +
              (outcome.careCapped ? " (capped)" : "")
            : "effect " + effectType);
      } else {
        decision = "no evolution explanation: missing template";
      }
    }

    const result = Object.assign({}, common, {
      code: active ? code : "",
      active: active,
      sourceRule: active ? sourceRule : "",
      rules: active ? rules.slice() : [],
      icon: active ? icon : "",
      text: active ? text : "",
      suggestion: active ? suggestion : "",
      decision: active ? decision : (decision || "no friendly explanation"),
      outcome: active ? outcome : {},
    });
    if (ctx.trace) {
      const traceTime = ctx.trace && typeof ctx.trace.now === "function" ? ctx.trace.now()
        : Number.isFinite(ctx.time) ? ctx.time : 0;
      addTrace(ctx.trace, {
        time: traceTime,
        mode: ctx.mode || "explanation",
        ruleRef: "descriptive",
        rule: result.rule,
        phase: "friendly-explanation",
        inputs: {
          kind: kind,
          code: result.code,
          sourceRule: result.sourceRule,
          active: active,
        },
        evaluated: result.rules.map(function (id) { return { path: "rule", value: id }; }),
        decision: result.decision,
        changes: {
          active: active,
          kind: kind,
          code: result.code,
          sourceRule: result.sourceRule,
          saved: false,
          gaugesChanged: false,
          gradesChanged: false,
        },
      });
    }
    return result;
  }

  // R67 (Issue #55): expressive emotions derived from existing needs, context
  // and experience. These helpers are pure and deterministic, never save a
  // mood, never change care, Joy or grades, and never hide an urgent cue. A
  // calm awake healthy pet shows content, curious when its learned favorite is
  // the plant, or excited when its learned favorite is an active game and Joy
  // is high. Egg, angel, daycare, sick, sleep, hunger, mess and boredom keep
  // their existing cues and show no expressive emotion.
  function emotionFacts(facts) {
    if (!facts || !facts.petEmotions) throw new TypeError("pet emotions need rule facts");
    return facts.petEmotions;
  }

  function emotionNumber(value, fallback) {
    return typeof value === "number" && Number.isFinite(value) ? value : fallback;
  }

  function emotionList(value) {
    return Array.isArray(value) ? value.slice() : [];
  }

  function petLineageForEmotion(pet, facts) {
    if (pet.lineage && facts.lineages && facts.lineages[pet.lineage]) return pet.lineage;
    const lineages = facts.lineages || {};
    for (const key of Object.keys(lineages)) {
      if (lineages[key].egg === pet.egg) return key;
    }
    return "";
  }

  // Infer one emotion for the current pet state. The result has emotion ""
  // when an urgent or quiet cue takes priority; that cue stays on screen.
  function inferEmotion(state, facts, context) {
    if (!state || !state.pet) throw new TypeError("pet emotion needs a pet");
    const cfg = emotionFacts(facts);
    const pet = state.pet;
    const ctx = context || {};
    const care = emotionNumber(state.care, 0);
    const joy = emotionNumber(state.joy, 0);
    const stage = pet.stage;
    const stageFacts = facts.stages && facts.stages[stage];
    const careWarn = facts.gauges && facts.gauges.care && Number.isFinite(facts.gauges.care.warnBelow)
      ? facts.gauges.care.warnBelow : 30;
    const joyWarn = facts.gauges && facts.gauges.joy && Number.isFinite(facts.gauges.joy.warnBelow)
      ? facts.gauges.joy.warnBelow : 30;
    const excitedMinJoy = Math.max(joyWarn, emotionNumber(cfg.excitedMinJoy, 60));
    const curiousMinJoy = Math.max(joyWarn, emotionNumber(cfg.curiousMinJoy, 30));
    const activeActs = emotionList(cfg.activeFavoriteActivities);
    const curiousActs = emotionList(cfg.curiousFavoriteActivities);
    const lineage = petLineageForEmotion(pet, facts);
    const favorite = preferredActivity(pet.preferences, facts, lineage);
    const derived = deriveFacts(state, facts);
    let suppressed = "";
    let reason = "";
    if (derived.egg) {
      suppressed = "egg";
      reason = "egg shows no emotion";
    } else if (derived.angel) {
      suppressed = "angel";
      reason = "angel shows no emotion";
    } else if (derived.resting) {
      suppressed = "daycare";
      reason = "daycare rest shows no emotion";
    } else if (derived.sick) {
      suppressed = "sick";
      reason = "sick cue stays first";
    } else if (derived.sleeping) {
      suppressed = "asleep";
      reason = "sleep shows no emotion";
    } else if (derived.hungry) {
      suppressed = "hungry";
      reason = "hungry cue stays first";
    } else if (derived.messy) {
      suppressed = "mess";
      reason = "mess cue stays first";
    } else if (derived.bored) {
      suppressed = "bored";
      reason = "bored cue stays first";
    }
    let emotion = "";
    if (!suppressed) {
      if (activeActs.indexOf(favorite) >= 0 && joy >= excitedMinJoy) {
        emotion = "excited";
        reason = "favorite " + favorite + " and joy " + joy + " >= " + excitedMinJoy;
      } else if (curiousActs.indexOf(favorite) >= 0 && joy >= curiousMinJoy) {
        emotion = "curious";
        reason = "favorite " + favorite + " and joy " + joy + " >= " + curiousMinJoy;
      } else {
        emotion = "content";
        reason = "calm awake pet with care " + care + " >= " + careWarn +
          " and joy " + joy + " >= " + joyWarn;
      }
    }
    const active = emotion !== "";
    const words = cfg.words && typeof cfg.words === "object" ? cfg.words : {};
    const poses = cfg.poses && typeof cfg.poses === "object" ? cfg.poses : {};
    const word = active && typeof words[emotion] === "string" ? words[emotion] : "";
    const pose = active && typeof poses[emotion] === "string" ? poses[emotion] : "";
    const urgent = suppressed === "sick" || suppressed === "hungry" ||
      suppressed === "mess" || suppressed === "bored";
    if (ctx.trace) {
      const traceTime = ctx.trace && typeof ctx.trace.now === "function" ? ctx.trace.now()
        : Number.isFinite(ctx.time) ? ctx.time : 0;
      addTrace(ctx.trace, {
        time: traceTime,
        mode: "emotion",
        ruleRef: "descriptive",
        rule: "R67-PET-EMOTIONS",
        phase: "pet-emotions",
        inputs: {
          stage: stage,
          care: care,
          joy: joy,
          asleep: derived.observed.asleep,
          dirty: derived.observed.dirty,
          daycare: derived.resting,
          lineage: lineage,
          favorite: favorite,
        },
        evaluated: [
          { path: "facts.gauges.care.warnBelow", value: careWarn },
          { path: "facts.gauges.joy.warnBelow", value: joyWarn },
          { path: "facts.petEmotions.excitedMinJoy", value: excitedMinJoy },
          { path: "facts.petEmotions.curiousMinJoy", value: curiousMinJoy },
          { path: "facts.petEmotions.activeFavoriteActivities", value: activeActs },
          { path: "facts.petEmotions.curiousFavoriteActivities", value: curiousActs },
        ],
        decision: active
          ? "emotion " + emotion + ": " + reason
          : "no expressive emotion: " + suppressed + " (" + reason + ")",
        changes: {
          emotion: emotion,
          suppressed: suppressed,
          active: active,
          word: word,
          pose: pose,
          saved: false,
          gaugesChanged: false,
          gradesChanged: false,
        },
      });
    }
    return {
      emotion: emotion,
      active: active,
      suppressed: suppressed,
      urgent: urgent,
      reason: reason,
      favorite: favorite,
      word: word,
      pose: pose,
      saved: false,
      gaugesChanged: false,
      gradesChanged: false,
    };
  }

  // R68 (Issue #56): optional activities the pet starts itself. chooseIntention()
  // is pure and deterministic: it scores the eligible intentions rest, explore
  // and invite-play from needs (sleepiness, Care, Joy) and the learned favorite,
  // then picks the highest score with a fixed tie-break order. It honours a
  // cooldown, never hides an urgent cue, never changes care, Joy, grades, timers
  // or preferences, and joining an invitation gives no reward.
  function initiativeFacts(facts) {
    if (!facts || !facts.petInitiative) throw new TypeError("pet initiative needs rule facts");
    return facts.petInitiative;
  }

  function initiativeBase(cfg, intention, fallback) {
    const raw = cfg.baseScores && typeof cfg.baseScores === "object" ? cfg.baseScores[intention] : undefined;
    const value = emotionNumber(raw, fallback);
    return Math.max(0, value);
  }

  function initiativeFavoriteBonus(cfg, intention, favorite) {
    const map = cfg.favoriteActivities;
    const acts = map && typeof map === "object" && Array.isArray(map[intention]) ? map[intention] : [];
    return acts.indexOf(favorite) >= 0 ? Math.max(0, emotionNumber(cfg.favoriteBonus, 0)) : 0;
  }

  function chooseIntention(state, facts, context) {
    if (!state || !state.pet) throw new TypeError("pet initiative needs a pet");
    const cfg = initiativeFacts(facts);
    const pet = state.pet;
    const ctx = context || {};
    const care = emotionNumber(state.care, 0);
    const joy = emotionNumber(state.joy, 0);
    const stage = pet.stage;
    const stageFacts = facts.stages && facts.stages[stage];
    const careWarn = facts.gauges && facts.gauges.care && Number.isFinite(facts.gauges.care.warnBelow)
      ? facts.gauges.care.warnBelow : 30;
    const joyWarn = facts.gauges && facts.gauges.joy && Number.isFinite(facts.gauges.joy.warnBelow)
      ? facts.gauges.joy.warnBelow : 30;
    const intentions = emotionList(cfg.intentions);
    const orderBase = Array.isArray(cfg.tieBreak) && cfg.tieBreak.length ? emotionList(cfg.tieBreak) : intentions;
    const order = orderBase.filter(function (name) { return intentions.indexOf(name) >= 0; });
    for (let i = 0; i < intentions.length; i += 1) {
      if (order.indexOf(intentions[i]) < 0) order.push(intentions[i]);
    }
    const lineage = petLineageForEmotion(pet, facts);
    const favorite = preferredActivity(pet.preferences, facts, lineage);
    const derived = deriveFacts(state, facts);
    const cooldown = Math.max(0, emotionNumber(ctx.cooldown, 0));
    const busy = ctx.busy === true;
    const sleep = facts.sleep || {};
    const sleepyAfter = emotionNumber(sleep.sleepyAfterAwakeSeconds, 0);
    const sleepiness = emotionNumber(pet.sleepiness, 0);
    const restMin = sleepyAfter * emotionNumber(cfg.restSleepyRatio, 0.6);
    const veryMin = sleepyAfter * emotionNumber(cfg.verySleepyRatio, 0.85);
    const restExtra = Math.max(0, emotionNumber(cfg.restExtraScore, 0));
    const exploreStages = emotionList(cfg.exploreStages);
    const lowJoyBelow = emotionNumber(cfg.lowJoyBelow, 50);
    const lowJoyBonus = Math.max(0, emotionNumber(cfg.lowJoyBonus, 0));
    const playCooldown = emotionNumber(pet.playCooldown, 0);
    const playReady = !!(stageFacts && stageFacts.playAllowed) && playCooldown <= 0;
    let suppressed = "";
    let reason = "";
    if (derived.egg) {
      suppressed = "egg";
      reason = "egg shows no invitation";
    } else if (derived.angel) {
      suppressed = "angel";
      reason = "angel shows no invitation";
    } else if (derived.resting) {
      suppressed = "daycare";
      reason = "daycare rest shows no invitation";
    } else if (derived.sick) {
      suppressed = "sick";
      reason = "sick cue stays first";
    } else if (derived.sleeping) {
      suppressed = "asleep";
      reason = "sleep takes priority";
    } else if (derived.hungry) {
      suppressed = "hungry";
      reason = "hungry cue stays first";
    } else if (derived.messy) {
      suppressed = "mess";
      reason = "mess cue stays first";
    } else if (derived.bored) {
      suppressed = "bored";
      reason = "bored cue stays first";
    } else if (busy) {
      suppressed = "busy";
      reason = "player activity is in progress";
    }
    const eligible = {};
    const scores = {};
    const why = {};
    eligible.rest = sleepyAfter > 0 && !!(stageFacts && stageFacts.feedAllowed) && sleepiness >= restMin;
    scores.rest = eligible.rest ? initiativeBase(cfg, "rest", 2) + (sleepiness >= veryMin ? restExtra : 0) : 0;
    why.rest = eligible.rest
      ? "sleepiness " + sleepiness + " >= " + restMin + (sleepiness >= veryMin ? " (very sleepy)" : "")
      : "not sleepy enough";
    eligible.explore = exploreStages.indexOf(stage) >= 0;
    scores.explore = eligible.explore
      ? initiativeBase(cfg, "explore", 1) + initiativeFavoriteBonus(cfg, "explore", favorite) : 0;
    why.explore = eligible.explore
      ? "plant is available and the favorite is " + favorite
      : "plant is not available at this stage";
    eligible["invite-play"] = playReady;
    scores["invite-play"] = eligible["invite-play"]
      ? initiativeBase(cfg, "invite-play", 1) + initiativeFavoriteBonus(cfg, "invite-play", favorite) +
        (joy < lowJoyBelow ? lowJoyBonus : 0)
      : 0;
    why["invite-play"] = eligible["invite-play"]
      ? "Play is ready, Joy is " + joy + " and the favorite is " + favorite
      : "Play is not ready at this stage or on cooldown";
    const candidates = order.map(function (name) {
      return { intention: name, eligible: !!eligible[name], score: scores[name] || 0, reason: why[name] || "" };
    });
    const ready = cooldown <= 0;
    let intention = "";
    let active = false;
    let pickReason = "";
    if (suppressed) {
      pickReason = suppressed + " takes priority (" + reason + ")";
    } else if (!ready) {
      pickReason = "cooldown " + cooldown + " s left";
    } else {
      let bestScore = -1;
      for (let i = 0; i < order.length; i += 1) {
        const name = order[i];
        if (!eligible[name]) continue;
        if (scores[name] > bestScore) {
          bestScore = scores[name];
          intention = name;
        }
      }
      if (intention) {
        active = true;
        pickReason = "choose " + intention + " (score " + bestScore + ") with tie-break " + order.join(", ");
      } else {
        pickReason = "no eligible intention";
      }
    }
    const prompts = cfg.prompts && typeof cfg.prompts === "object" ? cfg.prompts : {};
    const messages = cfg.messages && typeof cfg.messages === "object" ? cfg.messages : {};
    const prompt = active && typeof prompts[intention] === "string" ? prompts[intention] : "";
    const message = active && typeof messages[intention] === "string" ? messages[intention] : "";
    const urgent = suppressed === "sick" || suppressed === "hungry" ||
      suppressed === "mess" || suppressed === "bored";
    if (ctx.trace) {
      const traceTime = ctx.trace && typeof ctx.trace.now === "function" ? ctx.trace.now()
        : Number.isFinite(ctx.time) ? ctx.time : 0;
      addTrace(ctx.trace, {
        time: traceTime,
        mode: "initiative",
        ruleRef: "descriptive",
        rule: "R68-PET-INITIATIVE",
        phase: "pet-initiative",
        inputs: {
          stage: stage,
          care: care,
          joy: joy,
          sleepiness: sleepiness,
          asleep: derived.observed.asleep,
          dirty: derived.observed.dirty,
          daycare: derived.resting,
          busy: busy,
          cooldown: cooldown,
          playCooldown: playCooldown,
          lineage: lineage,
          favorite: favorite,
        },
        evaluated: [
          { path: "facts.gauges.care.warnBelow", value: careWarn },
          { path: "facts.gauges.joy.warnBelow", value: joyWarn },
          { path: "facts.sleep.sleepyAfterAwakeSeconds", value: sleepyAfter },
          { path: "facts.petInitiative.restSleepyRatio", value: emotionNumber(cfg.restSleepyRatio, 0.6) },
          { path: "facts.petInitiative.verySleepyRatio", value: emotionNumber(cfg.verySleepyRatio, 0.85) },
          { path: "facts.petInitiative.lowJoyBelow", value: lowJoyBelow },
          { path: "facts.petInitiative.favoriteActivities", value: Object.assign({}, cfg.favoriteActivities || {}) },
          { path: "facts.petInitiative.tieBreak", value: order },
        ],
        decision: active
          ? "invite " + intention + ": " + pickReason
          : "no invitation: " + pickReason,
        changes: {
          intention: intention,
          active: active,
          ready: ready,
          suppressed: suppressed,
          urgent: urgent,
          favorite: favorite,
          scores: Object.assign({}, scores),
          prompt: prompt,
          saved: false,
          rewardsOnJoin: false,
          gaugesChanged: false,
          gradesChanged: false,
        },
      });
    }
    return {
      ok: active,
      intention: intention,
      active: active,
      ready: ready,
      suppressed: suppressed,
      urgent: urgent,
      reason: pickReason,
      favorite: favorite,
      eligible: eligible,
      scores: scores,
      candidates: candidates,
      cooldown: cooldown,
      tieBreak: order,
      prompt: prompt,
      message: message,
      saved: false,
      rewardsOnJoin: false,
      gaugesChanged: false,
      gradesChanged: false,
    };
  }

  function lineageKey(pet, facts) {
    if (pet.lineage && facts.lineages[pet.lineage]) return pet.lineage;
    for (const key of Object.keys(facts.lineages)) {
      if (facts.lineages[key].egg === pet.egg) return key;
    }
    throw new Error("unknown lineage for egg " + pet.egg);
  }

  function formId(stage, lineage, path) {
    return [stage, lineage].concat(path).join("-");
  }

  function gradeFor(average, facts) {
    const mins = facts.grades.minimumAverageCare;
    return facts.grades.scale.find((grade) => average >= mins[grade]) || "poor";
  }

  function stageAverage(pet, care) {
    return pet.careTime > 0 ? pet.careSum / pet.careTime : care;
  }

  function traitBonus(pet, facts, type) {
    let total = 0;
    for (const key of facts.progression.traitStages) {
      const grade = pet.grades && pet.grades[key];
      const effect = grade && facts.traits[key] && facts.traits[key][grade]
        ? facts.traits[key][grade].effect
        : null;
      if (effect && effect.type === type) total += effect.amount || 0;
    }
    return total;
  }

  function traitEffectFor(pet, facts, type) {
    for (const key of facts.progression.traitStages) {
      const grade = pet.grades && pet.grades[key];
      const effect = grade && facts.traits[key] && facts.traits[key][grade]
        ? facts.traits[key][grade].effect
        : null;
      if (effect && effect.type === type) return effect;
    }
    return null;
  }

  // Issue #36: first executable rule pilot. Only R20-MESS-DRAIN is represented
  // here. The definition is plain data and the evaluator uses a small, fixed
  // set of JavaScript operations. It never parses prose or evaluates code.
  const RULE_DEFINITIONS = {
    "R20-MESS-DRAIN": {
      id: "R20-MESS-DRAIN",
      phase: "mess",
      after: "decay",
      before: "digest",
      conditions: [
        { op: "isTrue", path: "pet.dirty" },
        { op: "isFalse", path: "pet.asleep" },
        { op: "oneOf", path: "pet.stage", values: ["baby", "child", "teen", "adult"] },
        { op: "gt", left: "joy", right: "facts.gauges.joy.min" },
      ],
      effect: {
        op: "subtractClamped",
        target: "joy",
        rate: "facts.mess.joyDecayExtraPerSecond",
        floor: "facts.gauges.joy.min",
      },
    },
  };

  function readPath(source, path) {
    const parts = path.split(".");
    let value = source;
    for (let i = 0; i < parts.length; i += 1) {
      if (value === null || value === undefined) return undefined;
      value = value[parts[i]];
    }
    return value;
  }

  function conditionText(condition, env) {
    switch (condition.op) {
      case "isTrue": return condition.path + " is true";
      case "isFalse": return condition.path + " is false";
      case "oneOf": return condition.path + " is one of " + condition.values.join(", ");
      case "gt": return condition.left + " > " + condition.right +
        " (" + readPath(env, condition.right) + ")";
      default: throw new Error("unknown rule condition op " + condition.op);
    }
  }

  function checkCondition(condition, env) {
    switch (condition.op) {
      case "isTrue": return readPath(env, condition.path) === true;
      case "isFalse": return readPath(env, condition.path) === false;
      case "oneOf": return condition.values.indexOf(readPath(env, condition.path)) >= 0;
      case "gt": return readPath(env, condition.left) > readPath(env, condition.right);
      default: throw new Error("unknown rule condition op " + condition.op);
    }
  }

  function evaluateRule(definition, env) {
    const conditions = definition.conditions.map((condition) => {
      const text = conditionText(condition, env);
      return { text: text, passed: checkCondition(condition, env) };
    });
    const failed = conditions.find((item) => !item.passed) || null;
    return {
      id: definition.id,
      phase: definition.phase,
      matched: !failed,
      failed: failed ? failed.text : null,
      conditions: conditions.map((item) => ({ condition: item.text, passed: item.passed })),
    };
  }

  function applyRuleEffect(effect, env, elapsed) {
    if (effect.op !== "subtractClamped") {
      throw new Error("unknown rule effect op " + effect.op);
    }
    const before = readPath(env, effect.target);
    const rate = readPath(env, effect.rate);
    const floor = readPath(env, effect.floor);
    const after = Math.max(floor, before - rate * elapsed);
    return {
      target: effect.target,
      before: before,
      after: after,
      delta: after - before,
      rate: rate,
      floor: floor,
    };
  }

  function describeRule(id, facts) {
    const definition = RULE_DEFINITIONS[id];
    if (!definition) throw new Error("unknown executable rule " + id);
    const env = { facts: facts };
    const effect = definition.effect;
    if (effect.op !== "subtractClamped") {
      throw new Error("unknown rule effect op " + effect.op);
    }
    return {
      id: definition.id,
      phase: definition.phase,
      when: definition.conditions.map((condition) => conditionText(condition, env)),
      then: [
        "phase " + definition.phase + ": " + effect.target + " -= " + effect.rate +
          " (" + readPath(env, effect.rate) + ") * elapsed, clamped at " + effect.floor +
          " (" + readPath(env, effect.floor) + "), after " + definition.after +
          " and before " + definition.before,
      ],
    };
  }

  function hatch(state, facts, events, trace, timerBeforeHatch) {
    const pet = state.pet;
    const key = lineageKey(pet, facts);
    const lineage = facts.lineages[key];
    pet.lineage = key;
    pet.stage = "baby";
    pet.sprite = lineage.baby;
    pet.timer = facts.stages.baby.playSeconds;
    pet.grades = { baby: null, child: null, teen: null };
    pet.path = [];
    pet.careSum = 0;
    pet.careTime = 0;
    pet.zeroTime = 0; // R13: the egg has no sick clock, so a new baby starts at 0.
    pet.stuffyTimer = 0;
    pet.stagePlayed = false;
    pet.shyBonus = false;
    pet.giftTimer = 0;
    pet.memorial = null; // R39: the memory card shows on the egg only.
    pet.perfect = false;
    events.push({ type: "hatch", stage: pet.stage, sprite: pet.sprite });
    if (trace) {
      trace({
        rule: "R04-EGG-HATCH",
        phase: "hatch",
        inputs: { stage: "egg", timerBefore: timerBeforeHatch, age: pet.age },
        evaluated: [
          { path: "facts.lineages." + key + ".baby", value: lineage.baby },
          { path: "facts.stages.baby.playSeconds", value: facts.stages.baby.playSeconds },
        ],
        decision: "hatch timer <= 0: egg becomes baby",
        changes: {
          stage: pet.stage,
          sprite: pet.sprite,
          timer: pet.timer,
          path: pet.path.slice(),
          grades: Object.assign({}, pet.grades),
          memorial: pet.memorial,
        },
      });
    }
  }

  function evolve(state, facts, fromStage, events, trace) {
    const pet = state.pet;
    const lineage = lineageKey(pet, facts);
    pet.lineage = lineage;
    const careSumUsed = pet.careSum;
    const careTimeUsed = pet.careTime;
    const careBeforeCushion = state.care;
    const average = stageAverage(pet, state.care);
    const grade = gradeFor(average, facts);
    const trait = facts.traits[fromStage][grade];
    const learned = trait.effect;
    const threshold = Object.prototype.hasOwnProperty.call(facts.grades.minimumAverageCare, grade)
      ? facts.grades.minimumAverageCare[grade]
      : null;
    pet.grades[fromStage] = grade;
    pet.path.push(grade);

    // R34: Shy Start adds its one-time Care cushion when the trait is learned.
    let careApplied = 0;
    if (learned.type === "careCushion") {
      state.care = Math.min(facts.gauges.care.max, state.care + learned.amount);
      careApplied = state.care - careBeforeCushion;
      pet.shyBonus = true;
    }

    if (fromStage === "baby") {
      pet.stage = "child";
      pet.sprite = formId("child", lineage, pet.path);
    } else if (fromStage === "child") {
      pet.stage = "teen";
      pet.sprite = formId("teen", lineage, pet.path);
    } else {
      pet.stage = "adult";
      pet.perfect = pet.path.every((gradeKey) => gradeKey === "good");
      pet.sprite = pet.perfect ? facts.special.monarch.sprite : formId("adult", lineage, pet.path);
    }
    pet.timer = facts.stages[pet.stage].playSeconds || 0;
    pet.careSum = 0;
    pet.careTime = 0;
    // R13: the sick clock keeps counting across a stage change; growth does not reset it.
    pet.stagePlayed = false;
    events.push({
      type: "evolve",
      from: fromStage,
      stage: pet.stage,
      grade: grade,
      trait: trait.name,
      sprite: pet.sprite,
      perfect: !!pet.perfect,
      // R71: actual outcome metadata for friendly explanations; no rule or gauge changes.
      careBefore: careBeforeCushion,
      careAfter: state.care,
      careNominal: learned.type === "careCushion" ? learned.amount : 0,
      careApplied: careApplied,
      careCapped: learned.type === "careCushion" && careApplied < learned.amount,
    });
    if (trace) {
      trace({
        rule: "R05-GROW-STAGE",
        phase: "growth",
        inputs: {
          stage: fromStage,
          careSum: careSumUsed,
          careTime: careTimeUsed,
          average: average,
          threshold: threshold,
          thresholds: Object.assign({}, facts.grades.minimumAverageCare),
          careBeforeCushion: careBeforeCushion,
        },
        evaluated: [
          { path: "facts.grades.minimumAverageCare", value: Object.assign({}, facts.grades.minimumAverageCare) },
          { path: "facts.grades.scale", value: facts.grades.scale.slice() },
          { path: "facts.traits." + fromStage + "." + grade, value: { name: trait.name, effect: Object.assign({}, learned) } },
          { path: "facts.stages." + pet.stage + ".playSeconds", value: pet.timer },
        ],
        decision: "average care " + average + " meets threshold " + threshold +
          " -> grade " + grade + "; learned trait " + trait.name + " (" + learned.type + ")",
        changes: {
          grade: grade,
          learnedTrait: trait.name,
          traitEffect: Object.assign({}, learned),
          stage: pet.stage,
          sprite: pet.sprite,
          path: pet.path.slice(),
          timer: pet.timer,
          careSum: pet.careSum,
          careTime: pet.careTime,
          care: state.care,
          careDelta: state.care - careBeforeCushion,
          shyBonus: pet.shyBonus,
          perfect: !!pet.perfect,
        },
      });
    }
  }

  // Advance one Play tick in R13 order: R08 decay, R20 mess Joy, R25 digest,
  // R36 stuffy, R42 cooldown, R06 Care sample, R05 growth, then R11 sickness,
  // R12 angel, R26-R28 sleep, R34 gift and R22-R24/R56 attention and mess calls. The page
  // applies the returned events as UI, save and sound side effects.
  function step(state, facts, elapsed, context) {
    if (!state || !state.pet) throw new TypeError("simulation state needs a pet");
    if (!facts || !facts.stages) throw new TypeError("simulation needs rule facts");
    if (!Number.isFinite(elapsed) || elapsed < 0) {
      throw new TypeError("elapsed time must be a non-negative finite number");
    }
    const ctx = context || {};
    const offline = ctx.offline === true;
    const mode = offline ? "offline" : "live";
    const next = cloneState(state);
    const pet = next.pet;
    const events = [];
    // R60: daycare freezes the whole pet: no tick, no events and no time passing.
    if (pet.daycare === true) return { state: next, events };
    // R56: dirty awake time is optional in older states and capped at the threshold.
    if (!Number.isFinite(pet.messAwakeTime)) pet.messAwakeTime = 0;
    pet.messAwakeTime = Math.max(0, Math.min(facts.mess.callAfterAwakeSeconds || 0, pet.messAwakeTime));
    if (elapsed === 0 || pet.stage === "angel") return { state: next, events };
    if (!Number.isFinite(next.care) || !Number.isFinite(next.joy)) {
      throw new TypeError("simulation state needs finite care and joy");
    }
    if (!facts.stages[pet.stage]) throw new Error("unknown stage " + pet.stage);
    if (!facts.stages[pet.stage].feedAllowed) pet.messAwakeTime = 0;
    const traceRecord = ctx.trace ? makeStepTrace(ctx.trace, elapsed, mode, ctx) : null;

    if (pet.stage === "egg") {
      // R03/R04: the egg needs no care. It only waits to hatch.
      const timerBefore = pet.timer;
      const ageBefore = pet.age;
      pet.age += elapsed;
      const paused = offline && facts.offline.pauseGrowth;
      // R47: the hatch timer pauses offline; an egg left closed stays an egg.
      if (!offline || !facts.offline.pauseGrowth) pet.timer -= elapsed;
      const hatchNow = !paused && pet.timer <= 0;
      if (traceRecord) {
        traceRecord({
          rule: "R03-EGG-QUIET",
          phase: "egg",
          inputs: { stage: "egg", timerBefore: timerBefore, ageBefore: ageBefore, elapsed: elapsed },
          evaluated: [
            { path: "facts.offline.pauseGrowth", value: facts.offline.pauseGrowth },
            { path: "facts.stages.egg.playSeconds", value: facts.stages.egg.playSeconds },
          ],
          decision: hatchNow
            ? "hatch timer reached 0; hatch follows R04"
            : paused ? "offline growth paused: egg waits" : "egg waits for hatch timer",
          changes: { age: pet.age, timer: pet.timer, hatched: hatchNow },
        });
      }
      if (hatchNow) hatch(next, facts, events, traceRecord, timerBefore);
      return { state: next, events };
    }

    const stageFacts = facts.stages[pet.stage];
    const asleep = pet.asleep === true;
    const ageBefore = pet.age;
    const careBefore = next.care;
    const joyBefore = next.joy;
    pet.age += elapsed; // R39: lifespan counts every Play second from the new egg.

    // R08/R27 decay runs before R06 care sampling and growth (R13).
    const decay = facts.play.careDecayPerSecond *
      (asleep ? facts.sleep.careDecayMultiplier : 1) *
      (offline ? facts.offline.careDecayMultiplier : 1);
    let joyDecayRate = 0;
    let joyTraitDelta = 0;
    if (next.care > 0) next.care = Math.max(facts.gauges.care.min, next.care - decay * elapsed);
    if (!asleep && next.joy > 0) {
      joyTraitDelta = traitBonus(pet, facts, "joyDecayDelta");
      joyDecayRate = facts.play.joyDecayPerSecond + joyTraitDelta;
      next.joy = Math.max(facts.gauges.joy.min, next.joy - joyDecayRate * elapsed);
    }
    if (traceRecord) {
      traceRecord({
        rule: "R08-DECAY",
        phase: "decay",
        inputs: {
          careBefore: careBefore,
          joyBefore: joyBefore,
          asleep: asleep,
          offline: offline,
          elapsed: elapsed,
          traitJoyDecayDelta: joyTraitDelta,
        },
        evaluated: [
          { path: "facts.play.careDecayPerSecond", value: facts.play.careDecayPerSecond },
          { path: "facts.sleep.careDecayMultiplier", value: facts.sleep.careDecayMultiplier },
          { path: "facts.offline.careDecayMultiplier", value: facts.offline.careDecayMultiplier },
          { path: "facts.play.joyDecayPerSecond", value: facts.play.joyDecayPerSecond },
          { path: "traitBonus(facts, 'joyDecayDelta')", value: joyTraitDelta },
        ],
        decision: asleep
          ? "asleep: Care decays; Joy decay paused"
          : "decay runs before sampling: Care and Joy decay",
        changes: {
          age: pet.age,
          care: next.care,
          careDelta: next.care - careBefore,
          joy: next.joy,
          joyDelta: next.joy - joyBefore,
          careDecayPerSecond: decay,
          joyDecayPerSecond: joyDecayRate,
        },
      });
    }

    // R20 (Issue #36): the structured rule is evaluated once per hatched tick
    // and its effect is applied once. The old inline drain is gone.
    const r20 = RULE_DEFINITIONS["R20-MESS-DRAIN"];
    const joyBeforeMess = next.joy;
    const ruleEnv = {
      pet: { dirty: !!pet.dirty, asleep: asleep, stage: pet.stage },
      joy: joyBeforeMess,
      facts: facts,
    };
    const evaluation = evaluateRule(r20, ruleEnv);
    if (evaluation.matched) {
      const outcome = applyRuleEffect(r20.effect, ruleEnv, elapsed);
      next.joy = outcome.after;
    }
    if (traceRecord) {
      const messRate = facts.mess.joyDecayExtraPerSecond;
      const messFloor = facts.gauges.joy.min;
      traceRecord({
        rule: r20.id,
        ruleRef: "executable",
        phase: r20.phase,
        inputs: {
          dirty: !!pet.dirty,
          asleep: asleep,
          stage: pet.stage,
          joyBefore: joyBeforeMess,
          elapsed: elapsed,
          offline: offline,
        },
        evaluated: [
          { path: r20.effect.rate, value: messRate },
          { path: r20.effect.floor, value: messFloor },
        ],
        decision: evaluation.matched
          ? "dirty awake stage " + pet.stage + ": extra Joy drain " + messRate +
            "/s applies (floor " + messFloor + ")"
          : "no extra Joy drain: " + evaluation.failed + " failed",
        changes: { joy: next.joy, joyDelta: next.joy - joyBeforeMess },
      });
    }

    // R25 digest: fullness turns into Care over time, awake or asleep.
    if (stageFacts.feedAllowed && pet.fullness > 0) {
      const fullnessBefore = pet.fullness;
      const careBeforeDigest = next.care;
      const digested = Math.min(pet.fullness, facts.stomach.digestPerSecond * elapsed);
      pet.fullness = Math.max(0, pet.fullness - digested);
      next.care = Math.min(facts.gauges.care.max, next.care + digested);
      if (traceRecord) {
        traceRecord({
          rule: "R25-DIGEST",
          phase: "digest",
          inputs: { fullnessBefore: fullnessBefore, careBefore: careBeforeDigest, elapsed: elapsed },
          evaluated: [
            { path: "facts.stomach.digestPerSecond", value: facts.stomach.digestPerSecond },
            { path: "facts.gauges.care.max", value: facts.gauges.care.max },
          ],
          decision: "fullness " + fullnessBefore + " -> Care +" + digested,
          changes: {
            fullness: pet.fullness,
            care: next.care,
            careDelta: next.care - careBeforeDigest,
          },
        });
      }
    }

    // R36: the stuffy tummy passes after a short time, awake or asleep.
    if (stageFacts.feedAllowed && pet.stuffyTimer > 0) {
      const stuffyBefore = pet.stuffyTimer;
      pet.stuffyTimer = Math.max(0, pet.stuffyTimer - elapsed);
      if (traceRecord) {
        traceRecord({
          rule: "R36-STUFFY-TUMMY",
          phase: "stuffy",
          inputs: { stuffyTimerBefore: stuffyBefore, elapsed: elapsed },
          evaluated: [{ path: "facts.stuffy.seconds", value: facts.stuffy.seconds }],
          decision: "stuffy timer counts down",
          changes: { stuffyTimer: pet.stuffyTimer },
        });
      }
    }

    // R42: the Play cooldown counts down while hatched, awake or asleep (and offline).
    if (stageFacts.feedAllowed && pet.playCooldown > 0) {
      const cooldownBefore = pet.playCooldown;
      pet.playCooldown = pet.playCooldown - elapsed;
      if (pet.playCooldown < 1e-6) pet.playCooldown = 0; // snap float noise so Play opens exactly at 0
      if (traceRecord) {
        traceRecord({
          rule: "R42-PLAY-COOLDOWN",
          phase: "cooldown",
          inputs: { playCooldownBefore: cooldownBefore, elapsed: elapsed },
          evaluated: [
            { path: "facts.playLimit.cooldownSeconds", value: facts.playLimit.cooldownSeconds },
          ],
          decision: "Play cooldown counts down",
          changes: { playCooldown: pet.playCooldown },
        });
      }
    }

    if (facts.progression.gradedStages.includes(pet.stage)) {
      const careSumBefore = pet.careSum;
      const careTimeBefore = pet.careTime;
      const timerBeforeSample = pet.timer;
      pet.careSum += next.care * elapsed;
      pet.careTime += elapsed;
      if (traceRecord) {
        traceRecord({
          rule: "R06-AVERAGE-CARE-GRADE",
          phase: "sample",
          inputs: {
            stage: pet.stage,
            care: next.care,
            elapsed: elapsed,
            careSumBefore: careSumBefore,
            careTimeBefore: careTimeBefore,
            timerBefore: timerBeforeSample,
            offline: offline,
          },
          evaluated: [
            { path: "facts.progression.gradedStages", value: facts.progression.gradedStages.slice() },
            { path: "facts.offline.pauseGrowth", value: facts.offline.pauseGrowth },
          ],
          decision: offline && facts.offline.pauseGrowth
            ? "offline: Care sample continues; growth timer paused"
            : "Care sample added before growth check",
          changes: {
            careSum: pet.careSum,
            careTime: pet.careTime,
            average: stageAverage(pet, next.care),
            timer: pet.timer,
          },
        });
      }
      // R47: the stage timer pauses offline; the average still samples Care.
      if (!offline || !facts.offline.pauseGrowth) {
        const fromStage = pet.stage;
        pet.timer -= elapsed;
        if (pet.timer <= 0) evolve(next, facts, fromStage, events, traceRecord);
      } else if (traceRecord && pet.timer <= 0) {
        traceRecord({
          rule: "R47-OFFLINE-GROWTH",
          phase: "growth",
          inputs: { stage: pet.stage, timer: pet.timer, offline: true },
          evaluated: [{ path: "facts.offline.pauseGrowth", value: true }],
          decision: "offline growth paused: no evolution",
          changes: { stage: pet.stage, timer: pet.timer },
        });
      }
    }

    // R11/R12: sickness and the angel clock run after growth and before sleep.
    const zeroTimeBefore = pet.zeroTime;
    if (next.care <= 0) {
      const sickClockRuns = !offline || !facts.offline.pauseSickClock;
      if (sickClockRuns) pet.zeroTime += elapsed;
      if (zeroTimeBefore === 0) {
        events.push({ type: "sick", zeroTime: pet.zeroTime });
      }
      if (traceRecord) {
        traceRecord({
          rule: "R11-SICK",
          phase: "sickness",
          inputs: { care: next.care, zeroTimeBefore: zeroTimeBefore, offline: offline, sickClockRuns: sickClockRuns },
          evaluated: [
            { path: "facts.timers.sickToAngelSeconds", value: facts.timers.sickToAngelSeconds },
            { path: "facts.offline.pauseSickClock", value: facts.offline.pauseSickClock },
          ],
          decision: "Care <= 0: " + (sickClockRuns ? "sick clock continues" : "sick clock paused offline"),
          changes: { zeroTime: pet.zeroTime },
        });
      }
      if (sickClockRuns && pet.zeroTime >= facts.timers.sickToAngelSeconds) {
        const stageBeforeAngel = pet.stage;
        pet.stage = "angel";
        pet.timer = 0;
        pet.dirty = false;
        pet.feedCount = 0;
        pet.messAwakeTime = 0;
        pet.callReason = "";
        pet.callTime = 0;
        pet.callCooldown = 0;
        pet.fullness = 0;
        pet.stuffyTimer = 0;
        pet.playCooldown = 0;
        pet.asleep = false;
        pet.sleepTimer = 0;
        pet.sleepiness = 0;
        pet.stagePlayed = false;
        pet.shyBonus = false;
        pet.giftTimer = 0;
        events.push({ type: "angel", stageBefore: stageBeforeAngel });
        if (traceRecord) {
          traceRecord({
            rule: "R12-ANGEL",
            phase: "angel",
            inputs: { stageBefore: stageBeforeAngel, zeroTimeBefore: zeroTimeBefore, zeroTimeAfter: pet.zeroTime },
            evaluated: [{ path: "facts.timers.sickToAngelSeconds", value: facts.timers.sickToAngelSeconds }],
            decision: "sick clock reached " + facts.timers.sickToAngelSeconds + " s: stage becomes angel",
            changes: { stage: pet.stage, timer: pet.timer, sprite: facts.states.angelSprite, zeroTime: pet.zeroTime },
          });
        }
      }
    } else {
      pet.zeroTime = 0;
      if (zeroTimeBefore > 0 || careBefore <= 0) {
        events.push({ type: "sick-recovered" });
        if (traceRecord) {
          traceRecord({
            rule: "R11-SICK",
            phase: "sickness",
            inputs: { care: next.care, careBeforeStep: careBefore, zeroTimeBefore: zeroTimeBefore },
            evaluated: [{ path: "facts.timers.sickToAngelSeconds", value: facts.timers.sickToAngelSeconds }],
            decision: "Care > 0: sick clock cleared",
            changes: { zeroTime: 0 },
          });
        }
      }
    }

    // R26-R28: sleep runs after growth, sickness and angel.
    const liveStageFacts = facts.stages[pet.stage];
    const asleepBeforeStep = pet.asleep === true;
    const sleepinessBefore = pet.sleepiness;
    const sleepTimerBeforeStep = pet.sleepTimer;
    if (pet.asleep && (!liveStageFacts.feedAllowed || next.care <= 0)) {
      pet.asleep = false;
      pet.sleepTimer = 0;
      pet.sleepiness = 0;
      if (traceRecord) {
        traceRecord({
          rule: "R27-SLEEP-EFFECTS",
          phase: "sleep",
          inputs: { asleepBefore: true, sleepinessBefore: sleepinessBefore, care: next.care },
          evaluated: [{ path: "facts.stages." + pet.stage + ".feedAllowed", value: !!liveStageFacts.feedAllowed }],
          decision: "Care 0 or no feed: wake at once with no Joy penalty",
          changes: { asleep: false, sleepTimer: 0, sleepiness: 0 },
        });
      }
    }
    if (pet.asleep) {
      const joyBeforeRefill = next.joy;
      if (next.joy < facts.gauges.joy.max) {
        next.joy = Math.min(facts.gauges.joy.max, next.joy + facts.sleep.joyRefillPerSecond * elapsed);
      }
      pet.sleepTimer -= elapsed;
      if (pet.sleepTimer <= 0) {
        pet.asleep = false;
        pet.sleepTimer = 0;
        pet.sleepiness = 0;
        const wakeEvent = { type: "wake", cause: "timer" };
        const dreams = facts.dreams || {};
        const joyBeforeDream = next.joy;
        let dreamRoll = null;
        if (Array.isArray(dreams.events) && dreams.events.length > 0) {
          const random = typeof ctx.random === "function" ? ctx.random() : Math.random();
          const sample = Number.isFinite(random) ? Math.min(0.999999999999, Math.max(0, random)) : 0;
          dreamRoll = Math.floor(sample * dreams.events.length);
          wakeEvent.dream = dreams.events[dreamRoll];
          if (wakeEvent.dream === "joy") {
            next.joy = Math.min(facts.gauges.joy.max, next.joy + (dreams.joyGain || 0));
            wakeEvent.joyGain = next.joy - joyBeforeDream;
          }
        }
        events.push(wakeEvent);
        if (traceRecord) {
          traceRecord({
            rule: "R27-SLEEP-EFFECTS",
            phase: "sleep",
            inputs: { sleepTimerBefore: pet.sleepTimer + elapsed, joyBefore: joyBeforeRefill, random: dreamRoll },
            evaluated: [
              { path: "facts.sleep.joyRefillPerSecond", value: facts.sleep.joyRefillPerSecond },
              { path: "facts.dreams.joyGain", value: dreams.joyGain || 0 },
            ],
            decision: "nap timer reached 0: wake and resolve dream " + (wakeEvent.dream || "none") + " before calls",
            changes: {
              asleep: false,
              sleepTimer: 0,
              sleepiness: 0,
              dream: wakeEvent.dream || "",
              joy: next.joy,
              joyDelta: next.joy - joyBeforeRefill,
              dreamJoyDelta: next.joy - joyBeforeDream,
            },
          });
        }
      }
    } else if (liveStageFacts.feedAllowed && next.care > 0) {
      pet.sleepiness = Math.min(facts.sleep.sleepyAfterAwakeSeconds, pet.sleepiness + elapsed);
      if (pet.sleepiness >= facts.sleep.sleepyAfterAwakeSeconds && next.care >= facts.gauges.care.warnBelow) {
        pet.asleep = true;
        pet.sleepTimer = facts.sleep.sleepSeconds + traitBonus(pet, facts, "sleepSecondsDelta");
        pet.sleepiness = 0;
        pet.callReason = "";
        pet.callTime = 0;
        events.push({ type: "sleep", sleepSeconds: pet.sleepTimer });
        if (traceRecord) {
          traceRecord({
            rule: "R26-SLEEP-START",
            phase: "sleep",
            inputs: { sleepiness: facts.sleep.sleepyAfterAwakeSeconds, care: next.care },
            evaluated: [
              { path: "facts.sleep.sleepSeconds", value: facts.sleep.sleepSeconds },
              { path: "facts.sleep.sleepyAfterAwakeSeconds", value: facts.sleep.sleepyAfterAwakeSeconds },
              { path: "traitBonus(facts, 'sleepSecondsDelta')", value: traitBonus(pet, facts, "sleepSecondsDelta") },
            ],
            decision: "sleepiness reached " + facts.sleep.sleepyAfterAwakeSeconds + " s and Care >= " + facts.gauges.care.warnBelow + ": nap starts",
            changes: { asleep: true, sleepTimer: pet.sleepTimer, sleepiness: 0, callReason: "", callTime: 0 },
          });
        }
      }
    }

    // R56: credit only the awake part of the step, including across a sleep transition.
    let awakeElapsed = elapsed;
    if (asleepBeforeStep) {
      awakeElapsed = pet.asleep ? 0 : Math.max(0, elapsed - Math.max(0, sleepTimerBeforeStep));
    } else if (pet.asleep) {
      const awakeUntilSleep = Math.max(0, facts.sleep.sleepyAfterAwakeSeconds - sleepinessBefore);
      awakeElapsed = Math.max(0, Math.min(elapsed, awakeUntilSleep));
    }

    // R34: Kind Heart finds a small gift every interval while awake.
    const gift = traitEffectFor(pet, facts, "gift");
    if (gift && liveStageFacts.feedAllowed && next.care > 0 && !pet.asleep) {
      pet.giftTimer += elapsed;
      if (pet.giftTimer >= gift.intervalSeconds) {
        pet.giftTimer = 0;
        const joyBeforeGift = next.joy;
        const nominalJoyGain = gift.joyGain || 0;
        next.joy = Math.min(facts.gauges.joy.max, joyBeforeGift + nominalJoyGain);
        const appliedJoyGain = next.joy - joyBeforeGift;
        events.push({ type: "gift", joyGain: nominalJoyGain, message: gift.message });
        if (traceRecord) {
          traceRecord({
            rule: "R34-TRAIT-EFFECTS",
            phase: "gift",
            inputs: { giftTimer: gift.intervalSeconds, joy: joyBeforeGift },
            evaluated: [
              { path: "facts.traits.gift.intervalSeconds", value: gift.intervalSeconds },
              { path: "facts.traits.gift.joyGain", value: nominalJoyGain },
            ],
            decision: "Kind Heart gift: Joy +" + appliedJoyGain + " applied (nominal +" + nominalJoyGain + ")",
            changes: { giftTimer: 0, joy: next.joy, joyDelta: appliedJoyGain, nominalJoyGain: nominalJoyGain },
          });
        }
      }
    }

    // R56: dirty awake time builds toward the persistent mess call.
    if (liveStageFacts.feedAllowed && pet.dirty && next.care > 0 && awakeElapsed > 0) {
      pet.messAwakeTime = Math.min(facts.mess.callAfterAwakeSeconds, pet.messAwakeTime + awakeElapsed);
    } else if (!pet.dirty || !liveStageFacts.feedAllowed) {
      pet.messAwakeTime = 0;
    }

    // R22-R24 and R56: attention and mess calls run after growth, sickness, angel and sleep.
    if (liveStageFacts.feedAllowed && next.care > 0 && pet.callCooldown > 0) {
      pet.callCooldown = Math.max(0, pet.callCooldown - elapsed);
    }
    const derivedNow = deriveFacts(next, facts);
    // R70: one resolver decides the attention winner; R22/R56/24 keep their
    // existing state, events and descriptive trace entries for parity.
    const attention = resolveAttention(next, facts, { derived: derivedNow });
    const callReasonBefore = pet.callReason;
    if (!derivedNow.awake) {
      pet.callReason = "";
      pet.callTime = 0;
    } else {
      if (attention.clearedFrom) {
        pet.callReason = "";
        pet.callTime = 0;
      }
      if (attention.action === "start" || attention.action === "replace") {
        const reason = attention.selected;
        const before = attention.action === "replace"
          ? attention.replacedFrom : (attention.clearedFrom || callReasonBefore || "");
        pet.callReason = reason;
        pet.callTime = 0;
        events.push({ type: "call", reason: reason });
        if (traceRecord) {
          if (reason === "mess") {
            const replaced = attention.action === "replace";
            traceRecord({
              rule: "R56-MESS-CALL",
              phase: "call",
              inputs: { dirty: pet.dirty, asleep: pet.asleep, messAwakeTime: pet.messAwakeTime,
                care: next.care, joy: next.joy, callCooldown: pet.callCooldown, callReasonBefore: before },
              evaluated: [
                { path: "facts.mess.callAfterAwakeSeconds", value: facts.mess.callAfterAwakeSeconds },
                { path: "facts.gauges.care.warnBelow", value: facts.gauges.care.warnBelow },
                { path: "facts.gauges.joy.warnBelow", value: facts.gauges.joy.warnBelow },
              ],
              decision: replaced
                ? "mess call replaces the bored call without a sulk (priority mess > bored)"
                : "dirty awake time reached " + facts.mess.callAfterAwakeSeconds + " s: persistent mess call starts",
              changes: { callReason: "mess", callTime: 0, messAwakeTime: pet.messAwakeTime },
            });
          } else if (reason === "hungry" && attention.action === "replace") {
            traceRecord({
              rule: "R22-ATTENTION-CALL",
              phase: "call",
              inputs: { care: next.care, joy: next.joy, callReasonBefore: before,
                messAwakeTime: pet.messAwakeTime },
              evaluated: [
                { path: "facts.gauges.care.warnBelow", value: facts.gauges.care.warnBelow },
                { path: "facts.mess.callAfterAwakeSeconds", value: facts.mess.callAfterAwakeSeconds },
              ],
              decision: "hungry call replaces the " + before + " call (priority hungry > mess > bored)",
              changes: { callReason: "hungry", callTime: 0 },
            });
          } else {
            traceRecord({
              rule: "R22-ATTENTION-CALL",
              phase: "call",
              inputs: { care: next.care, joy: next.joy, callCooldown: pet.callCooldown },
              evaluated: [
                { path: "facts.gauges.care.warnBelow", value: facts.gauges.care.warnBelow },
                { path: "facts.gauges.joy.warnBelow", value: facts.gauges.joy.warnBelow },
              ],
              decision: reason + " call starts",
              changes: { callReason: reason, callTime: 0 },
            });
          }
        }
      } else if (attention.action === "clear") {
        pet.callReason = "";
        pet.callTime = 0;
      } else if (attention.action === "persist") {
        // R56: the mess call persists and never sulks or times out.
        pet.callReason = "mess";
        pet.callTime = 0;
      } else if (attention.action === "keep") {
        pet.callReason = attention.selected;
        pet.callTime += elapsed;
        if (pet.callTime >= facts.attentionCall.giveUpSeconds + traitBonus(pet, facts, "callGiveUpDelta")) {
          const joyBeforeSulk = next.joy;
          const callTimeBeforeSulk = pet.callTime;
          next.joy = Math.max(facts.gauges.joy.min, next.joy - facts.attentionCall.sulkJoyLoss);
          pet.callReason = "";
          pet.callTime = 0;
          pet.callCooldown = facts.attentionCall.cooldownSeconds;
          events.push({ type: "sulk", joyLoss: facts.attentionCall.sulkJoyLoss });
          if (traceRecord) {
            traceRecord({
              rule: "R24-CALL-SULK",
              phase: "call",
              inputs: { callTime: callTimeBeforeSulk, joyBefore: joyBeforeSulk },
              evaluated: [
                { path: "facts.attentionCall.giveUpSeconds", value: facts.attentionCall.giveUpSeconds },
                { path: "facts.attentionCall.sulkJoyLoss", value: facts.attentionCall.sulkJoyLoss },
                { path: "facts.attentionCall.cooldownSeconds", value: facts.attentionCall.cooldownSeconds },
                { path: "traitBonus(facts, 'callGiveUpDelta')", value: traitBonus(pet, facts, "callGiveUpDelta") },
              ],
              decision: "ignored call: Joy -" + facts.attentionCall.sulkJoyLoss + " and cooldown " + facts.attentionCall.cooldownSeconds + " s",
              changes: { callReason: "", callTime: 0, callCooldown: pet.callCooldown, joy: next.joy, joyDelta: next.joy - joyBeforeSulk },
            });
          }
        }
      } else if (!attention.active) {
        pet.callReason = "";
        pet.callTime = 0;
      }
    }
    if (traceRecord) {
      traceRecord({
        rule: attention.rule,
        phase: "attention",
        inputs: attention.inputs,
        evaluated: attention.evaluated,
        decision: attention.decision,
        changes: { callReason: pet.callReason, selected: attention.selected,
          action: attention.action, suppressed: attention.suppressed.slice(),
          blocked: attention.blocked.slice(), saved: false },
      });
    }
    return { state: next, events };
  }

  return {
    step: step,
    gentlePlay: gentlePlay,
    roomToy: roomToy,
    freshHistory: freshHistory,
    normalizeHistory: normalizeHistory,
    recordExperience: recordExperience,
    pickRecall: pickRecall,
    freshPreferences: freshPreferences,
    normalizePreferences: normalizePreferences,
    preferredActivity: preferredActivity,
    recordPreference: recordPreference,
    inferEmotion: inferEmotion,
    chooseIntention: chooseIntention,
    deriveFacts: deriveFacts,
    resolveAttention: resolveAttention,
    explainFriendly: explainFriendly,
    gradeFor: gradeFor,
    stageAverage: stageAverage,
    traitBonus: traitBonus,
    traitEffectFor: traitEffectFor,
    createTrace: createTrace,
    RULE_DEFINITIONS: RULE_DEFINITIONS,
    evaluateRule: evaluateRule,
    applyRuleEffect: applyRuleEffect,
    describeRule: describeRule,
  };
});
