"use strict";

// TeaMic — preset designer. Same format as the main app: external module
// script + the shared retro stylesheet (../styles.css) + ./preset-playground.css.
// All logic (presets, spectrum model, prompt, audition, hash deep links)
// is unchanged from the previous single-file build.

// ── module definitions, mirroring dsp/*.dsp ─────────────────────────────

const MODULES = [
  {
    id: "pitch", name: "Pitch", step: "01", blurb: "granular shift",
    params: [
      { key: "pitchSemitones", label: "Pitch", min: -12, max: 12, step: 0.1, unit: "st" },
      { key: "formantSemitones", label: "Formant", min: -12, max: 12, step: 0.1, unit: "st" },
      { key: "mix", label: "Mix", min: 0, max: 1, step: 0.01, unit: "wet" }
    ]
  },
  {
    id: "robot", name: "Machine", step: "02", blurb: "ring mod · bitcrush",
    params: [
      { key: "carrierHz", label: "Carrier", min: 20, max: 2400, step: 1, unit: "Hz" },
      { key: "crushBits", label: "Bit depth", min: 2, max: 16, step: 0.5, unit: "bit" },
      { key: "downsample", label: "Downsample", min: 1, max: 32, step: 1, unit: "×" },
      { key: "mix", label: "Mix", min: 0, max: 1, step: 0.01, unit: "wet" }
    ]
  },
  {
    id: "space", name: "Space", step: "03", blurb: "Schroeder reverb",
    params: [
      { key: "size", label: "Room", min: 0.3, max: 2, step: 0.01, unit: "rel" },
      { key: "decay", label: "Tail", min: 0.2, max: 0.94, step: 0.01, unit: "t60" },
      { key: "damping", label: "Damping", min: 0, max: 0.9, step: 0.01, unit: "hf" },
      { key: "preDelayMs", label: "Pre-delay", min: 0, max: 150, step: 1, unit: "ms" },
      { key: "mix", label: "Mix", min: 0, max: 1, step: 0.01, unit: "wet" }
    ]
  },
  {
    id: "color", name: "Character", step: "04", blurb: "drive · tilt · phone",
    params: [
      { key: "drive", label: "Drive", min: 1, max: 20, step: 0.1, unit: "×" },
      { key: "tilt", label: "Tilt", min: -1, max: 1, step: 0.01, unit: "±" },
      { key: "telephone", label: "Telephone", min: 0, max: 1, step: 0.01, unit: "wet" },
      { key: "gateDb", label: "Gate", min: -72, max: -12, step: 0.5, unit: "dB" },
      { key: "mix", label: "Mix", min: 0, max: 1, step: 0.01, unit: "wet" }
    ]
  },
  {
    id: "clean", name: "Clean", step: "05", blurb: "gate · AGC · limiter",
    params: [
      { key: "gateDb", label: "Gate", min: -72, max: -20, step: 0.5, unit: "dB" },
      { key: "targetDb", label: "Target level", min: -36, max: -6, step: 0.5, unit: "dB" },
      { key: "ceilingDb", label: "Ceiling", min: -12, max: 0, step: 0.1, unit: "dB" }
    ]
  }
];

// neutral values: everything off, every module at rest

const NEUTRAL = {
  pitch: { on: false, pitchSemitones: 0, formantSemitones: 0, mix: 1 },
  robot: { on: false, carrierHz: 92, crushBits: 16, downsample: 1, mix: 1 },
  space: { on: false, size: 1, decay: 0.78, damping: 0.35, preDelayMs: 18, mix: 0.3 },
  color: { on: false, drive: 1, tilt: 0, telephone: 0, gateDb: -72, mix: 1 },
  clean: { on: false, gateDb: -72, targetDb: -18, ceilingDb: -1 }
};

