import { expect } from "chai";
import { network } from "hardhat";

const { ethers } = await network.create();

describe("SoccerLifePresale - Initial deployment and funding", function () {
  async function deployFixture() {
    const [
      owner,
      presaleWallet,
      dexWallet,
      cexWallet,
      marketMakingWallet,
      futureWallet,
      stakingWallet,
      treasury,
      reserve,
      alice
    ] = await ethers.getSigners();

    const unit = 10n ** 18n;
    const usdcUnit = 10n ** 6n;

    const slf = await ethers.deployContract("SoccerLife", [
      presaleWallet.address,
      dexWallet.address,
      cexWallet.address,
      marketMakingWallet.address,
      futureWallet.address,
      stakingWallet.address
    ]);
    await slf.waitForDeployment();

    const usdc = await ethers.deployContract("MockUSDC");
    await usdc.waitForDeployment();

    const ethFeed = await ethers.deployContract("MockSLFPriceFeed", [
      8,
      3000n * 10n ** 8n
    ]);
    await ethFeed.waitForDeployment();

    const usdcFeed = await ethers.deployContract("MockSLFPriceFeed", [
      8,
      1n * 10n ** 8n
    ]);
    await usdcFeed.waitForDeployment();

    const latestBlock = await ethers.provider.getBlock("latest");
    const whitelistStart = BigInt(latestBlock.timestamp) + 3600n;

    const presale = await ethers.deployContract("SoccerLifePresale", [
      owner.address,
      await slf.getAddress(),
      await usdc.getAddress(),
      await ethFeed.getAddress(),
      await usdcFeed.getAddress(),
      treasury.address,
      reserve.address,
      whitelistStart
    ]);
    await presale.waitForDeployment();

    const allocation = 500_000_000n * unit;

    return {
      owner,
      presaleWallet,
      treasury,
      reserve,
      alice,
      slf,
      usdc,
      ethFeed,
      usdcFeed,
      presale,
      unit,
      usdcUnit,
      allocation,
      whitelistStart
    };
  }

  it("deploys the original SLF token with fixed supply and allocation", async function () {
    const { slf, presaleWallet, allocation, unit } = await deployFixture();

    expect(await slf.totalSupply()).to.equal(1_500_000_000n * unit);
    expect(await slf.balanceOf(presaleWallet.address)).to.equal(allocation);
    expect(await slf.PRESALE_ALLOCATION()).to.equal(allocation);
  });

  it("deploys the Presale with the expected immutable allocation", async function () {
    const { presale, allocation, slf } = await deployFixture();

    expect(await presale.TOTAL_ALLOCATION()).to.equal(allocation);
    expect(await presale.slfToken()).to.equal(await slf.getAddress());
    expect(await presale.totalSold()).to.equal(0n);
    expect(await presale.saleClosed()).to.equal(false);
  });

  it("starts with no SLF funded in the Presale contract", async function () {
    const { presale, slf } = await deployFixture();

    expect(
      await slf.balanceOf(await presale.getAddress())
    ).to.equal(0n);
  });

  it("accepts the exact 500 million SLF allocation by normal ERC20 transfer", async function () {
    const { presaleWallet, presale, slf, allocation } =
      await deployFixture();

    await slf.connect(presaleWallet).transfer(
      await presale.getAddress(),
      allocation
    );

    expect(
      await slf.balanceOf(await presale.getAddress())
    ).to.equal(allocation);
  });

  it("does not allow ownership renunciation", async function () {
    const { owner, presale } = await deployFixture();

    await expect(
      presale.connect(owner).renounceOwnership()
    ).to.be.revertedWithCustomError(
      presale,
      "OwnershipRenunciationDisabled"
    );

    expect(await presale.owner()).to.equal(owner.address);
  });

  it("keeps treasury and future reserve as distinct immutable addresses", async function () {
    const { presale, treasury, reserve } = await deployFixture();

    expect(await presale.treasury()).to.equal(treasury.address);
    expect(await presale.futureExchangeReserve()).to.equal(reserve.address);
  });
});
