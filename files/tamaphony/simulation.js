// Plain JavaScript simulation for Tamaphony. No DOM, storage, audio or clock.
//
// This first slice owns the start of one Play tick: age, Care and Joy decay,
// mess Joy drain, digestion, stuffy and Play cooldown timers, Care sampling,
// stage growth and the stage grade. The page keeps the rest of the tick for now.
//
// State shape:
//   { pet: { ...game state... }, care: number, joy: number }
//
// step(state, facts, elapsed, context) returns { state, events } and never
// changes the state or facts passed in. context.offline is true during catch-up.
// context.random is reserved for transitions that use random numbers; this
// slice makes no random draws.
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.TamaphonySimulation = factory();
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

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
    return next;
  }

  function cloneState(state) {
    return Object.assign({}, state, { pet: clonePet(state.pet) });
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

  function hatch(state, facts, events) {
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
  }

  function evolve(state, facts, fromStage, events) {
    const pet = state.pet;
    const lineage = lineageKey(pet, facts);
    pet.lineage = lineage;
    const average = stageAverage(pet, state.care);
    const grade = gradeFor(average, facts);
    pet.grades[fromStage] = grade;
    pet.path.push(grade);

    // R34: Shy Start adds its one-time Care cushion when the trait is learned.
    const learned = facts.traits[fromStage][grade].effect;
    if (learned.type === "careCushion") {
      state.care = Math.min(facts.gauges.care.max, state.care + learned.amount);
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
      trait: facts.traits[fromStage][grade].name,
      sprite: pet.sprite,
      perfect: !!pet.perfect,
    });
  }

  // Advance one Play tick through the phases that feed and finish growth:
  // R08 decay, R20 mess Joy, R25 digest, R36 stuffy, R42 cooldown, R06 sample,
  // R05 growth. The page runs R11 sickness, R12 angel, sleep and calls after this.
  function step(state, facts, elapsed, context) {
    if (!state || !state.pet) throw new TypeError("simulation state needs a pet");
    if (!facts || !facts.stages) throw new TypeError("simulation needs rule facts");
    if (!Number.isFinite(elapsed) || elapsed < 0) {
      throw new TypeError("elapsed time must be a non-negative finite number");
    }
    const ctx = context || {};
    const offline = ctx.offline === true;
    const next = cloneState(state);
    const pet = next.pet;
    const events = [];
    if (elapsed === 0 || pet.stage === "angel") return { state: next, events };
    if (!Number.isFinite(next.care) || !Number.isFinite(next.joy)) {
      throw new TypeError("simulation state needs finite care and joy");
    }
    if (!facts.stages[pet.stage]) throw new Error("unknown stage " + pet.stage);

    if (pet.stage === "egg") {
      // R03/R04: the egg needs no care. It only waits to hatch.
      pet.age += elapsed;
      // R47: the hatch timer pauses offline; an egg left closed stays an egg.
      if (!offline || !facts.offline.pauseGrowth) {
        pet.timer -= elapsed;
        if (pet.timer <= 0) hatch(next, facts, events);
      }
      return { state: next, events };
    }

    const stageFacts = facts.stages[pet.stage];
    const asleep = pet.asleep === true;
    pet.age += elapsed; // R39: lifespan counts every Play second from the new egg.

    // R08/R27 decay runs before R06 care sampling and growth (R13).
    const decay = facts.play.careDecayPerSecond *
      (asleep ? facts.sleep.careDecayMultiplier : 1) *
      (offline ? facts.offline.careDecayMultiplier : 1);
    if (next.care > 0) next.care = Math.max(facts.gauges.care.min, next.care - decay * elapsed);
    if (!asleep && next.joy > 0) {
      const joyDecay = facts.play.joyDecayPerSecond + traitBonus(pet, facts, "joyDecayDelta");
      next.joy = Math.max(facts.gauges.joy.min, next.joy - joyDecay * elapsed);
    }
    // R20/R27: a dirty awake pet loses extra Joy before growth is checked.
    if (!asleep && pet.dirty && next.joy > 0) {
      next.joy = Math.max(facts.gauges.joy.min, next.joy - facts.mess.joyDecayExtraPerSecond * elapsed);
    }
    // R25 digest: fullness turns into Care over time, awake or asleep.
    if (stageFacts.feedAllowed && pet.fullness > 0) {
      const digested = Math.min(pet.fullness, facts.stomach.digestPerSecond * elapsed);
      pet.fullness = Math.max(0, pet.fullness - digested);
      next.care = Math.min(facts.gauges.care.max, next.care + digested);
    }
    // R36: the stuffy tummy passes after a short time, awake or asleep.
    if (stageFacts.feedAllowed && pet.stuffyTimer > 0) {
      pet.stuffyTimer = Math.max(0, pet.stuffyTimer - elapsed);
    }
    // R42: the Play cooldown counts down while hatched, awake or asleep (and offline).
    if (stageFacts.feedAllowed && pet.playCooldown > 0) {
      pet.playCooldown = pet.playCooldown - elapsed;
      if (pet.playCooldown < 1e-6) pet.playCooldown = 0; // snap float noise so Play opens exactly at 0
    }
    if (facts.progression.gradedStages.includes(pet.stage)) {
      pet.careSum += next.care * elapsed;
      pet.careTime += elapsed;
      // R47: the stage timer pauses offline; the average still samples Care.
      if (!offline || !facts.offline.pauseGrowth) {
        const fromStage = pet.stage;
        pet.timer -= elapsed;
        if (pet.timer <= 0) evolve(next, facts, fromStage, events);
      }
    }
    return { state: next, events };
  }

  return {
    step: step,
    gradeFor: gradeFor,
    stageAverage: stageAverage,
    traitBonus: traitBonus,
  };
});
