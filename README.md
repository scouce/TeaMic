# TeaMic · voice studio

**Change your voice in the browser.** Five DSP modules written in **Faust**, compiled to
WebAssembly and loaded into one `AudioWorklet` per module. No plugins, no install, no server:
audio is processed on your machine.

This repository is a rebuild of **SeaMic** — the 16 kHz voice-cleaning chain from an excavation
project — into **TeaMic**, a voice-modulation app in the spirit of VoiceMod.

---

## What it does

`microphone or test clip → 5 modules → monitors + WAV recording`

| # | Module | Faust parameters | What it does |
|---|--------|------------------|--------------|
| 01 | **Pitch** | `pitchSemitones`, `formantSemitones`, `wetMix` | Two-tap granular pitch shifter with a Hann crossfade, plus 3 RBJ peaking filters for formants that move independently of pitch |
| 02 | **Machine** | `carrierHz`, `crushBits`, `downsample`, `wetMix` | Ring modulation, bit-depth reduction and sample & hold |
| 03 | **Space** | `size`, `decay`, `damping`, `preDelayMs`, `wetMix` | Schroeder reverb: pre-delay, 4 damped comb filters, 2 allpass diffusers |
| 04 | **Character** | `drive`, `tilt`, `telephone`, `gateDb`, `wetMix` | `x/(1+|x|)` saturation, 700 Hz tilt EQ, telephone band-pass, smooth gate |
| 05 | **Clean** | `gateDb`, `targetDb`, `ceilingDb` | SeaMic heritage: DC blocker, gate, loudness AGC, soft limiter |

Ten presets combine the five modules; the **intensity** knob scales the wet mix of all of them
at once.

## Try it without a microphone

The **Test audio** block in the Monitor pane plays a clip through the same chain, so the whole
app can be evaluated with no microphone permission at all:

- **Spoken voice** — 6 s real speech (see [assets/demo/CREDITS.md](assets/demo/CREDITS.md))
- **LibriSpeech voices** — 8 dev-clean utterances, one per speaker, CC BY 4.0 FLAC files
  bundled in `assets/demo/voices/`
- **Live radio** — public MP3 streams with CORS enabled, played through an `<audio>`
  element into the same chain: **RNE Radio 1**, **RNE Radio 5** (Spain), **TSF Jazz**,
  **France Inter**, **FIP** (Paris). Live streams ignore the Loop checkbox and show a
  `LIVE` counter; stream availability depends on the broadcaster
- **Vowels A-E-I-O-U** — formant-synthesised, generated at runtime, no bytes
- **Sine sweep 100 Hz → 8 kHz** — the honest way to hear what the pitch shifter does
- **Pink noise** — shows the gate, the reverb tail and the bitcrusher
- **Your own file…**, or just drop an audio file anywhere on the window

Pick `No microphone — test audio only` in **Input** and press **START**; the engine builds the
full chain without ever calling `getUserMedia`. Recordings of the test clip work too, so you can
export a processed WAV with no hardware.

## Editing the sound

Every effect is open to edit while audio runs:

- **Sliders and numbers.** Each parameter has a slider *and* a numeric field; type an exact value
  and the slider follows. Values are clamped to the module's own range, read from the patch.
- **Enable** a module with its checkbox, or click anywhere on its header.
- **Solo (S)** auditions one module on its own, A/B against the rest, without losing the states.
- **Reset (↺)** returns one module to the values of the current preset.
- **●** marks a module you have changed away from the preset.
- **Intensity** scales every wet mix at once, for a single "how much" control over the preset.

## Building a voice in the preset designer

