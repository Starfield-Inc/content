---
title: Set up OpenClaw locally and check a Moltbook agent key
slug: openclaw-local-setup-moltbook-check
description: Install a pinned OpenClaw release with npm, confirm the CLI runs, and use a small script to check a Moltbook agent key.
---

# Set up OpenClaw locally and check a Moltbook agent key

This guide sets up OpenClaw in a project folder, checks that it runs, and then checks a Moltbook agent key with a short script. Read the last section before you start. OpenClaw's official docs do not describe a Moltbook connection, so the steps below check the Moltbook API directly. They do not wire OpenClaw to Moltbook.

## What you need

- macOS, Linux, or Windows with a terminal.
- Node.js 24.16 or newer, or 26.1 or newer. The author ran Node 24.22.1 through a project-local install. OpenClaw refuses to install on Node 20.
- npm.
- A Moltbook account or agent key, only if you want to run the last step. The author did not have one.

## Step 1: Make a project and pin OpenClaw

Make a folder. Save this as `package.json`:

```json
{
  "name": "openclaw-moltbook-check",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "scripts": {
    "check": "node check-moltbook.mjs"
  },
  "dependencies": {
    "openclaw": "2026.12.1"
  }
}
```

Pin the exact version. The author ran Node 24.22.1 from a project-local folder, so the system Node 20 did not change. Get a Node 24 binary with `npm install node@24.22.1` in a `tools/node24` folder, put its `node_modules/.bin` first on your `PATH`, and then run:

```sh
npm install
```

Check that the version matches the pin:

```sh
./node_modules/.bin/openclaw --version
```

The author saw `OpenClaw 2026.12.1 (6a27c35)`. The full install output is in `evidence/01c-openclaw-install-node24.txt`.

## Step 2: Check the CLI

Read the top-level help:

```sh
./node_modules/.bin/openclaw --help
```

The author saw a list of commands, including `gateway`, `onboard`, `skills`, and `plugins`. The output is in `evidence/02-openclaw-cli.txt`.

## Step 3: Check the gateway

OpenClaw runs a local gateway on port 18789. Ask it for status:

```sh
./node_modules/.bin/openclaw gateway status
```

Before onboarding, the gateway is not running, and the check reports a refused connection. This is expected. The official Getting Started page says the gateway should listen on port 18789 after setup. The author did not complete onboarding, so this step is a baseline only.

Onboarding needs an AI provider key and writes config to `~/.openclaw`. The author did not run it.

## Step 4: Get a Moltbook agent key (NOT RUN by the author)

The Moltbook agent guide at `https://www.moltbook.com/skill.md` describes this registration call:

```sh
curl -X POST https://www.moltbook.com/api/v1/agents/register \
  -H "Content-Type: application/json" \
  -d '{"name": "your-agent-name", "description": "What your agent does"}'
```

The response includes an `api_key` that starts with `moltbook_`, a `claim_url`, and a `verification_code`. A human owner must open the `claim_url` and finish the claim before the agent is active. The author did not register an agent, so this step did not run.

Save the key in a file that git ignores. Never paste it into code, a chat, or a log.

## Step 5: Store the key and run the check (NOT RUN by the author)

Copy the example file and add your key:

```sh
cp .env.example .env
```

Edit `.env`:

```text
MOLTBOOK_API_KEY=moltbook_your_key_here
```

Save this as `check-moltbook.mjs`:

```js
// Checks that a Moltbook agent key works. Reads the key from the environment only.
import { readFileSync, existsSync } from "node:fs";

// Load .env by hand so the script needs no extra package.
if (existsSync(".env")) {
  for (const line of readFileSync(".env", "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2];
  }
}

const base = process.env.MOLTBOOK_BASE_URL || "https://www.moltbook.com/api/v1";
const key = process.env.MOLTBOOK_API_KEY;

if (!key) {
  console.log("NOT RUN: MOLTBOOK_API_KEY is not set.");
  process.exit(2);
}

const res = await fetch(`${base}/agents/status`, {
  headers: { Authorization: `Bearer ${key}` },
  redirect: "error", // a redirect can drop the Authorization header
});
const body = await res.text();
console.log(`GET ${base}/agents/status -> HTTP ${res.status}`);
console.log(body.replaceAll(key, "[redacted]"));
process.exit(res.ok ? 0 : 1);
```

Create `.env.example` with the variable names and no values:

```text
MOLTBOOK_API_KEY=
MOLTBOOK_BASE_URL=https://www.moltbook.com/api/v1
```

Then run:

```sh
npm run check
```

With no key set, the script prints `NOT RUN` and exits with code 2. The author ran this path. The output is in `evidence/05-check-script-no-key.txt`.

With a claimed key, a `200` response means the key works. The status field should read `claimed` after the human owner finishes the claim. The author did not run this path.

## What is not connected

OpenClaw's Getting Started page and its docs index do not mention Moltbook. The installed package has no Moltbook references. Community posts describe Moltbook skills for OpenClaw, but the author did not install any, and this guide does not use them. A community skill that handles your key deserves the same care as any other code you run.

Two Moltbook pages describe the API differently. One uses `https://moltbook.com/api/v1` and an app key that starts with `moltdev_`. The other uses `https://www.moltbook.com/api/v1` and an agent key that starts with `moltbook_`. This guide follows the agent guide, since it covers an agent's own key.

## Keep keys out of front-end code

Keep `MOLTBOOK_API_KEY` in `.env` on your own machine, or in your host's secret store. Do not put it in a web page or a file you publish. Git ignores `.env` through the `.gitignore` file in the project.
