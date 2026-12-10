import { expect } from "chai";
import { network } from "hardhat";

const { ethers } = await network.create();

describe("SoccerLifePresale - Phase 2 allocation limit", function () {
  const UNIT = 10n ** 18n;
  const BUYERS = 313;
  const EXPECTED_RESIDUAL = 208n;

  it("respects all 312 wallet caps and rejects purchases above the 208 wei residual", async function () {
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

    // Whitelist: 1 day. Public phase 1: 30 days.
    // Enter public phase 2 (contract phase index 3).
    const phase2Start = start + 31n * 24n * 60n * 60n;

    await ethers.provider.send("evm_setNextBlockTimestamp", [
      Number(phase2Start)
    ]);
    await ethers.provider.send("evm_mine", []);

    // Refresh ETH/USD after advancing time.
    await ethFeed.setPrice(3000n * 10n ** 8n);

    expect(await presale.currentPhase()).to.equal(3);

    const walletLimit = await presale.getWalletLimit(3);
    const allocation = await presale.getPhaseAllocation(3);
    const payment = await presale.quoteETH(walletLimit);

    expect(walletLimit).to.equal(
      416_666_666_666_666_666_666_666n
    );
    expect(allocation).to.equal(130_000_000n * UNIT);

    const treasuryBefore = await ethers.provider.getBalance(
      treasury.address
    );

    for (let i = 0; i < 312; i++) {
      await presale.connect(buyers[i]).buyWithETH(
        walletLimit,
        payment,
        [],
        { value: payment }
      );
    }

    const treasuryAfter = await ethers.provider.getBalance(
      treasury.address
    );

    const expectedSold = 312n * walletLimit;

    expect(expectedSold).to.equal(
      130_000_000n * UNIT - EXPECTED_RESIDUAL
    );

    expect(await presale.phaseSold(3)).to.equal(expectedSold);
    expect(await presale.totalSold()).to.equal(expectedSold);
    expect(await presale.walletPurchased(3, buyers[0].address))
      .to.equal(walletLimit);

    expect(await slf.balanceOf(await presale.getAddress()))
      .to.equal(500_000_000n * UNIT - expectedSold);

    expect(treasuryAfter - treasuryBefore).to.equal(payment * 312n);

    // A 167 SLF purchase exceeds the remaining 208 wei.
    // It is above the $10 minimum, so the allocation check is reached.
    const lastBuyer = buyers[312];
    const rejectedAmount = 167n * UNIT;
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

    expect(await presale.phaseSold(3)).to.equal(expectedSold);
    expect(await presale.totalSold()).to.equal(expectedSold);

    expect(await ethers.provider.getBalance(lastBuyer.address))
      .to.equal(lastBuyerETHBefore);

    expect(await slf.balanceOf(lastBuyer.address))
      .to.equal(lastBuyerSLFBefore);

    expect(await slf.balanceOf(await presale.getAddress()))
      .to.equal(500_000_000n * UNIT - expectedSold);

    expect(await ethers.provider.getBalance(treasury.address))
      .to.equal(treasuryAfter);
  });
});
