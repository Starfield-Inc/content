// Promise wrapper around ai-worker.js.
export function startModel(options, onProgress = () => {}) {
  const worker = new Worker(new URL("./ai-worker.js", import.meta.url), { type: "module" });
  const waiting = new Map();
  let nextId = 0;
  let loaded;
  const ready = new Promise((resolve, reject) => (loaded = { resolve, reject }));
  worker.onmessage = ({ data }) => {
    if (data.type === "progress") onProgress(data.text);
    else if (data.type === "loaded") loaded.resolve(data);
    else if (data.type === "reply") waiting.get(data.id).resolve(data);
    else if (data.type === "error") (data.id === undefined ? loaded : waiting.get(data.id)).reject(new Error(data.message));
  };
  worker.postMessage({ type: "load", ...options });
  return {
    ready,
    chat(messages, maxTokens, { temperature, seed } = {}) {
      const id = nextId++;
      return new Promise((resolve, reject) => {
        waiting.set(id, { resolve, reject });
        worker.postMessage({ type: "chat", id, messages, maxTokens, temperature, seed });
      });
    },
    stop: () => worker.terminate(),
  };
}
