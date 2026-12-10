import { expect } from "chai";
import { network } from "hardhat";

const { ethers } = await network.create();

describe("SoccerLife - Additional Security Tests", function () {
  async function getWallets() {
    return await ethers.getSigners();
  }

  async function deployToken(wallets) {
    return await ethers.deployContract("SoccerLife", [
      wallets[1].address,
      wallets[2].address,
      wallets[3].address,
      wallets[4].address,
      wallets[5].address,
      wallets[6].address,
    ]);
  }

  it("should reject the zero address in every allocation position", async function () {
    const wallets = await getWallets();

    const args = wallets.slice(1, 7).map((wallet) => wallet.address);

    for (let i = 0; i < args.length; i++) {
      const invalidArgs = [...args];
      invalidArgs[i] = ethers.ZeroAddress;

      await expect(
        ethers.deployContract("SoccerLife", invalidArgs)
      ).to.be.revertedWith("Zero wallet");
    }
  });

  it("should reject all 15 possible pairs of duplicate wallets", async function () {
    const wallets = await getWallets();
    const originalArgs = wallets.slice(1, 7).map((wallet) => wallet.address);

    for (let i = 0; i < originalArgs.length; i++) {
      for (let j = i + 1; j < originalArgs.length; j++) {
        const invalidArgs = [...originalArgs];
        invalidArgs[j] = invalidArgs[i];

        await expect(
          ethers.deployContract("SoccerLife", invalidArgs)
        ).to.be.revertedWith("Duplicate wallet");
      }
    }
  });

  it("should preserve total supply after multiple transfers", async function () {
    const wallets = await getWallets();
    const token = await deployToken(wallets);
    const initialSupply = await token.totalSupply();

    await token.connect(wallets[1]).transfer(
      wallets[7].address,
      ethers.parseUnits("1000", 18)
    );

    await token.connect(wallets[7]).transfer(
      wallets[8].address,
      ethers.parseUnits("400", 18)
    );

    await token.connect(wallets[2]).transfer(
      wallets[9].address,
      ethers.parseUnits("200", 18)
    );

    expect(await token.totalSupply()).to.equal(initialSupply);
    expect(await token.totalSupply()).to.equal(await token.MAX_SUPPLY());
  });

  it("should not allocate any tokens to the deployer", async function () {
    const wallets = await getWallets();
    const token = await deployToken(wallets);

    expect(await token.balanceOf(wallets[0].address)).to.equal(0n);
  });
});
