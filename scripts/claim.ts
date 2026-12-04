import { ethers } from 'hardhat';
import { DEDUCT_FEES_SELECTOR, REGISTRY_ADDRESS, claimFundId, registry } from './registry';

// End-to-end check: a brand-new account with zero balance claims from the
// faucet with a sponsored (gas price 0) transaction.
async function main() {
  const faucetAddress = process.env.FAUCET_ADDRESS;
  if (!faucetAddress) throw new Error('set FAUCET_ADDRESS');

  const user = ethers.Wallet.createRandom().connect(ethers.provider);
  const faucet = await ethers.getContractAt('SponsoredFaucet', faucetAddress, user);
  const reg = await registry();
  const fundId = claimFundId(faucetAddress);

  const fundBefore = await reg.getAvailableFunds(fundId);
  console.log(`fresh account ${user.address}, balance ${await ethers.provider.getBalance(user)}`);

  // Explicit gas limit: estimation is not needed and the account has nothing to pay with anyway.
  const tx = await faucet.claim({ gasPrice: 0, gasLimit: 150_000 });
  const receipt = await tx.wait();
  if (!receipt || receipt.status !== 1) throw new Error(`claim failed: ${tx.hash}`);
  console.log(`claim ${tx.hash} in block ${receipt.blockNumber}, gas used ${receipt.gasUsed}`);
  console.log(`user balance now ${ethers.formatEther(await ethers.provider.getBalance(user))} S`);

  // The node inserts deductFees(fundId, fee) right after a fund-sponsored tx.
  const block = await ethers.provider.getBlock(receipt.blockNumber, true);
  const next = block?.prefetchedTransactions[receipt.index + 1];
  if (next && next.to?.toLowerCase() === REGISTRY_ADDRESS.toLowerCase() && next.data.startsWith(DEDUCT_FEES_SELECTOR)) {
    const [chargedFund, fee] = ethers.AbiCoder.defaultAbiCoder().decode(['bytes32', 'uint256'], '0x' + next.data.slice(10));
    console.log(`deductFees ${next.hash}: fund ${chargedFund}, fee ${ethers.formatEther(fee)} S`);
  } else {
    console.log('no deductFees charge found after the claim');
  }

  const fundAfter = await reg.getAvailableFunds(fundId);
  console.log(`sponsorship fund: ${ethers.formatEther(fundBefore)} -> ${ethers.formatEther(fundAfter)} S`);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
