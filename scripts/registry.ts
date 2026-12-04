import { ethers } from 'hardhat';

/** Sonic's SubsidiesRegistry, the same address on mainnet and testnet. */
export const REGISTRY_ADDRESS = '0x7d0E23398b6CA0eC7Cdb5b5Aad7F1b11215012d2';

/** Selector of deductFees(bytes32,uint256), the fee charge the node inserts after a sponsored tx. */
export const DEDUCT_FEES_SELECTOR = '0xb9ed9f26';

/** Calldata of SponsoredFaucet.claim(); also its selector, since it takes no arguments. */
export const CLAIM_CALLDATA = ethers.id('claim()').slice(0, 10);

/**
 * The operation fund that covers only `claim()` calls to `faucet`:
 * keccak256(abi.encodePacked("o", faucet, bytes4(claim selector))).
 * Zero-gas calls to any other faucet function find no fund and are rejected by the node.
 */
export function claimFundId(faucet: string): string {
  return ethers.solidityPackedKeccak256(['string', 'address', 'bytes4'], ['o', faucet, CLAIM_CALLDATA]);
}

export function registry() {
  return ethers.getContractAt('ISubsidiesRegistry', REGISTRY_ADDRESS);
}
