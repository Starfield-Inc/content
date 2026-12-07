// Which model the game loads, chosen from the measurements in scripts/bench.mjs.
export const MODELS = {
  // WebGPU: the model that made playable levels and stayed in character, about 0.5 s per reply.
  webllm: { engine: "webllm", model: "Qwen2.5-1.5B-Instruct-q4f16_1-MLC" },
  // Transformers.js on WebGPU. q4, because q4f16 gave broken text with this model.
  "transformers.js": { engine: "transformers.js", model: "onnx-community/Qwen2.5-0.5B-Instruct", device: "webgpu", dtype: "q4" },
  // No WebGPU at all: the same model on the CPU (WebAssembly). Slow, so keep replies short.
  cpu: { engine: "transformers.js", model: "onnx-community/Qwen2.5-0.5B-Instruct", device: "wasm", dtype: "q8" },
};

export async function pickModel(requested) {
  if (MODELS[requested]) return MODELS[requested];
  const adapter = await navigator.gpu?.requestAdapter();
  return adapter ? MODELS.webllm : MODELS.cpu;
}
