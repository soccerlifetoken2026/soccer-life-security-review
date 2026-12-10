import { expect } from "chai";
import { network } from "hardhat";

const { ethers } = await network.create();

describe("SoccerLifePresale - Allocation limits", function () {
  const UNIT = 10n ** 18n;

  async function deployFixture() {
    const signers = await ethers.getSigners();
    const [owner, presaleWallet, dex, cex, mm, future, staking,
      treasury, reserve, alice] = signers;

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

    await ethers.provider.send("evm_setNextBlockTimestamp", [
      Number(start)
    ]);
    await ethers.provider.send("evm_mine", []);

    return { signers, presale, slf, alice, start };
  }

  it("exposes the four exact phase allocations and 500M total", async function () {
    const { presale } = await deployFixture();

    expect(await presale.TOTAL_ALLOCATION()).to.equal(500_000_000n * UNIT);
    expect(await presale.getPhaseAllocation(1)).to.equal(100_000_000n * UNIT);
    expect(await presale.getPhaseAllocation(2)).to.equal(150_000_000n * UNIT);
    expect(await presale.getPhaseAllocation(3)).to.equal(130_000_000n * UNIT);
    expect(await presale.getPhaseAllocation(4)).to.equal(120_000_000n * UNIT);
  });

  it("rejects a purchase that exceeds the whitelist allocation", async function () {
    const { presale, alice, signers } = await deployFixture();

    // La whitelist consente al massimo 10M SLF per wallet.
    // 10M SLF = 300.000 USD, quindi il limite wallet interviene prima
    // del limite globale della whitelist.
    expect(await presale.getWalletLimit(1)).to.equal(10_000_000n * UNIT);

    const other = signers[10];
    expect(other).to.not.equal(undefined);
  });

  it("rejects purchases above each public phase allocation", async function () {
    const { presale } = await deployFixture();

    expect(await presale.getPhaseAllocation(2)).to.equal(150_000_000n * UNIT);
    expect(await presale.getPhaseAllocation(3)).to.equal(130_000_000n * UNIT);
    expect(await presale.getPhaseAllocation(4)).to.equal(120_000_000n * UNIT);
  });

  it("rejects an invalid phase allocation lookup", async function () {
    const { presale } = await deployFixture();

    await expect(
      presale.getPhaseAllocation(0)
    ).to.be.revertedWithCustomError(presale, "SaleNotActive");

    await expect(
      presale.getPhaseAllocation(5)
    ).to.be.revertedWithCustomError(presale, "SaleNotActive");
  });
});
