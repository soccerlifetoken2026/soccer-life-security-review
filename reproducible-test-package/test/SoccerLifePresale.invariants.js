import { expect } from "chai";
import { network } from "hardhat";
import { StandardMerkleTree } from "@openzeppelin/merkle-tree";

const { ethers } = await network.create();

describe("SoccerLifePresale - Sequential accounting invariants", function () {
  const UNIT = 10n ** 18n;
  const USDC_UNIT = 10n ** 6n;
  const AMOUNT = 400n * UNIT;
  const TOTAL_ALLOCATION = 500_000_000n * UNIT;

  async function deployFixture() {
    const [
      owner, presaleWallet, dex, cex, mm, future, staking,
      treasury, reserve, alice
    ] = await ethers.getSigners();

    const slf = await ethers.deployContract("SoccerLife", [
      presaleWallet.address,
      dex.address,
      cex.address,
      mm.address,
      future.address,
      staking.address
    ]);

    const usdc = await ethers.deployContract("MockUSDC");

    const ethFeed = await ethers.deployContract("MockSLFPriceFeed", [
      8,
      3000n * 10n ** 8n
    ]);

    const usdcFeed = await ethers.deployContract("MockSLFPriceFeed", [
      8,
      10n ** 8n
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

    const chainId = (await ethers.provider.getNetwork()).chainId.toString();

    const tree = StandardMerkleTree.of(
      [[chainId, await presale.getAddress(), alice.address]],
      ["uint256", "address", "address"]
    );

    await presale.connect(owner).setWhitelistRoot(tree.root);

    await slf.connect(presaleWallet).transfer(
      await presale.getAddress(),
      TOTAL_ALLOCATION
    );

    await usdc.mint(alice.address, 100n * USDC_UNIT);

    await usdc.connect(alice).approve(
      await presale.getAddress(),
      ethers.MaxUint256
    );

    await ethers.provider.send("evm_setNextBlockTimestamp", [
      Number(start)
    ]);
    await ethers.provider.send("evm_mine", []);

    return {
      alice,
      presale,
      slf,
      usdc,
      ethFeed,
      usdcFeed,
      start,
      proof: tree.getProof(0)
    };
  }

  async function advanceTo(timestamp, ethFeed, usdcFeed) {
    await ethers.provider.send("evm_setNextBlockTimestamp", [
      Number(timestamp)
    ]);
    await ethers.provider.send("evm_mine", []);

    // Refresh both oracles after each time jump.
    await ethFeed.setPrice(3000n * 10n ** 8n);
    await usdcFeed.setPrice(10n ** 8n);
  }

  async function assertAccounting(
    { alice, presale, slf },
    expectedSoldByPhase
  ) {
    let sumOfPhaseSold = 0n;

    for (let phase = 1; phase <= 4; phase++) {
      const sold = await presale.phaseSold(phase);
      const allocation = await presale.getPhaseAllocation(phase);
      const walletPurchased = await presale.walletPurchased(
        phase,
        alice.address
      );
      const walletLimit = await presale.getWalletLimit(phase);
      const expected = expectedSoldByPhase[phase - 1];

      expect(sold).to.equal(expected);
      expect(walletPurchased).to.equal(expected);
      expect(sold).to.be.at.most(allocation);
      expect(walletPurchased).to.be.at.most(walletLimit);

      sumOfPhaseSold += sold;
    }

    const totalSold = await presale.totalSold();

    expect(totalSold).to.equal(sumOfPhaseSold);

    const expectedTotal = expectedSoldByPhase.reduce(
      (sum, value) => sum + value,
      0n
    );

    expect(totalSold).to.equal(expectedTotal);

    expect(await slf.balanceOf(await presale.getAddress())).to.equal(
      TOTAL_ALLOCATION - expectedTotal
    );

    expect(await slf.balanceOf(alice.address)).to.equal(expectedTotal);
  }

  it("preserves accounting invariants across four phases and alternating payment assets", async function () {
    const fixture = await deployFixture();

    const {
      alice,
      presale,
      slf,
      usdc,
      ethFeed,
      usdcFeed,
      start,
      proof
    } = fixture;

    const whitelistEnd = await presale.whitelistEnd();
    const phase1End = await presale.phase1End();
    const phase2End = await presale.phase2End();

    expect(await presale.currentPhase()).to.equal(1);

    const expectedSold = [0n, 0n, 0n, 0n];

    // Phase 1: whitelist, ETH.
    const ethQuotePhase1 = await presale.quoteETH(AMOUNT);

    const totalBeforePhase1 = await presale.totalSold();
    const balanceBeforePhase1 = await slf.balanceOf(
      await presale.getAddress()
    );

    await presale.connect(alice).buyWithETH(
      AMOUNT,
      ethQuotePhase1,
      proof,
      { value: ethQuotePhase1 }
    );

    expectedSold[0] += AMOUNT;

    expect(await presale.totalSold()).to.equal(totalBeforePhase1 + AMOUNT);
    expect(await slf.balanceOf(await presale.getAddress()))
      .to.equal(balanceBeforePhase1 - AMOUNT);

    await assertAccounting(fixture, expectedSold);

    // Phase 2: public phase 1, USDC.
    await advanceTo(whitelistEnd, ethFeed, usdcFeed);

    expect(await presale.currentPhase()).to.equal(2);

    const usdcQuotePhase2 = await presale.quoteUSDC(AMOUNT);
    const totalBeforePhase2 = await presale.totalSold();
    const balanceBeforePhase2 = await slf.balanceOf(
      await presale.getAddress()
    );

    await presale.connect(alice).buyWithUSDC(
      AMOUNT,
      usdcQuotePhase2,
      proof
    );

    expectedSold[1] += AMOUNT;

    expect(await presale.totalSold()).to.equal(totalBeforePhase2 + AMOUNT);
    expect(await slf.balanceOf(await presale.getAddress()))
      .to.equal(balanceBeforePhase2 - AMOUNT);

    await assertAccounting(fixture, expectedSold);

    // Phase 3: public phase 2, ETH.
    await advanceTo(phase1End, ethFeed, usdcFeed);

    expect(await presale.currentPhase()).to.equal(3);

    const ethQuotePhase3 = await presale.quoteETH(AMOUNT);
    const totalBeforePhase3 = await presale.totalSold();
    const balanceBeforePhase3 = await slf.balanceOf(
      await presale.getAddress()
    );

    await presale.connect(alice).buyWithETH(
      AMOUNT,
      ethQuotePhase3,
      proof,
      { value: ethQuotePhase3 }
    );

    expectedSold[2] += AMOUNT;

    expect(await presale.totalSold()).to.equal(totalBeforePhase3 + AMOUNT);
    expect(await slf.balanceOf(await presale.getAddress()))
      .to.equal(balanceBeforePhase3 - AMOUNT);

    await assertAccounting(fixture, expectedSold);

    // Phase 4: public phase 3, USDC.
    await advanceTo(phase2End, ethFeed, usdcFeed);

    expect(await presale.currentPhase()).to.equal(4);

    const usdcQuotePhase4 = await presale.quoteUSDC(AMOUNT);
    const totalBeforePhase4 = await presale.totalSold();
    const balanceBeforePhase4 = await slf.balanceOf(
      await presale.getAddress()
    );

    await presale.connect(alice).buyWithUSDC(
      AMOUNT,
      usdcQuotePhase4,
      proof
    );

    expectedSold[3] += AMOUNT;

    expect(await presale.totalSold()).to.equal(totalBeforePhase4 + AMOUNT);
    expect(await slf.balanceOf(await presale.getAddress()))
      .to.equal(balanceBeforePhase4 - AMOUNT);

    await assertAccounting(fixture, expectedSold);

    // Final consistency checks.
    expect(await presale.totalSold()).to.equal(4n * AMOUNT);
    expect(await slf.balanceOf(alice.address)).to.equal(4n * AMOUNT);
    expect(await slf.balanceOf(await presale.getAddress()))
      .to.equal(TOTAL_ALLOCATION - 4n * AMOUNT);

    expect(await presale.currentPhase()).to.equal(4);
  });

  it("preserves all accounting and token balances after a rejected ETH payment", async function () {
    const { alice, presale, slf, proof } = await deployFixture();

    const presaleAddress = await presale.getAddress();
    const amount = AMOUNT;
    const quote = await presale.quoteETH(amount);

    const totalBefore = await presale.totalSold();
    const presaleSLFBefore = await slf.balanceOf(presaleAddress);
    const aliceSLFBefore = await slf.balanceOf(alice.address);
    const presaleETHBefore = await ethers.provider.getBalance(presaleAddress);

    const phaseSoldBefore = [];
    const walletPurchasedBefore = [];

    for (let phase = 1; phase <= 4; phase++) {
      phaseSoldBefore.push(await presale.phaseSold(phase));
      walletPurchasedBefore.push(
        await presale.walletPurchased(phase, alice.address)
      );
    }

    await expect(
      presale.connect(alice).buyWithETH(
        amount,
        quote - 1n,
        proof,
        { value: quote }
      )
    ).to.be.revertedWithCustomError(presale, "PaymentExceedsMaximum");

    expect(await presale.totalSold()).to.equal(totalBefore);
    expect(await slf.balanceOf(presaleAddress)).to.equal(presaleSLFBefore);
    expect(await slf.balanceOf(alice.address)).to.equal(aliceSLFBefore);
    expect(await ethers.provider.getBalance(presaleAddress))
      .to.equal(presaleETHBefore);

    for (let phase = 1; phase <= 4; phase++) {
      expect(await presale.phaseSold(phase))
        .to.equal(phaseSoldBefore[phase - 1]);

      expect(await presale.walletPurchased(phase, alice.address))
        .to.equal(walletPurchasedBefore[phase - 1]);
    }
  });

  it("preserves all accounting and token balances after a wallet limit rejection", async function () {
    const fixture = await deployFixture();
    const { alice, presale, slf, proof, start } = fixture;

    await advanceTo(start + 24n * 60n * 60n, fixture.ethFeed, fixture.usdcFeed);

    const limit = await presale.getWalletLimit(2);
    const presaleAddress = await presale.getAddress();

    const quote = await presale.quoteETH(limit);

    await presale.connect(alice).buyWithETH(
      limit,
      quote,
      proof,
      { value: quote }
    );

    const totalBefore = await presale.totalSold();
    const phaseSoldBefore = await presale.phaseSold(2);
    const walletPurchasedBefore = await presale.walletPurchased(2, alice.address);
    const presaleSLFBefore = await slf.balanceOf(presaleAddress);
    const aliceSLFBefore = await slf.balanceOf(alice.address);
    const presaleETHBefore = await ethers.provider.getBalance(presaleAddress);

    const extraAmount = 250n * 10n ** 18n;
    const extraQuote = await presale.quoteETH(extraAmount);

    await expect(
      presale.connect(alice).buyWithETH(
        extraAmount,
        extraQuote,
        proof,
        { value: extraQuote }
      )
    ).to.be.revertedWithCustomError(presale, "WalletLimitExceeded");

    expect(await presale.totalSold()).to.equal(totalBefore);
    expect(await presale.phaseSold(2)).to.equal(phaseSoldBefore);
    expect(await presale.walletPurchased(2, alice.address))
      .to.equal(walletPurchasedBefore);
    expect(await slf.balanceOf(presaleAddress)).to.equal(presaleSLFBefore);
    expect(await slf.balanceOf(alice.address)).to.equal(aliceSLFBefore);
    expect(await ethers.provider.getBalance(presaleAddress))
      .to.equal(presaleETHBefore);
  });

  it("preserves all accounting and token balances after a rejected USDC payment", async function () {
    const { alice, presale, slf, usdc, proof } = await deployFixture();

    const presaleAddress = await presale.getAddress();
    const amount = AMOUNT;
    const quote = await presale.quoteUSDC(amount);

    const totalBefore = await presale.totalSold();
    const presaleSLFBefore = await slf.balanceOf(presaleAddress);
    const aliceSLFBefore = await slf.balanceOf(alice.address);
    const aliceUSDCBefore = await usdc.balanceOf(alice.address);

    const phaseSoldBefore = [];
    const walletPurchasedBefore = [];

    for (let phase = 1; phase <= 4; phase++) {
      phaseSoldBefore.push(await presale.phaseSold(phase));
      walletPurchasedBefore.push(
        await presale.walletPurchased(phase, alice.address)
      );
    }

    await expect(
      presale.connect(alice).buyWithUSDC(
        amount,
        quote - 1n,
        proof
      )
    ).to.be.revertedWithCustomError(presale, "PaymentExceedsMaximum");

    expect(await presale.totalSold()).to.equal(totalBefore);
    expect(await slf.balanceOf(presaleAddress)).to.equal(presaleSLFBefore);
    expect(await slf.balanceOf(alice.address)).to.equal(aliceSLFBefore);
    expect(await usdc.balanceOf(alice.address)).to.equal(aliceUSDCBefore);

    for (let phase = 1; phase <= 4; phase++) {
      expect(await presale.phaseSold(phase))
        .to.equal(phaseSoldBefore[phase - 1]);

      expect(await presale.walletPurchased(phase, alice.address))
        .to.equal(walletPurchasedBefore[phase - 1]);
    }
  });
});
