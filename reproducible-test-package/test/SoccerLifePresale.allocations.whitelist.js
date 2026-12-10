import { expect } from "chai";
import { network } from "hardhat";
import { StandardMerkleTree } from "@openzeppelin/merkle-tree";

const { ethers } = await network.create();

describe("SoccerLifePresale - Whitelist allocation exhaustion", function () {
  const UNIT = 10n ** 18n;
  const BUY_AMOUNT = 10_000_000n * UNIT;
  const PAYMENT = 100n * UNIT;
  const BUYERS = 11;

  it("sells exactly 100M SLF and rejects the next purchase atomically", async function () {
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

    const chainId = (await ethers.provider.getNetwork()).chainId.toString();

    const entries = buyers.map((buyer) => [
      chainId,
      presale.target,
      buyer.address
    ]);

    const tree = StandardMerkleTree.of(
      entries,
      ["uint256", "address", "address"]
    );

    await presale.connect(owner).setWhitelistRoot(tree.root);

    for (const buyer of buyers) {
      await ethers.provider.send("hardhat_setBalance", [
        buyer.address,
        "0x3635C9ADC5DEA00000"
      ]);
    }

    await ethers.provider.send("evm_setNextBlockTimestamp", [
      Number(start)
    ]);
    await ethers.provider.send("evm_mine", []);

    await ethFeed.setPrice(3000n * 10n ** 8n);

    for (let i = 0; i < 10; i++) {
      const proof = tree.getProof(i);

      await presale.connect(buyers[i]).buyWithETH(
        BUY_AMOUNT,
        PAYMENT,
        proof,
        { value: PAYMENT }
      );
    }

    expect(await presale.totalSold()).to.equal(100_000_000n * UNIT);
    expect(await presale.phaseSold(1)).to.equal(100_000_000n * UNIT);
    expect(await slf.balanceOf(await presale.getAddress()))
      .to.equal(400_000_000n * UNIT);

    const lastBuyer = buyers[10];
    const lastBuyerBalanceBefore = await slf.balanceOf(lastBuyer.address);
    const lastBuyerWalletPurchasedBefore = await presale.walletPurchased(
      1,
      lastBuyer.address
    );
    const treasuryBalanceBefore = await ethers.provider.getBalance(
      treasury.address
    );
    const proof = tree.getProof(10);

    await expect(
      presale.connect(lastBuyer).buyWithETH(
        400n * UNIT,
        ethers.MaxUint256,
        proof,
        { value: 4n * 10n ** 15n }
      )
    ).to.be.revertedWithCustomError(
      presale,
      "PhaseAllocationExceeded"
    );

    expect(await presale.totalSold()).to.equal(100_000_000n * UNIT);
    expect(await presale.phaseSold(1)).to.equal(100_000_000n * UNIT);
    expect(await presale.walletPurchased(1, lastBuyer.address))
      .to.equal(lastBuyerWalletPurchasedBefore);
    expect(await slf.balanceOf(lastBuyer.address))
      .to.equal(lastBuyerBalanceBefore);
    expect(await slf.balanceOf(await presale.getAddress()))
      .to.equal(400_000_000n * UNIT);
    expect(await ethers.provider.getBalance(treasury.address))
      .to.equal(treasuryBalanceBefore);
  });
});
