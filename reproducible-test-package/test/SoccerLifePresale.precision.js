import { expect } from "chai";
import { network } from "hardhat";

const { ethers } = await network.create();

describe("SoccerLifePresale - Precision boundaries", function () {
  const UNIT = 10n ** 18n;
  const USDC_UNIT = 10n ** 6n;
  const DAY = 24n * 60n * 60n;

  async function deployFixture() {
    const [
      owner, presaleWallet, dex, cex, mm, future, staking,
      treasury, reserve, buyer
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

    await usdc.mint(buyer.address, 100n * USDC_UNIT);

    await usdc.connect(buyer).approve(
      await presale.getAddress(),
      ethers.MaxUint256
    );

    const phase4Start = start + 61n * DAY;

    await ethers.provider.send("evm_setNextBlockTimestamp", [
      Number(phase4Start)
    ]);
    await ethers.provider.send("evm_mine", []);

    await ethFeed.setPrice(3000n * 10n ** 8n);
    await usdcFeed.setPrice(10n ** 8n);

    expect(await presale.currentPhase()).to.equal(4);

    return { presale, buyer, slf, usdc };
  }

  it("rejects 125 SLF minus 1 wei paid with ETH", async function () {
    const { presale, buyer } = await deployFixture();
    const amount = 125n * UNIT - 1n;
    const payment = await presale.quoteETH(amount);

    await expect(
      presale.connect(buyer).buyWithETH(
        amount,
        payment,
        [],
        { value: payment }
      )
    ).to.be.revertedWithCustomError(presale, "PurchaseBelowMinimum");

    expect(await presale.totalSold()).to.equal(0n);
  });

  it("rejects 125 SLF minus 1 wei paid with USDC", async function () {
    const { presale, buyer } = await deployFixture();
    const amount = 125n * UNIT - 1n;
    const payment = await presale.quoteUSDC(amount);

    await expect(
      presale.connect(buyer).buyWithUSDC(
        amount,
        payment,
        []
      )
    ).to.be.revertedWithCustomError(presale, "PurchaseBelowMinimum");

    expect(await presale.totalSold()).to.equal(0n);
  });

  it("accepts 125 SLF plus 1 wei paid with ETH", async function () {
    const { presale, buyer, slf } = await deployFixture();
    const amount = 125n * UNIT + 1n;
    const payment = await presale.quoteETH(amount);

    await expect(
      presale.connect(buyer).buyWithETH(
        amount,
        payment,
        [],
        { value: payment }
      )
    ).to.emit(presale, "Purchase");

    expect(await slf.balanceOf(buyer.address)).to.equal(amount);
    expect(await presale.totalSold()).to.equal(amount);
  });

  it("rounds 125 SLF plus 1 wei up to 10.000001 USDC", async function () {
    const { presale, buyer, slf, usdc } = await deployFixture();
    const amount = 125n * UNIT + 1n;
    const payment = await presale.quoteUSDC(amount);

    expect(payment).to.equal(10n * USDC_UNIT + 1n);

    await expect(
      presale.connect(buyer).buyWithUSDC(
        amount,
        payment,
        []
      )
    ).to.emit(presale, "Purchase");

    expect(await slf.balanceOf(buyer.address)).to.equal(amount);
    expect(await usdc.balanceOf(buyer.address)).to.equal(
      90n * USDC_UNIT - 1n
    );
    expect(await presale.totalSold()).to.equal(amount);
  });
});
