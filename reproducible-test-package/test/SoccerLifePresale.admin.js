import { expect } from "chai";
import { network } from "hardhat";
import { StandardMerkleTree } from "@openzeppelin/merkle-tree";

const { ethers } = await network.create();

describe("SoccerLifePresale - Administration and emergency controls", function () {
  async function deployFixture({ fundPresale = true } = {}) {
    const [
      owner, presaleWallet, dex, cex, mm, future, staking,
      treasury, reserve, alice, outsider
    ] = await ethers.getSigners();

    const unit = 10n ** 18n;
    const usdcUnit = 10n ** 6n;
    const amount = 400n * unit;
    const ethPayment = 4n * 10n ** 15n;
    const usdcPayment = 12n * usdcUnit;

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

    if (fundPresale) {
      await slf.connect(presaleWallet).transfer(
        await presale.getAddress(),
        500_000_000n * unit
      );
    }

    await usdc.mint(alice.address, 100n * usdcUnit);

    await usdc.connect(alice).approve(
      await presale.getAddress(),
      ethers.MaxUint256
    );

    await ethers.provider.send("evm_setNextBlockTimestamp", [
      Number(start)
    ]);
    await ethers.provider.send("evm_mine", []);

    return {
      owner,
      alice,
      outsider,
      treasury,
      reserve,
      presale,
      slf,
      usdc,
      amount,
      ethPayment,
      usdcPayment,
      proof: tree.getProof(0)
    };
  }

  describe("Ownership", function () {
    it("transfers ownership only after the pending owner accepts and revokes the previous owner's privileges", async function () {
      const { owner, alice, presale } = await deployFixture();

      await presale.connect(owner).transferOwnership(alice.address);

      expect(await presale.owner()).to.equal(owner.address);
      expect(await presale.pendingOwner()).to.equal(alice.address);

      await expect(
        presale.connect(owner).acceptOwnership()
      )
        .to.be.revertedWithCustomError(
          presale,
          "OwnableUnauthorizedAccount"
        )
        .withArgs(owner.address);

      await presale.connect(alice).acceptOwnership();

      expect(await presale.owner()).to.equal(alice.address);
      expect(await presale.pendingOwner()).to.equal(ethers.ZeroAddress);

      await expect(
        presale.connect(owner).pause()
      )
        .to.be.revertedWithCustomError(
          presale,
          "OwnableUnauthorizedAccount"
        )
        .withArgs(owner.address);
    });

    it("allows the current owner to cancel a pending ownership transfer", async function () {
      const { owner, alice, presale } = await deployFixture();

      await presale.connect(owner).transferOwnership(alice.address);

      expect(await presale.owner()).to.equal(owner.address);
      expect(await presale.pendingOwner()).to.equal(alice.address);

      await presale.connect(owner).transferOwnership(ethers.ZeroAddress);

      expect(await presale.owner()).to.equal(owner.address);
      expect(await presale.pendingOwner()).to.equal(ethers.ZeroAddress);

      await expect(
        presale.connect(alice).acceptOwnership()
      )
        .to.be.revertedWithCustomError(
          presale,
          "OwnableUnauthorizedAccount"
        )
        .withArgs(alice.address);

      expect(await presale.owner()).to.equal(owner.address);
    });

    it("rejects an ownership transfer initiated by an outsider", async function () {
      const { outsider, alice, owner, presale } = await deployFixture();

      await expect(
        presale.connect(outsider).transferOwnership(alice.address)
      )
        .to.be.revertedWithCustomError(
          presale,
          "OwnableUnauthorizedAccount"
        )
        .withArgs(outsider.address);

      expect(await presale.owner()).to.equal(owner.address);
      expect(await presale.pendingOwner()).to.equal(ethers.ZeroAddress);
    });
  });

  describe("Administrative authorization", function () {
    it("rejects pause, unpause and whitelist-root changes from an outsider", async function () {
      const { outsider, presale } = await deployFixture();

      await expect(
        presale.connect(outsider).pause()
      )
        .to.be.revertedWithCustomError(
          presale,
          "OwnableUnauthorizedAccount"
        )
        .withArgs(outsider.address);

      await expect(
        presale.connect(outsider).unpause()
      )
        .to.be.revertedWithCustomError(
          presale,
          "OwnableUnauthorizedAccount"
        )
        .withArgs(outsider.address);

      await expect(
        presale.connect(outsider).setWhitelistRoot(ethers.id("new-root"))
      )
        .to.be.revertedWithCustomError(
          presale,
          "OwnableUnauthorizedAccount"
        )
        .withArgs(outsider.address);
    });
  });

  describe("Emergency pause", function () {
    it("blocks ETH and USDC purchases while paused and allows purchases again after unpause", async function () {
      const {
        owner,
        alice,
        presale,
        amount,
        ethPayment,
        usdcPayment,
        proof
      } = await deployFixture();

      await presale.connect(owner).pause();

      expect(await presale.paused()).to.equal(true);

      await expect(
        presale.connect(alice).buyWithUSDC(
          amount,
          usdcPayment,
          proof
        )
      ).to.be.revertedWithCustomError(presale, "EnforcedPause");

      await expect(
        presale.connect(alice).buyWithETH(
          amount,
          ethPayment,
          proof,
          { value: ethPayment }
        )
      ).to.be.revertedWithCustomError(presale, "EnforcedPause");

      await presale.connect(owner).unpause();

      expect(await presale.paused()).to.equal(false);

      await expect(
        presale.connect(alice).buyWithUSDC(
          amount,
          usdcPayment,
          proof
        )
      ).to.emit(presale, "Purchase");
    });
  });

  describe("Presale funding", function () {
    it("rejects a USDC purchase when the presale does not hold the required SLF allocation", async function () {
      const {
        alice,
        presale,
        slf,
        amount,
        usdcPayment,
        proof
      } = await deployFixture({ fundPresale: false });

      expect(
        await slf.balanceOf(await presale.getAddress())
      ).to.equal(0n);

      await expect(
        presale.connect(alice).buyWithUSDC(
          amount,
          usdcPayment,
          proof
        )
      ).to.be.revertedWithCustomError(
        presale,
        "InsufficientPresaleFunding"
      );

      expect(await presale.totalSold()).to.equal(0n);
    });
  });
});
