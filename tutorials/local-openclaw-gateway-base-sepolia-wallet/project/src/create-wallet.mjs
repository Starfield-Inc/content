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
