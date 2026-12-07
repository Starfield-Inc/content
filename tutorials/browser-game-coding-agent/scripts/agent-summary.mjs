import { readFileSync } from "node:fs";

const events = readFileSync(process.argv[2], "utf8").trim().split("\n").map((line) => JSON.parse(line));

const init = events.find((e) => e.type === "system" && e.subtype === "init");
const ownPlugins = init.plugins.filter((p) => !p.source.endsWith("@builtin"));
console.log(`Claude Code ${init.claude_code_version}, model ${init.model}, key from ${init.apiKeySource}`);
console.log(`tools: ${init.tools.join(", ")}`);
console.log(`MCP servers: ${init.mcp_servers.length}, plugins that are not built in: ${ownPlugins.length}`);
console.log("");

for (const e of events) {
  if (e.type === "assistant") {
    for (const part of e.message.content) {
      if (part.type !== "tool_use") continue;
      const input = part.input;
      const target = (input.file_path ?? input.command ?? "").replace(process.cwd() + "/", "");
      const firstLine = target.split("\n")[0];
      const short = firstLine.length > 90 || firstLine !== target ? `${firstLine.slice(0, 90)} ...` : firstLine;
      console.log(`${part.name.padEnd(5)} ${short}`);
    }
  }
  if (e.type === "user" && Array.isArray(e.message?.content)) {
    for (const part of e.message.content) {
      if (part.type !== "tool_result") continue;
      const text = typeof part.content === "string" ? part.content : part.content.map((c) => c.text ?? "").join("");
      if (part.is_error) console.log(`      -> not allowed or failed: ${text.split("\n")[0].slice(0, 80)}`);
      const counts = text.match(/^\s*\d+ (passed|failed).*$/gm);
      if (counts) console.log(`      -> ${counts.map((c) => c.trim()).join(", ")}`);
    }
  }
}

const result = events.find((e) => e.type === "result");
console.log("");
console.log(`result: ${result.subtype}, turns: ${result.num_turns}, time: ${(result.duration_ms / 1000).toFixed(0)} s`);
console.log(`cost reported by Claude Code: $${result.total_cost_usd.toFixed(4)}`);
console.log("");
console.log(result.result);
if (result.subtype !== "success") process.exit(1);
