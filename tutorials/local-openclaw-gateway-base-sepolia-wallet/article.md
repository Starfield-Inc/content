---
title: Run a local OpenClaw Gateway and a throwaway Base Sepolia wallet
slug: local-openclaw-gateway-base-sepolia-wallet
description: Install OpenClaw on your own machine, start its Gateway, and create a test wallet on Base Sepolia that holds no real money.
---

# Run a local OpenClaw Gateway and a throwaway Base Sepolia wallet

This is part one of a two-part series. By the end you will have OpenClaw installed, its Gateway running on your machine, and a test wallet on the Base Sepolia test network. The wallet step does not depend on OpenClaw. It uses a small script you write yourself.

You will not need a model key for this part. Part two covers connecting a model provider.

## What OpenClaw is

OpenClaw is an open-source assistant that you run yourself. The official docs describe it as an assistant on your own hardware that works in the chat apps you already use. Nothing is hosted for you in the middle.

Four parts matter for this tutorial:

- **Gateway.** The main process. It keeps sessions, routes messages, and manages channel connections.
- **Dashboard.** A browser control panel. The Gateway serves it on your own machine at `http://127.0.0.1:18789/`.
- **Agents.** The bundled agent runtime that does the work.
- **Config.** Settings live in `~/.openclaw/openclaw.json`.

The official docs say that onboarding can reuse an existing Claude Code or Codex login, or a provider API key. The docs do not describe a wallet feature. If you search the live docs with `openclaw docs wallet`, you find no wallet setup guide. So the wallet in this tutorial is a separate key that you create and control.

## Before you start

You need:

- macOS, Linux, or Windows with WSL2.
- Node.js 24.16.0 or newer on the 24.x line, or 26.1.0 or newer. The installer warns that 24.22.1 or newer (or 26.12.1 or newer) includes security fixes, so use one of those. Check with `node --version`. Node 20 is too old for OpenClaw.
- npm.

Check your Node version first:

```sh
node --version
```

## Read the installer before you run it

The official one-line installer is `curl -fsSL https://openclaw.ai/install.sh | bash`. Do not pipe a script you have not read. Download it, check its hash, and read it first:

```sh
mkdir -p ~/openclaw-setup && cd ~/openclaw-setup
curl -fsSL -o install.sh https://openclaw.ai/install.sh
shasum -a 256 install.sh
wc -l install.sh
```

When we wrote this, the file was 4,736 lines and its SHA-256 was `d5a4c12dc7adb58347b47bbf67ed31b424679693a758a722a614ac6b4a312873`. Your copy may differ as the installer changes. If the hash differs, read the new file before you go on.

Read what the script does before you run it. The key points are:

- It installs the `openclaw` npm package globally. It does not install into your project folder.
- It can install Node through Homebrew or NodeSource if your Node is too old. It uses an existing supported Node if one is present.
- With `--no-onboard`, it skips the setup wizard, so no keys are asked for.
- With `--dry-run`, it prints its plan and changes nothing.

Run a dry run first from your project folder:

```sh
cd openclaw-agent-wallet/project
bash ~/openclaw-setup/install.sh --npm --no-prompt --no-onboard --dry-run
```

## Step 1: install OpenClaw

Run the installer for real. The flags pick the npm route, turn off prompts, skip onboarding, and check the result at the end:

```sh
bash ~/openclaw-setup/install.sh --npm --no-prompt --no-onboard --verify
```

The installer prints the version it installed. Check it yourself:

```sh
openclaw --version
```

When we ran this, the output was `OpenClaw 2026.12.1`. Your version will likely be newer.

## Step 2: create the baseline config

Onboarding asks for a model provider. Skip it for now. The baseline command writes the config, the workspace, and the session folders without asking for anything:

```sh
openclaw setup --baseline
```

This writes `~/.openclaw/openclaw.json` and the folders next to it.

## Step 3: start the Gateway

Start the Gateway in the foreground. Keep this terminal open:

```sh
openclaw gateway run
```

In a second terminal, check the status and the dashboard:

```sh
openclaw gateway status
curl -s http://127.0.0.1:18789/ | grep -o '<title>[^<]*</title>'
```

You should see `Connectivity check: ok` and the page title `OpenClaw Control`. Stop the Gateway with Ctrl+C in the first terminal when you are done.

The Gateway listens only on your own machine (`127.0.0.1`). Other computers cannot reach it.

## Step 4: create a throwaway wallet

The wallet uses `viem`, a TypeScript and JavaScript library for Ethereum and EVM networks. Base Sepolia is an EVM test network, so the same library works for it.

Create the project files. The package file pins the library version:

```json
{
  "name": "openclaw-base-sepolia-wallet",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "engines": { "node": ">=24.16.0" },
  "scripts": {
    "wallet:create": "node --env-file-if-exists=.env src/create-wallet.mjs",
    "wallet:check": "node --env-file-if-exists=.env src/check-wallet.mjs"
  },
  "dependencies": { "viem": "2.58.0" }
}
```