const PRESETS = [
  { id: "direct", name: "Direct", tag: "no effect", modules: { clean: {} } },
  { id: "chirp", name: "Chirp", tag: "cartoon high", modules: {
      pitch: { pitchSemitones: 7.5, formantSemitones: 6.5, mix: 1 },
      color: { telephone: 0.22, drive: 1.6, mix: 0.6 } } },
  { id: "deep", name: "Deep", tag: "narrator", modules: {
      pitch: { pitchSemitones: -6, formantSemitones: -2.5, mix: 1 },
      clean: { targetDb: -16 } } },
  { id: "demon", name: "Demon", tag: "horror", modules: {
      pitch: { pitchSemitones: -9, formantSemitones: 6, mix: 1 },
      color: { drive: 5.5, tilt: -0.35, mix: 0.8 },
      space: { size: 1.45, decay: 0.86, damping: 0.3, preDelayMs: 30, mix: 0.26 } } },
  { id: "machine", name: "Machine", tag: "robot", modules: {
      robot: { carrierHz: 92, crushBits: 9, downsample: 2, mix: 0.92 },
      color: { telephone: 0.35, drive: 2, mix: 0.5 } } },
  { id: "radio", name: "Old radio", tag: "narrow band", modules: {
      color: { telephone: 0.92, drive: 3.4, tilt: -0.18, mix: 1 },
      space: { size: 0.6, decay: 0.5, damping: 0.62, preDelayMs: 6, mix: 0.12 } } },
  { id: "spirit", name: "Spirit", tag: "ethereal", modules: {
      pitch: { pitchSemitones: 1.2, formantSemitones: -2, mix: 0.85 },
      space: { size: 1.8, decay: 0.91, damping: 0.18, preDelayMs: 60, mix: 0.52 },
      color: { tilt: 0.3, mix: 0.55 } } },
  { id: "alien", name: "Alien", tag: "alien frequency", modules: {
      robot: { carrierHz: 428, crushBits: 6.5, downsample: 3, mix: 0.85 },
      pitch: { pitchSemitones: 2.5, formantSemitones: -5, mix: 0.8 },
      space: { size: 1.3, decay: 0.8, damping: 0.28, preDelayMs: 24, mix: 0.3 } } },
  { id: "stadium", name: "Stadium", tag: "PA system", modules: {
      color: { drive: 2.6, tilt: 0.34, telephone: 0.12, mix: 0.9 },
      space: { size: 1.35, decay: 0.62, damping: 0.45, preDelayMs: 42, mix: 0.24 },
      clean: { targetDb: -15, ceilingDb: -1 } } },
  { id: "muzzle", name: "Muzzle", tag: "industrial", modules: {
      color: { drive: 11, telephone: 0.55, tilt: 0.5, mix: 1 },
      robot: { carrierHz: 180, crushBits: 4.5, downsample: 5, mix: 0.35 },
      clean: { ceilingDb: -2, targetDb: -17 } } }
];

const clone = (value) => JSON.parse(JSON.stringify(value));

const state = {
  name: "Custom voice",
  tag: "custom",
  presetId: null,
  modules: clone(NEUTRAL)
};

// ── formatting ─────────────────────────────────────────────────────────────

const nf = (value, decimals) => {
  const fixed = Number(value).toFixed(decimals);
  return fixed.replace(/\.0+$/, "").replace(/(\.\d*?)0+$/, "$1");
};

const pad2 = (n) => String(n).padStart(2, "0");

// ── controls ───────────────────────────────────────────────────────────────

const presetBox = document.getElementById("presets");
const modulesBox = document.getElementById("modules");

PRESETS.forEach((preset, index) => {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "preset";
  button.dataset.preset = preset.id;
  button.setAttribute("aria-pressed", "false");

  const idx = document.createElement("span");
  idx.className = "idx";
  idx.textContent = pad2(index + 1);

  const nm = document.createElement("span");
  nm.className = "nm";
  nm.textContent = preset.name;

  const tg = document.createElement("span");
  tg.className = "tg";
  tg.textContent = preset.tag;

  button.append(idx, nm, tg);
  button.addEventListener("click", () => applyPreset(preset.id));
  presetBox.appendChild(button);
});

for (const module of MODULES) {
  const container = document.createElement("section");
  container.className = "module";
  container.dataset.module = module.id;
  container.dataset.on = "false";

  // the entire header row is one real <button role="switch"> — no div clicks
  const head = document.createElement("button");
  head.type = "button";
  head.className = "module-head";
  head.setAttribute("role", "switch");
  head.setAttribute("aria-checked", "false");

  const step = document.createElement("span");
  step.className = "step";
  step.textContent = module.step;

  const title = document.createElement("span");
  title.className = "name";
  title.textContent = module.name;
  const blurb = document.createElement("span");
  blurb.className = "blurb";
  blurb.textContent = module.blurb;
  title.appendChild(blurb);

  const toggle = document.createElement("span");
  toggle.className = "switch";
  toggle.setAttribute("aria-hidden", "true");

  head.append(step, title, toggle);
  head.addEventListener("click", () => {
    state.modules[module.id].on = !state.modules[module.id].on;
    state.presetId = null;
    render();
  });

  // heading wraps the button: keeps h2 semantics with valid phrasing content
  const heading = document.createElement("h3");
  heading.className = "module-heading";
  heading.appendChild(head);

  const params = document.createElement("div");
  params.className = "params";

  for (const param of module.params) {
    const row = document.createElement("div");
    row.className = "param";

    const id = `${module.id}-${param.key}`;

    const label = document.createElement("label");
    label.htmlFor = id;
    label.textContent = param.label;
    const unit = document.createElement("span");
    unit.className = "unit";
    unit.textContent = param.unit;
    label.appendChild(unit);

    const number = document.createElement("input");
    number.type = "number";
    number.id = `${id}-num`;
    number.name = `${id}-num`;
    number.min = String(param.min);
    number.max = String(param.max);
    number.step = String(param.step);
    number.value = String(state.modules[module.id][param.key]);
    number.autocomplete = "off";
    number.setAttribute("aria-label", `${module.name} ${param.label} value`);

    const range = document.createElement("input");
    range.type = "range";
    range.id = id;
    range.name = id;
    range.min = String(param.min);
    range.max = String(param.max);
    range.step = String(param.step);
    range.value = String(state.modules[module.id][param.key]);
    range.setAttribute("aria-label", `${module.name} ${param.label} slider`);

    const commit = (raw, source) => {
      const clamped = Math.min(param.max, Math.max(param.min, raw));
      state.modules[module.id][param.key] = clamped;
      state.presetId = null;
      if (source !== "range") range.value = String(clamped);
      if (source !== "number") number.value = String(Number(clamped.toFixed(4)));
      render();
    };

    range.addEventListener("input", () => commit(Number(range.value), "range"));
    number.addEventListener("change", () => {
      const parsed = Number(number.value);
      if (Number.isNaN(parsed)) { number.value = String(state.modules[module.id][param.key]); return; }
      commit(parsed, "number");
    });

    row.append(label, number, range);
    params.appendChild(row);
  }

  container.append(heading, params);
  modulesBox.appendChild(container);
}

