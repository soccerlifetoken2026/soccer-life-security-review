import { expect } from "chai";
import { network } from "hardhat";
import { StandardMerkleTree } from "@openzeppelin/merkle-tree";

const { ethers } = await network.create();

describe("SoccerLifePresale - Schedule and whitelist", function () {
  async function deployFixture() {
    const [owner, presaleWallet, dex, cex, mm, future, staking,
      treasury, reserve, alice, bob] = await ethers.getSigners();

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

    const chainId = (await ethers.provider.getNetwork()).chainId.toString();
    const values = [[chainId, await presale.getAddress(), alice.address]];
    const tree = StandardMerkleTree.of(values, [
      "uint256", "address", "address"
    ]);

    return { owner, alice, bob, presale, start, tree, slf, presaleWallet };
  }

  async function setTime(timestamp) {
    await ethers.provider.send("evm_setNextBlockTimestamp", [
      Number(timestamp)
    ]);
    await ethers.provider.send("evm_mine", []);
  }

  it("has no active phase before the whitelist starts", async function () {
    const { presale } = await deployFixture();
    expect(await presale.currentPhase()).to.equal(0n);
  });

  it("allows the Merkle root to be set once before opening", async function () {
    const { owner, presale, tree } = await deployFixture();

    await expect(presale.connect(owner).setWhitelistRoot(tree.root))
      .to.emit(presale, "WhitelistRootSet")
      .withArgs(tree.root);

    expect(await presale.whitelistMerkleRoot()).to.equal(tree.root);
    expect(await presale.whitelistRootSet()).to.equal(true);

    await expect(
      presale.connect(owner).setWhitelistRoot(tree.root)
    ).to.be.revertedWithCustomError(presale, "MerkleRootAlreadySet");
  });

  it("rejects a zero Merkle root", async function () {
    const { owner, presale } = await deployFixture();

    await expect(
      presale.connect(owner).setWhitelistRoot(ethers.ZeroHash)
    ).to.be.revertedWithCustomError(presale, "InvalidMerkleRoot");
  });

  it("rejects setting the Merkle root exactly at the whitelist start timestamp", async function () {
    const { owner, presale, tree, start } = await deployFixture();

    await ethers.provider.send("evm_setNextBlockTimestamp", [
      Number(start)
    ]);

    await expect(
      presale.connect(owner).setWhitelistRoot(tree.root)
    ).to.be.revertedWithCustomError(presale, "InvalidSchedule");
  });

  it("activates all four phases at their exact scheduled boundaries", async function () {
    const { presale, start } = await deployFixture();

    const whitelistEnd = await presale.whitelistEnd();
    const phase1End = await presale.phase1End();
    const phase2End = await presale.phase2End();
    const phase3End = await presale.phase3End();

    await setTime(start);
    expect(await presale.currentPhase()).to.equal(1n);

    await setTime(whitelistEnd);
    expect(await presale.currentPhase()).to.equal(2n);

    await setTime(phase1End);
    expect(await presale.currentPhase()).to.equal(3n);

    await setTime(phase2End);
    expect(await presale.currentPhase()).to.equal(4n);

    await setTime(phase3End);
    expect(await presale.currentPhase()).to.equal(0n);
  });

  it("rejects a whitelist purchase proof for an outsider", async function () {
    const { owner, alice, bob, presale, tree, start } =
      await deployFixture();

    await presale.connect(owner).setWhitelistRoot(tree.root);
    await setTime(start);

    await expect(
      presale.connect(bob).buyWithETH(
        400n * 10n ** 18n,
        ethers.MaxUint256,
        []
      )
    ).to.be.revertedWithCustomError(presale, "InvalidProof");
  });

  it("accepts the correct Merkle proof and then checks presale funding", async function () {
    const { owner, alice, presale, tree, start } =
      await deployFixture();

    await presale.connect(owner).setWhitelistRoot(tree.root);
    await setTime(start);

    const proof = tree.getProof(0);

    await expect(
      presale.connect(alice).buyWithETH(
        400n * 10n ** 18n,
        ethers.MaxUint256,
        proof,
        { value: 4n * 10n ** 15n }
      )
    ).to.be.revertedWithCustomError(presale, "InsufficientPresaleFunding");
  });
  it("keeps each phase active until the second before its ending boundary", async function () {
    const { presale, start } = await deployFixture();

    const whitelistEnd = await presale.whitelistEnd();
    const phase1End = await presale.phase1End();
    const phase2End = await presale.phase2End();
    const phase3End = await presale.phase3End();

    await setTime(start - 1n);
    expect(await presale.currentPhase()).to.equal(0n);

    await setTime(whitelistEnd - 1n);
    expect(await presale.currentPhase()).to.equal(1n);

    await setTime(phase1End - 1n);
    expect(await presale.currentPhase()).to.equal(2n);

    await setTime(phase2End - 1n);
    expect(await presale.currentPhase()).to.equal(3n);

    await setTime(phase3End - 1n);
    expect(await presale.currentPhase()).to.equal(4n);
  });

});
