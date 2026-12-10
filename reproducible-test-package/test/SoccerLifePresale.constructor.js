import { expect } from "chai";
import { network } from "hardhat";

const { ethers } = await network.create();

describe("SoccerLifePresale - Constructor address separation", function () {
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

    const args = [
      owner.address,
      await slf.getAddress(),
      await usdc.getAddress(),
      await ethFeed.getAddress(),
      await usdcFeed.getAddress(),
      treasury.address,
      reserve.address,
      start
    ];

    return { args, slf, usdc, ethFeed, usdcFeed };
  }

  it("rejects treasury equal to the SLF token", async function () {
    const { args, slf } = await deployFixture();
    args[5] = await slf.getAddress();

    await expect(
      ethers.deployContract("SoccerLifePresale", args)
    ).to.be.revertedWithCustomError(
      await ethers.getContractFactory("SoccerLifePresale"),
      "InvalidAddress"
    );
  });

  it("rejects treasury equal to the USDC token", async function () {
    const { args, usdc } = await deployFixture();
    args[5] = await usdc.getAddress();

    await expect(
      ethers.deployContract("SoccerLifePresale", args)
    ).to.be.revertedWithCustomError(
      await ethers.getContractFactory("SoccerLifePresale"),
      "InvalidAddress"
    );
  });

  it("rejects treasury equal to the ETH/USD feed", async function () {
    const { args, ethFeed } = await deployFixture();
    args[5] = await ethFeed.getAddress();

    await expect(
      ethers.deployContract("SoccerLifePresale", args)
    ).to.be.revertedWithCustomError(
      await ethers.getContractFactory("SoccerLifePresale"),
      "InvalidAddress"
    );
  });

  it("rejects treasury equal to the USDC/USD feed", async function () {
    const { args, usdcFeed } = await deployFixture();
    args[5] = await usdcFeed.getAddress();

    await expect(
      ethers.deployContract("SoccerLifePresale", args)
    ).to.be.revertedWithCustomError(
      await ethers.getContractFactory("SoccerLifePresale"),
      "InvalidAddress"
    );
  });

  it("rejects future reserve equal to the SLF token", async function () {
    const { args, slf } = await deployFixture();
    args[6] = await slf.getAddress();

    await expect(
      ethers.deployContract("SoccerLifePresale", args)
    ).to.be.revertedWithCustomError(
      await ethers.getContractFactory("SoccerLifePresale"),
      "InvalidAddress"
    );
  });

  it("rejects future reserve equal to the USDC token", async function () {
    const { args, usdc } = await deployFixture();
    args[6] = await usdc.getAddress();

    await expect(
      ethers.deployContract("SoccerLifePresale", args)
    ).to.be.revertedWithCustomError(
      await ethers.getContractFactory("SoccerLifePresale"),
      "InvalidAddress"
    );
  });

  it("rejects future reserve equal to the ETH/USD feed", async function () {
    const { args, ethFeed } = await deployFixture();
    args[6] = await ethFeed.getAddress();

    await expect(
      ethers.deployContract("SoccerLifePresale", args)
    ).to.be.revertedWithCustomError(
      await ethers.getContractFactory("SoccerLifePresale"),
      "InvalidAddress"
    );
  });

  it("rejects future reserve equal to the USDC/USD feed", async function () {
    const { args, usdcFeed } = await deployFixture();
    args[6] = await usdcFeed.getAddress();

    await expect(
      ethers.deployContract("SoccerLifePresale", args)
    ).to.be.revertedWithCustomError(
      await ethers.getContractFactory("SoccerLifePresale"),
      "InvalidAddress"
    );
  });

  it("rejects treasury and reserve set to the same address", async function () {
    const { args } = await deployFixture();
    args[6] = args[5];

    await expect(
      ethers.deployContract("SoccerLifePresale", args)
    ).to.be.revertedWithCustomError(
      await ethers.getContractFactory("SoccerLifePresale"),
      "InvalidAddress"
    );
  });
  it("rejects deployment when whitelistStart equals the deployment block timestamp", async function () {
    const { args } = await deployFixture();
    const block = await ethers.provider.getBlock("latest");
    const targetTimestamp = BigInt(block.timestamp) + 1n;

    args[7] = targetTimestamp;

    await ethers.provider.send("evm_setNextBlockTimestamp", [
      Number(targetTimestamp)
    ]);

    const factory = await ethers.getContractFactory("SoccerLifePresale");

    await expect(
      factory.deploy(...args)
    ).to.be.revertedWithCustomError(factory, "InvalidSchedule");
  });

  for (const feedCase of [
    { name: "ETH/USD", argIndex: 3 },
    { name: "USDC/USD", argIndex: 4 }
  ]) {
    for (const decimals of [0, 19]) {
      it(`rejects ${feedCase.name} feed with ${decimals} decimals`, async function () {
        const { args } = await deployFixture();

        const invalidFeed = await ethers.deployContract(
          "MockSLFInvalidDecimalsFeed",
          [decimals]
        );

        args[feedCase.argIndex] = await invalidFeed.getAddress();

        const factory = await ethers.getContractFactory("SoccerLifePresale");

        await expect(
          factory.deploy(...args)
        ).to.be.revertedWithCustomError(
          factory,
          "InvalidFeedConfiguration"
        );
      });
    }
  }

});
