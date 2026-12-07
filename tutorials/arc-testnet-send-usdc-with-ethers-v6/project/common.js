// Shared settings and helpers for the Arc testnet scripts.
// Values come from the Arc docs (connect-to-arc, rpc-endpoints, contract-addresses).
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { JsonRpcProvider, Wallet } from "ethers";

export const RPC_URL = "https://rpc.testnet.arc.io";
export const CHAIN_ID = 5042002;
export const EXPLORER_URL = "https://explorer.testnet.arc.io";
export const USDC_ADDRESS = "0x3600000000000000000000000000000000000000";

// The ERC-20 interface for USDC. Use decimals() to read the precision, never a hard-coded number.
export const ERC20_ABI = [
  "function decimals() view returns (uint8)",
  "function balanceOf(address owner) view returns (uint256)",
  "function transfer(address to, uint256 amount) returns (bool)",
  "event Transfer(address indexed from, address indexed to, uint256 value)",
];

// Load .env from this folder if it exists. Node 20.12+ provides process.loadEnvFile.
const envPath = fileURLToPath(new URL("./.env", import.meta.url));
if (existsSync(envPath)) {
  process.loadEnvFile(envPath);
}

// ethers checks the chain ID against the RPC on first use and throws if they differ.
export function connect() {
  return new JsonRpcProvider(RPC_URL, { name: "arc-testnet", chainId: CHAIN_ID });
}

export function loadWallet(provider) {
  const key = process.env.PRIVATE_KEY;
  if (!key) {
    throw new Error("PRIVATE_KEY is not set. Run `npm run make-wallet`, or copy .env.example to .env and add a throwaway testnet key.");
  }
  return new Wallet(key, provider);
}
