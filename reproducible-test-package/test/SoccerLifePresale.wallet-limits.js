import { expect } from "chai";
import { network } from "hardhat";

const { ethers } = await network.create();

describe("SoccerLifePresale - Cumulative wallet limits", function () {
  const UNIT = 10n ** 18n;
  const DAY = 24n * 60n * 60n;
  const THIRTY_DAYS = 30n * DAY;

  async function deployFixture() {
    const [
      owner, presaleWallet, dex, cex, mm, future, staking,
      treasury, reserve, alice
    ] = await ethers.getSigners();

    const slf = await ethers.deployContract("SoccerLife", [
      presaleWallet.address, dex.address, cex.address,
      mm.address, future.address, staking.address
    ]);

    const usdc = await ethers.deployContract("MockUSDC");

    const ethFeed = await ethers.deployContract("MockSLFPriceFeed", [
      8, 3000n * 10n ** 8n
    ]);

    const usdcFeed = await ethers.deployContract("MockSLFPriceFeed", [
      8, 10n ** 8n
    ]);

    const block = await ethers.provider.getBlock("latest");
    const start = BigInt(block.timestamp) + 3600n;

    const presale = await ethers.deployContract("SoccerLifePresale", [
      owner.address,
      await slf.getAddress(),
      await usdc.getAddress(),
      await ethFeed.getAddress(),
      await usdcFeed.getAddress(),
      treasury.address,
      reserve.address,
      start
    ]);

    await slf.connect(presaleWallet).transfer(
      await presale.getAddress(),
      500_000_000n * UNIT
    );

    return { alice, presale, ethFeed, usdcFeed, start };
  }

  async function advanceAndRefresh(fixture, timestamp) {
    await ethers.provider.send("evm_setNextBlockTimestamp", [
      Number(timestamp)
    ]);
    await ethers.provider.send("evm_mine", []);

    await fixture.ethFeed.setPrice(3000n * 10n ** 8n);
    await fixture.usdcFeed.setPrice(10n ** 8n);
  }

  async function buyWithETH(presale, buyer, amount) {
    const quote = await presale.quoteETH(amount);

    await presale.connect(buyer).buyWithETH(
      amount,
      quote,
      [],
      { value: quote }
    );
  }

  it("allows multiple purchases up to exactly 250,000 SLF in phase 1", async function () {
    const fixture = await deployFixture();
    const { alice, presale, start } = fixture;

    await advanceAndRefresh(fixture, start + DAY);

    expect(await presale.currentPhase()).to.equal(2);
    expect(await presale.getWalletLimit(2)).to.equal(250_000n * UNIT);

    await buyWithETH(presale, alice, 100_000n * UNIT);

    expect(await presale.walletPurchased(2, alice.address))
      .to.equal(100_000n * UNIT);

    await buyWithETH(presale, alice, 150_000n * UNIT);

    expect(await presale.walletPurchased(2, alice.address))
      .to.equal(250_000n * UNIT);

    expect(await presale.totalSold()).to.equal(250_000n * UNIT);
    expect(await presale.phaseSold(2)).to.equal(250_000n * UNIT);
  });

  it("rejects even one additional SLF after the wallet reaches its limit", async function () {
    const fixture = await deployFixture();
    const { alice, presale, start } = fixture;

    await advanceAndRefresh(fixture, start + DAY);

    await buyWithETH(presale, alice, 250_000n * UNIT);

    await expect(
      presale.connect(alice).buyWithETH(
        250n * UNIT,
        ethers.MaxUint256,
        [],
        { value: 10n ** 16n }
      )
    ).to.be.revertedWithCustomError(presale, "WalletLimitExceeded");

    expect(await presale.walletPurchased(2, alice.address))
      .to.equal(250_000n * UNIT);

    expect(await presale.totalSold()).to.equal(250_000n * UNIT);
  });

  it("uses a separate wallet limit in the next public phase", async function () {
    const fixture = await deployFixture();
    const { alice, presale, start } = fixture;

    const phase1Start = start + DAY;
    const phase2Start = phase1Start + THIRTY_DAYS;

    await advanceAndRefresh(fixture, phase1Start);

    await buyWithETH(presale, alice, 100_000n * UNIT);

    expect(await presale.walletPurchased(2, alice.address))
      .to.equal(100_000n * UNIT);

    await advanceAndRefresh(fixture, phase2Start);

    expect(await presale.currentPhase()).to.equal(3);
    expect(await presale.walletPurchased(3, alice.address)).to.equal(0n);
    expect(await presale.getWalletLimit(3))
      .to.equal(416_666_666_666_666_666_666_666n);

    await buyWithETH(presale, alice, 250_000n * UNIT);

    expect(await presale.walletPurchased(2, alice.address))
      .to.equal(100_000n * UNIT);

    expect(await presale.walletPurchased(3, alice.address))
      .to.equal(250_000n * UNIT);

    expect(await presale.totalSold()).to.equal(350_000n * UNIT);
  });
});
