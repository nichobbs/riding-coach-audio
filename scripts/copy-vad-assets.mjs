import { cpSync, mkdirSync } from "node:fs";
mkdirSync("public/vad", { recursive: true });
const v = "node_modules/@ricky0123/vad-web/dist/";
for (const f of ["silero_vad_legacy.onnx", "vad.worklet.bundle.min.js"]) cpSync(v + f, "public/vad/" + f);
const o = "node_modules/onnxruntime-web/dist/";
for (const f of ["ort-wasm-simd-threaded.mjs", "ort-wasm-simd-threaded.wasm"]) cpSync(o + f, "public/vad/" + f);
