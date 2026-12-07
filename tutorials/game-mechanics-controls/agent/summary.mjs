// Prints a short, readable account of a Claude Code stream-json log.
// It also replaces your home folder path in the log with ~ before you share the log.
import { readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';

const raw = readFileSync(process.argv[2], 'utf8').replaceAll(homedir(), '~');
writeFileSync(process.argv[2], raw);
const events = raw.trim().split('\n').map((l) => JSON.parse(l));
const init = events.find((e) => e.type === 'system' && e.subtype === 'init');
const result = events.find((e) => e.type === 'result');
const short = (s, n = 90) => (s.length > n ? `${s.slice(0, n - 3)}...` : s);

console.log(`Model ${init.model}, tools: ${init.tools.join(', ')}`);
const plugins = init.plugins ?? [];
const ownPlugins = plugins.filter((p) => p.path !== 'builtin').length;
console.log(`Loaded from config: ${init.mcp_servers.length} MCP servers, ${ownPlugins} plugins of your own (${plugins.length - ownPlugins} built into Claude Code), API key from ${init.apiKeySource}`);
console.log('');
const results = new Map();
for (const e of events) {
  for (const c of e.type === 'user' && Array.isArray(e.message.content) ? e.message.content : []) {
    if (c.type === 'tool_result') results.set(c.tool_use_id, c);
  }
}
let n = 0;
for (const e of events) {
  if (e.type !== 'assistant') continue;
  for (const c of e.message.content) {
    if (c.type !== 'tool_use') continue;
    n += 1;
    const what = c.input.command ?? c.input.file_path?.replace(/^.*\/game\//, '') ?? JSON.stringify(c.input);
    const r = results.get(c.id);
    const text = typeof r?.content === 'string' ? r.content : (r?.content ?? []).map((x) => x.text ?? '').join(' ');
    const ran = /^npm (test|run bots)/.test(c.input.command ?? '');
    const verdict = r?.is_error ? `error: ${short(text.split('\n')[0], 60)}` : ran ? (text.match(/\d+ (passed|failed)|RESULT: \w+/g) ?? []).join(', ') : '';
    console.log(`${String(n).padStart(2)}. ${c.name} ${short(what.replace(/\s+/g, ' '), 60)}${verdict ? `  -> ${verdict}` : ''}`);
  }
}
console.log('');
if (!result) {
  console.log('No result event: the run stopped early.');
  process.exit(1);
}
console.log(`Result: ${result.subtype}, ${result.num_turns} turns, ${(result.duration_ms / 1000).toFixed(0)} s, cost $${result.total_cost_usd.toFixed(4)}`);
console.log(`Tokens: ${result.usage.input_tokens} in, ${result.usage.cache_read_input_tokens ?? 0} cache read, ${result.usage.cache_creation_input_tokens ?? 0} cache write, ${result.usage.output_tokens} out`);
console.log(`Last words: ${short((result.result ?? '').replace(/\s+/g, ' '), 300)}`);
