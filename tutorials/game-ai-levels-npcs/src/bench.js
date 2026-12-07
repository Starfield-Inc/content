// Loads one model and runs the game's real prompts on it. scripts/bench.mjs drives this page.
import { startModel } from "./ai-client.js";

const log = (line) => (document.getElementById("log").textContent += line + "\n");

window.runBench = async ({ model: options, tasks }) => {
  log(`loading ${options.model} (${options.engine}, ${options.device ?? "webgpu"} ${options.dtype ?? ""})`);
  const model = startModel(options);
  const loaded = await model.ready;
  log(`loaded in ${loaded.ms} ms, ${(loaded.bytes / 1e6).toFixed(0)} MB of files`);
  const replies = [];
  for (const task of tasks) {
    const reply = await model.chat(task.messages, task.maxTokens, task);
    log(`${task.name}: ${reply.ms} ms, ${reply.tokens} tokens`);
    replies.push({ name: task.name, ...reply });
  }
  model.stop();
  return { loaded, replies };
};
log("ready");
