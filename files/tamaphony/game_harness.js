#!/usr/bin/env node
// A small, dependency-free Node harness for Tamaphony's real Play page.
//
// It runs the same inline script as lcd-demo.html in a VM with a fake DOM,
// an isolated in-memory localStorage, a controlled clock and seeded random
// numbers. Tests drive the real controls (Feed, Play, pet tap, mess tap,
// tabs) and read the real save and visible DOM output.
//
// The harness is for tests only. It adds no production code and no browser
// debug bridge.

"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const HERE = __dirname;
const HTML = fs.readFileSync(path.join(HERE, "lcd-demo.html"), "utf8");
const RULES_SOURCE = fs.readFileSync(path.join(HERE, "rules.js"), "utf8");
const SIM_SOURCE = fs.readFileSync(path.join(HERE, "simulation.js"), "utf8");
const SAVE_FILES_SOURCE = fs.readFileSync(path.join(HERE, "save_files.js"), "utf8");
const RULES = JSON.parse(fs.readFileSync(path.join(HERE, "rules.json"), "utf8"));
const MANIFEST = JSON.parse(fs.readFileSync(path.join(HERE, "manifest.json"), "utf8"));
const SAVE_KEY = RULES.facts.save.key;
const { prepareSnapshot } = require("./replay_interface.js");
const SIM_HOST = require("./simulation.js");

function playScript() {
  const marker = "(() => {\n  const $ = (id) => document.getElementById(id);";
  const start = HTML.indexOf(marker);
  if (start < 0) throw new Error("could not find the Play script in lcd-demo.html");
  const end = HTML.indexOf("</script>", start);
  if (end < 0) throw new Error("could not find the end of the Play script");
  return HTML.slice(start, end);
}

// Test-only hook injected into the in-memory copy of the Play script. Production
// lcd-demo.html has no test bridge. Snapshot starts install a prepared session
// before the normal loader runs; readSnapshot() reads state without saving.
const TEST_HOOK = `
  if (window.__tamaTestTrace) trace = window.__tamaTestTrace;
  window.__tamaTestApi = {
    setTrace: function (next) { trace = next; },
    installSnapshot: function (session) {
      if (rhythm) cancelRhythm();
      resetInitiative();
      g = session.pet;
      care = session.care;
      joy = session.joy;
      sickWarned = care <= 0;
      gLast = performance.now();
      lastSave = gLast;
      shown = null;
      lessonShown = "";
      offline = false;
      faceTimer = 0;
      happyTimer = 0;
      dreamTimer = 0;
      hopTimer = 0;
      bowlTimer = 0;
      move = { timer: 0, spot: 0, wander: null, wanderIndex: -1, step: 0 };
      faceEl.hidden = true;
      dreamEl.hidden = true;
      closeNameEditor();
      petWrap.classList.remove("happy");
      document.querySelectorAll(".game-egg").forEach((b) =>
        b.classList.toggle("active", b.dataset.gameEgg === g.egg)
      );
      renderGame();
    },
    readSnapshot: function () {
      if (!g) return null;
      return JSON.parse(JSON.stringify(Object.assign({}, g, { care: care, joy: joy })));
    },
  };
  window.__tamaTestStart = function () {
    if (!window.__tamaTestSession) return false;
    window.__tamaTestApi.installSnapshot(window.__tamaTestSession);
    return true;
  };
`;

function instrumentPlayScript(source) {
  const startLine = 'if (!loadGame()) startGame("egg-dawn");';
  const start = source.indexOf(startLine);
  if (start < 0) {
    throw new Error("could not find the Play startup line in lcd-demo.html");
  }
  const replacement = TEST_HOOK +
    "  if (!window.__tamaTestStart || !window.__tamaTestStart()) { " + startLine + " }";
  return source.slice(0, start) + replacement + source.slice(start + startLine.length);
}

class FakeClassList {
  constructor(el) {
    this.el = el;
  }
  _set() {
    return new Set(String(this.el.className || "").split(/\s+/).filter(Boolean));
  }
  _save(set) {
    this.el.className = Array.from(set).join(" ");
  }
  add(...names) {
    const set = this._set();
    names.forEach((name) => set.add(name));
    this._save(set);
  }
  remove(...names) {
    const set = this._set();
    names.forEach((name) => set.delete(name));
    this._save(set);
  }
  toggle(name, force) {
    const set = this._set();
    const on = force === undefined ? !set.has(name) : !!force;
    if (on) set.add(name);
    else set.delete(name);
    this._save(set);
    return on;
  }
  contains(name) {
    return this._set().has(name);
  }
}

