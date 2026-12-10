import { expect } from "chai";
import { network } from "hardhat";

const { ethers } = await network.create();

describe("SoccerLifePresale - Oracle validation", function () {
  const UNIT = 10n ** 18n;
  const HOUR = 60n * 60n;

  async function deployFixture() {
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

    await ethers.provider.send("evm_setNextBlockTimestamp", [
      Number(start)
    ]);
    await ethers.provider.send("evm_mine", []);

    await ethFeed.setPrice(3000n * 10n ** 8n);
    await usdcFeed.setPrice(10n ** 8n);

    const now = BigInt(
      (await ethers.provider.getBlock("latest")).timestamp
    );

    return { presale, ethFeed, usdcFeed, now };
  }

  const scenarios = [
    {
      name: "rejects a zero answer",
      error: "InvalidOracleAnswer",
      answer: 0n,
      timestamp: now => now
    },
    {
      name: "rejects a negative answer",
      error: "InvalidOracleAnswer",
      answer: -1n,
      timestamp: now => now
    },
    {
      name: "rejects a zero timestamp",
      error: "InvalidOracleTimestamp",
      answer: 3000n * 10n ** 8n,
      timestamp: () => 0n
    },
    {
      name: "rejects a future timestamp",
      error: "InvalidOracleTimestamp",
      answer: 3000n * 10n ** 8n,
      timestamp: now => now + 60n
    },
    {
      name: "rejects an incomplete round",
      error: "InvalidOracleRound",
      answer: 3000n * 10n ** 8n,
      timestamp: now => now,
      roundId: 2n,
      answeredInRound: 1n
    },
    {
      name: "rejects a zero round id",
      error: "InvalidOracleRound",
      answer: 3000n * 10n ** 8n,
      timestamp: now => now,
      roundId: 0n,
      answeredInRound: 0n
    }
  ];

  for (const asset of [
    { name: "ETH/USD", feedKey: "ethFeed", quote: "quoteETH", maxAge: 2n * HOUR },
    { name: "USDC/USD", feedKey: "usdcFeed", quote: "quoteUSDC", maxAge: 25n * HOUR }
  ]) {
    for (const scenario of scenarios) {
      it(`${asset.name} ${scenario.name}`, async function () {
        const fixture = await deployFixture();
        const feed = fixture[asset.feedKey];
        const now = fixture.now;

        const roundId = scenario.roundId ?? 2n;
        const answeredInRound = scenario.answeredInRound ?? roundId;

        await feed.setRoundData(
          roundId,
          scenario.answer,
          scenario.timestamp(now),
          answeredInRound
        );

        await expect(
          fixture.presale[asset.quote](400n * UNIT)
        ).to.be.revertedWithCustomError(
          fixture.presale,
          scenario.error
        );
      });
    }

    for (const invalidStartedAt of [
      {
        name: "rejects a zero startedAt",
        value: () => 0n
      },
      {
        name: "rejects a startedAt later than updatedAt",
        value: updatedAt => updatedAt + 1n
      }
    ]) {
      it(`${asset.name} ${invalidStartedAt.name}`, async function () {
        const fixture = await deployFixture();
        const feed = fixture[asset.feedKey];
        const updatedAt = fixture.now;
        const answer = asset.name === "ETH/USD"
          ? 3000n * 10n ** 8n
          : 10n ** 8n;

        await feed.setRoundDataWithStartedAt(
          2n,
          answer,
          invalidStartedAt.value(updatedAt),
          updatedAt,
          2n
        );

        await expect(
          fixture.presale[asset.quote](400n * UNIT)
        ).to.be.revertedWithCustomError(
          fixture.presale,
          "InvalidOracleTimestamp"
        );
      });
    }

    it(`${asset.name} rejects a stale price`, async function () {
      const fixture = await deployFixture();
      const feed = fixture[asset.feedKey];

      await feed.setRoundData(
        2n,
        asset.name === "ETH/USD"
          ? 3000n * 10n ** 8n
          : 10n ** 8n,
        fixture.now - asset.maxAge - 1n,
        2n
      );

      await expect(
        fixture.presale[asset.quote](400n * UNIT)
      ).to.be.revertedWithCustomError(
        fixture.presale,
        "StaleOraclePrice"
      );
    });
  }

  it("rejects an ETH price that overflows during decimal normalization", async function () {
    const fixture = await deployFixture();

    await fixture.ethFeed.setRoundData(
      2n,
      (2n ** 255n) - 1n,
      fixture.now,
      2n
    );

    await expect(
      fixture.presale.quoteETH(400n * UNIT)
    ).to.be.revertedWithPanic(0x11);
  });

  it("keeps USDC quotes available when the ETH oracle is invalid", async function () {
    const fixture = await deployFixture();

    await fixture.ethFeed.setPrice(0n);

    expect(await fixture.presale.quoteUSDC(400n * UNIT))
      .to.equal(12n * 10n ** 6n);
  });

  it("keeps ETH quotes available when the USDC oracle is invalid", async function () {
    const fixture = await deployFixture();

    await fixture.usdcFeed.setPrice(0n);

    expect(await fixture.presale.quoteETH(400n * UNIT))
      .to.equal(4n * 10n ** 15n);
  });

  it("accepts ETH price at exact maximum age", async function () {
    const fixture = await deployFixture();
    const updatedAt = fixture.now;

    await fixture.ethFeed.setRoundData(
      2n,
      3000n * 10n ** 8n,
      updatedAt,
      2n
    );

    await ethers.provider.send("evm_setNextBlockTimestamp", [
      Number(updatedAt + 2n * HOUR)
    ]);
    await ethers.provider.send("evm_mine", []);

    expect(await fixture.presale.quoteETH(400n * UNIT))
      .to.equal(4n * 10n ** 15n);
  });

  it("accepts USDC price at exact maximum age", async function () {
    const fixture = await deployFixture();
    const updatedAt = fixture.now;

    await fixture.usdcFeed.setRoundData(
      2n,
      10n ** 8n,
      updatedAt,
      2n
    );

    await ethers.provider.send("evm_setNextBlockTimestamp", [
      Number(updatedAt + 25n * HOUR)
    ]);
    await ethers.provider.send("evm_mine", []);

    expect(await fixture.presale.quoteUSDC(400n * UNIT))
      .to.equal(16n * 10n ** 6n);
  });

});
