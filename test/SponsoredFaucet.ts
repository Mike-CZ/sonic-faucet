import { expect } from 'chai';
import { ethers } from 'hardhat';
import { loadFixture, time } from '@nomicfoundation/hardhat-network-helpers';

const AMOUNT = ethers.parseEther('10');
const COOLDOWN = 24 * 60 * 60;
// A sponsored transaction on Sonic carries a zero gas price.
const SPONSORED = { gasPrice: 0 };

describe('SponsoredFaucet', () => {
  async function deploy() {
    const [owner, user, other] = await ethers.getSigners();
    const faucet = await ethers.deployContract('SponsoredFaucet', [owner.address, AMOUNT, COOLDOWN]);
    await owner.sendTransaction({ to: await faucet.getAddress(), value: ethers.parseEther('100') });
    return { faucet, owner, user, other };
  }

  describe('claim', () => {
    it('sends the amount to the sender of a sponsored transaction', async () => {
      const { faucet, user } = await loadFixture(deploy);
      const tx = faucet.connect(user).claim(SPONSORED);
      await expect(tx).to.emit(faucet, 'Claimed').withArgs(user.address, AMOUNT);
      await expect(tx).to.changeEtherBalances([faucet, user], [-AMOUNT, AMOUNT]);
    });

    it('also works when the caller pays for gas', async () => {
      const { faucet, user } = await loadFixture(deploy);
      await expect(faucet.connect(user).claim({ gasPrice: 1 }))
        .to.emit(faucet, 'Claimed')
        .withArgs(user.address, AMOUNT);
    });

    it('enforces the cooldown per address', async () => {
      const { faucet, user, other } = await loadFixture(deploy);
      await faucet.connect(user).claim(SPONSORED);
      const last = await faucet.lastClaim(user.address);

      await expect(faucet.connect(user).claim(SPONSORED))
        .to.be.revertedWithCustomError(faucet, 'CooldownActive')
        .withArgs(last + BigInt(COOLDOWN));
      // another address is not affected
      await expect(faucet.connect(other).claim(SPONSORED)).to.emit(faucet, 'Claimed');

      await time.increaseTo(last + BigInt(COOLDOWN));
      await expect(faucet.connect(user).claim(SPONSORED)).to.emit(faucet, 'Claimed');
    });

    it('reverts when the faucet balance is too low', async () => {
      const { faucet, owner, user } = await loadFixture(deploy);
      await faucet.connect(owner).withdraw(owner.address, ethers.parseEther('95'));
      await expect(faucet.connect(user).claim(SPONSORED)).to.be.revertedWithCustomError(faucet, 'FaucetEmpty');
    });

    it('reverts and records nothing when the recipient refuses the tokens', async () => {
      const { faucet, user } = await loadFixture(deploy);
      const claimer = await ethers.deployContract('RejectingClaimer');
      await expect(claimer.connect(user).claim(await faucet.getAddress(), SPONSORED)).to.be.revertedWithCustomError(
        faucet,
        'TransferFailed',
      );
      expect(await faucet.lastClaim(await claimer.getAddress())).to.equal(0);
    });
  });

  describe('funding', () => {
    it('accepts native tokens and emits Funded', async () => {
      const { faucet, other } = await loadFixture(deploy);
      const value = ethers.parseEther('1');
      await expect(other.sendTransaction({ to: await faucet.getAddress(), value }))
        .to.emit(faucet, 'Funded')
        .withArgs(other.address, value);
    });
  });

  describe('owner functions', () => {
    it('lets the owner change amount and cooldown', async () => {
      const { faucet, owner } = await loadFixture(deploy);
      await expect(faucet.connect(owner).setAmount(1n)).to.emit(faucet, 'AmountUpdated').withArgs(1n);
      await expect(faucet.connect(owner).setCooldown(60n)).to.emit(faucet, 'CooldownUpdated').withArgs(60n);
      expect(await faucet.amount()).to.equal(1n);
      expect(await faucet.cooldown()).to.equal(60n);
    });

    it('lets the owner withdraw', async () => {
      const { faucet, owner, other } = await loadFixture(deploy);
      const value = ethers.parseEther('5');
      const tx = faucet.connect(owner).withdraw(other.address, value);
      await expect(tx).to.emit(faucet, 'Withdrawn').withArgs(other.address, value);
      await expect(tx).to.changeEtherBalances([faucet, other], [-value, value]);
    });

    it('rejects non-owners', async () => {
      const { faucet, user } = await loadFixture(deploy);
      for (const call of [
        faucet.connect(user).setAmount(1n),
        faucet.connect(user).setCooldown(1n),
        faucet.connect(user).withdraw(user.address, 1n),
      ]) {
        await expect(call).to.be.revertedWithCustomError(faucet, 'OwnableUnauthorizedAccount').withArgs(user.address);
      }
    });
  });
});
