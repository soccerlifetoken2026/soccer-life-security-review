import { expect } from "chai";
import { network } from "hardhat";

const { ethers } = await network.create();

describe("SoccerLifePresale - Closing and unsold transfer", function () {
  const UNIT = 10n ** 18n;
  const UNSOLD = 500_000_000n * UNIT;

  it("closes only after phase 3 and transfers unsold SLF exactly once to the future reserve", async function () {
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

    await slf.connect(presaleWallet).transfer(
      presaleAddress,
      UNSOLD
    );

    expect(await slf.balanceOf(presaleAddress)).to.equal(UNSOLD);
    expect(await slf.balanceOf(reserve.address)).to.equal(0n);
    expect(await presale.saleClosed()).to.equal(false);
    expect(await presale.unsoldTransferred()).to.equal(false);

    await expect(
      presale.connect(outsider).closeSale()
    ).to.be.revertedWithCustomError(presale, "SaleNotEnded");

    await expect(
      presale.connect(outsider).transferUnsold()
    ).to.be.revertedWithCustomError(presale, "SaleNotEnded");

    const phase3End = await presale.phase3End();

    await ethers.provider.send("evm_setNextBlockTimestamp", [
      Number(phase3End - 1n)
    ]);

    await expect(presale.connect(outsider).closeSale())
      .to.be.revertedWithCustomError(presale, "SaleNotEnded");



    await ethers.provider.send("evm_setNextBlockTimestamp", [
      Number(phase3End)
    ]);

    await expect(presale.connect(outsider).closeSale())
      .to.emit(presale, "SaleClosed")
      .withArgs(0n, UNSOLD);

    expect(await presale.saleClosed()).to.equal(true);

    await expect(presale.connect(outsider).closeSale())
      .to.be.revertedWithCustomError(presale, "SaleAlreadyClosed");

    await expect(presale.connect(outsider).transferUnsold())
      .to.emit(presale, "UnsoldTransferred")
      .withArgs(reserve.address, UNSOLD);

    expect(await slf.balanceOf(presaleAddress)).to.equal(0n);
    expect(await slf.balanceOf(reserve.address)).to.equal(UNSOLD);
    expect(await presale.unsoldTransferred()).to.equal(true);

    await expect(presale.connect(outsider).transferUnsold())
      .to.be.revertedWithCustomError(
        presale,
        "UnsoldAlreadyTransferred"
      );
  });
});
