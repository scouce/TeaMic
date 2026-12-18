#!/usr/bin/env bash
# Rebuilds the Faust modules of TeaMic (WASM + JSON metadata).
#
# Requires the Faust compiler 2.95 or newer. Get it from
#   https://github.com/grame-cncm/faust/releases
# or set FAUST=/path/to/faust if it is not on PATH.
#
# The faustwasm runtime (generated/faust/faustwasm.js) and the engine adapter
# (generated/faust/engine.js) are hand-managed and NOT regenerated here.
set -euo pipefail

cd "$(dirname "$0")/.."
root="$(pwd)"

if [[ -z "${FAUST:-}" ]]; then
  for candidate in \
    "$root/../bin/faust-extract/bin/faust.exe" \
    faust /usr/local/bin/faust /opt/homebrew/bin/faust
  do
    if command -v "$candidate" >/dev/null 2>&1; then FAUST="$candidate"; break; fi
  done
fi

if [[ -z "${FAUST:-}" ]]; then
  echo "faust compiler not found; set FAUST=/path/to/faust" >&2
  exit 1
fi

echo "using $FAUST"
"$FAUST" --version | head -1

out="$root/generated/faust"
mkdir -p "$out"

for module in Pitch Robot Space Color Clean; do
  id="$(echo "$module" | tr '[:upper:]' '[:lower:]')"
  echo "compiling TeaMic$module -> $id.wasm"
  "$FAUST" -lang wasm -cn "TeaMic$module" -o "$out/$id.wasm" "$root/dsp/TeaMic$module.dsp"
done

echo
echo "checking that every endpoint survived compilation"
node - "$out" <<'NODE'
const fs = require("node:fs");
const path = require("node:path");
const expected = {
  pitch: ["bypass", "pitchSemitones", "formantSemitones", "wetMix"],
  robot: ["bypass", "carrierHz", "crushBits", "downsample", "wetMix"],
  space: ["bypass", "size", "decay", "damping", "preDelayMs", "wetMix"],
  color: ["bypass", "drive", "tilt", "telephone", "gateDb", "wetMix"],
  clean: ["bypass", "gateDb", "targetDb", "ceilingDb"]
};
let ok = true;
for (const [id, endpoints] of Object.entries(expected)) {
  const meta = JSON.parse(fs.readFileSync(path.join(process.argv[2], `${id}.json`), "utf8"));
  const found = [];
  (function walk(items) {
    for (const item of items) {
      if (item.items) walk(item.items);
      else if (item.address) found.push(item.shortname ?? item.label);
    }
  })(meta.ui);
  const missing = endpoints.filter((e) => !found.includes(e));
  if (missing.length) { console.error(`${id}: MISSING ${missing.join(", ")}`); ok = false; }
  else console.log(`${id}: ${found.length} endpoints ok`);
}
process.exit(ok ? 0 : 1);
NODE

echo "done"
