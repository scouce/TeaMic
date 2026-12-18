//==============================================================================
//  TeaMic — voice studio
//  Live voice engine: microphone or test clip -> 5 Faust/WASM modules -> monitors + recording.
//
//  Each module is a Faust program compiled ahead of time with `faust -lang wasm`
//  and loaded as an ES module. A bypassed module leaves the signal untouched.
//==============================================================================

const MODULES = [
  {
    id: "pitch",
    name: "Pitch",
    step: "01",
    file: "./generated/faust/engine.js",
    worklet: "pitch",
    summary: "pitch and formants",
    defaults: { pitchSemitones: 0, formantSemitones: 0, wetMix: 1, bypass: 1 },
    params: [
      { endpoint: "pitchSemitones", label: "Pitch", min: -12, max: 12, step: 0.1, format: semitone },
      { endpoint: "formantSemitones", label: "Formant", min: -12, max: 12, step: 0.1, format: semitone },
      { endpoint: "wetMix", label: "Mix", min: 0, max: 1, step: 0.01, format: percent }
    ]
  },
  {
    id: "robot",
    name: "Machine",
    step: "02",
    file: "./generated/faust/engine.js",
    worklet: "robot",
    summary: "ring modulation and bitcrush",
    defaults: { carrierHz: 92, crushBits: 16, downsample: 1, wetMix: 1, bypass: 1 },
    params: [
      { endpoint: "carrierHz", label: "Carrier", min: 20, max: 2400, step: 1, format: hertz },
      { endpoint: "crushBits", label: "Bits", min: 2, max: 16, step: 0.5, format: bits },
      { endpoint: "downsample", label: "Downsample", min: 1, max: 32, step: 1, format: integer },
      { endpoint: "wetMix", label: "Mix", min: 0, max: 1, step: 0.01, format: percent }
    ]
  },
  {
    id: "space",
    name: "Space",
    step: "03",
    file: "./generated/faust/engine.js",
    worklet: "space",
    summary: "Schroeder reverb",
    defaults: { size: 1, decay: 0.78, damping: 0.35, preDelayMs: 18, wetMix: 0.3, bypass: 1 },
    params: [
      { endpoint: "size", label: "Room", min: 0.3, max: 2, step: 0.01, format: decimal },
      { endpoint: "decay", label: "Tail", min: 0.2, max: 0.94, step: 0.01, format: decimal },
      { endpoint: "damping", label: "Damping", min: 0, max: 0.9, step: 0.01, format: decimal },
      { endpoint: "preDelayMs", label: "Pre-delay", min: 0, max: 150, step: 1, format: milliseconds },
      { endpoint: "wetMix", label: "Mix", min: 0, max: 1, step: 0.01, format: percent }
    ]
  },
  {
    id: "color",
    name: "Character",
    step: "04",
    file: "./generated/faust/engine.js",
    worklet: "color",
    summary: "drive, tilt and telephone",
    defaults: { drive: 1, tilt: 0, telephone: 0, gateDb: -72, wetMix: 1, bypass: 1 },
    params: [
      { endpoint: "drive", label: "Drive", min: 1, max: 20, step: 0.1, format: decimal },
      { endpoint: "tilt", label: "Tilt dark ↔ bright", min: -1, max: 1, step: 0.01, format: decimal },
      { endpoint: "telephone", label: "Telephone", min: 0, max: 1, step: 0.01, format: percent },
      { endpoint: "gateDb", label: "Gate", min: -72, max: -12, step: 0.5, format: decibels },
      { endpoint: "wetMix", label: "Mix", min: 0, max: 1, step: 0.01, format: percent }
    ]
  },
  {
    id: "clean",
    name: "Clean",
    step: "05",
    file: "./generated/faust/engine.js",
    worklet: "clean",
    summary: "SeaMic heritage: gate, AGC, limiter",
    defaults: { gateDb: -72, targetDb: -18, ceilingDb: -1, bypass: 1 },
    params: [
      { endpoint: "gateDb", label: "Gate", min: -72, max: -20, step: 0.5, format: decibels },
      { endpoint: "targetDb", label: "Target level", min: -36, max: -6, step: 0.5, format: decibels },
      { endpoint: "ceilingDb", label: "Ceiling", min: -12, max: 0, step: 0.1, format: decibels }
    ]
  }
];

const PRESETS = [
  {
    id: "direct",
    name: "Direct",
    tag: "no effect",
    desc: "No processing. Your voice as it is, with the cleaning chain as a safety net.",
    modules: { clean: {} }
  },
  {
    id: "chirp",
    name: "Chirp",
    tag: "cartoon high",
    desc: "Pitch up and formants up: the voice of a cartoon character.",
    modules: {
      pitch: { pitchSemitones: 7.5, formantSemitones: 6.5, wetMix: 1 },
      color: { telephone: 0.22, drive: 1.6, wetMix: 0.6 }
    }
  },
  {
    id: "deep",
    name: "Deep",
    tag: "narrator",
    desc: "An octave down with the formants pulled down. Trailer narrator voice.",
    modules: {
      pitch: { pitchSemitones: -6, formantSemitones: -2.5, wetMix: 1 },
      clean: { targetDb: -16 }
    }
  },
  {
    id: "demon",
    name: "Demon",
    tag: "horror",
    desc: "Extreme low end with the formants pushed up: monster body, narrow throat.",
    modules: {
      pitch: { pitchSemitones: -9, formantSemitones: 6, wetMix: 1 },
      color: { drive: 5.5, tilt: -0.35, wetMix: 0.8 },
      space: { size: 1.45, decay: 0.86, damping: 0.3, preDelayMs: 30, wetMix: 0.26 }
    }
  },
  {
    id: "machine",
    name: "Machine",
    tag: "robot",
    desc: "Ring modulation at 92 Hz with reduced sample rate. A belt of synthetic voice.",
    modules: {
      robot: { carrierHz: 92, crushBits: 9, downsample: 2, wetMix: 0.92 },
      color: { telephone: 0.35, drive: 2, wetMix: 0.5 }
    }
  },
  {
    id: "radio",
    name: "Old radio",
    tag: "narrow band",
    desc: "Telephone band, saturation and a little tail. A 1962 broadcast voice.",
    modules: {
      color: { telephone: 0.92, drive: 3.4, tilt: -0.18, wetMix: 1 },
      space: { size: 0.6, decay: 0.5, damping: 0.62, preDelayMs: 6, wetMix: 0.12 }
    }
  },
  {
    id: "spirit",
    name: "Spirit",
    tag: "ethereal",
    desc: "Long, very diffuse reverb with a touch of pitch. Something that whispers.",
    modules: {
      pitch: { pitchSemitones: 1.2, formantSemitones: -2, wetMix: 0.85 },
      space: { size: 1.8, decay: 0.91, damping: 0.18, preDelayMs: 60, wetMix: 0.52 },
      color: { tilt: 0.3, wetMix: 0.55 }
    }
  },
  {
    id: "alien",
    name: "Alien",
    tag: "alien frequency",
    desc: "High carrier, formants down and fine bitcrush. Close encounter of the third kind.",
    modules: {
      robot: { carrierHz: 428, crushBits: 6.5, downsample: 3, wetMix: 0.85 },
      pitch: { pitchSemitones: 2.5, formantSemitones: -5, wetMix: 0.8 },
      space: { size: 1.3, decay: 0.8, damping: 0.28, preDelayMs: 24, wetMix: 0.3 }
    }
  },
  {
    id: "stadium",
    name: "Stadium",
    tag: "PA system",
    desc: "Drive, bright tilt and a medium tail. Half-time announcement to 60,000 people.",
    modules: {
      color: { drive: 2.6, tilt: 0.34, telephone: 0.12, wetMix: 0.9 },
      space: { size: 1.35, decay: 0.62, damping: 0.45, preDelayMs: 42, wetMix: 0.24 },
      clean: { targetDb: -15, ceilingDb: -1 }
    }
  },
  {
    id: "muzzle",
    name: "Muzzle",
    tag: "industrial",
    desc: "Hard distortion with the band chopped. A metallic scream for industrial music.",
    modules: {
      color: { drive: 11, telephone: 0.55, tilt: 0.5, wetMix: 1 },
      robot: { carrierHz: 180, crushBits: 4.5, downsample: 5, wetMix: 0.35 },
      clean: { ceilingDb: -2, targetDb: -17 }
    }
  }
];

