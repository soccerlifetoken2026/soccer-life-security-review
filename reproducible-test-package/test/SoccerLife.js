import { expect } from "chai";
import { network } from "hardhat";

const { ethers } = await network.create();

describe("SoccerLife", function () {
  async function deployToken() {
    const wallets = await ethers.getSigners();

    const token = await ethers.deployContract("SoccerLife", [
      wallets[1].address,
      wallets[2].address,
      wallets[3].address,
      wallets[4].address,
      wallets[5].address,
      wallets[6].address,
    ]);

    return { token, wallets };
  }

  it("should have the correct name, symbol and decimals", async function () {
    const { token } = await deployToken();

    expect(await token.name()).to.equal("Soccer Life");
    expect(await token.symbol()).to.equal("SLF");
    expect(await token.decimals()).to.equal(18n);
  });

  it("should mint exactly 1.5 billion SLF", async function () {
    const { token } = await deployToken();

    expect(await token.totalSupply()).to.equal(
      ethers.parseUnits("1500000000", 18)
    );

    expect(await token.totalSupply()).to.equal(await token.MAX_SUPPLY());
  });

  it("should enforce the approved 500M / 500M / 500M tokenomics", async function () {
    const { token } = await deployToken();

    expect(await token.PRESALE_ALLOCATION()).to.equal(
      ethers.parseUnits("500000000", 18)
    );

    expect(await token.EXCHANGE_ALLOCATION()).to.equal(
      ethers.parseUnits("500000000", 18)
    );

    expect(await token.STAKING_ALLOCATION()).to.equal(
      ethers.parseUnits("500000000", 18)
    );

    expect(
      (await token.PRESALE_ALLOCATION()) +
      (await token.EXCHANGE_ALLOCATION()) +
      (await token.STAKING_ALLOCATION())
    ).to.equal(await token.MAX_SUPPLY());
  });

  it("should distribute all six allocations correctly", async function () {
    const { token, wallets } = await deployToken();

    const allocations = [
      ["PRESALE_ALLOCATION", 1],
      ["DEX_ALLOCATION", 2],
      ["CEX_ALLOCATION", 3],
      ["MARKET_MAKING_ALLOCATION", 4],
      ["FUTURE_EXCHANGE_ALLOCATION", 5],
      ["STAKING_ALLOCATION", 6],
    ];

    for (const [constant, walletIndex] of allocations) {
      expect(await token.balanceOf(wallets[walletIndex].address)).to.equal(
        await token[constant]()
      );
    }
  });

  it("should allocate exactly 500 million SLF to exchange destinations", async function () {
    const { token } = await deployToken();

    const exchangeTotal =
      (await token.DEX_ALLOCATION()) +
      (await token.CEX_ALLOCATION()) +
      (await token.MARKET_MAKING_ALLOCATION()) +
      (await token.FUTURE_EXCHANGE_ALLOCATION());

    expect(exchangeTotal).to.equal(
      ethers.parseUnits("500000000", 18)
    );

    expect(exchangeTotal).to.equal(await token.EXCHANGE_ALLOCATION());
  });

  it("should reject a zero address", async function () {
    const wallets = await ethers.getSigners();

    await expect(
      ethers.deployContract("SoccerLife", [
        ethers.ZeroAddress,
        wallets[2].address,
        wallets[3].address,
        wallets[4].address,
        wallets[5].address,
        wallets[6].address,
      ])
    ).to.be.revertedWith("Zero wallet");
  });

  it("should reject duplicate wallet addresses", async function () {
    const wallets = await ethers.getSigners();

    await expect(
      ethers.deployContract("SoccerLife", [
        wallets[1].address,
        wallets[1].address,
        wallets[3].address,
        wallets[4].address,
        wallets[5].address,
        wallets[6].address,
      ])
    ).to.be.revertedWith("Duplicate wallet");
  });

  it("should allow token transfers", async function () {
    const { token, wallets } = await deployToken();

    const sender = wallets[1];
    const recipient = wallets[7].address;
    const amount = ethers.parseUnits("1000", 18);

    await token.connect(sender).transfer(recipient, amount);

    expect(await token.balanceOf(recipient)).to.equal(amount);
  });

  it("should not expose a public mint function", async function () {
    const { token } = await deployToken();

    const mintFunction = token.interface.fragments.find(
      (fragment) => fragment.type === "function" && fragment.name === "mint"
    );

    expect(mintFunction).to.equal(undefined);
  });

  it("should reject transfers exceeding the balance", async function () {
    const { token, wallets } = await deployToken();

    const sender = wallets[7];
    const recipient = wallets[8].address;
    const amount = ethers.parseUnits("1", 18);

    await expect(
      token.connect(sender).transfer(recipient, amount)
    ).to.be.revertedWithCustomError(token, "ERC20InsufficientBalance");
  });

  it("should reject attempts to call mint", async function () {
    const { token } = await deployToken();

    expect(token.mint).to.equal(undefined);
  });
});
