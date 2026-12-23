/* Tamaphony SFX: a small bfxr-inspired procedural chip-sound synth.
   No audio files are used. Every sprite gets a seeded voice (pitch, pulse
   width, slide, vibrato, noise, crush). Each interaction turns that voice into
   a short bfxr-style sweep, arpeggio, munch or chime. Audio starts only after a
   user gesture, and the on/off setting is saved in localStorage. */
(function () {
  "use strict";

  const INTERACTIONS = ["pet", "select", "feed", "play", "hatch", "fresh", "evolve", "sick", "angel"];
  const STORE_KEY = "tamaphony-sound-v1";
  const MASTER_GAIN = 1.8;

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const round2 = (v) => Math.round(v * 100) / 100;
  const round3 = (v) => Math.round(v * 1000) / 1000;
  const round4 = (v) => Math.round(v * 10000) / 10000;

  function hashString(text) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < text.length; i++) {
      h ^= text.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    h ^= h >>> 16;
    h = Math.imul(h, 0x85ebca6b);
    h ^= h >>> 13;
    h = Math.imul(h, 0xc2b2ae35);
    h ^= h >>> 16;
    return h >>> 0;
  }

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // ---- sprite families ----------------------------------------------------
  const BABY_LINEAGE = { ember: "dawn", sprout: "moss", twinkle: "star" };
  const LINEAGE_WORD = ["dawn", "moss", "star"];

  const LINEAGES = {
    dawn: { root: 392.0, waves: ["pulse", "pulse", "tri", "saw"], noiseHz: 1500 },
    moss: { root: 261.63, waves: ["tri", "pulse", "tri", "saw"], noiseHz: 900 },
    star: { root: 523.25, waves: ["sine", "tri", "pulse", "saw"], noiseHz: 2800 },
    monarch: { root: 493.88, waves: ["saw", "pulse"], noiseHz: 1800 },
  };

  const VOICE_STAGES = {
    egg: { pitch: 0.72, len: 0.82 },
    baby: { pitch: 1.0, len: 0.8 },
    child: { pitch: 0.87, len: 0.95 },
    teen: { pitch: 0.76, len: 1.06 },
    adult: { pitch: 0.64, len: 1.18 },
  };

  const ARPS = {
    good: {
      dawn: [0, 4, 7, 12],
      moss: [0, 5, 7, 12],
      star: [0, 4, 7, 11],
    },
    mixed: {
      dawn: [0, 3, 7, 10],
      moss: [0, 2, 7, 9],
      star: [0, 5, 7, 10],
    },
    poor: {
      dawn: [0, 3, 6, 10],
      moss: [0, 1, 5, 8],
      star: [0, 2, 6, 9],
    },
  };
  const EGG_ARPS = { dawn: [0, 2, 7, 12], moss: [0, 2, 7, 10], star: [0, 5, 7, 12] };
  const BABY_ARPS = { dawn: [0, 4, 7, 12], moss: [0, 2, 7, 12], star: [0, 5, 7, 12] };

  function parseSprite(id) {
    const raw = String(id || "egg-dawn");
    if (raw === "state-sick") return { id: raw, kind: "sick", stage: "state", lineage: "none", grades: ["poor"], mood: "poor" };
    if (raw === "state-angel") return { id: raw, kind: "angel", stage: "state", lineage: "star", grades: ["good"], mood: "good" };
    const parts = raw.split("-");
    if (parts[0] === "egg" && LINEAGE_WORD.includes(parts[1])) {
      return { id: raw, kind: "egg", stage: "egg", lineage: parts[1], grades: [], mood: "mixed" };
    }
    if (parts[0] === "baby" && BABY_LINEAGE[parts[1]]) {
      return { id: raw, kind: "pet", stage: "baby", lineage: BABY_LINEAGE[parts[1]], grades: [], mood: "mixed" };
    }
    if (parts[0] === "adult" && parts[1] === "monarch") {
      return { id: raw, kind: "monarch", stage: "adult", lineage: "monarch", grades: ["good", "good", "good"], mood: "good" };
    }
    if (["child", "teen", "adult"].includes(parts[0]) && LINEAGE_WORD.includes(parts[1])) {
      const grades = parts.slice(2).filter((g) => g === "good" || g === "mixed" || g === "poor");
      if (grades.length) {
        return { id: raw, kind: "pet", stage: parts[0], lineage: parts[1], grades, mood: grades[grades.length - 1] };
      }
    }
    return { id: raw, kind: "pet", stage: "child", lineage: "dawn", grades: ["mixed"], mood: "mixed" };
  }

  // ---- seeded voice per sprite variant ------------------------------------
  const PROFILE_CACHE = new Map();

  function profileFor(id) {
    if (PROFILE_CACHE.has(id)) return PROFILE_CACHE.get(id);
    const info = parseSprite(id);
    const rnd = mulberry32(hashString(info.id) ^ 0xa53c9e17);
    const r = Array.from({ length: 12 }, () => rnd());
    const lin = LINEAGES[info.lineage] || LINEAGES.dawn;
    let base, wave, duty, bits, vibratoRate, vibratoDepth, noise, noiseHz, arp, lenScale, harmonic, harmonicRatio, arpStep;

    if (info.kind === "sick") {
      base = 160 + r[0] * 24;
      wave = "pulse";
      duty = 0.125 + r[1] * 0.11;
      bits = 4 + r[2] * 1.5;
      vibratoRate = 5.5 + r[3] * 2.5;
      vibratoDepth = 0.06 + r[4] * 0.035;
      noise = 0.22 + r[5] * 0.12;
      noiseHz = 420 + r[6] * 280;
      arp = [0, 1, 5, 6];
      lenScale = 1.1;
      harmonic = 0;
      harmonicRatio = 2;
      arpStep = 0.05 + r[7] * 0.014;
    } else if (info.kind === "angel") {
      base = 640 + r[0] * 170;
      wave = r[1] < 0.5 ? "sine" : "tri";
      duty = 0.5;
      bits = 11 + r[2];
      vibratoRate = 3.5 + r[3] * 2.5;
      vibratoDepth = 0.014 + r[4] * 0.018;
      noise = 0.06 + r[5] * 0.06;
      noiseHz = 3200 + r[6] * 1400;
      arp = [0, 5, 7, 12];
      lenScale = 1.25;
      harmonic = 0.12;
      harmonicRatio = 2;
      arpStep = 0.048 + r[7] * 0.014;
    } else {
      const st = VOICE_STAGES[info.stage] || VOICE_STAGES.child;
      const mood = info.mood || "mixed";
      const gradeMul = mood === "good" ? 1.1 : mood === "poor" ? 0.9 : 1;
      // Unique tiny pitch offset (+-3.3 semitones) makes every ID its own voice.
      const cents = (r[0] * 2 - 1) * 320 + (r[1] * 2 - 1) * 12;
      base = lin.root * st.pitch * gradeMul * Math.pow(2, cents / 1200);

      wave = lin.waves[Math.floor(r[2] * lin.waves.length) % lin.waves.length];
      if (mood === "good" && info.kind !== "egg" && r[3] > 0.55) wave = lin.waves[0];
      if (mood === "poor" && r[3] > 0.4) wave = "pulse";
      if (info.kind === "egg") wave = r[3] < 0.65 ? "tri" : "pulse";
      if (info.kind === "monarch") wave = "saw";

      duty = 0.125 + r[3] * 0.375;
      if (info.kind === "egg") duty = 0.22 + r[4] * 0.2;
      if (info.kind === "monarch") duty = 0.33;

      bits = (mood === "poor" ? 5.2 : info.kind === "egg" ? 8.5 : 8.2) + r[4] * 2.6;
      if (mood === "good") bits += 1;
      bits = Math.round(clamp(bits, 4, 12));

      vibratoRate = 4.2 + r[5] * 6.8;
      vibratoDepth = (mood === "poor" ? 0.028 : 0.008) + r[6] * 0.022 + (info.stage === "egg" ? 0.012 : 0);
      noise = (mood === "poor" ? 0.12 : 0.025) + r[7] * 0.14 + (info.stage === "egg" ? 0.05 : 0);
      noiseHz = lin.noiseHz * (0.7 + r[8] * 0.8);

      harmonic = info.kind === "monarch" ? 0.3 : info.stage === "adult" ? 0.12 + r[9] * 0.14 : r[9] < 0.25 ? 0.08 + r[10] * 0.08 : 0;
      harmonicRatio = info.stage === "adult" || info.kind === "monarch" ? 2 : r[10] < 0.5 ? 2 : 3;
      arp = info.kind === "egg" ? EGG_ARPS[info.lineage] : info.stage === "baby" ? BABY_ARPS[info.lineage] : ARPS[mood][info.lineage];
      if (info.kind === "monarch") arp = [0, 4, 7, 12];
      lenScale = st.len * (0.94 + r[11] * 0.12);
      arpStep = 0.036 + r[9] * 0.028;
    }

    const profile = {
      id: info.id,
      kind: info.kind,
      stage: info.stage,
      lineage: info.lineage,
      grades: info.grades,
      mood: info.mood,
      base: round2(clamp(base, 70, 1500)),
      wave,
      duty: round3(clamp(duty, 0.06, 0.94)),
      bits,
      vibratoRate: round2(vibratoRate),
      vibratoDepth: round4(vibratoDepth),
      noise: round3(noise),
      noiseHz: Math.round(noiseHz),
      arp,
      arpStep: round4(arpStep),
      harmonic: round3(harmonic),
      harmonicRatio,
      lenScale: round3(lenScale),
      detune: Math.round((r[11] * 2 - 1) * 9),
      loud: wave === "sine" ? 1.28 : wave === "tri" ? 1.18 : wave === "saw" ? 0.84 : 0.94 + (0.5 - clamp(duty, 0.06, 0.5)) * 0.7,
    };
    PROFILE_CACHE.set(info.id, profile);
    return profile;
  }

  // ---- interaction patterns ----------------------------------------------
  function noteFreq(p, semis) {
    let f = p.base * Math.pow(2, semis / 12) * Math.pow(2, p.detune / 1200);
    while (f > 3400) f /= 2;
    while (f < 55) f *= 2;
    return round2(f);
  }

  function makeEv(p, at, freq, dur, opts) {
    opts = opts || {};
    const wave = opts.wave || p.wave;
    const duty = clamp(opts.duty != null ? opts.duty : wave === "pulse" ? p.duty : 0.5, 0.05, 0.95);
    const attack = opts.attack != null ? opts.attack : Math.min(0.005, dur * 0.22);
    const release = opts.release != null ? opts.release : Math.min(0.035, Math.max(0.012, dur * 0.28));
    const decay = Math.max(0.005, dur - attack - release);
    const peak = clamp((opts.gain != null ? opts.gain : 0.18) * p.loud, 0.01, 1.1);
    const harmonics = opts.harmonics !== undefined
      ? opts.harmonics
      : p.harmonic > 0.02
        ? [{ ratio: p.harmonicRatio, gain: p.harmonic, wave: p.wave, duty: p.duty }]
        : [];
    return {
      at: round4(Math.max(0, at)),
      dur: round4(dur),
      attack: round4(attack),
      decay: round4(decay),
      release: round4(release),
      sustain: opts.sustain != null ? opts.sustain : 0.25,
      freq: round2(clamp(freq, 40, 5000)),
      freqEnd: round2(clamp(opts.freqEnd != null ? opts.freqEnd : freq, 40, 5000)),
      wave,
      duty: round3(duty),
      gain: round3(peak),
      vibratoRate: opts.vibratoRate != null ? opts.vibratoRate : p.vibratoRate,
      vibratoDepth: opts.vibratoDepth != null ? opts.vibratoDepth : p.vibratoDepth,
      noise: opts.noise != null ? opts.noise : p.noise * 0.45,
      noiseHz: opts.noiseHz != null ? opts.noiseHz : p.noiseHz,
      noiseType: opts.noiseType || "bandpass",
      noiseQ: opts.noiseQ != null ? opts.noiseQ : 1.1,
      bits: opts.bits != null ? opts.bits : p.bits,
      filterHz: opts.filterHz || 0,
      harmonics,
    };
  }

  function patternFor(id, action) {
    const p = profileFor(id);
    if (!INTERACTIONS.includes(action)) action = "pet";
    const ev = [];
    const L = p.lenScale;
    const base = noteFreq(p, 0);
    const deg = (i) => p.arp[((i % p.arp.length) + p.arp.length) % p.arp.length];
    const add = (at, freq, dur, opts) => ev.push(makeEv(p, at, freq, dur, opts));

    if (action === "pet") {
      const step = Math.max(0.055, 0.078 * L);
      if (p.kind === "egg") {
        add(0, base * 0.82, 0.07 * L, { wave: "tri", gain: 0.19, noise: 0.28, noiseHz: 520, noiseType: "lowpass", freqEnd: base * 0.7, sustain: 0.08 });
        add(0.085 * L, noteFreq(p, deg(1)), 0.11 * L, { gain: 0.16, freqEnd: noteFreq(p, deg(1)) * 1.05, vibratoDepth: p.vibratoDepth * 1.4 });
      } else if (p.kind === "sick") {
        add(0, base * 0.75, 0.12 * L, { gain: 0.17, freqEnd: base * 0.62, noise: 0.2, noiseHz: 450, noiseType: "lowpass", filterHz: 1500 });
        add(0.13 * L, base * 0.8, 0.13 * L, { gain: 0.13, freqEnd: base * 0.55, vibratoDepth: p.vibratoDepth * 1.2, noise: 0.16, noiseHz: 400, noiseType: "lowpass", filterHz: 1300 });
      } else if (p.kind === "angel") {
        add(0, base, 0.24 * L, { gain: 0.14, freqEnd: base * 1.04, attack: 0.02, sustain: 0.55, release: 0.1, noise: 0.06, noiseHz: 3200, noiseType: "highpass" });
        add(0.09 * L, noteFreq(p, 7), 0.22 * L, { gain: 0.11, attack: 0.02, sustain: 0.5, release: 0.1, vibratoDepth: 0.03 });
      } else {
        add(0, base, step, { gain: 0.2, freqEnd: base * (1.045 + p.vibratoDepth * 0.4) });
        const second = noteFreq(p, deg(1));
        add(step + 0.008, second, step * 1.35, { gain: 0.18, freqEnd: second * 1.02, sustain: 0.3, vibratoDepth: p.vibratoDepth * 1.3 });
      }
    } else if (action === "select") {
      const step = Math.max(0.045, p.arpStep * 1.15 * L);
      if (p.kind === "egg") add(0, base, 0.05 * L, { gain: 0.13, noise: 0.22, noiseHz: 520, noiseType: "lowpass", freqEnd: base * 0.8, sustain: 0.05 });
      add(0, base, step * 0.95, { gain: 0.16, freqEnd: base * 1.02 });
      add(step + 0.006, noteFreq(p, deg(1)), step * 0.95, { gain: 0.17, freqEnd: noteFreq(p, deg(1)) * 1.02 });
      const top = noteFreq(p, deg(3));
      add(2 * (step + 0.006), top, step * 1.7, { gain: 0.18, sustain: 0.38, freqEnd: top * 1.035, vibratoDepth: p.vibratoDepth * 1.4 });
    } else if (action === "feed") {
      const bite = Math.max(0.06, 0.082 * L);
      const step = Math.max(0.11, 0.135 * L);
      const bites = p.kind === "angel" || p.kind === "sick" ? 2 : 3;
      const pitchSteps = [1.2, 1.0, 0.86];
      for (let i = 0; i < bites; i++) {
        const f0 = base * pitchSteps[i];
        add(i * step, f0, bite, {
          gain: i === 0 ? 0.19 : 0.16,
          freqEnd: f0 * 0.7,
          noise: 0.26 + p.noise * 0.5,
          noiseHz: Math.max(350, p.noiseHz * 0.55),
          noiseType: "bandpass",
          noiseQ: 1.4,
          sustain: 0.06,
          attack: 0.004,
          filterHz: p.kind === "sick" ? 1400 : 0,
        });
      }
      const tailAt = bites * step + 0.012;
      add(tailAt, noteFreq(p, deg(1)), 0.07 * L, { gain: 0.15, freqEnd: noteFreq(p, deg(1)) * 1.06, noise: 0.06 });
      add(tailAt + 0.075 * L, noteFreq(p, deg(2)), 0.11 * L, { gain: 0.13, sustain: 0.35, vibratoDepth: p.vibratoDepth * 1.2 });
    } else if (action === "play") {
      const step = Math.max(0.048, p.arpStep * 1.3 * L);
      const notes = [0, deg(1), deg(2), deg(3)];
      notes.forEach((semi, i) => {
        const fq = noteFreq(p, semi);
        const last = i === notes.length - 1;
        const dur = (last ? 0.16 : 0.075) * L;
        const starSpark = last && p.lineage === "star";
        add(i * step, fq, dur, {
          gain: last ? 0.2 : 0.17 - i * 0.01,
          freqEnd: fq * (last ? 1.05 : 1.025),
          vibratoDepth: last ? p.vibratoDepth * 1.8 : p.vibratoDepth * 0.5,
          noise: starSpark ? 0.16 : p.noise * 0.3,
          noiseHz: starSpark ? Math.min(6000, p.noiseHz * 2.2) : p.noiseHz,
          noiseType: starSpark ? "highpass" : "bandpass",
          sustain: last ? 0.42 : 0.18,
          attack: last ? 0.006 : Math.min(0.004, dur * 0.2),
        });
      });
    } else if (action === "hatch") {
      const H = L * (p.kind === "egg" ? 1.15 : 1);
      add(0, base * 0.62, 0.08 * H, { wave: "tri", gain: 0.17, noise: 0.3, noiseHz: p.kind === "egg" ? 480 : p.noiseHz * 0.5, noiseType: "lowpass", freqEnd: base * 0.48, sustain: 0.05 });
      add(0.055 * H, base * 0.55, 0.17 * H, { gain: 0.15, freqEnd: base * 1.02, noise: 0.1, noiseType: "highpass", attack: 0.01, sustain: 0.5, vibratoDepth: p.vibratoDepth * 0.3 });
      const g1 = 0.23 * H;
      add(g1, base, 0.085 * H, { gain: 0.19, freqEnd: base * 1.03 });
      add(g1 + 0.085 * H, noteFreq(p, deg(1)), 0.09 * H, { gain: 0.18, freqEnd: noteFreq(p, deg(1)) * 1.03 });
      const top = noteFreq(p, deg(3));
      add(g1 + 0.18 * H, top, 0.15 * H, { gain: 0.19, sustain: 0.42, vibratoDepth: p.vibratoDepth * 1.6, freqEnd: top * 1.04 });
    } else if (action === "fresh") {
      add(0, base * 1.35, 0.14 * L, { gain: 0.15, freqEnd: base * 0.86, noise: 0.08, noiseType: "highpass", vibratoDepth: p.vibratoDepth * 0.4 });
      add(0.14 * L, base, 0.08 * L, { gain: 0.18, freqEnd: base * 1.03 });
      add(0.225 * L, noteFreq(p, deg(1)), 0.09 * L, { gain: 0.18, freqEnd: noteFreq(p, deg(1)) * 1.03 });
      const top = noteFreq(p, deg(2));
      add(0.32 * L, top, 0.15 * L, { gain: 0.19, sustain: 0.4, vibratoDepth: p.vibratoDepth * 1.4, freqEnd: top * 1.04 });
    } else if (action === "evolve") {
      const E = L * (p.kind === "monarch" ? 1.18 : 1);
      add(0, base * 0.5, 0.18 * E, { gain: 0.14, freqEnd: base, attack: 0.012, sustain: 0.55, noise: 0.09, noiseType: "highpass", vibratoDepth: p.vibratoDepth * 0.4 });
      const step = Math.max(0.055, p.arpStep * 1.35 * E);
      const seq = p.stage === "adult" || p.kind === "monarch" ? [0, deg(1), deg(2), deg(3), 12] : [0, deg(1), deg(2), deg(3)];
      seq.forEach((semi, i) => {
        const last = i === seq.length - 1;
        const at = 0.15 * E + i * step;
        const fq = noteFreq(p, semi);
        add(at, fq, (last ? 0.26 : 0.085) * E, {
          gain: last ? 0.21 : 0.17,
          freqEnd: fq * (last ? 1.05 : 1.035),
          sustain: last ? 0.55 : 0.25,
          vibratoDepth: last ? p.vibratoDepth * 1.8 : p.vibratoDepth * 0.5,
          noise: last ? Math.min(0.2, 0.04 + p.noise * 0.5) : p.noise * 0.25,
          noiseHz: p.noiseHz * (last && p.lineage === "star" ? 2 : 1),
          noiseType: last && p.lineage === "star" ? "highpass" : "bandpass",
          attack: last ? 0.008 : undefined,
        });
        if (p.harmonic > 0.15 && p.stage === "adult") {
          add(at, fq * 2, (last ? 0.22 : 0.07) * E, { gain: 0.08, wave: "tri", sustain: 0.4, attack: 0.006, harmonics: [] });
        }
      });
    } else if (action === "sick") {
      const S = Math.max(0.9, L);
      const wobble = Math.max(5, p.vibratoRate * 0.75);
      add(0, base * (p.kind === "sick" ? 1.05 : 0.86), 0.17 * S, { gain: 0.17, freqEnd: base * 0.62, vibratoRate: wobble, vibratoDepth: Math.max(0.05, p.vibratoDepth), noise: 0.18, noiseHz: Math.min(700, p.noiseHz * 0.5), noiseType: "lowpass", sustain: 0.35, filterHz: 1800 });
      add(0.2 * S, base * (p.kind === "sick" ? 0.95 : 0.8), 0.23 * S, { gain: 0.15, freqEnd: base * 0.5, vibratoRate: Math.max(5, p.vibratoRate * 0.7), vibratoDepth: Math.max(0.06, p.vibratoDepth * 1.2), noise: 0.2, noiseHz: 420, noiseType: "lowpass", sustain: 0.3, filterHz: 1600 });
    } else if (action === "angel") {
      const step = 0.1 * L;
      const notes = [deg(2), deg(1), 0];
      notes.forEach((semi, i) => {
        const last = i === notes.length - 1;
        const fq = noteFreq(p, semi);
        add(i * step, fq, (last ? 0.34 : 0.16) * L, {
          gain: last ? 0.15 : 0.13,
          attack: 0.02,
          sustain: 0.5,
          release: 0.1,
          freqEnd: fq * (last ? 0.96 : 0.99),
          vibratoDepth: 0.022 + p.vibratoDepth * 0.3,
          vibratoRate: 3.6 + p.vibratoRate * 0.25,
          noise: 0.07,
          noiseHz: 3200,
          noiseType: "highpass",
          harmonics: [{ ratio: 2, gain: 0.08, wave: "sine" }],
        });
      });
    }

    ev.sort((a, b) => a.at - b.at);
    const duration = ev.reduce((m, e) => Math.max(m, e.at + e.dur), 0);
    return { id: p.id, action, profile: p, events: ev, duration: round4(duration) };
  }

  // ---- bfxr-style Web Audio renderer --------------------------------------
  const CTX_CACHE = new WeakMap();

  function ctxCache(ctx) {
    let c = CTX_CACHE.get(ctx);
    if (!c) {
      c = { waves: new Map(), curves: new Map(), noise: null };
      CTX_CACHE.set(ctx, c);
    }
    return c;
  }

  function getNoiseBuffer(ctx) {
    const cache = ctxCache(ctx);
    if (cache.noise) return cache.noise;
    const len = Math.max(1, Math.floor(ctx.sampleRate * 1.8));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    const rnd = mulberry32(0x51f15eed);
    for (let i = 0; i < len; i++) data[i] = rnd() * 2 - 1;
    cache.noise = buf;
    return buf;
  }

  function getPulseWave(ctx, duty) {
    const cache = ctxCache(ctx);
    const d = Math.round(clamp(duty, 0.05, 0.95) * 200) / 200;
    const key = "p" + d;
    if (cache.waves.has(key)) return cache.waves.get(key);
    let wave = null;
    try {
      const n = 32;
      const real = new Float32Array(n + 1);
      const imag = new Float32Array(n + 1);
      for (let i = 1; i <= n; i++) {
        real[i] = (4 * Math.sin(Math.PI * i * d)) / (Math.PI * i);
      }
      wave = ctx.createPeriodicWave(real, imag, { disableNormalization: false });
    } catch (e) {
      wave = null;
    }
    cache.waves.set(key, wave);
    return wave;
  }

  function getCrushCurve(ctx, bits) {
    const cache = ctxCache(ctx);
    const b = Math.max(2, Math.min(12, Math.round(bits)));
    if (cache.curves.has(b)) return cache.curves.get(b);
    const n = 1024;
    const curve = new Float32Array(n);
    const levels = Math.pow(2, b - 1);
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1)) * 2 - 1;
      curve[i] = Math.round(x * levels) / levels;
    }
    cache.curves.set(b, curve);
    return curve;
  }

  function setOscWave(ctx, osc, wave, duty) {
    if (wave === "pulse") {
      const pw = getPulseWave(ctx, duty);
      if (pw) {
        osc.setPeriodicWave(pw);
        return;
      }
      osc.type = "square";
      return;
    }
    osc.type = wave === "saw" ? "sawtooth" : wave === "tri" ? "triangle" : "sine";
  }

  function renderPattern(ctx, destination, events, t0) {
    if (!ctx || !destination || !events) return 0;
    let scheduled = 0;
    for (const ev of events) {
      const t = Math.max(0, (t0 || 0) + ev.at);
      const attack = Math.max(0.001, ev.attack);
      const decay = Math.max(0.001, ev.decay);
      const release = Math.max(0.001, ev.release);
      const end = t + attack + decay + release;

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, t);
      env.gain.linearRampToValueAtTime(ev.gain, t + attack);
      env.gain.linearRampToValueAtTime(Math.max(0.0001, ev.gain * ev.sustain), t + attack + decay);
      env.gain.linearRampToValueAtTime(0.0001, end);

      let out = env;
      if (ev.filterHz > 0) {
        const filt = ctx.createBiquadFilter();
        filt.type = "lowpass";
        filt.frequency.value = clamp(ev.filterHz, 120, 12000);
        filt.Q.value = 0.7;
        env.connect(filt);
        out = filt;
      }
      out.connect(destination);

      const mix = ctx.createGain();
      mix.gain.value = 0.62;

      const addOsc = (freq, freqEnd, wave, duty, level) => {
        const osc = ctx.createOscillator();
        setOscWave(ctx, osc, wave, duty);
        const f0 = clamp(freq, 20, 6000);
        const f1 = clamp(freqEnd, 20, 6000);
        osc.frequency.setValueAtTime(f0, t);
        if (Math.abs(f1 - f0) > 0.01) osc.frequency.exponentialRampToValueAtTime(f1, end);
        const gain = ctx.createGain();
        gain.gain.value = level;
        if (ev.vibratoDepth > 0 && ev.vibratoRate > 0) {
          const lfo = ctx.createOscillator();
          lfo.type = "sine";
          lfo.frequency.value = clamp(ev.vibratoRate, 0.5, 30);
          const depth = ctx.createGain();
          depth.gain.value = f0 * ev.vibratoDepth;
          lfo.connect(depth);
          depth.connect(osc.frequency);
          lfo.start(t);
          lfo.stop(end + 0.04);
        }
        osc.connect(gain);
        gain.connect(mix);
        osc.start(t);
        osc.stop(end + 0.04);
      };

      addOsc(ev.freq, ev.freqEnd, ev.wave, ev.duty, 1);
      for (const h of ev.harmonics || []) {
        const ratio = h.ratio || 2;
        if (ev.freq * ratio > 7000) continue;
        addOsc(ev.freq * ratio, ev.freqEnd * ratio, h.wave || ev.wave, h.duty || ev.duty, h.gain != null ? h.gain : 0.15);
      }

      if (ev.bits < 12) {
        const shaper = ctx.createWaveShaper();
        shaper.curve = getCrushCurve(ctx, ev.bits);
        shaper.oversample = "none";
        mix.connect(shaper);
        shaper.connect(env);
      } else {
        mix.connect(env);
      }

      if (ev.noise > 0.004) {
        const src = ctx.createBufferSource();
        src.buffer = getNoiseBuffer(ctx);
        src.loop = true;
        const nf = ctx.createBiquadFilter();
        nf.type = ev.noiseType || "bandpass";
        nf.frequency.value = clamp(ev.noiseHz, 80, Math.min(9000, ctx.sampleRate / 2.2));
        nf.Q.value = ev.noiseQ != null ? ev.noiseQ : 1;
        const ng = ctx.createGain();
        ng.gain.value = ev.noise;
        src.connect(nf);
        nf.connect(ng);
        ng.connect(env);
        const offset = (0.11 + ev.at * 0.37 + ev.freq * 0.0007) % 1.5;
        src.start(t, offset);
        src.stop(end + 0.04);
      }
      scheduled++;
    }
    return scheduled;
  }

  // ---- audio engine + mute state ------------------------------------------
  function createEngine() {
    const state = { ctx: null, master: null, enabled: true, unlocked: false, plays: 0, last: null };
    try {
      if (typeof localStorage !== "undefined" && localStorage.getItem(STORE_KEY) === "off") state.enabled = false;
    } catch (e) { /* storage can be blocked */ }

    function ensure() {
      if (state.ctx) return state.ctx;
      const AC = typeof window !== "undefined" && (window.AudioContext || window.webkitAudioContext);
      if (!AC) return null;
      try {
        const c = new AC();
        const master = c.createGain();
        master.gain.value = state.enabled ? MASTER_GAIN : 0;
        const comp = c.createDynamicsCompressor();
        comp.threshold.value = -12;
        comp.knee.value = 12;
        comp.ratio.value = 6;
        comp.attack.value = 0.003;
        comp.release.value = 0.16;
        master.connect(comp);
        comp.connect(c.destination);
        state.ctx = c;
        state.master = master;
      } catch (e) {
        state.ctx = null;
        state.master = null;
      }
      return state.ctx;
    }

    function unlock() {
      if (!state.enabled) return false;
      const c = ensure();
      if (!c) return false;
      state.unlocked = true;
      try {
        if (state.master) {
          const now = c.currentTime;
          state.master.gain.cancelScheduledValues(now);
          state.master.gain.setTargetAtTime(MASTER_GAIN, now, 0.012);
        }
        if (c.state === "suspended") {
          const p = c.resume();
          if (p && p.catch) p.catch(() => {});
        }
      } catch (e) { /* audio can be blocked */ }
      return true;
    }

    function setEnabled(on) {
      on = !!on;
      if (on === state.enabled) return state.enabled;
      state.enabled = on;
      try { localStorage.setItem(STORE_KEY, on ? "on" : "off"); } catch (e) { /* ignore */ }
      if (on) {
        unlock();
        return true;
      }
      const c = state.ctx;
      if (!c) return false;
      try {
        if (state.master) {
          const now = c.currentTime;
          state.master.gain.cancelScheduledValues(now);
          state.master.gain.setTargetAtTime(0, now, 0.015);
        }
      } catch (e) { /* ignore */ }
      setTimeout(() => {
        if (!state.enabled && state.ctx === c && c.state === "running") {
          const p = c.suspend();
          if (p && p.catch) p.catch(() => {});
        }
      }, 110);
      return false;
    }

    function toggle() {
      return setEnabled(!state.enabled);
    }

    // user: true means this call came from a click/key press; it may create or
    // resume the AudioContext. Auto events (evolve, sick, angel) use user: false
    // and stay silent until the player has interacted at least once.
    function play(spriteId, action, opts) {
      if (!state.enabled) return false;
      const user = !!(opts && opts.user);
      if (user) unlock();
      if (!state.ctx || !state.master) return false;
      if (!state.unlocked) return false;
      if (!user && state.ctx.state !== "running") return false;
      if (!INTERACTIONS.includes(action)) action = "pet";
      try {
        const pattern = patternFor(spriteId, action);
        const when = opts && typeof opts.when === "number" ? opts.when : 0;
        const start = Math.max(state.ctx.currentTime + 0.012, when);
        const count = renderPattern(state.ctx, state.master, pattern.events, start);
        if (!count) return false;
        state.plays++;
        state.last = { spriteId: pattern.id, action: pattern.action, at: Date.now() };
        return true;
      } catch (e) {
        return false;
      }
    }

    function status() {
      return {
        enabled: state.enabled,
        unlocked: state.unlocked,
        context: state.ctx ? state.ctx.state : "none",
        plays: state.plays,
        last: state.last,
      };
    }

    return { get enabled() { return state.enabled; }, unlock, setEnabled, toggle, play, status };
  }

  const pure = {
    INTERACTIONS,
    hashString,
    parseSprite,
    profileFor,
    patternFor,
    renderPattern,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = pure;
  if (typeof window !== "undefined") {
    const engine = createEngine();
    engine.debug = pure;
    window.TamaphonySfx = engine;
  }
})();
