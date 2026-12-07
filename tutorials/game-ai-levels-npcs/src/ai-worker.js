// Runs the model off the main thread, so the game keeps drawing while the model thinks.
// One worker holds one model. Messages in: load, chat. Messages out: progress, loaded, reply, error.

let chat = null;

const engines = {
  async "transformers.js"({ model, device, dtype }, onProgress) {
    const { pipeline } = await import("@huggingface/transformers");
    const generator = await pipeline("text-generation", model, { device, dtype, progress_callback: onProgress });
    return async (messages, maxTokens, temperature) => {
      const sampling = temperature ? { do_sample: true, temperature, top_k: 40 } : { do_sample: false };
      const [out] = await generator(messages, { max_new_tokens: maxTokens, ...sampling });
      const text = out.generated_text.at(-1).content;
      const tokens = generator.tokenizer.encode(text).length;
      return { text, tokens };
    };
  },
  async webllm({ model }, onProgress) {
    const { CreateMLCEngine } = await import("@mlc-ai/web-llm");
    const engine = await CreateMLCEngine(model, { initProgressCallback: onProgress });
    return async (messages, maxTokens, temperature, seed) => {
      const res = await engine.chat.completions.create({ messages, max_tokens: maxTokens, temperature: temperature ?? 0, seed });
      return { text: res.choices[0].message.content, tokens: res.usage.completion_tokens };
    };
  },
};

self.onmessage = async ({ data }) => {
  try {
    if (data.type === "load") {
      const files = {};
      const t0 = performance.now();
      chat = await engines[data.engine](data, (p) => {
        if (p.file && p.total) files[p.file] = p.total;
        self.postMessage({ type: "progress", text: p.text ?? `${p.status} ${p.file ?? ""}`.trim() });
      });
      const bytes = Object.values(files).reduce((a, b) => a + b, 0);
      self.postMessage({ type: "loaded", ms: Math.round(performance.now() - t0), bytes });
    } else if (data.type === "chat") {
      const t0 = performance.now();
      const { text, tokens } = await chat(data.messages, data.maxTokens, data.temperature, data.seed);
      // Qwen3 writes an empty <think></think> block before its answer.
      const answer = text.replace(/<think>[\s\S]*?<\/think>/, "").trim();
      self.postMessage({ type: "reply", id: data.id, text: answer, tokens, ms: Math.round(performance.now() - t0) });
    }
  } catch (err) {
    self.postMessage({ type: "error", id: data.id, message: String(err?.message ?? err) });
  }
};