const GRAPH_ORDER = ["pitch", "robot", "space", "color", "clean"];

// ── format helpers ──────────────────────────────────────────────────────────
// Numbers follow the document language through Intl.
// The space before a unit is non-breaking so the number never wraps alone.

const NBSP = "\u00A0";
const fmt1 = new Intl.NumberFormat("en-GB", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const fmt2 = new Intl.NumberFormat("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmt0 = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 0 });

function semitone(value) {
  const rounded = Math.abs(value) < 0.05 ? 0 : value;
  return `${rounded > 0 ? "+" : ""}${fmt1.format(rounded)}${NBSP}st`;
}
function percent(value) { return `${fmt0.format(Math.round(value * 100))}${NBSP}%`; }
function hertz(value) { return `${fmt0.format(Math.round(value))}${NBSP}Hz`; }
function bits(value) { return `${fmt1.format(value)}${NBSP}b`; }
function integer(value) { return `${fmt0.format(Math.round(value))}×`; }
function decimal(value) { return fmt2.format(value); }
function milliseconds(value) { return `${fmt0.format(Math.round(value))}${NBSP}ms`; }
function decibels(value) { return `${fmt1.format(value)}${NBSP}dB`; }
function kilohertz(value) { return `${fmt1.format(value / 1000)}${NBSP}kHz`; }
function secondsLabel(value) { return `${fmt1.format(value)}${NBSP}s`; }

// ── application state ───────────────────────────────────────────────────────

const state = {
  running: false,
  loading: false,
  presetId: "direct",
  soloModule: null,
  intensity: 1,
  modules: {},
  recording: false
};

for (const module of MODULES) {
  state.modules[module.id] = {
    enabled: false,
    params: { ...module.defaults }
  };
}

// ── dom refs ────────────────────────────────────────────────────────────────

const dom = {
  powerBtn: document.getElementById("power-btn"),
  powerLabel: document.querySelector("#power-btn .primary-btn-label"),
  statePill: document.getElementById("state-pill"),
  stateText: document.querySelector("#state-pill .pill-text"),
  latencyPill: document.getElementById("latency-pill"),
  helpBtn: document.getElementById("help-btn"),
  helpPanel: document.getElementById("help-panel"),
  presetList: document.getElementById("preset-list"),
  presetCount: document.getElementById("preset-count"),
  activePreset: document.getElementById("active-preset"),
  activeDesc: document.getElementById("active-desc"),
  deviceSelect: document.getElementById("device-select"),
  refreshDevices: document.getElementById("refresh-devices"),
  moduleStack: document.getElementById("module-stack"),
  modulesLoaded: document.getElementById("modules-loaded"),
  scope: document.getElementById("scope"),
  inMeter: document.getElementById("in-meter"),
  outMeter: document.getElementById("out-meter"),
  knob: document.getElementById("intensity-knob"),
  knobArc: document.getElementById("knob-arc"),
  knobPointer: document.getElementById("knob-pointer"),
  knobValue: document.getElementById("knob-value"),
  monitorVolume: document.getElementById("monitor-volume"),
  monitorValue: document.getElementById("monitor-value"),
  recordBtn: document.getElementById("record-btn"),
  recordLabel: document.getElementById("record-label"),
  downloadBtn: document.getElementById("download-btn"),
  rateReadout: document.getElementById("rate-readout"),
  chainReadout: document.getElementById("chain-readout"),
  toast: document.getElementById("toast"),
  demoClip: document.getElementById("demo-clip"),
  demoPlay: document.getElementById("demo-play"),
  demoStop: document.getElementById("demo-stop"),
  demoLoop: document.getElementById("demo-loop"),
  demoFile: document.getElementById("demo-file"),
  demoBrowse: document.getElementById("demo-browse"),
  demoState: document.getElementById("demo-state"),
  demoNote: document.getElementById("demo-note"),
  demoProgress: document.getElementById("demo-progress"),
  dropVeil: document.getElementById("drop-veil"),
  inputNote: document.getElementById("input-note"),
  inMeterTrack: document.getElementById("in-meter-track"),
  outMeterTrack: document.getElementById("out-meter-track")
};

// ── audio engine ────────────────────────────────────────────────────────────

const engine = {
  context: null,
  stream: null,
  source: null,
  master: null,
  analyser: null,
  inAnalyser: null,
  sessions: new Map(),
  recorderNode: null,
  recordedChunks: null,
  lastRecording: null
};

let toastTimer = null;
function toast(message, tone = "warn", duration = 6000) {
  dom.toast.textContent = message;
  dom.toast.dataset.tone = tone;
  dom.toast.hidden = false;
  requestAnimationFrame(() => { dom.toast.dataset.visible = "true"; });
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    dom.toast.dataset.visible = "false";
    setTimeout(() => { dom.toast.hidden = true; }, 300);
  }, duration);
}

function setState(stateName, label) {
  dom.statePill.dataset.state = stateName;
  dom.stateText.textContent = label;
}

function pushModuleValue(moduleId, endpoint, value) {
  const session = engine.sessions.get(moduleId);
  if (!session) return;
  try {
    session.sendEventOrValue(endpoint, value);
  } catch (error) {
    console.warn(`Could not send ${moduleId}.${endpoint}`, error);
  }
}

function effectiveWet(moduleId, value) {
  return moduleId === "pitch" || moduleId === "robot" || moduleId === "space" || moduleId === "color"
    ? value * state.intensity
    : value;
}

function pushModuleState(moduleId) {
  const moduleState = state.modules[moduleId];
  const spec = MODULES.find((item) => item.id === moduleId);
  if (!spec || !moduleState) return;

  for (const parameter of spec.params) {
    const raw = moduleState.params[parameter.endpoint];
    const value = parameter.endpoint === "wetMix" ? effectiveWet(moduleId, raw) : raw;
    pushModuleValue(moduleId, parameter.endpoint, value);
  }
  const solo = state.soloModule;
  let audible = moduleState.enabled;
  if (solo) audible = solo === moduleId;
  pushModuleValue(moduleId, "bypass", audible ? 0 : 1);
}

function pushEverything() {
  for (const module of MODULES) pushModuleState(module.id);
}

async function loadModule(spec) {
  const moduleUrl = new URL(spec.file, document.baseURI).href;
  const engineModule = await import(moduleUrl);
  if (typeof engineModule.createAudioWorkletNodePatchConnection !== "function") {
    throw new Error(`Module ${spec.name} does not expose createAudioWorkletNodePatchConnection.`);
  }
  return engineModule;
}

