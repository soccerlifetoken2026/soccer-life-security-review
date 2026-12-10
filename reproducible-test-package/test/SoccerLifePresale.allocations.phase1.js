import { expect } from "chai";
import { network } from "hardhat";

const { ethers } = await network.create();

describe("SoccerLifePresale - Phase 1 allocation exhaustion", function () {
  const UNIT = 10n ** 18n;
  const BUY_AMOUNT = 250_000n * UNIT;
  const BUYERS = 601;

  it("sells exactly 150M SLF and rejects the next purchase atomically", async function () {
    const [
      owner, presaleWallet, dex, cex, mm, future, staking,
      treasury, reserve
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

    const buyers = Array.from(
      { length: BUYERS },
      () => ethers.Wallet.createRandom().connect(ethers.provider)
    );

    for (const buyer of buyers) {
      await ethers.provider.send("hardhat_setBalance", [
        buyer.address,
        "0x56BC75E2D63100000"
      ]);
    }

    // Skip the 24-hour whitelist and enter public phase 1.
    await ethers.provider.send("evm_setNextBlockTimestamp", [
      Number(start + 24n * 60n * 60n)
    ]);
    await ethers.provider.send("evm_mine", []);

    // Refresh the ETH/USD oracle after advancing time.
    await ethFeed.setPrice(3000n * 10n ** 8n);

    expect(await presale.currentPhase()).to.equal(2);

    const payment = await presale.quoteETH(BUY_AMOUNT);
    const treasuryBefore = await ethers.provider.getBalance(
      treasury.address
    );

    for (let i = 0; i < 600; i++) {
      await presale.connect(buyers[i]).buyWithETH(
        BUY_AMOUNT,
        payment,
        [],
        { value: payment }
      );
    }

    const treasuryAfter = await ethers.provider.getBalance(
      treasury.address
    );

    expect(await presale.totalSold()).to.equal(150_000_000n * UNIT);
    expect(await presale.phaseSold(2)).to.equal(150_000_000n * UNIT);
    expect(await presale.walletPurchased(2, buyers[0].address))
      .to.equal(BUY_AMOUNT);

    expect(await slf.balanceOf(await presale.getAddress()))
      .to.equal(350_000_000n * UNIT);

    expect(treasuryAfter - treasuryBefore).to.equal(payment * 600n);

    const lastBuyer = buyers[600];
    const lastBuyerBalanceBefore = await ethers.provider.getBalance(
      lastBuyer.address
    );
    const lastBuyerSLFBefore = await slf.balanceOf(lastBuyer.address);

    await expect(
      presale.connect(lastBuyer).buyWithETH(
        250n * UNIT,
        ethers.MaxUint256,
        [],
        { value: 0n }
      )
    ).to.be.revertedWithCustomError(
      presale,
      "PhaseAllocationExceeded"
    );

    expect(await presale.totalSold()).to.equal(150_000_000n * UNIT);
    expect(await presale.phaseSold(2)).to.equal(150_000_000n * UNIT);

    expect(await ethers.provider.getBalance(lastBuyer.address))
      .to.equal(lastBuyerBalanceBefore);

    expect(await slf.balanceOf(lastBuyer.address))
      .to.equal(lastBuyerSLFBefore);

    expect(await slf.balanceOf(await presale.getAddress()))
      .to.equal(350_000_000n * UNIT);

    expect(await ethers.provider.getBalance(treasury.address))
      .to.equal(treasuryAfter);
  });
});
