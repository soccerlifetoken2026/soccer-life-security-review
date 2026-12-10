import { expect } from "chai";
import { network } from "hardhat";

const { ethers } = await network.create();

describe("USDCApprovalTest - Security and deposit tests", function () {
  async function deployFixture() {
    const [owner, alice, bob] = await ethers.getSigners();

    const mock = await ethers.deployContract("MockUSDC");
    const testContract = await ethers.deployContract(
      "USDCApprovalTest",
      [await mock.getAddress()]
    );

    const unit = 10n ** 6n;

    await mock.mint(alice.address, 100n * unit);
    await mock.mint(bob.address, 100n * unit);

    return { owner, alice, bob, mock, testContract, unit };
  }

  it("should use the token address supplied at deployment", async function () {
    const { mock, testContract } = await deployFixture();

    expect(await testContract.usdc()).to.equal(await mock.getAddress());
  });

  it("should reject the zero token address", async function () {
    await expect(
      ethers.deployContract("USDCApprovalTest", [ethers.ZeroAddress])
    ).to.be.revertedWith("Invalid token");
  });

  it("should reject an address without contract code", async function () {
    const [, alice] = await ethers.getSigners();

    await expect(
      ethers.deployContract("USDCApprovalTest", [alice.address])
    ).to.be.revertedWith("Token is not contract");
  });

  it("should reject deposits of zero", async function () {
    const { alice, testContract } = await deployFixture();

    await expect(
      testContract.connect(alice).deposit(0)
    ).to.be.revertedWith("Zero amount");
  });

  it("should reject deposits without an allowance", async function () {
    const { alice, testContract, unit } = await deployFixture();

    await expect(
      testContract.connect(alice).deposit(10n * unit)
    ).to.be.revert(ethers);
  });

  it("should accept an approved deposit and record the correct balance", async function () {
    const { alice, mock, testContract, unit } = await deployFixture();
    const amount = 10n * unit;

    await mock.connect(alice).approve(await testContract.getAddress(), amount);

    await expect(testContract.connect(alice).deposit(amount))
      .to.emit(testContract, "Deposited")
      .withArgs(alice.address, amount);

    expect(await testContract.deposited(alice.address)).to.equal(amount);
    expect(await mock.balanceOf(await testContract.getAddress())).to.equal(amount);
    expect(await mock.balanceOf(alice.address)).to.equal(90n * unit);
    expect(await mock.allowance(alice.address, await testContract.getAddress())).to.equal(0n);
  });

  it("should allow a depositor to withdraw their own funds", async function () {
    const { alice, mock, testContract, unit } = await deployFixture();
    const amount = 10n * unit;
    const withdrawal = 4n * unit;

    await mock.connect(alice).approve(await testContract.getAddress(), amount);
    await testContract.connect(alice).deposit(amount);

    await expect(testContract.connect(alice).withdraw(withdrawal))
      .to.emit(testContract, "Withdrawn")
      .withArgs(alice.address, withdrawal);

    expect(await testContract.deposited(alice.address)).to.equal(6n * unit);
    expect(await mock.balanceOf(alice.address)).to.equal(94n * unit);
    expect(await mock.balanceOf(await testContract.getAddress())).to.equal(6n * unit);
  });

  it("should prevent one depositor from withdrawing another depositor's funds", async function () {
    const { alice, bob, mock, testContract, unit } = await deployFixture();

    await mock.connect(alice).approve(await testContract.getAddress(), 2n * unit);
    await testContract.connect(alice).deposit(2n * unit);

    await mock.connect(bob).approve(await testContract.getAddress(), 5n * unit);
    await testContract.connect(bob).deposit(5n * unit);

    await expect(
      testContract.connect(alice).withdraw(3n * unit)
    ).to.be.revertedWith("Insufficient deposit");

    expect(await testContract.deposited(alice.address)).to.equal(2n * unit);
    expect(await testContract.deposited(bob.address)).to.equal(5n * unit);
    expect(await mock.balanceOf(await testContract.getAddress())).to.equal(7n * unit);
  });

  it("should reject withdrawals greater than the caller's deposit", async function () {
    const { alice, mock, testContract, unit } = await deployFixture();

    await mock.connect(alice).approve(await testContract.getAddress(), 2n * unit);
    await testContract.connect(alice).deposit(2n * unit);

    await expect(
      testContract.connect(alice).withdraw(3n * unit)
    ).to.be.revertedWith("Insufficient deposit");
  });

  it("should reject withdrawals of zero", async function () {
    const { alice, testContract } = await deployFixture();

    await expect(
      testContract.connect(alice).withdraw(0)
    ).to.be.revertedWith("Zero amount");
  });

  it("should preserve the other depositor's balance after a partial withdrawal", async function () {
    const { alice, bob, mock, testContract, unit } = await deployFixture();

    await mock.connect(alice).approve(await testContract.getAddress(), 8n * unit);
    await testContract.connect(alice).deposit(8n * unit);

    await mock.connect(bob).approve(await testContract.getAddress(), 5n * unit);
    await testContract.connect(bob).deposit(5n * unit);

    await testContract.connect(alice).withdraw(3n * unit);

    expect(await testContract.deposited(alice.address)).to.equal(5n * unit);
    expect(await testContract.deposited(bob.address)).to.equal(5n * unit);
    expect(await mock.balanceOf(await testContract.getAddress())).to.equal(10n * unit);
  });
});
