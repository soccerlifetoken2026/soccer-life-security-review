import { expect } from "chai";
import { network } from "hardhat";

const { ethers } = await network.create();

describe("SoccerLife - ERC20 additional tests", function () {
  async function deployToken() {
    const wallets = await ethers.getSigners();

    const token = await ethers.deployContract("SoccerLife", [
      wallets[1].address,
      wallets[2].address,
      wallets[3].address,
      wallets[4].address,
      wallets[5].address,
      wallets[6].address
    ]);

    return { token, wallets };
  }

  it("should approve a spender and emit Approval", async function () {
    const { token, wallets } = await deployToken();
    const amount = ethers.parseUnits("1000", 18);

    await expect(
      token.connect(wallets[1]).approve(wallets[7].address, amount)
    )
      .to.emit(token, "Approval")
      .withArgs(wallets[1].address, wallets[7].address, amount);

    expect(
      await token.allowance(wallets[1].address, wallets[7].address)
    ).to.equal(amount);
  });

  it("should allow an approved spender to transfer tokens", async function () {
    const { token, wallets } = await deployToken();
    const amount = ethers.parseUnits("1000", 18);
    const transferAmount = ethers.parseUnits("400", 18);

    await token.connect(wallets[1]).approve(wallets[7].address, amount);

    await expect(
      token.connect(wallets[7]).transferFrom(
        wallets[1].address,
        wallets[8].address,
        transferAmount
      )
    )
      .to.emit(token, "Transfer")
      .withArgs(wallets[1].address, wallets[8].address, transferAmount);

    expect(await token.balanceOf(wallets[8].address))
      .to.equal(transferAmount);

    expect(
      await token.allowance(wallets[1].address, wallets[7].address)
    ).to.equal(amount - transferAmount);
  });

  it("should reject transferFrom with insufficient allowance", async function () {
    const { token, wallets } = await deployToken();
    const amount = ethers.parseUnits("100", 18);

    await token.connect(wallets[1]).approve(wallets[7].address, amount);

    await expect(
      token.connect(wallets[7]).transferFrom(
        wallets[1].address,
        wallets[8].address,
        amount + 1n
      )
    ).to.be.revertedWithCustomError(
      token,
      "ERC20InsufficientAllowance"
    );
  });

  it("should reject transfers to the zero address", async function () {
    const { token, wallets } = await deployToken();

    await expect(
      token.connect(wallets[1]).transfer(
        ethers.ZeroAddress,
        ethers.parseUnits("1", 18)
      )
    ).to.be.revertedWithCustomError(token, "ERC20InvalidReceiver");
  });

  it("should reject approvals to the zero address", async function () {
    const { token, wallets } = await deployToken();

    await expect(
      token.connect(wallets[1]).approve(
        ethers.ZeroAddress,
        ethers.parseUnits("1", 18)
      )
    ).to.be.revertedWithCustomError(token, "ERC20InvalidSpender");
  });

  it("should allow zero-value transfers without changing balances", async function () {
    const { token, wallets } = await deployToken();
    const senderBefore = await token.balanceOf(wallets[1].address);
    const recipientBefore = await token.balanceOf(wallets[8].address);

    await expect(
      token.connect(wallets[1]).transfer(wallets[8].address, 0)
    )
      .to.emit(token, "Transfer")
      .withArgs(wallets[1].address, wallets[8].address, 0);

    expect(await token.balanceOf(wallets[1].address))
      .to.equal(senderBefore);

    expect(await token.balanceOf(wallets[8].address))
      .to.equal(recipientBefore);
  });

  it("should not expose public mint, burn or owner functions", async function () {
    const { token } = await deployToken();

    const functionNames = token.interface.fragments
      .filter((fragment) => fragment.type === "function")
      .map((fragment) => fragment.name);

    expect(functionNames).not.to.include("mint");
    expect(functionNames).not.to.include("burn");
    expect(functionNames).not.to.include("owner");
  });

  it("should preserve total supply after delegated transfers", async function () {
    const { token, wallets } = await deployToken();
    const initialSupply = await token.totalSupply();

    await token.connect(wallets[1]).approve(
      wallets[7].address,
      ethers.parseUnits("1000", 18)
    );

    await token.connect(wallets[7]).transferFrom(
      wallets[1].address,
      wallets[8].address,
      ethers.parseUnits("600", 18)
    );

    expect(await token.totalSupply()).to.equal(initialSupply);
    expect(await token.totalSupply()).to.equal(await token.MAX_SUPPLY());
  });

  it("should preserve maximum allowance after transferFrom", async function () {
    const { token, wallets } = await deployToken();
    const max = ethers.MaxUint256;

    await token.connect(wallets[1]).approve(wallets[7].address, max);

    await token.connect(wallets[7]).transferFrom(
      wallets[1].address,
      wallets[8].address,
      ethers.parseUnits("100", 18)
    );

    expect(
      await token.allowance(wallets[1].address, wallets[7].address)
    ).to.equal(max);
  });

  it("should allow an approval to be revoked", async function () {
    const { token, wallets } = await deployToken();

    await token.connect(wallets[1]).approve(
      wallets[7].address,
      ethers.parseUnits("100", 18)
    );

    await expect(
      token.connect(wallets[1]).approve(wallets[7].address, 0)
    )
      .to.emit(token, "Approval")
      .withArgs(wallets[1].address, wallets[7].address, 0);

    expect(
      await token.allowance(wallets[1].address, wallets[7].address)
    ).to.equal(0n);
  });

  it("should reject transfers exceeding the sender balance", async function () {
    const { token, wallets } = await deployToken();
    const balance = await token.balanceOf(wallets[1].address);

    await expect(
      token.connect(wallets[1]).transfer(wallets[8].address, balance + 1n)
    ).to.be.revertedWithCustomError(token, "ERC20InsufficientBalance");
  });

  it("should reject transferFrom when the owner balance is insufficient", async function () {
    const { token, wallets } = await deployToken();
    const balance = await token.balanceOf(wallets[1].address);

    await token.connect(wallets[1]).approve(
      wallets[7].address,
      ethers.MaxUint256
    );

    await expect(
      token.connect(wallets[7]).transferFrom(
        wallets[1].address,
        wallets[8].address,
        balance + 1n
      )
    ).to.be.revertedWithCustomError(token, "ERC20InsufficientBalance");
  });

  it("should preserve balances when transferring to oneself", async function () {
    const { token, wallets } = await deployToken();
    const before = await token.balanceOf(wallets[1].address);
    const amount = ethers.parseUnits("100", 18);

    await expect(
      token.connect(wallets[1]).transfer(wallets[1].address, amount)
    )
      .to.emit(token, "Transfer")
      .withArgs(wallets[1].address, wallets[1].address, amount);

    expect(await token.balanceOf(wallets[1].address)).to.equal(before);
  });

  it("should replace an existing allowance when approving again", async function () {
    const { token, wallets } = await deployToken();

    await token.connect(wallets[1]).approve(
      wallets[7].address,
      ethers.parseUnits("100", 18)
    );

    const replacement = ethers.parseUnits("250", 18);

    await token.connect(wallets[1]).approve(wallets[7].address, replacement);

    expect(
      await token.allowance(wallets[1].address, wallets[7].address)
    ).to.equal(replacement);
  });

  it("should preserve balances and supply after multiple transfers", async function () {
    const { token, wallets } = await deployToken();
    const initialSupply = await token.totalSupply();

    const first = ethers.parseUnits("100", 18);
    const second = ethers.parseUnits("40", 18);

    await token.connect(wallets[1]).transfer(wallets[8].address, first);
    await token.connect(wallets[8]).transfer(wallets[9].address, second);

    expect(await token.balanceOf(wallets[1].address))
      .to.equal(ethers.parseUnits("499999900", 18));

    expect(await token.balanceOf(wallets[8].address))
      .to.equal(first - second);

    expect(await token.balanceOf(wallets[9].address))
      .to.equal(second);

    expect(await token.totalSupply()).to.equal(initialSupply);
  });

  it("should emit the correct Transfer event for ordinary transfers", async function () {
    const { token, wallets } = await deployToken();
    const amount = ethers.parseUnits("25", 18);

    await expect(
      token.connect(wallets[1]).transfer(wallets[8].address, amount)
    )
      .to.emit(token, "Transfer")
      .withArgs(wallets[1].address, wallets[8].address, amount);
  });

});
