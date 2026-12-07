// Sends USDC through the ERC-20 interface and waits for the receipt.
// Usage: npm run send-usdc -- <recipient address> <amount>   e.g. 0.5
import { Contract, formatUnits, isAddress, parseUnits } from "ethers";
import { connect, loadWallet, USDC_ADDRESS, ERC20_ABI, EXPLORER_URL } from "./common.js";

const [to, amountText] = process.argv.slice(2);
if (!to || !amountText) {
  console.error("Usage: npm run send-usdc -- <recipient address> <amount>");
  process.exit(1);
}
if (!isAddress(to)) {
  console.error(`Not a valid address: ${to}`);
  process.exit(1);
}

try {
  const provider = connect();
  const wallet = loadWallet(provider);
  const usdc = new Contract(USDC_ADDRESS, ERC20_ABI, wallet);

  // Read decimals from the contract. The ERC-20 interface uses 6 decimals, so 0.5 becomes 500000.
  const decimals = await usdc.decimals();
  const amount = parseUnits(amountText, decimals);

  console.log(`From: ${wallet.address}`);
  console.log(`To: ${to}`);
  console.log(`Amount: ${amountText} USDC (${amount} base units, ${decimals} decimals)`);

  const tx = await usdc.transfer(to, amount);
  console.log(`Transaction hash: ${tx.hash}`);
  console.log(`Explorer: ${EXPLORER_URL}/tx/${tx.hash}`);
  console.log("Waiting for the receipt...");

  const receipt = await tx.wait();
  console.log(`Status: ${receipt.status === 1 ? "success" : "failed"}`);
  console.log(`Block: ${receipt.blockNumber}`);
  console.log(`Gas used: ${receipt.gasUsed}`);
  console.log(`Sent: ${formatUnits(amount, decimals)} USDC`);
} catch (err) {
  // Print the short reason, not the full stack trace.
  console.error(`Send failed: ${err.shortMessage ?? err.message}`);
  process.exit(1);
}
