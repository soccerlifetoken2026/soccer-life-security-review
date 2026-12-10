import { expect } from "chai";
import { network } from "hardhat";

const { ethers } = await network.create();

describe("SoccerLifePresale - Insufficient unsold balance", function () {
  const UNIT = 10n ** 18n;
  const REQUIRED = 500_000_000n * UNIT;
  const FUNDED = 499_999_999n * UNIT;

  it("rejects the unsold transfer when the presale balance is insufficient", async function () {
    const [
      owner, presaleWallet, dex, cex, mm, future, staking,
      treasury, reserve, outsider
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

    const presaleAddress = await presale.getAddress();

    // Deliberately fund one SLF less than the full allocation.
    await slf.connect(presaleWallet).transfer(
      presaleAddress,
      FUNDED
    );

    expect(await slf.balanceOf(presaleAddress)).to.equal(FUNDED);
    expect(await slf.balanceOf(reserve.address)).to.equal(0n);

    const phase3End = await presale.phase3End();

    await ethers.provider.send("evm_setNextBlockTimestamp", [
      Number(phase3End)
    ]);
    await ethers.provider.send("evm_mine", []);

    await presale.connect(outsider).closeSale();

    expect(await presale.saleClosed()).to.equal(true);
    expect(await presale.totalSold()).to.equal(0n);

    await expect(
      presale.connect(outsider).transferUnsold()
    ).to.be.revertedWithCustomError(
      presale,
      "InsufficientUnsoldBalance"
    );

    expect(await slf.balanceOf(presaleAddress)).to.equal(FUNDED);
    expect(await slf.balanceOf(reserve.address)).to.equal(0n);
    expect(await presale.unsoldTransferred()).to.equal(false);
  });
});