async function startEngine() {
  if (engine.context) return;
  state.loading = true;
  setState("loading", "loading DSP…");
  dom.powerBtn.disabled = true;

  try {
    const wantsMicrophone = dom.deviceSelect.value !== "none";

    const context = new (window.AudioContext || window.webkitAudioContext)({
      latencyHint: "interactive"
    });
    engine.context = context;

    // Everything that feeds the chain arrives here: the microphone or a test clip.
    engine.chainInput = context.createGain();
    engine.chainInput.gain.value = 1;

    engine.inAnalyser = context.createAnalyser();
    engine.inAnalyser.fftSize = 2048;
    engine.inAnalyser.connect(engine.chainInput);

    engine.master = context.createGain();
    engine.master.gain.value = Number(dom.monitorVolume.value) / 100;

    engine.analyser = context.createAnalyser();
    engine.analyser.fftSize = 2048;
    engine.analyser.smoothingTimeConstant = 0.6;

    // Load every module, then chain them in graph order.
    for (const spec of MODULES) {
      const engineModule = await loadModule(spec);
      const connection = await engineModule.createAudioWorkletNodePatchConnection(
        context,
        spec.worklet
      );
      engine.sessions.set(spec.id, connection);
    }

    let tail = engine.chainInput;
    for (const id of GRAPH_ORDER) {
      const session = engine.sessions.get(id);
      const node = session.audioNode || session.node;
      if (!node) throw new Error(`Module ${id} did not create an audio node.`);
      tail.connect(node);
      tail = node;
    }

    tail.connect(engine.master);
    engine.master.connect(engine.analyser);
    engine.analyser.connect(context.destination);

    pushEverything();
    await context.resume();

    if (wantsMicrophone) {
      const deviceId = dom.deviceSelect.value;
      engine.stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          deviceId: deviceId ? { exact: deviceId } : undefined,
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
          channelCount: 1
        }
      });
      engine.source = context.createMediaStreamSource(engine.stream);
      engine.source.connect(engine.inAnalyser);
    }

    state.running = true;
    state.loading = false;
    dom.powerBtn.disabled = false;
    dom.powerBtn.dataset.on = "true";
    dom.powerLabel.textContent = "STOP";
    setState("running", "live");
    dom.modulesLoaded.textContent = `${engine.sessions.size} / ${MODULES.length} modules loaded`;
    dom.recordBtn.disabled = false;
    dom.rateReadout.textContent = kilohertz(context.sampleRate);
    dom.chainReadout.textContent = `${GRAPH_ORDER.length} steps`;

    const latency = (context.baseLatency || 0) + (context.outputLatency || 0);
    dom.latencyPill.textContent = latency ? `${fmt0.format(latency * 1000)}${NBSP}ms` : "— ms";

    updateInputNote();

    if (wantsMicrophone) {
      const deviceId = dom.deviceSelect.value;
      if (deviceId) {
        const label = dom.deviceSelect.options[dom.deviceSelect.selectedIndex]?.textContent;
        toast(`Listening to “${label}”. Use headphones to avoid feedback.`, "ok", 5000);
      } else {
        toast("Microphone open. Use headphones to avoid feedback.", "ok", 5000);
      }
    } else {
      toast("Test mode: no microphone. Pick a clip in Test audio and press Play.", "ok", 7000);
    }

    startMeters();
  } catch (error) {
    console.error(error);
    state.loading = false;
    dom.powerBtn.disabled = false;
    setState("error", "error");
    toast(formatEngineError(error), "warn", 9000);
    await stopEngine();
  }
}

function formatEngineError(error) {
  const name = error?.name || "";
  if (name === "NotAllowedError" || name === "SecurityError") {
    return "The browser blocked the microphone. Grant permission for this site and try again.";
  }
  if (name === "NotFoundError" || name === "OverconstrainedError") {
    return "That microphone was not found. Choose “system default microphone” or refresh the list.";
  }
  if (name === "NotReadableError") {
    return "The microphone is in use by another application. Close it and try again.";
  }
  return `Could not start the engine: ${error?.message || error}`;
}

async function stopEngine() {
  if (state.recording) stopRecording();
  stopTestClip(true);
  try {
    engine.stream?.getTracks().forEach((track) => track.stop());
    for (const session of engine.sessions.values()) {
      try { session.audioNode?.disconnect(); } catch {}
    }
    await engine.context?.close();
  } catch (error) {
    console.warn(error);
  }

  engine.stream = null;
  engine.context = null;
  engine.source = null;
  engine.chainInput = null;
  engine.master = null;
  engine.analyser = null;
  engine.inAnalyser = null;
  engine.sessions.clear();

  state.running = false;
  dom.powerBtn.dataset.on = "false";
  dom.powerLabel.textContent = "START";
  dom.recordBtn.disabled = true;
  dom.modulesLoaded.textContent = "no modules loaded";
  dom.rateReadout.textContent = "—";
  dom.latencyPill.textContent = "— ms";
  setState("idle", "stopped");
  updateInputNote();
  stopMeters();
}

// ── recording ───────────────────────────────────────────────────────────────

const RECORDER_SOURCE = `
class TeaMicRecorder extends AudioWorkletProcessor {
  constructor() {
    super();
    this.chunks = [];
    this.recording = true;
    this.port.onmessage = (event) => {
      if (event.data === "stop") {
        this.recording = false;
        this.port.postMessage({ chunks: this.chunks });
        this.chunks = [];
      }
    };
  }
  process(inputs) {
    const input = inputs[0];
    if (input && input[0] && this.recording) {
      this.chunks.push(new Float32Array(input[0]));
    }
    return true;
  }
}
registerProcessor("teamic-recorder", TeaMicRecorder);
`;

async function startRecording() {
  if (!state.running || !engine.context) return;

  const context = engine.context;
  if (!engine.recorderReady) {
    const blob = new Blob([RECORDER_SOURCE], { type: "application/javascript" });
    const url = URL.createObjectURL(blob);
    await context.audioWorklet.addModule(url);
    URL.revokeObjectURL(url);
    engine.recorderReady = true;
  }

  engine.recorderNode = new AudioWorkletNode(context, "teamic-recorder");
  engine.recordedChunks = [];
  engine.recorderNode.port.onmessage = (event) => {
    if (event.data?.chunks) {
      const total = event.data.chunks.reduce((sum, chunk) => sum + chunk.length, 0);
      const merged = new Float32Array(total);
      let offset = 0;
      for (const chunk of event.data.chunks) {
        merged.set(chunk, offset);
        offset += chunk.length;
      }
      engine.lastRecording = merged;
      dom.downloadBtn.disabled = false;
      const duration = secondsLabel(merged.length / context.sampleRate);
      toast(`Recording ready: ${duration}. You can download the WAV now.`, "ok", 6000);
    }
  };
  engine.master.connect(engine.recorderNode);
  // The recorder needs a sink to be pulled by the graph.
  const silentSink = context.createGain();
  silentSink.gain.value = 0;
  engine.recorderNode.connect(silentSink);
  silentSink.connect(context.destination);
  engine.recorderSink = silentSink;

  state.recording = true;
  dom.recordBtn.setAttribute("aria-pressed", "true");
  dom.recordLabel.textContent = "STOP RECORDING";
}

function stopRecording() {
  if (!engine.recorderNode) return;
  engine.recorderNode.port.postMessage("stop");
  try { engine.master.disconnect(engine.recorderNode); } catch {}
  try { engine.recorderNode.disconnect(); } catch {}
  try { engine.recorderSink?.disconnect(); } catch {}
  engine.recorderNode = null;
  engine.recorderSink = null;
  state.recording = false;
  dom.recordBtn.setAttribute("aria-pressed", "false");
  dom.recordLabel.textContent = "RECORD";
}

