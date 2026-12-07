// Creates a throwaway testnet wallet and writes its private key to .env.
// The key is never printed. Only the public address is shown.
import { existsSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Wallet } from "ethers";

const envPath = fileURLToPath(new URL("./.env", import.meta.url));
if (existsSync(envPath)) {
  console.error(".env already exists, so no new wallet was made. Delete .env first if you want a new one.");
  process.exit(1);
}

const wallet = Wallet.createRandom();
writeFileSync(envPath, `PRIVATE_KEY=${wallet.privateKey}\n`, { mode: 0o600 });

console.log("Created .env with a new throwaway testnet wallet.");
console.log(`Address: ${wallet.address}`);