document.getElementById("name").addEventListener("input", (event) => {
  state.name = event.target.value || "Custom voice";
  state.presetId = null;
  render();
});
document.getElementById("tag").addEventListener("input", (event) => {
  state.tag = event.target.value || "custom";
  state.presetId = null;
  render();
});

document.getElementById("reset").addEventListener("click", () => {
  state.modules = clone(NEUTRAL);
  state.name = "Custom voice";
  state.tag = "custom";
  state.presetId = null;
  document.getElementById("name").value = state.name;
  document.getElementById("tag").value = state.tag;
  render();
});

function applyPreset(presetId) {
  const preset = PRESETS.find((item) => item.id === presetId);
  if (!preset) return;

  state.modules = clone(NEUTRAL);
  for (const [moduleId, values] of Object.entries(preset.modules)) {
    state.modules[moduleId].on = true;
    Object.assign(state.modules[moduleId], values);
  }
  state.name = preset.name;
  state.tag = preset.tag;
  state.presetId = presetId;

  document.getElementById("name").value = state.name;
  document.getElementById("tag").value = state.tag;
  render();
}

// ── deep link: the whole sheet lives in the URL hash ───────────────────────

function serializeState() {
  return { n: state.name, t: state.tag, p: state.presetId, m: state.modules };
}

function stateHash() {
  return "#s=" + encodeURIComponent(JSON.stringify(serializeState()));
}

let hashTimer = null;

function syncHash() {
  clearTimeout(hashTimer);
  hashTimer = setTimeout(() => {
    history.replaceState(null, "", stateHash());
  }, 200);
}

function flushHash() {
  clearTimeout(hashTimer);
  history.replaceState(null, "", stateHash());
}

