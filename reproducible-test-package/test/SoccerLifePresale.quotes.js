import { expect } from "chai";
import { network } from "hardhat";

const { ethers } = await network.create();

describe("SoccerLifePresale - ETH and USDC quotes", function () {
  async function deployFixture() {
    const [owner, presaleWallet, dex, cex, mm, future, staking,
      treasury, reserve] = await ethers.getSigners();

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

    return { presale, start, ethFeed, usdcFeed };
  }

  async function setTime(timestamp) {
    await ethers.provider.send("evm_setNextBlockTimestamp", [
      Number(timestamp)
    ]);
    await ethers.provider.send("evm_mine", []);
  }

  it("quotes 400 whitelist SLF at exactly 0.004 ETH", async function () {
    const { presale, start } = await deployFixture();
    await setTime(start);

    const quote = await presale.quoteETH(400n * 10n ** 18n);

    expect(quote).to.equal(4n * 10n ** 15n);
  });

  it("quotes 400 whitelist SLF at exactly 12 USDC", async function () {
    const { presale, start } = await deployFixture();
    await setTime(start);

    const quote = await presale.quoteUSDC(400n * 10n ** 18n);

    expect(quote).to.equal(12n * 10n ** 6n);
  });

  it("quotes 250 phase-1 SLF with upward ETH rounding", async function () {
    const { presale, start, ethFeed, usdcFeed } = await deployFixture();
    const whitelistEnd = await presale.whitelistEnd();

    await setTime(whitelistEnd);

    await ethFeed.setPrice(3000n * 10n ** 8n);
    await usdcFeed.setPrice(10n ** 8n);

    const quote = await presale.quoteETH(250n * 10n ** 18n);

    expect(quote).to.equal(3333333333333334n);
  });

  it("quotes 250 phase-1 SLF at exactly 10 USDC", async function () {
    const { presale, start } = await deployFixture();
    const whitelistEnd = await presale.whitelistEnd();

    await setTime(whitelistEnd);

    const quote = await presale.quoteUSDC(250n * 10n ** 18n);

    expect(quote).to.equal(10n * 10n ** 6n);
  });

  it("rejects quotes before the sale starts", async function () {
    const { presale } = await deployFixture();

    await expect(
      presale.quoteETH(400n * 10n ** 18n)
    ).to.be.revertedWithCustomError(presale, "SaleNotActive");

    await expect(
      presale.quoteUSDC(400n * 10n ** 18n)
    ).to.be.revertedWithCustomError(presale, "SaleNotActive");
  });
});
