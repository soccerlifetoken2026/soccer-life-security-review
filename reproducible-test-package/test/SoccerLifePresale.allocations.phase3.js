import { expect } from "chai";
import { network } from "hardhat";

const { ethers } = await network.create();

describe("SoccerLifePresale - Phase 3 allocation exhaustion", function () {
  const UNIT = 10n ** 18n;
  const BUY_AMOUNT = 625_000n * UNIT;
  const BUYERS = 193;

  it("sells exactly 120M SLF and rejects the next purchase atomically", async function () {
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
        "0x3635C9ADC5DEA00000"
      ]);
    }

    // Skip whitelist (1 day), phase 1 (30 days),
    // and phase 2 (30 days) to enter public phase 3.
    const phase3Start = start + 61n * 24n * 60n * 60n;

    await ethers.provider.send("evm_setNextBlockTimestamp", [
      Number(phase3Start)
    ]);
    await ethers.provider.send("evm_mine", []);

    // Refresh ETH/USD after advancing time.
    await ethFeed.setPrice(3000n * 10n ** 8n);

    expect(await presale.currentPhase()).to.equal(4);

    const payment = await presale.quoteETH(BUY_AMOUNT);
    const treasuryBefore = await ethers.provider.getBalance(
      treasury.address
    );

    for (let i = 0; i < 192; i++) {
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

    expect(await presale.totalSold()).to.equal(120_000_000n * UNIT);
    expect(await presale.phaseSold(4)).to.equal(120_000_000n * UNIT);

    expect(await presale.walletPurchased(4, buyers[0].address))
      .to.equal(BUY_AMOUNT);

    expect(await slf.balanceOf(await presale.getAddress()))
      .to.equal(380_000_000n * UNIT);

    expect(treasuryAfter - treasuryBefore).to.equal(payment * 192n);

    // $10 minimum purchase: 125 SLF at $0.08.
    // The phase allocation is already exhausted.
    const lastBuyer = buyers[192];
    const rejectedAmount = 125n * UNIT;
    const rejectedPayment = await presale.quoteETH(rejectedAmount);

    const lastBuyerETHBefore = await ethers.provider.getBalance(
      lastBuyer.address
    );
    const lastBuyerSLFBefore = await slf.balanceOf(lastBuyer.address);

    await expect(
      presale.connect(lastBuyer).buyWithETH(
        rejectedAmount,
        rejectedPayment,
        [],
        { value: rejectedPayment }
      )
    ).to.be.revertedWithCustomError(
      presale,
      "PhaseAllocationExceeded"
    );

    expect(await presale.totalSold()).to.equal(120_000_000n * UNIT);
    expect(await presale.phaseSold(4)).to.equal(120_000_000n * UNIT);

    expect(await ethers.provider.getBalance(lastBuyer.address))
      .to.equal(lastBuyerETHBefore);

    expect(await slf.balanceOf(lastBuyer.address))
      .to.equal(lastBuyerSLFBefore);

    expect(await slf.balanceOf(await presale.getAddress()))
      .to.equal(380_000_000n * UNIT);

    expect(await ethers.provider.getBalance(treasury.address))
      .to.equal(treasuryAfter);
  });
});
