import { ethers, network, run } from 'hardhat';
import type { ContractTransactionResponse } from 'ethers';
import { CLAIM_CALLDATA, claimFundId, registry } from './registry';

// Deploys the faucet, funds it, and opens a sponsorship fund in the
// SubsidiesRegistry that covers zero-gas-price claim() calls (and nothing else).
async function main() {
  const [deployer] = await ethers.getSigners();
  const amount = ethers.parseEther(process.env.FAUCET_AMOUNT ?? '10');
  const cooldown = BigInt(process.env.FAUCET_COOLDOWN_SECONDS ?? 24 * 60 * 60);
  const initialBalance = ethers.parseEther(process.env.FAUCET_INITIAL_BALANCE ?? '1000');
  const sponsorship = ethers.parseEther(process.env.SPONSORSHIP_FUND ?? '10');

  console.log(`deployer ${deployer.address}, balance ${ethers.formatEther(await ethers.provider.getBalance(deployer))} S`);

  const faucet = await ethers.deployContract('SponsoredFaucet', [deployer.address, amount, cooldown]);
  await faucet.waitForDeployment();
  const faucetAddress = await faucet.getAddress();
  console.log(`faucet ${faucetAddress} (amount ${ethers.formatEther(amount)} S, cooldown ${cooldown}s)`);

  await (await deployer.sendTransaction({ to: faucetAddress, value: initialBalance })).wait();
  console.log(`faucet funded with ${ethers.formatEther(initialBalance)} S`);

  const reg = await registry();
  const fundId = claimFundId(faucetAddress);
  const onChainFundId = await reg.operationSponsorshipFundId(faucetAddress, CLAIM_CALLDATA);
  if (onChainFundId !== fundId) {
    throw new Error(`fund id mismatch: registry says ${onChainFundId}, expected ${fundId}`);
  }

  await (await reg.sponsor(fundId, { value: sponsorship })).wait();
  console.log(`claim() sponsorship fund ${fundId}`);
  console.log(`available for gas: ${ethers.formatEther(await reg.getAvailableFunds(fundId))} S`);

  await verify(faucetAddress, [deployer.address, amount, cooldown], faucet.deploymentTransaction());

  console.log(`\nnext: FAUCET_ADDRESS=${faucetAddress} npm run claim:testnet`);
}

// Verifies the source on Sonicscan when ETHERSCAN_API_KEY is set. A failure is
// reported but does not fail the deployment: it can be retried by hand.
async function verify(
  address: string,
  constructorArguments: (string | bigint)[],
  deployTx: ContractTransactionResponse | null,
) {
  const manual = `npx hardhat verify --network ${network.name} ${address} ${constructorArguments.join(' ')}`;
  if (!process.env.ETHERSCAN_API_KEY) {
    console.log(`\nETHERSCAN_API_KEY not set, skipping verification. Later: ${manual}`);
    return;
  }
  // Give the explorer time to index the contract before submitting its source.
  await deployTx?.wait(5);
  try {
    await run('verify:verify', { address, constructorArguments });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (/already verified/i.test(message)) {
      console.log('already verified');
    } else {
      console.error(`verification failed: ${message}\nretry with: ${manual}`);
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