function encodeWav(samples, sampleRate) {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const writeText = (offset, text) => {
    for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i));
  };

  writeText(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  writeText(8, "WAVE");
  writeText(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeText(36, "data");
  view.setUint32(40, samples.length * 2, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += 2;
  }

  return new Blob([view], { type: "audio/wav" });
}

function downloadRecording() {
  if (!engine.lastRecording) return;
  const blob = encodeWav(engine.lastRecording, engine.context?.sampleRate || 48000);
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const preset = PRESETS.find((item) => item.id === state.presetId);
  link.href = url;
  link.download = `teamic-${preset ? preset.id : "voice"}-${Date.now()}.wav`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

// ── test audio (works with no microphone) ──────────────────────────────────

const TEST_BUFFERS = new Map();
const VOWELS = [
  { label: "A", f: [730, 1090, 2440] },
  { label: "E", f: [530, 1840, 2480] },
  { label: "I", f: [270, 2290, 3010] },
  { label: "O", f: [570, 840, 2410] },
  { label: "U", f: [300, 870, 2240] }
];

let testSource = null;
let testTimer = null;
let testStartAt = 0;
let testDuration = 0;
let uploadedBuffer = null;
let uploadedName = "";

// LibriSpeech dev-clean utterances, one per speaker (CC BY 4.0).
// Files live in assets/demo/voices/ as ls-<id>.flac; full credits in CREDITS.md.
const LIBRI_VOICES = [
  { id: "2277-149896-0000", speaker: "2277" },
  { id: "2035-147960-0000", speaker: "2035" },
  { id: "7976-110523-0020", speaker: "7976" },
  { id: "1988-147956-0004", speaker: "1988" },
  { id: "777-126732-0002", speaker: "777" },
  { id: "8297-275154-0019", speaker: "8297" },
  { id: "5536-43358-0001", speaker: "5536" },
  { id: "6313-76958-0018", speaker: "6313" }
];

// Public radio streams. All verified MP3-over-HTTPS with CORS enabled, which
// is what allows the audio to reach the Web Audio chain (a stream without
// CORS would taint the element and arrive as silence). Checked 2026-12-17.
const RADIO_STATIONS = [
  { id: "rne1", name: "RNE Radio 1", detail: "news & talk · Spain",
    url: "https://dispatcher.rndfnk.com/crtve/rne1/mad/mp3/high" },
  { id: "rne5", name: "RNE Radio 5", detail: "all news · Spain",
    url: "https://dispatcher.rndfnk.com/crtve/rne5/mad/mp3/high" },
  { id: "tsf", name: "TSF Jazz", detail: "jazz · Paris",
    url: "https://tsfjazz.ice.infomaniak.ch/tsfjazz-high.mp3" },
  { id: "franceinter", name: "France Inter", detail: "talk · Paris",
    url: "https://icecast.radiofrance.fr/franceinter-midfi.mp3" },
  { id: "fip", name: "FIP", detail: "eclectic music · Paris",
    url: "https://icecast.radiofrance.fr/fip-midfi.mp3" }
];

let radioElement = null;
let radioNode = null;
let radioStation = null;

function makeBuffer(context, seconds) {
  return context.createBuffer(1, Math.floor(context.sampleRate * seconds), context.sampleRate);
}

function renderSineSweep(context) {
  const seconds = 6;
  const buffer = makeBuffer(context, seconds);
  const data = buffer.getChannelData(0);
  const rate = context.sampleRate;
  const f0 = 100;
  const f1 = 8000;
  const fade = Math.floor(rate * 0.02);

  for (let i = 0; i < data.length; i++) {
    const t = i / data.length;
    // exponential sweep: equal time per octave
    const phase = ((2 * Math.PI * f0 * seconds) / Math.log(f1 / f0)) * (Math.pow(f1 / f0, t) - 1);
    let envelope = 1;
    if (i < fade) envelope = i / fade;
    if (i > data.length - fade) envelope = (data.length - i) / fade;
    data[i] = Math.sin(phase) * 0.35 * envelope;
  }
  return buffer;
}

function renderPinkNoise(context) {
  const seconds = 5;
  const buffer = makeBuffer(context, seconds);
  const data = buffer.getChannelData(0);
  const fade = Math.floor(context.sampleRate * 0.05);

  // Paul Kellet's economical pink noise filter
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  for (let i = 0; i < data.length; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.96900 * b2 + white * 0.1538520;
    b3 = 0.86650 * b3 + white * 0.3104856;
    b4 = 0.55000 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.0168980;
    let value = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
    b6 = white * 0.115926;

    let envelope = 1;
    if (i < fade) envelope = i / fade;
    if (i > data.length - fade) envelope = (data.length - i) / fade;
    data[i] = value * 0.9 * envelope;
  }
  return buffer;
}

function renderVowelSequence(context) {
  const perVowel = 1;
  const seconds = VOWELS.length * perVowel;
  const buffer = makeBuffer(context, seconds);
  const data = buffer.getChannelData(0);
  const rate = context.sampleRate;
  const f0 = 118;
  let periodCounter = 0;
  let vibratoPhase = 0;

  for (let v = 0; v < VOWELS.length; v++) {
    const formants = VOWELS[v].f;
    const start = Math.floor(v * perVowel * rate);
    const end = Math.floor((v + 1) * perVowel * rate);

    // three two-pole resonators shape a glottal pulse train into a vowel
    const state = formants.map(() => ({ y1: 0, y2: 0 }));
    const coefficients = formants.map((frequency) => {
      const bandwidth = 80 + frequency * 0.05;
      const r = Math.exp((-Math.PI * bandwidth) / rate);
      return { a1: 2 * r * Math.cos((2 * Math.PI * frequency) / rate), a2: -r * r };
    });

    for (let i = start; i < end; i++) {
      vibratoPhase += (2 * Math.PI * 5) / rate;
      const instantaneous = f0 * (1 + 0.02 * Math.sin(vibratoPhase));
      periodCounter += instantaneous / rate;

      let excitation = 0;
      if (periodCounter >= 1) {
        periodCounter -= 1;
        excitation = 1;
      }

      let shaped = 0;
      for (let k = 0; k < formants.length; k++) {
        const c = coefficients[k];
        const s = state[k];
        const y = excitation + c.a1 * s.y1 + c.a2 * s.y2;
        s.y2 = s.y1;
        s.y1 = y;
        shaped += y * (k === 0 ? 1 : 0.6);
      }

      const local = (i - start) / (end - start);
      const edge = Math.min(1, Math.min(local, 1 - local) / 0.08);
      data[i] = shaped * 0.02 * edge;
    }
  }

  // normalise to a comfortable level
  let peak = 0;
  for (const value of data) peak = Math.max(peak, Math.abs(value));
  const gain = peak > 0 ? 0.5 / peak : 1;
  for (let i = 0; i < data.length; i++) data[i] *= gain;
  return buffer;
}

function renderTestSignal(kind, context) {
  if (kind === "sweep") return renderSineSweep(context);
  if (kind === "noise") return renderPinkNoise(context);
  if (kind === "vowels") return renderVowelSequence(context);
  throw new Error(`Unknown test signal: ${kind}`);
}

async function getTestBuffer(kind) {
  if (kind === "upload") {
    if (!uploadedBuffer) throw new Error("No file loaded yet. Use Load file… first.");
    return uploadedBuffer;
  }

  const cacheKey = `${kind}@${engine.context.sampleRate}`;
  if (TEST_BUFFERS.has(cacheKey)) return TEST_BUFFERS.get(cacheKey);

  let buffer;
  if (kind.startsWith("ls:")) {
    const voice = LIBRI_VOICES.find((item) => `ls:${item.id}` === kind);
    if (!voice) throw new Error("Unknown LibriSpeech voice.");
    const url = new URL(`./assets/demo/voices/ls-${voice.id}.flac`, document.baseURI).href;
    const response = await fetch(url);
    if (!response.ok) throw new Error(`The voice clip could not be loaded (HTTP ${response.status}).`);
    buffer = await engine.context.decodeAudioData(await response.arrayBuffer());
  } else if (kind === "voice") {
    const url = new URL("./assets/demo/voice-en.wav", document.baseURI).href;
    const response = await fetch(url);
    if (!response.ok) throw new Error(`The demo clip could not be loaded (HTTP ${response.status}).`);
    buffer = await engine.context.decodeAudioData(await response.arrayBuffer());
  } else {
    buffer = renderTestSignal(kind, engine.context);
  }

  TEST_BUFFERS.set(cacheKey, buffer);
  return buffer;
}

function formatClock(seconds) {
  const whole = Math.max(0, Math.floor(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

function paintTestProgress() {
  if (!testSource && !radioStation) {
    dom.demoProgress.textContent = "";
    return;
  }
  if (!engine.context) return;
  const elapsed = Math.min(testDuration, (engine.context.currentTime - testStartAt));
  dom.demoProgress.textContent = radioStation
    ? `LIVE · ${formatClock(elapsed)}`
    : `${formatClock(elapsed)} / ${formatClock(testDuration)}`;
}

// ── live radio: a public MP3 stream through an <audio> element ──────────────
// The element is created fresh on every play: a media element can only ever
// have one MediaElementSourceNode, so reusing it across engine restarts (which
// build a new AudioContext) would throw. crossOrigin="anonymous" is what lets
// the stream reach the Web Audio chain instead of tainting it into silence.

function stopRadio() {
  if (radioNode) {
    try { radioNode.disconnect(); } catch {}
    radioNode = null;
  }
  if (radioElement) {
    try {
      radioElement.pause();
      radioElement.removeAttribute("src");
      radioElement.load();
    } catch {}
    radioElement = null;
  }
  radioStation = null;
}

async function playRadio(stationId) {
  const station = RADIO_STATIONS.find((item) => item.id === stationId);
  if (!station) return;
  try {
    if (!state.running) {
      await startEngine();
      if (!state.running) return;
    }

    stopTestClip(true);
    dom.demoState.textContent = "connecting…";

    radioElement = new Audio();
    radioElement.crossOrigin = "anonymous";
    radioElement.preload = "none";
    radioNode = engine.context.createMediaElementSource(radioElement);
    radioNode.connect(engine.inAnalyser);
    radioElement.src = station.url;
    radioStation = station;

    await radioElement.play();

    testStartAt = engine.context.currentTime;
    testDuration = Infinity;
    dom.demoPlay.disabled = true;
    dom.demoStop.disabled = false;
    dom.demoState.textContent = "live";
    paintTestProgress();
    testTimer = setInterval(paintTestProgress, 500);
  } catch (error) {
    console.error(error);
    stopTestClip(true);
    dom.demoState.textContent = "stopped";
    toast(`Could not play ${station.name}: ${error.message}. The stream may be down or refusing this origin.`, "warn", 8000);
  }
}

function stopTestClip(silent = false) {
  stopRadio();
  if (testSource) {
    try { testSource.onended = null; testSource.stop(); } catch {}
    try { testSource.disconnect(); } catch {}
    testSource = null;
  }
  clearInterval(testTimer);
  testTimer = null;
  dom.demoPlay.disabled = false;
  dom.demoStop.disabled = true;
  dom.demoProgress.textContent = "";
  if (!silent) dom.demoState.textContent = "stopped";
}

async function playTestClip() {
  const kind = dom.demoClip.value;
  if (kind.startsWith("radio:")) {
    await playRadio(kind.slice("radio:".length));
    return;
  }
  try {
    if (!state.running) {
      await startEngine();
      if (!state.running) return;
    }

    stopTestClip(true);
    dom.demoState.textContent = "loading…";
    const buffer = await getTestBuffer(kind);

    const source = engine.context.createBufferSource();
    source.buffer = buffer;
    source.loop = dom.demoLoop.checked;
    source.connect(engine.inAnalyser);
    source.start();

    testSource = source;
    testStartAt = engine.context.currentTime;
    testDuration = buffer.duration;

    source.onended = () => {
      if (testSource === source) stopTestClip();
    };

    dom.demoPlay.disabled = true;
    dom.demoStop.disabled = false;
    dom.demoState.textContent = dom.demoLoop.checked ? "playing (loop)" : "playing";
    paintTestProgress();
    testTimer = setInterval(paintTestProgress, 200);
  } catch (error) {
    console.error(error);
    stopTestClip(true);
    dom.demoState.textContent = "stopped";
    toast(`Could not play the test clip: ${error.message}`, "warn", 7000);
  }
}

async function loadTestFile(file) {
  if (!file) return;
  try {
    if (!engine.context) {
      await startEngine();
      if (!engine.context) return;
    }
    dom.demoState.textContent = "loading…";
    const data = await file.arrayBuffer();
    uploadedBuffer = await engine.context.decodeAudioData(data);
    uploadedName = file.name;

    const option = dom.demoClip.querySelector('option[value="upload"]');
    option.textContent = `Your file: ${file.name.slice(0, 26)}`;
    dom.demoClip.value = "upload";
    dom.demoNote.textContent = `${file.name} — ${formatClock(uploadedBuffer.duration)}. Local file, never uploaded.`;
    dom.demoState.textContent = "stopped";
    await playTestClip();
  } catch (error) {
    console.error(error);
    dom.demoState.textContent = "stopped";
    toast(`Could not read that file: ${error.message}. Try WAV, MP3, OGG or FLAC.`, "warn", 8000);
  }
}

function updateInputNote() {
  const noMicrophone = dom.deviceSelect.value === "none";
  dom.inputNote.textContent = noMicrophone
    ? "No microphone: only test audio reaches the chain"
    : "Microphone feeds the chain, with the browser's own processing off";
}

const DEFAULT_DEMO_NOTE = dom.demoNote.textContent;

function buildSourceOptions() {
  const voicesGroup = document.getElementById("voices-group");
  for (const voice of LIBRI_VOICES) {
    const option = document.createElement("option");
    option.value = `ls:${voice.id}`;
    option.textContent = `LibriSpeech · speaker ${voice.speaker}`;
    voicesGroup.appendChild(option);
  }
  const radioGroup = document.getElementById("radio-group");
  for (const station of RADIO_STATIONS) {
    const option = document.createElement("option");
    option.value = `radio:${station.id}`;
    option.textContent = `${station.name} — ${station.detail}`;
    radioGroup.appendChild(option);
  }
}

function updateDemoForSelection() {
  const kind = dom.demoClip.value;
  const isRadio = kind.startsWith("radio:");
  dom.demoLoop.disabled = isRadio;

  if (isRadio) {
    const station = RADIO_STATIONS.find((item) => `radio:${item.id}` === kind);
    dom.demoNote.textContent = station
      ? `${station.name} (${station.detail}) — live public MP3 stream with CORS enabled, so it reaches the chain like the microphone would. Loop does not apply to live radio.`
      : DEFAULT_DEMO_NOTE;
    return;
  }
  if (kind.startsWith("ls:")) {
    const voice = LIBRI_VOICES.find((item) => `ls:${item.id}` === kind);
    dom.demoNote.textContent = voice
      ? `LibriSpeech dev-clean ${voice.id}, speaker ${voice.speaker} — public-domain audiobook speech, CC BY 4.0. Full credits in assets/demo/CREDITS.md.`
      : DEFAULT_DEMO_NOTE;
    return;
  }
  dom.demoNote.textContent = DEFAULT_DEMO_NOTE;
}

// ── meters + oscilloscope ───────────────────────────────────────────────────

let animationHandle = null;

function startMeters() {
  stopMeters();
  const context = engine.context;
  const inputBuffer = new Float32Array(engine.inAnalyser.fftSize);
  const outputBuffer = new Float32Array(engine.analyser.fftSize);
  const canvas = dom.scope;
  const ctx2d = canvas.getContext("2d");
  let levelIn = 0;
  let levelOut = 0;

  const resize = () => {
    const ratio = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = Math.max(1, Math.floor(rect.width * ratio));
    canvas.height = Math.max(1, Math.floor(rect.height * ratio));
    ctx2d.setTransform(ratio, 0, 0, ratio, 0, 0);
  };
  resize();
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  engine.scopeObserver = observer;

  const draw = () => {
    animationHandle = requestAnimationFrame(draw);
    if (!engine.context || engine.context.state === "suspended") return;

    engine.inAnalyser.getFloatTimeDomainData(inputBuffer);
    engine.analyser.getFloatTimeDomainData(outputBuffer);

    const peakIn = peakLevel(inputBuffer);
    const peakOut = peakLevel(outputBuffer);

    levelIn = Math.max(peakIn, levelIn * 0.86);
    levelOut = Math.max(peakOut, levelOut * 0.86);

    const percentIn = Math.round(toPercent(levelIn));
    const percentOut = Math.round(toPercent(levelOut));
    dom.inMeter.style.width = `${percentIn}%`;
    dom.outMeter.style.width = `${percentOut}%`;

    // expose the meters to assistive tech, but only a few times per second
    const now = engine.context.currentTime;
    if (!engine.lastAriaUpdate || now - engine.lastAriaUpdate > 0.25) {
      engine.lastAriaUpdate = now;
      dom.inMeterTrack.setAttribute("aria-valuenow", String(percentIn));
      dom.outMeterTrack.setAttribute("aria-valuenow", String(percentOut));
    }

    const width = canvas.width / (window.devicePixelRatio || 1);
    const height = canvas.height / (window.devicePixelRatio || 1);
    ctx2d.clearRect(0, 0, width, height);

    const mid = height / 2;
    const step = width / outputBuffer.length;

    // Quiet material (speech at -18 dBFS) would look like a flat line, so the
    // trace is peak-normalised with a 4x cap and heavy smoothing. The meters
    // stay the honest level reference; this only shapes the drawing.
    const tracePeak = Math.max(peakLevel(outputBuffer), 0.02);
    const targetGain = Math.min(4, 0.55 / tracePeak);
    engine.scopeGain = engine.scopeGain
      ? engine.scopeGain + (targetGain - engine.scopeGain) * 0.08
      : targetGain;
    const gain = height * 0.42 * engine.scopeGain;

    // filled body
    ctx2d.beginPath();
    ctx2d.moveTo(0, mid);
    for (let i = 0; i < outputBuffer.length; i++) {
      const value = outputBuffer[i];
      ctx2d.lineTo(i * step, mid - value * gain);
    }
    ctx2d.lineTo(width, mid);
    ctx2d.closePath();
    const gradient = ctx2d.createLinearGradient(0, 0, 0, height);
    gradient.addColorStop(0, "rgba(60, 240, 60, 0.22)");
    gradient.addColorStop(0.5, "rgba(60, 240, 60, 0.05)");
    gradient.addColorStop(1, "rgba(60, 240, 60, 0.22)");
    ctx2d.fillStyle = gradient;
    ctx2d.fill();

    // traced line
    ctx2d.beginPath();
    for (let i = 0; i < outputBuffer.length; i++) {
      const x = i * step;
      const y = mid - outputBuffer[i] * gain;
      if (i === 0) ctx2d.moveTo(x, y);
      else ctx2d.lineTo(x, y);
    }
    ctx2d.strokeStyle = "#3CF03C";
    ctx2d.lineWidth = 1.5;
    ctx2d.shadowColor = "rgba(60, 240, 60, 0.85)";
    ctx2d.shadowBlur = 8;
    ctx2d.stroke();
    ctx2d.shadowBlur = 0;
  };

  animationHandle = requestAnimationFrame(draw);
  dom.scope.dataset.live = "true";
}

function stopMeters() {
  if (animationHandle) cancelAnimationFrame(animationHandle);
  animationHandle = null;
  engine.scopeObserver?.disconnect();
  engine.scopeObserver = null;
  dom.inMeter.style.width = "0%";
  dom.outMeter.style.width = "0%";
  dom.scope.dataset.live = "false";
  drawIdleScope();
}

function peakLevel(buffer) {
  let peak = 0;
  for (let i = 0; i < buffer.length; i++) {
    const value = Math.abs(buffer[i]);
    if (value > peak) peak = value;
  }
  return peak;
}

function toPercent(level) {
  if (level <= 0.0005) return 0;
  const db = 20 * Math.log10(level);
  const normalised = (db + 60) / 60;
  return Math.max(0, Math.min(100, normalised * 100));
}

function drawIdleScope() {
  const canvas = dom.scope;
  const ctx2d = canvas.getContext("2d");
  const ratio = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();
  canvas.width = Math.max(1, Math.floor(rect.width * ratio));
  canvas.height = Math.max(1, Math.floor(rect.height * ratio));
  ctx2d.setTransform(ratio, 0, 0, ratio, 0, 0);

  const width = canvas.width / ratio;
  const height = canvas.height / ratio;
  ctx2d.clearRect(0, 0, width, height);
  ctx2d.beginPath();
  ctx2d.moveTo(0, height / 2);
  ctx2d.lineTo(width, height / 2);
  ctx2d.strokeStyle = "rgba(60, 240, 60, 0.30)";
  ctx2d.lineWidth = 1;
  ctx2d.setLineDash([3, 7]);
  ctx2d.stroke();
  ctx2d.setLineDash([]);
}

// ── preset + module UI ──────────────────────────────────────────────────────

function renderPresets() {
  dom.presetList.replaceChildren();
  dom.presetCount.textContent = String(PRESETS.length);

  PRESETS.forEach((preset, index) => {
    const item = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    button.className = "preset-item";
    button.dataset.preset = preset.id;
    button.setAttribute("role", "option");
    button.setAttribute("aria-selected", "false");

    const indexEl = document.createElement("span");
    indexEl.className = "preset-index";
    indexEl.textContent = String(index + 1).padStart(2, "0");

    const text = document.createElement("span");
    text.className = "preset-text";
    const name = document.createElement("span");
    name.className = "preset-name";
    name.textContent = preset.name;
    const tag = document.createElement("span");
    tag.className = "preset-tag";
    tag.textContent = preset.tag;
    text.append(name, tag);

    button.append(indexEl, text);
    button.addEventListener("click", () => selectPreset(preset.id));
    item.appendChild(button);
    dom.presetList.appendChild(item);
  });
}

function renderModules() {
  dom.moduleStack.replaceChildren();

  for (const spec of MODULES) {
    const container = document.createElement("section");
    container.className = "module";
    container.dataset.module = spec.id;
    container.dataset.active = "false";

    const head = document.createElement("div");
    head.className = "module-head";

    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "module-toggle";
    toggle.setAttribute("aria-pressed", "false");
    toggle.setAttribute("aria-label", `Enable or disable ${spec.name}`);
    toggle.addEventListener("click", () => {
      const moduleState = state.modules[spec.id];
      moduleState.enabled = !moduleState.enabled;
      updateModuleVisual(spec.id);
      pushModuleState(spec.id);
      refreshStageReadout();
    });

    const title = document.createElement("h3");
    title.className = "module-name";
    title.textContent = spec.name;

    const edited = document.createElement("span");
    edited.className = "module-edited";
    edited.textContent = "●";
    edited.title = "Changed from the preset";
    edited.setAttribute("aria-label", "Changed from the preset");
    edited.hidden = true;

    const solo = document.createElement("button");
    solo.type = "button";
    solo.className = "mini-btn";
    solo.textContent = "S";
    solo.title = `Solo ${spec.name}`;
    solo.setAttribute("aria-label", `Solo ${spec.name}`);
    solo.setAttribute("aria-pressed", "false");
    solo.addEventListener("click", () => {
      state.soloModule = state.soloModule === spec.id ? null : spec.id;
      for (const other of MODULES) {
        updateModuleVisual(other.id);
        pushModuleState(other.id);
      }
      refreshStageReadout();
    });

    const reset = document.createElement("button");
    reset.type = "button";
    reset.className = "mini-btn";
    reset.textContent = "↺";
    reset.title = `Reset ${spec.name} to the preset values`;
    reset.setAttribute("aria-label", `Reset ${spec.name} to the preset values`);
    reset.addEventListener("click", () => resetModule(spec.id));

    const step = document.createElement("span");
    step.className = "module-step";
    step.textContent = spec.step;

    head.append(toggle, title, edited, solo, reset, step);

    // wide click target: the whole header toggles the module, except its own buttons
    head.addEventListener("click", (event) => {
      if (event.target.closest("button")) return;
      toggle.click();
    });

    const params = document.createElement("div");
    params.className = "module-params";

    for (const parameter of spec.params) {
      const wrapper = document.createElement("div");
      wrapper.className = "param";
      wrapper.dataset.endpoint = parameter.endpoint;

      const rangeId = `${spec.id}-${parameter.endpoint}-range`;
      const numberId = `${spec.id}-${parameter.endpoint}-number`;

      const label = document.createElement("label");
      label.className = "param-label";
      label.htmlFor = rangeId;
      label.textContent = parameter.label;

      const initial = state.modules[spec.id].params[parameter.endpoint];

      const readout = document.createElement("input");
      readout.type = "number";
      readout.id = numberId;
      readout.className = "param-value";
      readout.min = String(parameter.min);
      readout.max = String(parameter.max);
      readout.step = String(parameter.step);
      readout.value = String(initial);
      readout.autocomplete = "off";
      readout.setAttribute("aria-label", `${parameter.label} value`);

      const input = document.createElement("input");
      input.type = "range";
      input.id = rangeId;
      input.min = String(parameter.min);
      input.max = String(parameter.max);
      input.step = String(parameter.step);
      input.value = String(initial);

      const commit = (nextValue, source) => {
        const clamped = Math.min(parameter.max, Math.max(parameter.min, nextValue));
        state.modules[spec.id].params[parameter.endpoint] = clamped;

        if (source !== "range") input.value = String(clamped);
        if (source !== "number") readout.value = String(Number(clamped.toFixed(4)));

        pushModuleValue(
          spec.id,
          parameter.endpoint,
          parameter.endpoint === "wetMix" ? effectiveWet(spec.id, clamped) : clamped
        );
        markModuleEdited(spec.id);
      };

      input.addEventListener("input", () => commit(Number(input.value), "range"));
      readout.addEventListener("change", () => {
        const parsed = Number(readout.value);
        if (Number.isNaN(parsed)) {
          readout.value = String(state.modules[spec.id].params[parameter.endpoint]);
          return;
        }
        commit(parsed, "number");
      });

      wrapper.append(label, readout, input);
      params.appendChild(wrapper);
    }

    container.append(head, params);
    dom.moduleStack.appendChild(container);
  }
}

const PRESET_TOLERANCE = 0.0005;

function presetModuleParams(moduleId) {
  const preset = PRESETS.find((item) => item.id === state.presetId);
  const spec = MODULES.find((item) => item.id === moduleId);
  if (!spec) return {};
  const fromPreset = preset?.modules?.[moduleId];
  return fromPreset ? { ...spec.defaults, ...fromPreset } : { ...spec.defaults };
}

function isModuleEdited(moduleId) {
  const reference = presetModuleParams(moduleId);
  const current = state.modules[moduleId].params;
  return Object.keys(reference).some(
    (key) => Math.abs((current[key] ?? 0) - (reference[key] ?? 0)) > PRESET_TOLERANCE
  );
}

function markModuleEdited(moduleId) {
  const container = dom.moduleStack.querySelector(`.module[data-module="${moduleId}"]`);
  if (!container) return;
  container.querySelector(".module-edited").hidden = !isModuleEdited(moduleId);
}

function resetModule(moduleId) {
  const spec = MODULES.find((item) => item.id === moduleId);
  if (!spec) return;
  const reference = presetModuleParams(moduleId);
  const preset = PRESETS.find((item) => item.id === state.presetId);

  state.modules[moduleId].params = { ...reference };
  state.modules[moduleId].enabled = Boolean(preset?.modules?.[moduleId]);

  updateModuleControls(moduleId);
  updateModuleVisual(moduleId);
  markModuleEdited(moduleId);
  pushModuleState(moduleId);
  refreshStageReadout();
  toast(`${spec.name} reset to the preset values.`, "ok", 3000);
}

function updateModuleVisual(moduleId) {
  const container = dom.moduleStack.querySelector(`.module[data-module="${moduleId}"]`);
  if (!container) return;
  const enabled = state.modules[moduleId].enabled;
  const soloed = state.soloModule === moduleId;

  container.dataset.active = enabled || soloed ? "true" : "false";
  container.dataset.solo = soloed ? "true" : "false";
  container.querySelector(".module-toggle").setAttribute("aria-pressed", enabled ? "true" : "false");
  const soloButton = container.querySelector(".module-head .mini-btn");
  if (soloButton) soloButton.setAttribute("aria-pressed", soloed ? "true" : "false");
  const edited = container.querySelector(".module-edited");
  if (edited) edited.hidden = !isModuleEdited(moduleId);
}

function updateModuleControls(moduleId) {
  const spec = MODULES.find((item) => item.id === moduleId);
  const container = dom.moduleStack.querySelector(`.module[data-module="${moduleId}"]`);
  if (!spec || !container) return;

  for (const parameter of spec.params) {
    const wrapper = container.querySelector(`.param[data-endpoint="${parameter.endpoint}"]`);
    if (!wrapper) continue;
    const value = state.modules[moduleId].params[parameter.endpoint];
    const range = wrapper.querySelector('input[type="range"]');
    const number = wrapper.querySelector('input[type="number"]');
    if (range) range.value = String(value);
    if (number) number.value = String(Number(value.toFixed(4)));
  }
}

function selectPreset(presetId) {
  const preset = PRESETS.find((item) => item.id === presetId);
  if (!preset) return;

  state.presetId = presetId;

  for (const spec of MODULES) {
    const moduleState = state.modules[spec.id];
    const presetModule = preset.modules[spec.id];
    if (presetModule) {
      moduleState.enabled = true;
      moduleState.params = { ...spec.defaults, ...presetModule };
    } else {
      moduleState.enabled = false;
      moduleState.params = { ...spec.defaults };
    }
    updateModuleVisual(spec.id);
    updateModuleControls(spec.id);
  }

  state.soloModule = null;
  for (const button of dom.presetList.querySelectorAll(".preset-item")) {
    button.setAttribute("aria-selected", button.dataset.preset === presetId ? "true" : "false");
  }

  dom.activePreset.textContent = preset.name;
  dom.activeDesc.textContent = preset.desc;

  syncPresetToUrl(presetId);

  if (state.running) pushEverything();
}

// ── URL state (deep links) ──────────────────────────────────────────────────

// Preset identifiers were once Portuguese; links shared before the translation
// must keep resolving, so the old names map onto the current ones.
const LEGACY_PRESET_IDS = {
  directo: "direct",
  piu: "chirp",
  grave: "deep",
  demonio: "demon",
  maquina: "machine",
  espirito: "spirit",
  extraterrestre: "alien",
  estadio: "stadium",
  mordaca: "muzzle"
};

function presetFromUrl() {
  try {
    const params = new URLSearchParams(window.location.search);
    // "voz" was the old parameter name; "preset" is the current one.
    const requested = params.get("preset") || params.get("voz");
    if (!requested) return null;
    const id = LEGACY_PRESET_IDS[requested] || requested;
    return PRESETS.some((preset) => preset.id === id) ? id : null;
  } catch {
    return null;
  }
}

function syncPresetToUrl(presetId) {
  try {
    const url = new URL(window.location.href);
    url.searchParams.set("preset", presetId);
    window.history.replaceState({ presetId }, "", url);
  } catch {
    /* replaceState can fail in restricted contexts; not critical */
  }
}

function refreshStageReadout() {
  const soloed = MODULES.find((spec) => spec.id === state.soloModule);
  if (soloed) {
    dom.chainReadout.textContent = `solo · ${soloed.name}`;
    return;
  }
  const active = MODULES.filter((spec) => state.modules[spec.id].enabled).map((spec) => spec.name);
  dom.chainReadout.textContent = active.length ? active.join(" · ") : "dry signal";
}

// ── intensity knob ──────────────────────────────────────────────────────────

const KNOB_SWEEP = 264;
const KNOB_CIRCUMFERENCE = 2 * Math.PI * 50;

function paintKnob(value) {
  const normalised = Math.max(0, Math.min(1, value));
  const arcLength = (KNOB_SWEEP / 360) * KNOB_CIRCUMFERENCE * normalised;
  const trackLength = (KNOB_SWEEP / 360) * KNOB_CIRCUMFERENCE;
  dom.knobArc.setAttribute("stroke-dasharray", `${arcLength} ${KNOB_CIRCUMFERENCE}`);
  dom.knobArc.parentElement.querySelector(".knob-track")
    .setAttribute("stroke-dasharray", `${trackLength} ${KNOB_CIRCUMFERENCE}`);
  const degrees = (normalised - 0.5) * KNOB_SWEEP;
  dom.knobPointer.style.transform = `rotate(${degrees}deg)`;
  dom.knobValue.textContent = String(Math.round(normalised * 100));
  dom.knob.setAttribute("aria-valuenow", String(Math.round(normalised * 100)));
}

function setIntensity(normalised) {
  state.intensity = Math.max(0, Math.min(1, normalised));
  paintKnob(state.intensity);
  for (const spec of MODULES) {
    if (spec.params.some((parameter) => parameter.endpoint === "wetMix")) {
      pushModuleValue(spec.id, "wetMix", effectiveWet(spec.id, state.modules[spec.id].params.wetMix));
    }
  }
}

function setupKnob() {
  let dragging = false;
  let startY = 0;
  let startValue = 0;

  const onPointerDown = (event) => {
    dragging = true;
    startY = event.clientY;
    startValue = state.intensity;
    dom.knob.setPointerCapture(event.pointerId);
    event.preventDefault();
  };
  const onPointerMove = (event) => {
    if (!dragging) return;
    const delta = (startY - event.clientY) / 220;
    setIntensity(startValue + delta);
  };
  const onPointerUp = (event) => {
    dragging = false;
    try { dom.knob.releasePointerCapture(event.pointerId); } catch {}
  };

  dom.knob.addEventListener("pointerdown", onPointerDown);
  dom.knob.addEventListener("pointermove", onPointerMove);
  dom.knob.addEventListener("pointerup", onPointerUp);
  dom.knob.addEventListener("pointercancel", onPointerUp);
  dom.knob.addEventListener("dblclick", () => setIntensity(1));
  dom.knob.addEventListener("keydown", (event) => {
    const stepSize = event.shiftKey ? 0.1 : 0.02;
    if (event.key === "ArrowUp" || event.key === "ArrowRight") {
      setIntensity(state.intensity + stepSize);
      event.preventDefault();
    } else if (event.key === "ArrowDown" || event.key === "ArrowLeft") {
      setIntensity(state.intensity - stepSize);
      event.preventDefault();
    } else if (event.key === "Home") {
      setIntensity(0);
      event.preventDefault();
    } else if (event.key === "End") {
      setIntensity(1);
      event.preventDefault();
    }
  });

  paintKnob(state.intensity);
}

// ── devices ─────────────────────────────────────────────────────────────────

async function refreshDevices() {
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    const inputs = devices.filter((device) => device.kind === "audioinput");
    const current = dom.deviceSelect.value;

    dom.deviceSelect.replaceChildren();

    const noMicrophone = document.createElement("option");
    noMicrophone.value = "none";
    noMicrophone.textContent = "No microphone — test audio only";
    dom.deviceSelect.appendChild(noMicrophone);

    const fallback = document.createElement("option");
    fallback.value = "";
    fallback.textContent = "system default microphone";
    dom.deviceSelect.appendChild(fallback);

    inputs.forEach((device, index) => {
      if (!device.deviceId || device.deviceId === "default") return;
      const option = document.createElement("option");
      option.value = device.deviceId;
      option.textContent = device.label || `input ${index + 1}`;
      dom.deviceSelect.appendChild(option);
    });

    if (current && [...dom.deviceSelect.options].some((option) => option.value === current)) {
      dom.deviceSelect.value = current;
    } else {
      dom.deviceSelect.value = "none";
    }

    if (state.running && inputs.length) {
      toast("Restart the engine to change the input.", "warn", 4000);
    }
  } catch (error) {
    console.warn(error);
    toast("Could not list the audio inputs.", "warn", 5000);
  }
}

// ── wiring ──────────────────────────────────────────────────────────────────

function wireEvents() {
  dom.powerBtn.addEventListener("click", async () => {
    if (state.running) await stopEngine();
    else await startEngine();
  });

  dom.helpBtn.addEventListener("click", () => {
    const expanded = dom.helpBtn.getAttribute("aria-expanded") === "true";
    dom.helpBtn.setAttribute("aria-expanded", String(!expanded));
    dom.helpPanel.hidden = expanded;
  });

  dom.monitorVolume.addEventListener("input", () => {
    const value = Number(dom.monitorVolume.value);
    dom.monitorValue.textContent = String(value);
    if (engine.master) {
      engine.master.gain.setTargetAtTime(value / 100, engine.context.currentTime, 0.02);
    }
  });

  dom.recordBtn.addEventListener("click", async () => {
    if (state.recording) {
      stopRecording();
    } else {
      try {
        await startRecording();
      } catch (error) {
        console.error(error);
        toast(`Could not record: ${error.message}`, "warn", 7000);
      }
    }
  });

  dom.downloadBtn.addEventListener("click", downloadRecording);
  dom.refreshDevices.addEventListener("click", refreshDevices);
  dom.deviceSelect.addEventListener("change", () => {
    updateInputNote();
    if (state.running) toast("Stop the engine to apply the input change.", "warn", 4000);
  });

  // ── test audio ────────────────────────────────────────────────────────
  buildSourceOptions();
  updateDemoForSelection();

  dom.demoPlay.addEventListener("click", playTestClip);
  dom.demoStop.addEventListener("click", () => stopTestClip());
  dom.demoClip.addEventListener("change", () => {
    stopTestClip(true);
    dom.demoState.textContent = "stopped";
    updateDemoForSelection();
    if (dom.demoClip.value === "upload" && !uploadedBuffer) dom.demoFile.click();
  });
  dom.demoLoop.addEventListener("change", () => {
    if (testSource) testSource.loop = dom.demoLoop.checked;
    if (testSource) {
      dom.demoState.textContent = dom.demoLoop.checked ? "playing (loop)" : "playing";
    }
  });
  dom.demoBrowse.addEventListener("click", () => dom.demoFile.click());
  dom.demoFile.addEventListener("change", () => {
    loadTestFile(dom.demoFile.files?.[0]);
    dom.demoFile.value = "";
  });

  // drag and drop any audio file onto the window
  let dragDepth = 0;
  const isFileDrag = (event) => Array.from(event.dataTransfer?.types || []).includes("Files");
  window.addEventListener("dragenter", (event) => {
    if (!isFileDrag(event)) return;
    dragDepth += 1;
    dom.dropVeil.dataset.visible = "true";
  });
  window.addEventListener("dragover", (event) => {
    if (isFileDrag(event)) event.preventDefault();
  });
  window.addEventListener("dragleave", () => {
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) dom.dropVeil.dataset.visible = "false";
  });
  window.addEventListener("drop", (event) => {
    if (!isFileDrag(event)) return;
    event.preventDefault();
    dragDepth = 0;
    dom.dropVeil.dataset.visible = "false";
    loadTestFile(event.dataTransfer.files?.[0]);
  });

  // arrow keys move through the voice list
  dom.presetList.addEventListener("keydown", (event) => {
    const current = PRESETS.findIndex((preset) => preset.id === state.presetId);
    let next = current;

    if (event.key === "ArrowDown") next = Math.min(PRESETS.length - 1, current + 1);
    else if (event.key === "ArrowUp") next = Math.max(0, current - 1);
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = PRESETS.length - 1;
    else return;

    event.preventDefault();
    selectPreset(PRESETS[next].id);
    dom.presetList.querySelector(`.preset-item[data-preset="${PRESETS[next].id}"]`)?.focus();
  });

  document.addEventListener("keydown", (event) => {
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement) return;
    const index = Number(event.key) - 1;
    if (!Number.isNaN(index) && index >= 0 && index < PRESETS.length) {
      selectPreset(PRESETS[index].id);
    }
    if (event.code === "Space" && !event.target.closest("button")) {
      event.preventDefault();
      dom.powerBtn.click();
    }
  });

  window.addEventListener("beforeunload", () => {
    engine.stream?.getTracks().forEach((track) => track.stop());
  });
}

// ── boot ────────────────────────────────────────────────────────────────────

function boot() {
  renderPresets();
  renderModules();
  wireEvents();
  setupKnob();
  selectPreset(presetFromUrl() || "direct");
  refreshStageReadout();
  refreshDevices();
  updateInputNote();
  drawIdleScope();
  window.addEventListener("resize", () => { if (!state.running) drawIdleScope(); });
  console.info(`TeaMic ready · Faust/WASM · 5 modules · 10 presets`);
}

boot();