function restoreFromHash() {
  const match = location.hash.match(/^#s=(.*)$/);
  if (!match) return false;
  let data;
  try {
    data = JSON.parse(decodeURIComponent(match[1]));
  } catch {
    return false;
  }
  if (!data || typeof data !== "object") return false;

  const modules = clone(NEUTRAL);
  for (const module of MODULES) {
    const saved = data.m && typeof data.m === "object" ? data.m[module.id] : null;
    if (!saved || typeof saved !== "object") continue;
    const target = modules[module.id];
    target.on = saved.on === true;
    for (const param of module.params) {
      const raw = Number(saved[param.key]);
      if (Number.isFinite(raw)) {
        target[param.key] = Math.min(param.max, Math.max(param.min, raw));
      }
    }
  }

  state.modules = modules;
  state.name = typeof data.n === "string" && data.n ? data.n : "Custom voice";
  state.tag = typeof data.t === "string" && data.t ? data.t : "custom";
  state.presetId = typeof data.p === "string" ? data.p : null;

  document.getElementById("name").value = state.name;
  document.getElementById("tag").value = state.tag;
  return true;
}

// ── the plotted model ──────────────────────────────────────────────────────
// A depiction, not audio: log-frequency magnitude envelope built from a
// harmonic series shaped by each module in chain order.

const BINS = 300;
const F_MIN = 60;
const F_MAX = 14000;
const F0 = 112;

const binToFreq = (i) => F_MIN * Math.pow(F_MAX / F_MIN, i / (BINS - 1));
const freqToBin = (f) => (Math.log(f / F_MIN) / Math.log(F_MAX / F_MIN)) * (BINS - 1);

function gaussian(f, centre, width) {
  const d = (f - centre) / width;
  return Math.exp(-d * d);
}

function baseVoiceEnvelope() {
  const out = new Float64Array(BINS);
  for (let n = 1; n <= 60; n++) {
    const hf = F0 * n;
    if (hf > F_MAX * 1.2) break;
    const bin = freqToBin(hf);
    if (bin < 0 || bin > BINS - 1) continue;
    out[Math.round(bin)] += 1 / Math.pow(n, 1.05);
  }
  return out;
}

const BASE = baseVoiceEnvelope();

function sampleAt(spec, freq) {
  const bin = freqToBin(freq);
  if (bin < 0 || bin > BINS - 1) return 0;
  const lo = Math.floor(bin);
  const hi = Math.min(BINS - 1, lo + 1);
  const t = bin - lo;
  return spec[lo] * (1 - t) + spec[hi] * t;
}

function shiftSpectrum(spec, ratio) {
  const out = new Float64Array(BINS);
  for (let i = 0; i < BINS; i++) out[i] = sampleAt(spec, binToFreq(i) / ratio);
  return out;
}

function lerpSpectrum(a, b, t) {
  const out = new Float64Array(BINS);
  for (let i = 0; i < BINS; i++) out[i] = a[i] + (b[i] - a[i]) * t;
  return out;
}

function computeSpectrum() {
  let spec = Float64Array.from(BASE);

  // 01 pitch + formants
  const pitch = state.modules.pitch;
  if (pitch.on) {
    const ratio = Math.pow(2, pitch.pitchSemitones / 12);
    const shifted = shiftSpectrum(spec, ratio);

    const formantRatio = Math.pow(2, pitch.formantSemitones / 12);
    const weight = Math.min(1, Math.abs(pitch.formantSemitones) / 6);
    const voiced = new Float64Array(BINS);
    for (let i = 0; i < BINS; i++) {
      const f = binToFreq(i);
      const emphasis =
        1 +
        1.5 * gaussian(f, 520 * formantRatio, 220 * formantRatio) +
        1.1 * gaussian(f, 1480 * formantRatio, 520 * formantRatio) +
        0.7 * gaussian(f, 2600 * formantRatio, 900 * formantRatio);
      voiced[i] = shifted[i] * (1 + (emphasis - 1) * weight);
    }
    spec = lerpSpectrum(spec, voiced, pitch.mix);
  }

  // 02 ring modulation + bitcrush + downsample
  const robot = state.modules.robot;
  if (robot.on) {
    const wet = new Float64Array(BINS);
    const carrier = robot.carrierHz;
    for (let i = 0; i < BINS; i++) {
      const f = binToFreq(i);
      wet[i] =
        0.5 * sampleAt(spec, f) +
        0.3 * sampleAt(spec, Math.abs(f - carrier)) +
        0.2 * sampleAt(spec, f + carrier);
    }

    const crusher = (16 - robot.crushBits) / 14;
    const decimator = Math.min(1, (robot.downsample - 1) / 16);
    const haze = crusher * 0.16 + decimator * 0.10;
    for (let i = 0; i < BINS; i++) wet[i] += haze / Math.pow(1 + binToFreq(i) / 3000, 0.6);

    spec = lerpSpectrum(spec, wet, robot.mix);
  }

  // 03 reverb: diffuse floor grows with tail and size
  const space = state.modules.space;
  if (space.on) {
    const wet = new Float64Array(BINS);
    const spread = 0.10 + space.decay * 0.22;
    for (let i = 0; i < BINS; i++) {
      const f = binToFreq(i);
      const diffuse = 0.35 / Math.pow(1 + f / (900 * space.size), 0.75);
      wet[i] = spec[i] * (1 - 0.25 * space.damping) + diffuse * spread;
    }
    spec = lerpSpectrum(spec, wet, space.mix);
  }

  // 04 drive, tilt, telephone
  const color = state.modules.color;
  if (color.on) {
    const wet = new Float64Array(BINS);
    for (let i = 0; i < BINS; i++) {
      const f = binToFreq(i);
      let value = spec[i];

      const shelf = 1 + (color.drive - 1) * 0.16 * Math.log2(1 + f / 400);
      value *= shelf;

      const tiltGain = 1 + color.tilt * 0.7 * Math.min(1, Math.abs(Math.log2(f / 700)) / 3.5) * Math.sign(Math.log2(f / 700) || 1);
      value *= Math.max(0.15, tiltGain);

      if (color.telephone > 0) {
        const band = 0.12 + 0.88 * (gaussian(f, 1250, 700) * 0.8 + gaussian(f, 620, 380) * 0.35);
        value *= 1 + (band - 1) * color.telephone;
      }

      if (color.gateDb > -60) {
        const floor = Math.pow(10, color.gateDb / 20) * 2.2;
        value = Math.max(0, value - floor * 0.35);
      }

      wet[i] = value;
    }
    spec = lerpSpectrum(spec, wet, color.mix);
  }

  // 05 clean: gate plus limiting
  const clean = state.modules.clean;
  if (clean.on && clean.gateDb > -60) {
    const floor = Math.pow(10, clean.gateDb / 20) * 40;
    for (let i = 0; i < BINS; i++) spec[i] = Math.max(0, spec[i] - floor);
  }

  let peak = 0;
  for (const v of spec) peak = Math.max(peak, v);
  if (peak > 0) for (let i = 0; i < BINS; i++) spec[i] /= peak;

  return spec;
}

// ── drawing: a pen plotter on graph paper ──────────────────────────────────
// Canvas size is measured only from ResizeObserver / resize events, never
// inside render() — no layout reads on the interaction path.

const canvas = document.getElementById("spectrum");
const ctx = canvas.getContext("2d");

const INK = "rgba(60,240,60,0.85)";
const INK_38 = "rgba(60,240,60,0.50)";
const INK_22 = "rgba(60,240,60,0.28)";
const INK_12 = "rgba(60,240,60,0.14)";
const OCHRE = "rgba(60,240,60,0.32)";
const SIGNAL = "#3CF03C";

let hatchPattern = null;
let view = { width: 0, height: 0 };

function makeHatch() {
  const tile = document.createElement("canvas");
  tile.width = 6;
  tile.height = 6;
  const tctx = tile.getContext("2d");
  tctx.strokeStyle = "rgba(60,240,60,0.20)";
  tctx.lineWidth = 1;
  tctx.beginPath();
  tctx.moveTo(-1, 7);
  tctx.lineTo(7, -1);
  tctx.stroke();
  return ctx.createPattern(tile, "repeat");
}

function sizeCanvas() {
  const rect = canvas.getBoundingClientRect();
  const scale = window.devicePixelRatio || 1;
  const w = Math.max(1, Math.floor(rect.width * scale));
  const h = Math.max(1, Math.floor(rect.height * scale));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  view = { width: rect.width, height: rect.height };
}

function draw(spec) {
  const { width, height } = view;
  if (width < 2 || height < 2) return;
  if (!hatchPattern) hatchPattern = makeHatch();

  ctx.clearRect(0, 0, width, height);

  const padL = 34;
  const padR = 16;
  const padT = 30;
  const padB = 26;
  const plotW = Math.max(1, width - padL - padR);
  const plotH = Math.max(1, height - padT - padB);
  const baseline = padT + plotH;

  const xOf = (bin) => padL + (bin / (BINS - 1)) * plotW;
  const yOf = (value) => baseline - value * plotH * 0.94;

  // ── graph paper: horizontal rules
  ctx.strokeStyle = INK_12;
  ctx.lineWidth = 1;
  for (let k = 0; k <= 4; k++) {
    const y = padT + (plotH / 4) * k + 0.5;
    ctx.beginPath();
    ctx.moveTo(padL, y);
    ctx.lineTo(padL + plotW, y);
    ctx.stroke();
  }
  for (let k = 0; k <= 4; k++) {
    const y = padT + (plotH / 4) * k;
    ctx.fillStyle = INK_38;
    ctx.font = "9px 'Courier New', monospace";
    ctx.textAlign = "right";
    ctx.fillText(`${k === 0 ? 0 : -12 * k}`, padL - 6, Math.min(baseline - 1, Math.max(padT + 4, y + 3)));
  }

  // ── vertical decade rules
  const decades = [100, 250, 500, 1000, 2000, 4000, 8000];
  ctx.setLineDash([2, 3]);
  ctx.strokeStyle = INK_22;
  ctx.textAlign = "center";
  for (const freq of decades) {
    const x = Math.round(xOf(freqToBin(freq))) + 0.5;
    ctx.beginPath();
    ctx.moveTo(x, padT);
    ctx.lineTo(x, baseline);
    ctx.stroke();

    ctx.fillStyle = INK_38;
    ctx.font = "9px 'Courier New', monospace";
    ctx.fillText(freq >= 1000 ? `${freq / 1000}k` : String(freq), x, height - 9);
  }
  ctx.setLineDash([]);

  // ── harmonic comb, in ochre hairlines
  ctx.strokeStyle = OCHRE;
  ctx.lineWidth = 1;
  const pitch = state.modules.pitch;
  const ratio = pitch.on ? Math.pow(2, pitch.pitchSemitones / 12) : 1;
  for (let n = 1; n <= 56; n++) {
    const freq = F0 * ratio * n;
    if (freq > F_MAX) break;
    const x = Math.round(xOf(freqToBin(freq))) + 0.5;
    const magnitude = sampleAt(spec, freq);
    const top = yOf(magnitude);
    ctx.beginPath();
    ctx.moveTo(x, baseline);
    ctx.lineTo(x, top);
    ctx.stroke();
  }

  // ── the trace
  ctx.beginPath();
  ctx.moveTo(xOf(0), baseline);
  for (let i = 0; i < BINS; i++) ctx.lineTo(xOf(i), yOf(spec[i]));
  ctx.lineTo(xOf(BINS - 1), baseline);
  ctx.closePath();
  ctx.fillStyle = hatchPattern;
  ctx.fill();

  ctx.beginPath();
  for (let i = 0; i < BINS; i++) {
    const x = xOf(i);
    const y = yOf(spec[i]);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = SIGNAL;
  ctx.lineWidth = 1.4;
  ctx.lineJoin = "round";
  ctx.stroke();

  // ── axes
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padL, padT - 4);
  ctx.lineTo(padL, baseline + 0.5);
  ctx.lineTo(padL + plotW, baseline + 0.5);
  ctx.stroke();

  // amplitude axis caption
  ctx.fillStyle = INK_38;
  ctx.font = "9px 'Courier New', monospace";
  ctx.textAlign = "right";
  ctx.fillText("dB", padL - 6, padT - 9);
}

const redraw = () => draw(computeSpectrum());

new ResizeObserver(() => { sizeCanvas(); redraw(); }).observe(canvas);
window.addEventListener("resize", () => { sizeCanvas(); redraw(); });

// ── the specification text ─────────────────────────────────────────────────

function describeModule(module, values) {
  const bits = [];
  const round = (v, d = 1) => nf(v, d);

  if (module.id === "pitch") {
    bits.push(`pitch ${values.pitchSemitones > 0 ? "+" : ""}${round(values.pitchSemitones)} semitones`);
    if (values.formantSemitones !== 0) {
      bits.push(`formants ${values.formantSemitones > 0 ? "+" : ""}${round(values.formantSemitones)} (${values.formantSemitones > 0 ? "narrower throat" : "larger body"})`);
    }
    if (values.mix < 0.99) bits.push(`${Math.round(values.mix * 100)}% wet`);
  }

  if (module.id === "robot") {
    bits.push(`ring modulation at ${Math.round(values.carrierHz)} Hz`);
    if (values.crushBits < 15.5) bits.push(`bit depth down to ${round(values.crushBits)} bit`);
    if (values.downsample > 1) bits.push(`${Math.round(values.downsample)}× sample-rate reduction`);
    if (values.mix < 0.99) bits.push(`${Math.round(values.mix * 100)}% wet`);
  }

  if (module.id === "space") {
    const size = values.size < 0.8 ? "small" : values.size > 1.4 ? "large" : "medium";
    const tail = values.decay < 0.6 ? "short" : values.decay > 0.85 ? "very long" : "medium";
    bits.push(`a ${size} room with a ${tail} tail (decay ${round(values.decay)}, damping ${round(values.damping)})`);
    if (values.preDelayMs > 20) bits.push(`${Math.round(values.preDelayMs)} ms pre-delay`);
    bits.push(`${Math.round(values.mix * 100)}% wet`);
  }

  if (module.id === "color") {
    if (values.drive > 1.4) bits.push(`drive at ${round(values.drive)}`);
    if (Math.abs(values.tilt) > 0.08) bits.push(`tilt ${values.tilt > 0 ? "bright" : "dark"} (${round(values.tilt, 2)})`);
    if (values.telephone > 0.05) bits.push(`telephone band at ${Math.round(values.telephone * 100)}%`);
    if (values.gateDb > -60) bits.push(`gate at ${round(values.gateDb)} dB`);
    if (values.mix < 0.99) bits.push(`${Math.round(values.mix * 100)}% wet`);
  }

  if (module.id === "clean") {
    if (values.gateDb > -60) bits.push(`gate at ${round(values.gateDb)} dB`);
    if (values.targetDb !== NEUTRAL.clean.targetDb) bits.push(`target level ${round(values.targetDb)} dB`);
    if (values.ceilingDb !== NEUTRAL.clean.ceilingDb) bits.push(`ceiling ${round(values.ceilingDb)} dB`);
  }

  return bits.join(", ");
}

function buildPrompt() {
  const active = MODULES.filter((module) => state.modules[module.id].on);
  if (!active.length) {
    return "Set TeaMic to passthrough: every module off, so the signal stays dry.";
  }

  const lines = [];

  if (state.presetId) {
    lines.push(`Keep the TeaMic preset “${state.name}” (${state.tag}) but note these values so a variant can be built.`);
  } else {
    lines.push(`Add a TeaMic voice preset called “${state.name}” with the tag “${state.tag}”.`);
  }

  lines.push("");

  for (const module of active) {
    lines.push(`• ${module.name}: ${describeModule(module, state.modules[module.id])}.`);
  }

  const off = MODULES.filter((module) => !state.modules[module.id].on).map((module) => module.name);
  if (off.length) {
    lines.push("");
    lines.push(`Leave ${off.join(", ")} off.`);
  }

  lines.push("");
  lines.push(
    "Keep the chain order Pitch → Machine → Space → Character → Clean, wire the parameters to the matching module endpoints in the Faust build, and add it to the PRESETS array in app.js."
  );

  return lines.join("\n");
}

function buildJson() {
  const modules = {};
  for (const module of MODULES) {
    const values = state.modules[module.id];
    if (!values.on) continue;
    const entry = {};
    for (const [key, value] of Object.entries(values)) {
      if (key === "on") continue;
      if (value !== NEUTRAL[module.id][key]) entry[key] = value;
    }
    modules[module.id] = entry;
  }

  const selected = PRESETS.find((preset) => preset.id === state.presetId);
  const id = selected ? selected.id
    : state.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "custom";
  return JSON.stringify({ id, name: state.name, tag: state.tag, modules }, null, 2);
}

// ── render ─────────────────────────────────────────────────────────────────

const promptEl = document.getElementById("prompt");
const chainEl = document.getElementById("chain");
const stageTitle = document.getElementById("stageTitle");
const stageTag = document.getElementById("stageTag");

function render() {
  for (const module of MODULES) {
    const container = modulesBox.querySelector(`.module[data-module="${module.id}"]`);
    const values = state.modules[module.id];
    container.dataset.on = values.on ? "true" : "false";
    container.querySelector(".module-head").setAttribute("aria-checked", values.on ? "true" : "false");

    for (const param of module.params) {
      const range = container.querySelector(`#${module.id}-${param.key}`);
      const number = container.querySelector(`#${module.id}-${param.key}-num`);
      if (document.activeElement !== number) number.value = String(Number(values[param.key].toFixed(4)));
      if (document.activeElement !== range) range.value = String(values[param.key]);
    }
  }

  for (const button of presetBox.querySelectorAll(".preset")) {
    button.setAttribute("aria-pressed", button.dataset.preset === state.presetId ? "true" : "false");
  }

  stageTitle.textContent = state.name;
  stageTag.textContent = state.tag;

  chainEl.replaceChildren();
  MODULES.forEach((module, index) => {
    if (index > 0) {
      const arrow = document.createElement("span");
      arrow.className = "arrow";
      arrow.textContent = "→";
      chainEl.appendChild(arrow);
    }
    const node = document.createElement("span");
    node.className = "node";
    node.dataset.on = state.modules[module.id].on ? "true" : "false";
    node.textContent = module.name;
    chainEl.appendChild(node);
  });

  redraw();
  promptEl.textContent = buildPrompt();
  syncHash();
}

// ── audition: a rough Web Audio approximation of the chain ─────────────────

let audio = null;

function makeVowelBuffer(ctx) {
  const seconds = 2.4;
  const rate = ctx.sampleRate;
  const buffer = ctx.createBuffer(1, Math.floor(rate * seconds), rate);
  const data = buffer.getChannelData(0);
  const f0 = 118;
  let phase = 0;
  const formants = [730, 1090, 2440];
  const mem = formants.map(() => ({ y1: 0, y2: 0 }));
  const coeffs = formants.map((frequency) => {
    const bandwidth = 80 + frequency * 0.05;
    const r = Math.exp((-Math.PI * bandwidth) / rate);
    return { a1: 2 * r * Math.cos((2 * Math.PI * frequency) / rate), a2: -r * r };
  });

  for (let i = 0; i < data.length; i++) {
    const t = i / rate;
    const glide = 1 + 0.04 * Math.sin(2 * Math.PI * 0.8 * t);
    phase += (f0 * glide * (1 + 0.02 * Math.sin(2 * Math.PI * 5 * t))) / rate;

    let excitation = 0;
    if (phase >= 1) { phase -= 1; excitation = 1; }

    let shaped = 0;
    for (let k = 0; k < formants.length; k++) {
      const c = coeffs[k];
      const s = mem[k];
      const y = excitation + c.a1 * s.y1 + c.a2 * s.y2;
      s.y2 = s.y1;
      s.y1 = y;
      shaped += y * (k === 0 ? 1 : 0.6);
    }

    const fade = Math.min(1, t / 0.05, (seconds - t) / 0.25);
    data[i] = shaped * 0.02 * Math.max(0, fade);
  }

  let peak = 0;
  for (const v of data) peak = Math.max(peak, Math.abs(v));
  const gain = peak > 0 ? 0.5 / peak : 1;
  for (let i = 0; i < data.length; i++) data[i] *= gain;
  return buffer;
}

function makeImpulse(ctx) {
  const seconds = 1.6;
  const rate = ctx.sampleRate;
  const length = Math.floor(rate * seconds);
  const buffer = ctx.createBuffer(2, length, rate);
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel);
    for (let i = 0; i < length; i++) {
      const t = i / length;
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, 2.6);
    }
  }
  return buffer;
}

