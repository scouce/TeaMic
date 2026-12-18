# Test audio

`voice-en.wav` — a 6-second excerpt of a spoken Wikipedia article.

- **Source:** [File:En-Butterfly(Loona song)-article.ogg](https://commons.wikimedia.org/wiki/File:En-Butterfly(Loona_song)-article.ogg) on Wikimedia Commons
- **Licence:** [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)
- **What was changed:** trimmed to 6 seconds, summed to mono, resampled to 24 kHz,
  normalised to −1.5 dBFS, converted to 16-bit PCM WAV

The excerpt keeps the CC BY-SA 4.0 licence. It is a media asset, licensed separately
from the source code, which is MIT (see the root `LICENSE`). Sharing a derivative of
this clip means keeping CC BY-SA 4.0 for the clip itself.

## LibriSpeech voices (`voices/`)

Eight utterances from **LibriSpeech dev-clean**, one per speaker, downloaded unmodified
from the [OpenSLR LibriSpeech corpus](https://www.openslr.org/12/) (mirrored via the
Hugging Face `openslr/librispeech_asr` dataset). 16 kHz mono FLAC, a few seconds each.

- **Licence:** [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) — LibriSpeech is
  built from LibriVox public-domain audiobooks; the corpus itself is CC BY 4.0.
- **Utterances** (id — speaker — transcript):

| File | Speaker | Transcript |
|---|---|---|
| `ls-2277-149896-0000.flac` | 2277 | "He was in a fevered state of mind owing to the blight his wife's action threatened to cast upon his entire future" |
| `ls-2035-147960-0000.flac` | 2035 | "She was four years older than I to be sure and had seen more of the world but I was a boy and she was a girl and I resented her protecting manner" |
| `ls-7976-110523-0020.flac` | 7976 | "And now as there was nothing to fear they went back to the witch's house where in every corner were caskets full of pearls and precious stones" |
| `ls-1988-147956-0004.flac` | 1988 | "Presently against one of those banks I saw a sort of shed thatched with the same wine colored grass that grew everywhere" |
| `ls-777-126732-0002.flac` | 777 | "At best they can only interpret the mind of the prophet and can have no objective value" |
| `ls-8297-275154-0019.flac` | 8297 | "I tried it yesterday it set my brains on fire I'm feeling that glass I took just now" |
| `ls-5536-43358-0001.flac` | 5536 | "The original attitude of the American Indian toward the eternal the great mystery that surrounds and embraces us was as simple as it was exalted" |
| `ls-6313-76958-0018.flac` | 6313 | "Hi there hissed Lumpy filled with indignation that anyone should attempt to mount a pony from the right side" |

`voices/manifest.json` lists the same metadata in machine-readable form.

## Live radio streams

The **Live radio** sources are the broadcasters' own public streams, played through an
`<audio>` element with `crossOrigin="anonymous"` so the sound can reach the Web Audio
chain. No audio is redistributed by this repo — the streams are fetched live from:

- **RNE Radio 1 / Radio 5** (RTVE, Spain) — `dispatcher.rndfnk.com/crtve/...`
- **TSF Jazz** (Paris) — `tsfjazz.ice.infomaniak.ch`
- **France Inter / FIP** (Radio France, Paris) — `icecast.radiofrance.fr`

All are MP3 over HTTPS with CORS enabled (verified 2026-12-17). Stream availability is
the broadcasters' responsibility; if one is down, the app says so and stops cleanly.

## The other test signals

`Vowels A-E-I-O-U`, `Sine sweep` and `Pink noise` are **generated in the browser at
runtime** by `renderTestSignal()` in `app.js`. They ship no bytes and carry no licence.

## Where to get more

Any audio you have locally works: drop a file on the window or use **Load file…**
(WAV, MP3, OGG, FLAC — whatever the browser can decode). If you want more public
material:

- [Wikimedia Commons audio](https://commons.wikimedia.org/wiki/Category:Audio_files) — free licences, direct downloads
- [Freesound](https://freesound.org) — CC0 and CC-BY samples, requires a free account to download
- [LibriVox](https://librivox.org) — public-domain audiobooks (English, and many other languages)
- [Mozilla Common Voice](https://commonvoice.mozilla.org) — CC0 speech datasets
- [UPV/EHU, UPC and other university corpora](https://www.openslr.org) — OpenSLR hosts research speech corpora for free