class FakeElement {
  constructor(tag, id) {
    this.tagName = String(tag || "div").toUpperCase();
    this.id = id || "";
    this.textContent = "";
    this.innerHTML = "";
    this.hidden = false;
    this.disabled = false;
    this.value = "";
    this.checked = false;
    this.dataset = {};
    this.className = "";
    this.classList = new FakeClassList(this);
    this.style = {
      _props: {},
      setProperty(name, value) {
        this._props[name] = String(value);
      },
      getPropertyValue(name) {
        return this._props[name] || "";
      },
    };
    this.children = [];
    this._listeners = {};
    this._attributes = {};
    this._queries = {};
    this.title = "";
    this.src = "";
    this.alt = "";
    this.tabIndex = 0;
    this.offsetWidth = 0;
    this.clientWidth = 0;
    this.clientHeight = 0;
  }
  setAttribute(name, value) {
    this._attributes[name] = String(value);
  }
  getAttribute(name) {
    return Object.prototype.hasOwnProperty.call(this._attributes, name)
      ? this._attributes[name]
      : null;
  }
  addEventListener(type, fn) {
    (this._listeners[type] || (this._listeners[type] = [])).push(fn);
  }
  removeEventListener(type, fn) {
    const list = this._listeners[type] || [];
    this._listeners[type] = list.filter((item) => item !== fn);
  }
  dispatch(type, event) {
    const ev = event || {
      type: type,
      target: this,
      key: "",
      stopPropagation() {},
      preventDefault() {},
    };
    (this._listeners[type] || []).slice().forEach((fn) => fn(ev));
    return ev;
  }
  click() {
    return this.dispatch("click", {
      type: "click",
      target: this,
      key: "",
      stopPropagation() {},
      preventDefault() {},
    });
  }
  append(...nodes) {
    nodes.forEach((node) => this.children.push(node));
  }
  appendChild(node) {
    this.children.push(node);
    return node;
  }
  replaceChildren(...nodes) {
    this.children = nodes;
  }
  remove() {}
  querySelector(selector) {
    if (!this._queries[selector]) this._queries[selector] = new FakeElement("span", this.id + " " + selector);
    return this._queries[selector];
  }
  contains(node) {
    return node === this;
  }
  scrollIntoView() {}
  focus() {}
  getBoundingClientRect() {
    return { width: 360, height: 360, left: 0, top: 0, right: 360, bottom: 360 };
  }
}

function makeStorage(initial) {
  const data = new Map(Object.entries(initial || {}));
  return {
    getItem(key) {
      return data.has(key) ? data.get(key) : null;
    },
    setItem(key, value) {
      data.set(String(key), String(value));
    },
    removeItem(key) {
      data.delete(String(key));
    },
    clear() {
      data.clear();
    },
    dump() {
      return Object.fromEntries(data.entries());
    },
  };
}

