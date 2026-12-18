//==============================================================================
// TeaMic — Faust engine adapter
//
// Gives the app layer a uniform interface for every module:
//   createAudioWorkletNodePatchConnection(context, workletName)
//     -> { audioNode, sendEventOrValue(endpoint, value) }
//
// workletName is the module id ("pitch", "robot", ...). Each module is a pair
// of files next to this script: <id>.wasm and <id>.json, compiled ahead of
// time by tools/build-dsp.sh with `faust -lang wasm`.
//==============================================================================

import { FaustWasmInstantiator, FaustMonoDspGenerator } from "./faustwasm.js";

const baseUrl = new URL(".", import.meta.url);

// Walk the json UI tree and map endpoint names to their full addresses,
// e.g. "pitchSemitones" -> "/TeaMicPitch/pitchSemitones".
function endpointAddresses(json) {
  const meta = JSON.parse(json);
  const map = {};
  (function walk(items) {
    for (const item of items) {
      if (item.type === "vgroup" || item.type === "hgroup" || item.type === "tgroup") {
        walk(item.items);
      } else if (item.address) {
        map[item.shortname ?? item.label] = item.address;
      }
    }
  })(meta.ui);
  return map;
}

export async function createAudioWorkletNodePatchConnection(context, workletName) {
  const wasmUrl = new URL(`${workletName}.wasm`, baseUrl).href;
  const jsonUrl = new URL(`${workletName}.json`, baseUrl).href;

  const factory = await FaustWasmInstantiator.loadDSPFactory(wasmUrl, jsonUrl);
  const addresses = endpointAddresses(factory.json);
  const meta = JSON.parse(factory.json);

  const generator = new FaustMonoDspGenerator();
  const node = await generator.createNode(context, meta.name, factory, false);
  if (!node) {
    throw new Error(`Faust module ${workletName} did not create an audio node.`);
  }

  node.onprocessorerror = (event) => {
    console.error(`Faust module ${workletName} worklet error`, event);
  };

  return {
    audioNode: node,
    sendEventOrValue(endpoint, value) {
      const address = addresses[endpoint];
      if (!address) {
        console.warn(`Faust module ${workletName} has no endpoint ${endpoint}`);
        return;
      }
      node.setParamValue(address, value);
    }
  };
}