Keep the secrets out of Git. The `.gitignore` file lists the files that stay local:

```text
.env
node_modules/
```

Save this as `.env.example`. The script creates your real `.env` later. Never copy the `.env` file into a shared folder or a repository:

```sh
# Copy this file to .env. Never commit .env.
BASE_SEPOLIA_RPC_URL=https://sepolia.base.org

# Filled in by `npm run wallet:create`. Leave empty until then.
WALLET_PRIVATE_KEY=
```

The Base docs list `https://sepolia.base.org` as the public RPC for Base Sepolia. The chain ID is `84532`. The public endpoint is free and rate limited, so do not use it for production.

Install the dependencies:

```sh
npm install
```

Next, write the wallet creator in `src/create-wallet.mjs`. It writes the key to `.env` and prints only the address:

```js
// Creates a throwaway wallet and stores its private key in .env.
// The key is written to disk only. This script prints the address, never the key.
import { writeFileSync, existsSync } from "node:fs";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";

const ENV_PATH = new URL("../.env", import.meta.url);

if (existsSync(ENV_PATH) && process.env.WALLET_PRIVATE_KEY) {
  console.error("A wallet already exists in .env. Refusing to overwrite it.");
  process.exit(1);
}

const privateKey = generatePrivateKey();
const address = privateKeyToAccount(privateKey).address;

const rpc = process.env.BASE_SEPOLIA_RPC_URL ?? "https://sepolia.base.org";
const lines = [
  "# Local throwaway test wallet. Do not commit this file.",
  `BASE_SEPOLIA_RPC_URL=${rpc}`,
  `WALLET_PRIVATE_KEY=${privateKey}`,
  "",
];

// "wx" fails if the file already exists, so nothing is overwritten by accident.
writeFileSync(ENV_PATH, lines.join("\n"), { flag: "wx", mode: 0o600 });

console.log("Created a throwaway Base Sepolia wallet.");
console.log(`Address: ${address}`);
console.log("Private key saved to .env (mode 600). Not printed.");
```

Run it:

```sh
npm run wallet:create
```

Two details matter here. The `wx` flag means the script never overwrites a key. The file mode `0600` means only your user can read it.

## Step 5: check the network and the balance

Write `src/check-wallet.mjs`. It confirms the RPC is Base Sepolia before it reads the balance:

```js
// Reads the wallet address from WALLET_PRIVATE_KEY and checks the Base Sepolia network.
import { createPublicClient, formatEther, http } from "viem";
import { baseSepolia } from "viem/chains";
import { privateKeyToAccount } from "viem/accounts";

const key = process.env.WALLET_PRIVATE_KEY;
if (!key) {
  console.error("WALLET_PRIVATE_KEY is empty. Run `npm run wallet:create` first.");
  process.exit(1);
}

const rpc = process.env.BASE_SEPOLIA_RPC_URL ?? "https://sepolia.base.org";
const client = createPublicClient({ chain: baseSepolia, transport: http(rpc) });
const address = privateKeyToAccount(key).address;

const chainId = await client.getChainId();
if (chainId !== baseSepolia.id) {
  console.error(`Wrong network: RPC reports chain ${chainId}, expected ${baseSepolia.id}.`);
  process.exit(1);
}

const [block, balance] = await Promise.all([
  client.getBlockNumber(),
  client.getBalance({ address }),
]);

console.log(`Network: ${baseSepolia.name} (chain ${chainId})`);
console.log(`RPC: ${rpc}`);
console.log(`Latest block: ${block}`);
console.log(`Address: ${address}`);
console.log(`Balance: ${formatEther(balance)} ETH`);
```

Run it:

```sh
npm run wallet:check
```

When we ran it, the output showed chain 84532, a live block number, and a balance of 0 ETH. A new wallet starts empty.

## Step 6: fund the wallet (a human step)

Base's docs list several faucets for Base Sepolia ETH. Open the Base faucet page, pick one, and paste your wallet address. The address is the `Address:` line that `wallet:check` prints. Do not paste the private key anywhere.

Most of these faucets ask for a sign-in, an API key, or a captcha. You complete those steps yourself. Each faucet limits how often you can claim, usually to once a day. When the balance shows more than zero, run `npm run wallet:check` again.

We did not complete this step. The faucets need a sign-in or an API key that we did not have, so the funding step did not run in our test.

## Keep keys out of front-end code

Keep the private key in `.env` or another environment variable on the server. Never put it in browser code, a bundled app, or a public repository. This wallet holds test ETH only. Use a separate wallet for anything else.

## What comes next

Part two connects a model provider to the Gateway. It also covers how the agent sends a transaction on Base Sepolia, once the wallet holds test ETH.
