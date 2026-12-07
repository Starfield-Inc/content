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
