#!/usr/bin/env node
// Regression test for issue #31: a reload must keep the stage Care history,
// so a baby that would evolve to mixed cannot reload into good.
//
// Run from the repository root:
//   node files/tamaphony/test_care_history.js

"use strict";
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const html = fs.readFileSync(path.join(__dirname, "lcd-demo.html"), "utf8");

function extractFunction(source, name) {
  const start = source.indexOf("function " + name + "(");
  assert.notStrictEqual(start, -1, "missing function " + name);
  let depth = 0;
  let seen = false;
  for (let i = start; i < source.length; i++) {
    const ch = source[i];
    if (ch === "{") {
      depth++;
      seen = true;
    } else if (ch === "}") {
      depth--;
      if (seen && depth === 0) return source.slice(start, i + 1);
    }
  }
  throw new Error("could not extract function " + name);
}

const clampSource = html.match(/const clampNumber =[\s\S]*?;\n/);
assert.ok(clampSource, "missing clampNumber");
const loadCareHistory = vm.runInNewContext(
  "(() => {\n" +
    "const CARE = { max: 100 };\n" +
    clampSource[0] + "\n" +
    extractFunction(html, "loadCareHistory") + "\n" +
    "return loadCareHistory;\n})()"
);

const close = (a, b, eps, msg) => assert.ok(Math.abs(a - b) <= (eps || 1e-9), msg + ": " + a + " != " + b);

function gradeFor(avg) {
  if (avg >= 65) return "good";
  if (avg >= 45) return "mixed";
  return "poor";
}

function average(state) {
  return state.careTime > 0 ? state.careSum / state.careTime : state.care;
}

// Live Play step with Care 1/s decay and growth sampling (rules R06/R08).
function liveStep(state, dt) {
  if (state.stage === "adult" || state.stage === "angel") return;
  state.care = Math.max(0, state.care - 1 * dt);
  state.careSum += state.care * dt;
  state.careTime += dt;
  state.timer -= dt;
  if (state.timer <= 0) {
    state.grade = gradeFor(average(state));
    state.stage = "adult";
  }
}

// Offline catch-up step: growth timer pauses but Care still decays (x0.1) and samples.
function offlineStep(state, seconds) {
  const step = 0.1;
  let left = seconds;
  while (left > 1e-9 && state.stage !== "adult") {
    const dt = Math.min(step, left);
    state.care = Math.max(0, state.care - 1 * 0.1 * dt);
    state.careSum += state.care * dt;
    state.careTime += dt;
    left -= dt;
  }
}

// Save then reload with the real loader helper; zero elapsed time on reload.
function saveAndReload(state) {
  const saved = JSON.parse(JSON.stringify(state));
  const history = loadCareHistory(saved, true);
  saved.careTime = history.careTime;
  saved.careSum = history.careSum;
  return saved;
}

// The issue #31 reproduction: a post-catch-up save after 300 s away.
const postCatchUpSave = { care: 36.9, timer: 16.1, careTime: 313.9, careSum: 16118.04 };

// 1. The loader keeps the full history beyond the 30 s baby stage timer.
{
  const loaded = loadCareHistory(postCatchUpSave, true);
  close(loaded.careTime, 313.9, 1e-9, "careTime kept");
  close(loaded.careSum, 16118.04, 1e-6, "careSum kept");
  close(loaded.careSum / loaded.careTime, 51.348, 0.01, "average kept");
  assert.strictEqual(gradeFor(loaded.careSum / loaded.careTime), "mixed");
}

// 2. Both branches (continue vs reload then continue) keep the same history and grade.
{
  const branchA = JSON.parse(JSON.stringify(postCatchUpSave));
  branchA.stage = "baby";
  for (let i = 0; i < 165; i++) liveStep(branchA, 0.1);

  const branchB = saveAndReload(Object.assign({ stage: "baby" }, postCatchUpSave));
  for (let i = 0; i < 165; i++) liveStep(branchB, 0.1);

  assert.strictEqual(branchA.grade, "mixed", "branch A grade");
  assert.strictEqual(branchB.grade, "mixed", "branch B grade");
  close(branchA.careSum, branchB.careSum, 1e-6, "branch careSum");
  close(branchA.careTime, branchB.careTime, 1e-9, "branch careTime");
  close(branchA.care, branchB.care, 1e-9, "branch care");
}

// 3. Repeated reloads and several offline periods keep the same weighting.
{
  const uninterrupted = {
    stage: "baby",
    care: 64.1,
    timer: 16.1,
    careTime: 14,
    careSum: 14 * 70,
  };
  const reloaded = saveAndReload(uninterrupted);
  for (const away of [120, 90, 60]) {
    offlineStep(uninterrupted, away);
    offlineStep(reloaded, away);
    const next = saveAndReload(reloaded);
    reloaded.careTime = next.careTime;
    reloaded.careSum = next.careSum;
  }
  // Extra zero-elapsed reloads must not change anything.
  for (let i = 0; i < 5; i++) {
    const next = saveAndReload(reloaded);
    reloaded.careTime = next.careTime;
    reloaded.careSum = next.careSum;
  }
  close(reloaded.careTime, 14 + 270, 1e-6, "repeated careTime");
  close(reloaded.careSum / reloaded.careTime, uninterrupted.careSum / uninterrupted.careTime, 1e-9, "repeated average");
  assert.strictEqual(gradeFor(reloaded.careSum / reloaded.careTime), "mixed");

  const a = JSON.parse(JSON.stringify(uninterrupted));
  const b = JSON.parse(JSON.stringify(reloaded));
  a.timer = b.timer = 0.1;
  liveStep(a, 0.1);
  liveStep(b, 0.1);
  assert.strictEqual(a.grade, b.grade, "same future grade after repeated reloads");
}

// 4. Malformed saves fall back safely and out-of-range values clamp.
function expectHistory(result, careTime, careSum, label) {
  assert.strictEqual(result.careTime, careTime, label + " careTime");
  assert.strictEqual(result.careSum, careSum, label + " careSum");
}
{
  expectHistory(loadCareHistory({}, true), 0, 0, "missing fields");
  expectHistory(loadCareHistory({ careTime: -5, careSum: 50 }, true), 0, 0, "negative careTime");
  expectHistory(loadCareHistory({ careTime: NaN, careSum: 50 }, true), 0, 0, "NaN careTime");
  expectHistory(loadCareHistory({ careTime: "10", careSum: 500 }, true), 0, 0, "string careTime");
  expectHistory(loadCareHistory({ careTime: 10, careSum: -5 }, true), 10, 0, "negative careSum");
  expectHistory(loadCareHistory({ careTime: 10, careSum: 5000 }, true), 10, 1000, "careSum over max");
  expectHistory(loadCareHistory({ careTime: 10, careSum: 500 }, false), 0, 0, "non-growing stage");
}

// 5. The page uses the helper and no longer clamps careTime to the stage timer.
{
  assert.ok(html.includes("loadCareHistory(s, isGrowing)"), "loadGame must use loadCareHistory");
  assert.ok(!html.includes("clampNumber(s.careTime, 0, timerMax"), "careTime must not clamp to timerMax");
}

console.log("care history tests passed (5 groups)");