function makeRandom(seed) {
  let a = seed >>> 0;
  return function random() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeFakeDom() {
  const elements = new Map();
  const downloads = [];
  const spriteNames = new Map(MANIFEST.sprites.map((sprite) => [sprite.id, sprite.name]));
  const listeners = {};
  const eggs = ["egg-dawn", "egg-moss", "egg-star"].map((eggId) => {
    const el = new FakeElement("button");
    el.dataset.gameEgg = eggId;
    el.className = "btn game-egg";
    return el;
  });
  const tabs = ["play", "pet", "guide"].map((view) => {
    const el = new FakeElement("button");
    el.dataset.view = view;
    el.className = "tab-btn" + (view === "play" ? " active" : "");
    return el;
  });
  const document = {
    body: new FakeElement("body", "body"),
    documentElement: new FakeElement("html", "html"),
    hidden: false,
    fullscreenEnabled: false,
    fullscreenElement: null,
    exitFullscreen() {
      return Promise.resolve();
    },
    getElementById(id) {
      if (!elements.has(id)) elements.set(id, new FakeElement("div", id));
      return elements.get(id);
    },
    createElement(tag) {
      const el = new FakeElement(tag);
      if (String(tag).toLowerCase() === "a") {
        el.click = () => { downloads.push({ download: el.download || "", href: el.href || "" }); };
      }
      return el;
    },
    querySelector(selector) {
      if (selector === ".game-egg") return eggs[0];
      return null;
    },
    querySelectorAll(selector) {
      if (selector === ".game-egg") return eggs.slice();
      if (selector === ".tab-btn") return tabs.slice();
      if (selector === "#sprite option") {
        return MANIFEST.sprites.map((sprite) => ({
          value: sprite.id,
          textContent: sprite.name || sprite.id,
        }));
      }
      return [];
    },
    addEventListener(type, fn) {
      (listeners[type] || (listeners[type] = [])).push(fn);
    },
    dispatch(type, event) {
      (listeners[type] || []).slice().forEach((fn) => fn(event || { type, target: document.body }));
    },
  };
  document.documentElement.requestFullscreen = () => Promise.resolve();
  const spriteSelect = document.getElementById("sprite");
  spriteSelect.options = MANIFEST.sprites;
  // The views start with Play visible. showView("play") runs at startup.
  ["playView", "petView", "guideView", "demoView"].forEach((id) => {
    document.getElementById(id).hidden = id !== "playView";
  });
  return { document, elements, eggs, tabs, spriteNames, listeners, downloads };
}

function createGame(options) {
  options = options || {};
  const snapshotSession = options.snapshot === undefined
    ? null
    : prepareSnapshot(options.snapshot, RULES.facts);
  const clock = options.clock || { ms: 1700000000000 };
  const storage = options.storage || makeStorage();
  const seed = options.seed === undefined ? 12345 : options.seed;
  const random = typeof options.random === "function" ? options.random : makeRandom(seed);
  const dom = makeFakeDom();
  const { document } = dom;
  let rafCallback = null;
  let rafId = 0;
  const sfxCalls = [];

  const sandbox = {
    document,
    localStorage: storage,
    console,
    parseInt,
    parseFloat,
    isNaN,
    isFinite,
    setTimeout() {
      return 0;
    },
    clearTimeout() {},
    setInterval() {
      return 0;
    },
    clearInterval() {},
    requestAnimationFrame(callback) {
      rafCallback = callback;
      rafId += 1;
      return rafId;
    },
    cancelAnimationFrame() {},
    getComputedStyle() {
      return {
        paddingLeft: "0px",
        paddingRight: "0px",
        paddingTop: "0px",
        paddingBottom: "0px",
        borderLeftWidth: "0px",
        borderRightWidth: "0px",
        borderTopWidth: "0px",
        borderBottomWidth: "0px",
        getPropertyValue() {
          return "";
        },
      };
    },
    performance: {
      now() {
        return clock.ms;
      },
    },
    Math: Object.create(Math),
  };
  const RealDate = Date;
  class FakeDate extends RealDate {
    constructor(...args) {
      if (args.length === 0) super(clock.ms);
      else super(...args);
    }
    static now() {
      return clock.ms;
    }
  }
  sandbox.Date = FakeDate;
  const blobTexts = new Map();
  let blobSeq = 0;
  class FakeBlob {
    constructor(parts, options) {
      this.parts = parts || [];
      this.type = options && options.type ? options.type : "";
      this.text = this.parts.map((part) => String(part)).join("");
    }
  }
  sandbox.Blob = FakeBlob;
  sandbox.URL = {
    createObjectURL(blob) {
      blobSeq += 1;
      const href = "blob:tamaphony/" + blobSeq;
      blobTexts.set(href, blob && typeof blob.text === "string" ? blob.text : String(blob));
      return href;
    },
    revokeObjectURL(href) {
      // Keep the text for tests after the page revokes the URL.
    },
  };
  sandbox.Math.random = random;
  if (snapshotSession) sandbox.__tamaTestSession = snapshotSession;
  if (options.androidFiles) sandbox.TamaphonyFiles = options.androidFiles;
  let activeTrace = null;
  if (options.trace) {
    activeTrace = options.trace === true ? SIM_HOST.createTrace(options.traceOptions) : options.trace;
    sandbox.__tamaTestTrace = activeTrace;
  }
  sandbox.window = sandbox;
  const reducedMotion = options.reducedMotion === true;
  sandbox.window.matchMedia = () => ({ matches: reducedMotion, addEventListener() {} });
  sandbox.window.addEventListener = function addEventListener(type, fn) {
    (dom.listeners["window:" + type] || (dom.listeners["window:" + type] = [])).push(fn);
  };
  sandbox.window.dispatch = function dispatch(type, event) {
    (dom.listeners["window:" + type] || []).slice().forEach((fn) => fn(event || { type }));
  };
  sandbox.window.TamaphonySfx = {
    unlock() {},
    play(id, action) {
      sfxCalls.push({ id, action });
    },
  };
  // Browsers expose elements with an id as globals (for example demoView).
  for (const match of HTML.matchAll(/\bid="([^"]+)"/g)) {
    if (!(match[1] in sandbox)) sandbox[match[1]] = document.getElementById(match[1]);
  }

  const context = vm.createContext(sandbox);
  vm.runInContext(RULES_SOURCE, context, { filename: "rules.js" });
  vm.runInContext(SIM_SOURCE, context, { filename: "simulation.js" });
  vm.runInContext(SAVE_FILES_SOURCE, context, { filename: "save_files.js" });
  vm.runInContext(instrumentPlayScript(playScript()), context, { filename: "lcd-demo-play.js" });

  function start() {
    if (!rafCallback) throw new Error("the Play clock did not start");
  }

  function step(dtSeconds) {
    start();
    clock.ms += dtSeconds * 1000;
    const callback = rafCallback;
    rafCallback = null;
    callback(clock.ms);
  }

  function advance(seconds, onStep) {
    let left = seconds;
    const stepSeconds = 0.1;
    let index = 0;
    while (left > 1e-9) {
      const dt = Math.min(stepSeconds, left);
      step(dt);
      left -= dt;
      index += 1;
      if (onStep) onStep(index, dt);
    }
  }

  function el(id) {
    return dom.elements.get(id) || document.getElementById(id);
  }

  function save() {
    const raw = storage.getItem(SAVE_KEY);
    return raw ? JSON.parse(raw) : null;
  }

  function text(id) {
    return el(id).textContent;
  }

  function spriteId() {
    const src = el("gamePet").src || "";
    const match = /(?:^|\/)sprites\/([^/]+)\.svg$/.exec(src);
    return match ? match[1] : null;
  }

  function snapshot() {
    const api = sandbox.__tamaTestApi;
    if (!api || typeof api.readSnapshot !== "function") {
      throw new Error("the Play snapshot test hook is not available");
    }
    const value = api.readSnapshot();
    return value === null ? null : JSON.parse(JSON.stringify(value));
  }

  function startTrace(traceOptions) {
    const api = sandbox.__tamaTestApi;
    if (!api || typeof api.setTrace !== "function") {
      throw new Error("the Play trace test hook is not available");
    }
    const next = SIM_HOST.createTrace(traceOptions);
    api.setTrace(next);
    activeTrace = next;
    return next;
  }

  function stopTrace() {
    const api = sandbox.__tamaTestApi;
    if (api && typeof api.setTrace === "function") api.setTrace(null);
    activeTrace = null;
  }

  return {
    clock,
    storage,
    dom,
    document,
    sandbox,
    downloads: dom.downloads,
    blobText(href) {
      return blobTexts.has(href) ? blobTexts.get(href) : null;
    },
    save,
    el,
    text,
    spriteId,
    step,
    advance,
    sfxCalls,
    click(id) {
      el(id).click();
    },
    tapPet() {
      el("gamePetWrap").click();
    },
    tapMess() {
      el("gameMess").click();
    },
    pageHide() {
      sandbox.window.dispatch("pagehide");
    },
    snapshot,
    startTrace,
    stopTrace,
    trace() {
      return activeTrace;
    },
    flush() {
      sandbox.window.dispatch("pagehide");
      return save();
    },
    node() {
      return context;
    },
  };
}

function createGameFromSnapshot(snapshotData, options) {
  return createGame(Object.assign({}, options || {}, { snapshot: snapshotData }));
}

module.exports = {
  createGame,
  createGameFromSnapshot,
  makeStorage,
  makeRandom,
  RULES,
  MANIFEST,
  SAVE_KEY,
  playScript,
  FakeElement,
};