[`tools/preset-playground.html`](tools/preset-playground.html) is the preset designer — same
window format as the app (shared `styles.css` retro theme, external module script), reachable
from the **Preset designer** item in the app's menu bar, or directly at
[`/tools/preset-playground.html`](https://scouce.github.io/TeaMic/tools/preset-playground.html).
Its own pieces are `tools/preset-playground.css` (designer layout on top of the shared theme)
and `tools/preset-playground.js` (all the logic).

- Start from any of the ten presets, or from nothing (**Reset** returns to neutral).
- All 20 parameters across the five sub-assemblies are editable, with a slider and an exact field.
- A live harmonic-envelope plot shows what the chain does to the spectrum as you move a control.
  It is a model of the chain, not the audio itself, and it says so.
- **Audition** plays a synthesised vowel through an approximate Web Audio version of the chain, so a
  voice can be tried without a microphone.
- **Copy prompt** produces a plain-English specification for an assistant; **Copy JSON** produces the
  object shape used by `PRESETS`. Only values that differ from neutral are mentioned.
- **Copy link** copies a deep link that encodes the whole sheet in the URL hash — opening it
  restores the exact preset, name, tag and every parameter value.

## Browser limits, stated plainly

- **No virtual microphone.** A browser cannot expose an input device to the operating system, so
  TeaMic will not appear in Discord, OBS or Zoom as a microphone. Record with **RECORD** and use
  the WAV, or route the audio with a system tool.
- **Use headphones.** On speakers the microphone picks the processed sound back up and you get
  feedback.
- Latency depends on the browser: ~15–40 ms in desktop Chrome/Edge.

---

## Layout

```
index.html          UI
styles.css          retro desktop theme
app.js              WebAudio engine, presets, test audio, recording, visualisation
dsp/*.dsp           DSP sources (Faust)
generated/faust/    wasm builds + json metadata, faustwasm runtime, engine adapter
assets/demo/        bundled test audio (Wikipedia clip + LibriSpeech voices) + credits
tools/build-dsp.sh  rebuilds the Faust wasm and checks every endpoint survives
tools/preset-playground.html|css|js   the preset designer (same window format as the app)
```

`generated/` is versioned on purpose: GitHub Pages serves the site as-is, with no build step.

## Rebuilding the DSP

Requires the Faust compiler (2.95 or newer); get it from the
[Faust releases](https://github.com/grame-cncm/faust/releases), or point `FAUST` at your build.
After editing any `.dsp`:

```bash
./tools/build-dsp.sh
```

The script compiles the five modules with `-lang wasm` into `generated/faust/`, then walks each
json to confirm that every expected endpoint survived compilation — the Faust optimiser can
silently drop a control that only feeds a variable-length delay (see the notes in the `.dsp`
files). The `faustwasm.js` runtime and the `engine.js` adapter are hand-managed.

## Local development

ES modules and `AudioWorklet` need HTTP, not `file://`:

```bash
npx serve .        # or any static server
```

## How the DSP was verified

The filters were not signed off by ear. Each module is instantiated offline (the same wasm the
browser loads) and rendered over synthetic stimuli with a Node harness
(`qa/faust-dsp-test.mjs`): bypass must pass the signal **bit-exactly**, a +7 semitone shift must
move a 440 Hz tone to ~659 Hz, ring modulation must produce the f±carrier sidebands, the reverb
must show a decaying tail whose pre-delay shifts it by exactly the stored samples, the telephone
band must concentrate the energy in 300–3400 Hz, and the AGC must settle within 3 dB of the target
level under the limiter ceiling.

| Module | Measured result (48 kHz) |
|--------|--------------------------|
| Pitch (+7 st) | 440 Hz sine → dominant **657 Hz**; formant shift keeps the fundamental |
| Machine | sidebands at **348 / 532 Hz** for a 92 Hz carrier; crush and downsample change the output measurably |
| Space | decaying diffuse tail; pre-delay shifts it by **4080 samples** (expected ~4095) |
| Character (drive 12) | peak **0.288**, 3rd harmonic 0.078; telephone band 97.9% in range |
| Clean | −30 dBFS input settled to **−17.4 dBFS** (target −18), peak 0.201 below the 0.891 ceiling |

All five modules pass **bypass = bit-exact** (max difference 0.00e+0).

The app itself is checked in a real browser over CDP, including a run with **no audio device at
all** to prove the test-audio path: engine live, 5/5 modules, 48 kHz, test clip playing through
the chain, zero exceptions.

## Credits

- DSP and app: the [TeaMic project](https://github.com/scouce/TeaMic)
- Faust compiler and the `faustwasm` runtime: [faust.grame.fr](https://faust.grame.fr),
  [grame-cncm/faustwasm](https://github.com/grame-cncm/faustwasm)
- Test audio: see [assets/demo/CREDITS.md](assets/demo/CREDITS.md) — Wikipedia clip CC BY-SA 4.0, LibriSpeech voices CC BY 4.0, both separate from the MIT code; radio streams are fetched live from the broadcasters
- Predecessor: the **SeaMic / SeaTime DSP** project (cleaning chain for an excavation microphone,
  16 kHz mono), whose gate, loudness and limiter modules now live in **Clean**.

## Licence

MIT for the code — see [LICENSE](LICENSE). The bundled test clip keeps its own CC BY-SA 4.0
licence. `generated/faust/faustwasm.js` is the upstream **faustwasm** runtime and stays under the
**LGPL-3.0** (unmodified apart from a small Node-import shim, documented in its header); it is kept
as a separate file so the two licences do not mix.
