// Prints the wallet's native USDC balance (gas, 18 decimals) and its USDC ERC-20 balance (decimals() from the contract).
import { Contract, formatUnits } from "ethers";
import { connect, loadWallet, USDC_ADDRESS, ERC20_ABI } from "./common.js";

const provider = connect();
const wallet = loadWallet(provider);
const usdc = new Contract(USDC_ADDRESS, ERC20_ABI, provider);

const [nativeWei, decimals, rawBalance] = await Promise.all([
  provider.getBalance(wallet.address),
  usdc.decimals(),
  usdc.balanceOf(wallet.address),
]);

console.log(`Address: ${wallet.address}`);
console.log(`Native balance (18 decimals): ${formatUnits(nativeWei, 18)} USDC`);
console.log(`ERC-20 decimals(): ${decimals}`);
console.log(`ERC-20 balance: ${formatUnits(rawBalance, decimals)} USDC`);
