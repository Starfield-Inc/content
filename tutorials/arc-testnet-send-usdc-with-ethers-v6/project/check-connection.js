// Confirms that the RPC endpoint serves Arc testnet and prints the latest block.
import { connect, RPC_URL } from "./common.js";

const provider = connect();
const network = await provider.getNetwork();
const latestBlock = await provider.getBlockNumber();

console.log(`RPC: ${RPC_URL}`);
console.log(`Chain ID: ${network.chainId}`);
console.log(`Latest block: ${latestBlock}`);
