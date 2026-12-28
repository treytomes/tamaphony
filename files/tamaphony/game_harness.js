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
const RULES = JSON.parse(fs.readFileSync(path.join(HERE, "rules.json"), "utf8"));
const MANIFEST = JSON.parse(fs.readFileSync(path.join(HERE, "manifest.json"), "utf8"));
const SAVE_KEY = RULES.facts.save.key;

function playScript() {
  const marker = "(() => {\n  const $ = (id) => document.getElementById(id);";
  const start = HTML.indexOf(marker);
  if (start < 0) throw new Error("could not find the Play script in lcd-demo.html");
  const end = HTML.indexOf("</script>", start);
  if (end < 0) throw new Error("could not find the end of the Play script");
  return HTML.slice(start, end);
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
      return new FakeElement(tag);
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
  return { document, elements, eggs, tabs, spriteNames, listeners };
}

function createGame(options) {
  options = options || {};
  const clock = options.clock || { ms: 1700000000000 };
  const storage = options.storage || makeStorage();
  const seed = options.seed === undefined ? 12345 : options.seed;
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
    Date: {
      now() {
        return clock.ms;
      },
    },
    Math: Object.create(Math),
  };
  sandbox.Math.random = makeRandom(seed);
  sandbox.window = sandbox;
  sandbox.window.matchMedia = () => ({ matches: false, addEventListener() {} });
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
  vm.runInContext(playScript(), context, { filename: "lcd-demo-play.js" });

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

  return {
    clock,
    storage,
    dom,
    document,
    sandbox,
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
    flush() {
      sandbox.window.dispatch("pagehide");
      return save();
    },
    node() {
      return context;
    },
  };
}

module.exports = {
  createGame,
  makeStorage,
  makeRandom,
  RULES,
  MANIFEST,
  SAVE_KEY,
  playScript,
  FakeElement,
};