function setAuditionState(playing) {
  const button = document.getElementById("audition");
  document.getElementById("auditionLabel").textContent = playing ? "Stop" : "Audition";
  button.dataset.playing = playing ? "true" : "false";
  button.setAttribute("aria-pressed", playing ? "true" : "false");
}

function stopAudition() {
  if (!audio) return;
  if (audio.currentLfo) {
    try { audio.currentLfo.stop(); } catch {}
    audio.currentLfo = null;
  }
  if (audio.currentSource) {
    try { audio.currentSource.stop(); } catch {}
    audio.currentSource = null;
  }
  setAuditionState(false);
}

function audition() {
  const values = state.modules;

  if (audio && audio.currentSource) {
    stopAudition();
    return;
  }

  if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)();
  if (audio.state === "suspended") audio.resume();

  const ctx = audio;
  const source = ctx.createBufferSource();
  source.buffer = makeVowelBuffer(ctx);
  audio.currentSource = source;

  let node = source;

  if (values.pitch.on) {
    source.playbackRate.value = Math.pow(2, values.pitch.pitchSemitones / 12);
    if (Math.abs(values.pitch.formantSemitones) > 0.1) {
      const ratio = Math.pow(2, values.pitch.formantSemitones / 12);
      const amount = Math.min(1, Math.abs(values.pitch.formantSemitones) / 6);
      const filters = [520, 1480, 2600].map((base) => {
        const filter = ctx.createBiquadFilter();
        filter.type = "peaking";
        filter.frequency.value = Math.min(12000, base * ratio);
        filter.Q.value = 1.15;
        filter.gain.value = 9 * amount;
        return filter;
      });
      node.connect(filters[0]);
      filters[0].connect(filters[1]);
      filters[1].connect(filters[2]);
      node = filters[2];
    }
  }

  if (values.robot.on) {
    const ring = ctx.createGain();
    ring.gain.value = 0;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = values.robot.carrierHz;
    const depth = ctx.createGain();
    depth.gain.value = 1;
    lfo.connect(depth).connect(ring.gain);
    lfo.start();
    audio.currentLfo = lfo;

    const stage = ctx.createGain();
    stage.gain.value = values.robot.mix;
    node.connect(ring).connect(stage);
    const dryPart = ctx.createGain();
    dryPart.gain.value = 1 - values.robot.mix;
    node.connect(dryPart).connect(stage);
    node = stage;
  }

  if (values.space.on) {
    const convolver = ctx.createConvolver();
    convolver.buffer = makeImpulse(ctx);
    const wet = ctx.createGain();
    wet.gain.value = Math.min(1, values.space.mix * (0.5 + values.space.decay));
    const dry = ctx.createGain();
    dry.gain.value = 1 - Math.min(0.85, values.space.mix);
    const sum = ctx.createGain();
    node.connect(dry).connect(sum);
    node.connect(convolver).connect(wet).connect(sum);
    node = sum;
  }

  if (values.color.on) {
    const stage = ctx.createGain();
    stage.gain.value = 1;

    if (values.color.drive > 1.2) {
      const shaper = ctx.createWaveShaper();
      const samples = 1024;
      const curve = new Float32Array(samples);
      const k = values.color.drive * 4;
      for (let i = 0; i < samples; i++) {
        const x = (i / (samples - 1)) * 2 - 1;
        curve[i] = Math.tanh(x * k) / Math.tanh(k);
      }
      shaper.curve = curve;
      shaper.oversample = "2x";
      const trim = ctx.createGain();
      trim.gain.value = 1 / (1 + (values.color.drive - 1) * 0.22);
      node.connect(shaper).connect(trim).connect(stage);
    } else {
      node.connect(stage);
    }

    if (Math.abs(values.color.tilt) > 0.05) {
      const shelf = ctx.createBiquadFilter();
      shelf.type = values.color.tilt > 0 ? "highshelf" : "lowshelf";
      shelf.frequency.value = 700;
      shelf.gain.value = values.color.tilt * 12;
      stage.connect(shelf);
      node = shelf;
    } else {
      node = stage;
    }

    if (values.color.telephone > 0.05) {
      const band = ctx.createBiquadFilter();
      band.type = "bandpass";
      band.frequency.value = 1250;
      band.Q.value = 0.9;
      const blend = ctx.createGain();
      const straight = ctx.createGain();
      const shaped = ctx.createGain();
      straight.gain.value = 1 - values.color.telephone;
      shaped.gain.value = values.color.telephone * 2;
      node.connect(straight).connect(blend);
      node.connect(band).connect(shaped).connect(blend);
      node = blend;
    }
  }

  if (values.clean.on) {
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = values.clean.targetDb;
    comp.ratio.value = 4;
    comp.attack.value = 0.01;
    comp.release.value = 0.25;
    node.connect(comp);
    node = comp;
  }

  const master = ctx.createGain();
  master.gain.value = 0.9;
  node.connect(master).connect(ctx.destination);

  source.start();
  source.onended = () => {
    if (audio.currentSource === source) {
      audio.currentSource = null;
      setAuditionState(false);
    }
  };
  setAuditionState(true);
}

document.getElementById("audition").addEventListener("click", audition);

// ── copy ───────────────────────────────────────────────────────────────────

const copyStatus = document.getElementById("copyStatus");

async function copyText(text, button, announcement) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    document.body.appendChild(area);
    area.select();
    document.execCommand("copy");
    area.remove();
  }
  const original = button.textContent;
  button.dataset.done = "true";
  button.textContent = "Copied";
  copyStatus.textContent = announcement || "Copied to clipboard";
  setTimeout(() => {
    button.dataset.done = "false";
    button.textContent = original;
  }, 1400);
}

document.getElementById("copyPrompt").addEventListener("click", (event) =>
  copyText(promptEl.textContent, event.currentTarget, "Prompt copied to clipboard")
);
document.getElementById("copyJson").addEventListener("click", (event) =>
  copyText(buildJson(), event.currentTarget, "JSON copied to clipboard")
);
document.getElementById("copyLink").addEventListener("click", (event) => {
  flushHash();
  copyText(location.href, event.currentTarget, "Link to this exact sheet copied to clipboard");
});

// ── boot ───────────────────────────────────────────────────────────────────

sizeCanvas();
if (!restoreFromHash()) applyPreset("machine");
else render();