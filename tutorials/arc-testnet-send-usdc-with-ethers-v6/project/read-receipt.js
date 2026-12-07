// Reads a transaction receipt and prints the USDC Transfer events in it.
// Usage: npm run read-receipt -- <transaction hash>
import { Contract, formatUnits } from "ethers";
import { connect, USDC_ADDRESS, ERC20_ABI } from "./common.js";

const hash = process.argv[2];
if (!hash || !/^0x[0-9a-fA-F]{64}$/.test(hash)) {
  console.error("Usage: npm run read-receipt -- <transaction hash>");
  process.exit(1);
}

const provider = connect();
const receipt = await provider.getTransactionReceipt(hash);
if (!receipt) {
  console.log("No receipt found. The transaction may still be pending, or the hash may be wrong.");
  process.exit(2);
}

const usdc = new Contract(USDC_ADDRESS, ERC20_ABI, provider);
const decimals = await usdc.decimals();

console.log(`Status: ${receipt.status === 1 ? "success" : "failed"}`);
console.log(`Block: ${receipt.blockNumber}`);
console.log(`Gas used: ${receipt.gasUsed}`);

for (const log of receipt.logs) {
  if (log.address.toLowerCase() !== USDC_ADDRESS.toLowerCase()) continue;
  const parsed = usdc.interface.parseLog(log);
  if (parsed && parsed.name === "Transfer") {
    console.log(`Transfer: ${parsed.args.from} -> ${parsed.args.to}: ${formatUnits(parsed.args.value, decimals)} USDC`);
  }
}
