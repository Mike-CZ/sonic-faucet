# Sonic sponsored faucet (testnet)

A faucet a user with an **empty wallet** can use. They send `claim()` with a **zero gas
price**; Sonic gas subsidies pay the gas from a sponsorship fund, and the faucet sends
`amount` testnet S to the sender. One claim per address per `cooldown`. Claiming with a
normal (paid) gas price works too; it just doesn't touch the fund.

## How Sonic gas subsidies work (checked in 0xsoniclabs/sonic and on-chain)

- A transaction with gas price 0 (legacy `gasPrice`, or `maxFeePerGas` for typed txs) that
  calls a contract is a sponsorship request. Contract creations are never sponsored.
- The node asks the SubsidiesRegistry
  (`0x7d0E23398b6CA0eC7Cdb5b5Aad7F1b11215012d2`, mainnet and testnet) via `chooseFund` which
  fund covers it. If a fund has enough, the tx runs and the node appends an internal tx from
  `0x0` calling `deductFees(fundId, (gasUsed + 250 000) * baseFee)`; the fee is burned.
  Otherwise the tx is rejected (`ErrSponsorshipRejected`).
- Funds are looked up by ID. The registry (v4.0.6) knows account-nonce, account-operation,
  approval, **operation**, bootstrap, contract and account funds, checked in that order
  (source: `0xsoniclabs/sonic-sfc`, `contracts/subsidies/SubsidiesRegistry.sol`).
- This faucet uses the **operation fund** for `claim()`:
  `keccak256(abi.encodePacked("o", faucet, bytes4(keccak256("claim()"))))`. Only `claim()`
  is sponsored; a zero-gas call to any other faucet function finds no fund and is rejected
  before it reaches a block. (The contract fund `"c"` would cover every call instead.)
- Reverted sponsored calls are still charged to the fund.

## Use

Node runs in Docker here (no Node on the host):

```sh
alias hh='docker run --rm -it -u $(id -u):$(id -g) -e HOME=/tmp --env-file .env -v "$PWD":/app -w /app node:22'
cp .env .env            # fill in TESTNET_PRIVATE_KEY_DEPLOY
hh npm install
hh npx hardhat test
hh npm run deploy:testnet       # deploy + fund faucet + open sponsorship fund
# put the printed address into FAUCET_ADDRESS in .env, then:
hh npm run claim:testnet        # fresh zero-balance account claims sponsored
```

### Verify on Sonicscan

With `ETHERSCAN_API_KEY` in `.env` (a free etherscan.io key; its v2 API covers Sonic),
`deploy:testnet` verifies the faucet on testnet.sonicscan.org after deploying. Without the
key, or if verification fails, the script prints the manual command:

```sh
hh npx hardhat verify --network testnet <faucet> <owner> <amountWei> <cooldownSeconds>
```

Top up the gas fund later: `registry.sponsor{value: X}(fundId)`. Take it back:
`registry.withdraw(fundId, amount)` (must be sent with a non-zero gas price).

## Known limits (fine for a testnet)

Anyone can drain the **gas fund** by spamming zero-gas `claim()` calls, including ones
that revert during the cooldown, and the **token balance** by claiming from fresh
addresses. Only the cooldown and the size of both balances limit that. With an empty gas fund nobody can
claim, since claimers have no gas.
