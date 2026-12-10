import { expect } from "chai";
import { network } from "hardhat";
import { StandardMerkleTree } from "@openzeppelin/merkle-tree";

const { ethers } = await network.create();

describe("SoccerLifePresale - Purchases and payments", function () {
  async function deployFixture(
    treasuryAddress = null,
    usdcContractName = "MockUSDC",
    usdcConstructorArgs = [],
    slfContractName = "SoccerLife"
  ) {
    const [
      owner, presaleWallet, dex, cex, mm, future, staking,
      treasury, reserve, alice
    ] = await ethers.getSigners();

    const unit = 10n ** 18n;
    const usdcUnit = 10n ** 6n;
    const amount = 400n * unit;
    const ethPayment = 4n * 10n ** 15n;
    const usdcPayment = 12n * usdcUnit;

    const slf = slfContractName === "MockSLFTransferBehavior"
      ? await ethers.deployContract(slfContractName, [presaleWallet.address])
      : await ethers.deployContract(slfContractName, [
          presaleWallet.address, dex.address, cex.address,
          mm.address, future.address, staking.address
        ]);

    const usdc = await ethers.deployContract(usdcContractName, usdcConstructorArgs);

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
      treasuryAddress ?? treasury.address,
      reserve.address,
      start
    ]);

    const chainId = (await ethers.provider.getNetwork()).chainId.toString();

    const tree = StandardMerkleTree.of(
      [[chainId, await presale.getAddress(), alice.address]],
      ["uint256", "address", "address"]
    );

    await presale.connect(owner).setWhitelistRoot(tree.root);

    await slf.connect(presaleWallet).transfer(
      await presale.getAddress(),
      500_000_000n * unit
    );

    await usdc.mint(alice.address, 100n * usdcUnit);

    await usdc.connect(alice).approve(
      await presale.getAddress(),
      ethers.MaxUint256
    );

    await ethers.provider.send("evm_setNextBlockTimestamp", [
      Number(start)
    ]);
    await ethers.provider.send("evm_mine", []);

    const proof = tree.getProof(0);

    return {
      owner, alice, treasury, reserve, presale, slf, usdc,
      amount, ethPayment, usdcPayment, proof
    };
  }

  it("completes an ETH purchase and updates balances, accounting and event", async function () {
    const {
      alice, treasury, presale, slf,
      amount, ethPayment, proof
    } = await deployFixture();

    const treasuryBefore = await ethers.provider.getBalance(treasury.address);

    await expect(
      presale.connect(alice).buyWithETH(
        amount,
        ethPayment,
        proof,
        { value: ethPayment }
      )
    ).to.emit(presale, "Purchase")
      .withArgs(
        alice.address,
        1,
        ethers.ZeroAddress,
        amount,
        12n * 10n ** 18n,
        ethPayment
      );

    expect(await slf.balanceOf(alice.address)).to.equal(amount);
    expect(await slf.balanceOf(await presale.getAddress()))
      .to.equal(500_000_000n * 10n ** 18n - amount);

    expect(await ethers.provider.getBalance(treasury.address) - treasuryBefore)
      .to.equal(ethPayment);

    expect(await presale.totalSold()).to.equal(amount);
    expect(await presale.phaseSold(1)).to.equal(amount);
    expect(await presale.walletPurchased(1, alice.address)).to.equal(amount);
  });

  it("transfers only the unsold SLF to the future reserve after a partial sale", async function () {
    const {
      alice, reserve, presale, slf, amount, ethPayment, proof
    } = await deployFixture();

    await presale.connect(alice).buyWithETH(
      amount,
      ethPayment,
      proof,
      { value: ethPayment }
    );

    expect(await presale.totalSold()).to.equal(amount);

    const phase3End = await presale.phase3End();
    await ethers.provider.send("evm_setNextBlockTimestamp", [
      Number(phase3End)
    ]);
    await ethers.provider.send("evm_mine", []);

    await presale.closeSale();

    const expectedUnsold = 500_000_000n * 10n ** 18n - amount;

    await expect(presale.transferUnsold())
      .to.emit(presale, "UnsoldTransferred")
      .withArgs(reserve.address, expectedUnsold);

    expect(await presale.totalSold()).to.equal(amount);
    expect(await slf.balanceOf(await presale.getAddress())).to.equal(0n);
    expect(await slf.balanceOf(reserve.address)).to.equal(expectedUnsold);
    expect(await presale.unsoldTransferred()).to.equal(true);
  });

  it("rejects ETH payments below or above the exact quote", async function () {
    const { alice, presale, amount, ethPayment, proof } =
      await deployFixture();

    await expect(
      presale.connect(alice).buyWithETH(
        amount, ethers.MaxUint256, proof,
        { value: ethPayment - 1n }
      )
    ).to.be.revertedWithCustomError(presale, "IncorrectETHAmount");

    await expect(
      presale.connect(alice).buyWithETH(
        amount, ethers.MaxUint256, proof,
        { value: ethPayment + 1n }
      )
    ).to.be.revertedWithCustomError(presale, "IncorrectETHAmount");

    expect(await presale.totalSold()).to.equal(0n);
  });

  it("rejects ETH when the quote exceeds maxPaymentAmount", async function () {
    const { alice, presale, amount, ethPayment, proof } =
      await deployFixture();

    await expect(
      presale.connect(alice).buyWithETH(
        amount,
        ethPayment - 1n,
        proof,
        { value: ethPayment }
      )
    ).to.be.revertedWithCustomError(presale, "PaymentExceedsMaximum");

    expect(await presale.totalSold()).to.equal(0n);
  });

  it("completes a USDC purchase and transfers exactly 12 USDC to treasury", async function () {
    const {
      alice, treasury, presale, slf, usdc,
      amount, usdcPayment, proof
    } = await deployFixture();

    const treasuryBefore = await usdc.balanceOf(treasury.address);

    await expect(
      presale.connect(alice).buyWithUSDC(
        amount,
        usdcPayment,
        proof
      )
    ).to.emit(presale, "Purchase")
      .withArgs(
        alice.address,
        1,
        await usdc.getAddress(),
        amount,
        12n * 10n ** 18n,
        usdcPayment
      );

    expect(await slf.balanceOf(alice.address)).to.equal(amount);
    expect(await usdc.balanceOf(treasury.address) - treasuryBefore)
      .to.equal(usdcPayment);

    expect(await usdc.balanceOf(alice.address)).to.equal(88n * 10n ** 6n);
    expect(await presale.totalSold()).to.equal(amount);
    expect(await presale.phaseSold(1)).to.equal(amount);
    expect(await presale.walletPurchased(1, alice.address)).to.equal(amount);
  });

  it("rejects USDC when the quote exceeds maxPaymentAmount", async function () {
    const { alice, presale, amount, usdcPayment, proof } =
      await deployFixture();

    await expect(
      presale.connect(alice).buyWithUSDC(
        amount,
        usdcPayment - 1n,
        proof
      )
    ).to.be.revertedWithCustomError(presale, "PaymentExceedsMaximum");

    expect(await presale.totalSold()).to.equal(0n);
  });
  it("reverts atomically when the ETH treasury rejects payment", async function () {
    const rejectingTreasury = await ethers.deployContract("RejectingTreasury");
    await rejectingTreasury.waitForDeployment();

    const {
      alice, presale, slf, amount, ethPayment, proof
    } = await deployFixture(await rejectingTreasury.getAddress());

    const presaleAddress = await presale.getAddress();

    const aliceTokenBefore = await slf.balanceOf(alice.address);
    const presaleTokenBefore = await slf.balanceOf(presaleAddress);
    const presaleEthBefore = await ethers.provider.getBalance(presaleAddress);

    await expect(
      presale.connect(alice).buyWithETH(
        amount,
        ethPayment,
        proof,
        { value: ethPayment }
      )
    ).to.be.revertedWithCustomError(presale, "TreasuryTransferFailed");

    expect(await slf.balanceOf(alice.address)).to.equal(aliceTokenBefore);
    expect(await slf.balanceOf(presaleAddress)).to.equal(presaleTokenBefore);
    expect(await ethers.provider.getBalance(presaleAddress)).to.equal(presaleEthBefore);
    expect(await presale.totalSold()).to.equal(0n);
    expect(await presale.phaseSold(1)).to.equal(0n);
    expect(await presale.walletPurchased(1, alice.address)).to.equal(0n);
  });



  it("blocks a reentrant ETH purchase while completing the original purchase", async function () {
    const reentrantTreasury = await ethers.deployContract("ReentrantTreasury");
    await reentrantTreasury.waitForDeployment();

    const {
      alice, presale, slf, amount, ethPayment, proof
    } = await deployFixture(await reentrantTreasury.getAddress());

    await reentrantTreasury.configure(
      await presale.getAddress(),
      amount,
      ethPayment,
      proof
    );

    await expect(
      presale.connect(alice).buyWithETH(
        amount,
        ethPayment,
        proof,
        { value: ethPayment }
      )
    ).to.emit(presale, "Purchase");

    expect(await reentrantTreasury.reentryAttempted()).to.equal(true);
    expect(await reentrantTreasury.reentrySucceeded()).to.equal(false);

    const result = await reentrantTreasury.reentryResult();
    expect(ethers.dataSlice(result, 0, 4)).to.equal(
      ethers.id("ReentrancyGuardReentrantCall()").slice(0, 10)
    );

    expect(await slf.balanceOf(alice.address)).to.equal(amount);
    expect(await slf.balanceOf(await presale.getAddress()))
      .to.equal(500_000_000n * 10n ** 18n - amount);

    expect(await presale.totalSold()).to.equal(amount);
    expect(await presale.phaseSold(1)).to.equal(amount);
    expect(await presale.walletPurchased(1, alice.address)).to.equal(amount);

    expect(
      await ethers.provider.getBalance(await reentrantTreasury.getAddress())
    ).to.equal(ethPayment);
  });

  it("rejects fee-on-transfer USDC and rolls back the entire purchase", async function () {
    const {
      alice, treasury, presale, slf, usdc,
      amount, usdcPayment, proof
    } = await deployFixture(null, "FeeOnTransferMockUSDC");

    const presaleAddress = await presale.getAddress();

    const aliceUsdcBefore = await usdc.balanceOf(alice.address);
    const treasuryUsdcBefore = await usdc.balanceOf(treasury.address);
    const presaleSlfBefore = await slf.balanceOf(presaleAddress);
    const aliceSlfBefore = await slf.balanceOf(alice.address);

    await expect(
      presale.connect(alice).buyWithUSDC(
        amount,
        usdcPayment,
        proof
      )
    ).to.be.revertedWithCustomError(presale, "UnexpectedUSDCReceipt");

    expect(await usdc.balanceOf(alice.address)).to.equal(aliceUsdcBefore);
    expect(await usdc.balanceOf(treasury.address)).to.equal(treasuryUsdcBefore);

    expect(await slf.balanceOf(presaleAddress)).to.equal(presaleSlfBefore);
    expect(await slf.balanceOf(alice.address)).to.equal(aliceSlfBefore);

    expect(await presale.totalSold()).to.equal(0n);
    expect(await presale.phaseSold(1)).to.equal(0n);
    expect(await presale.walletPurchased(1, alice.address)).to.equal(0n);
  });


  it("supports USDC tokens whose transferFrom returns no data", async function () {
    const {
      alice, treasury, presale, slf, usdc,
      amount, usdcPayment, proof
    } = await deployFixture(
      null,
      "MockUSDCTransferBehavior",
      [0]
    );

    const treasuryBefore = await usdc.balanceOf(treasury.address);

    await expect(
      presale.connect(alice).buyWithUSDC(
        amount,
        usdcPayment,
        proof
      )
    ).to.emit(presale, "Purchase");

    expect(await usdc.balanceOf(treasury.address) - treasuryBefore)
      .to.equal(usdcPayment);

    expect(await slf.balanceOf(alice.address)).to.equal(amount);
    expect(await presale.totalSold()).to.equal(amount);
    expect(await presale.phaseSold(1)).to.equal(amount);
    expect(await presale.walletPurchased(1, alice.address)).to.equal(amount);
  });

  it("rejects USDC tokens whose transferFrom returns false and rolls back all state", async function () {
    const {
      alice, treasury, presale, slf, usdc,
      amount, usdcPayment, proof
    } = await deployFixture(
      null,
      "MockUSDCTransferBehavior",
      [1]
    );

    const presaleAddress = await presale.getAddress();

    const aliceUsdcBefore = await usdc.balanceOf(alice.address);
    const treasuryUsdcBefore = await usdc.balanceOf(treasury.address);
    const aliceSlfBefore = await slf.balanceOf(alice.address);
    const presaleSlfBefore = await slf.balanceOf(presaleAddress);

    await expect(
      presale.connect(alice).buyWithUSDC(
        amount,
        usdcPayment,
        proof
      )
    ).to.be.revert(ethers);

    expect(await usdc.balanceOf(alice.address)).to.equal(aliceUsdcBefore);
    expect(await usdc.balanceOf(treasury.address)).to.equal(treasuryUsdcBefore);
    expect(await slf.balanceOf(alice.address)).to.equal(aliceSlfBefore);
    expect(await slf.balanceOf(presaleAddress)).to.equal(presaleSlfBefore);

    expect(await presale.totalSold()).to.equal(0n);
    expect(await presale.phaseSold(1)).to.equal(0n);
    expect(await presale.walletPurchased(1, alice.address)).to.equal(0n);
  });

  it("bubbles USDC transferFrom reverts and rolls back all state", async function () {
    const {
      alice, treasury, presale, slf, usdc,
      amount, usdcPayment, proof
    } = await deployFixture(
      null,
      "MockUSDCTransferBehavior",
      [2]
    );

    const presaleAddress = await presale.getAddress();

    const aliceUsdcBefore = await usdc.balanceOf(alice.address);
    const treasuryUsdcBefore = await usdc.balanceOf(treasury.address);
    const aliceSlfBefore = await slf.balanceOf(alice.address);
    const presaleSlfBefore = await slf.balanceOf(presaleAddress);

    await expect(
      presale.connect(alice).buyWithUSDC(
        amount,
        usdcPayment,
        proof
      )
    ).to.be.revertedWithCustomError(usdc, "MockTransferRejected");

    expect(await usdc.balanceOf(alice.address)).to.equal(aliceUsdcBefore);
    expect(await usdc.balanceOf(treasury.address)).to.equal(treasuryUsdcBefore);
    expect(await slf.balanceOf(alice.address)).to.equal(aliceSlfBefore);
    expect(await slf.balanceOf(presaleAddress)).to.equal(presaleSlfBefore);

    expect(await presale.totalSold()).to.equal(0n);
    expect(await presale.phaseSold(1)).to.equal(0n);
    expect(await presale.walletPurchased(1, alice.address)).to.equal(0n);
  });


  it("accepts SLF safeTransfer without return data on ETH purchase", async function () {
    const { alice, presale, slf, amount, ethPayment, proof } =
      await deployFixture(null, "MockUSDC", [], "MockSLFTransferBehavior");

    await slf.setBehavior(1);

    await expect(
      presale.connect(alice).buyWithETH(
        amount, ethPayment, proof, { value: ethPayment }
      )
    ).to.emit(presale, "Purchase");

    expect(await slf.balanceOf(alice.address)).to.equal(amount);
    expect(await presale.totalSold()).to.equal(amount);
  });

  it("accepts SLF safeTransfer without return data on USDC purchase", async function () {
    const { alice, presale, slf, amount, usdcPayment, proof } =
      await deployFixture(null, "MockUSDC", [], "MockSLFTransferBehavior");

    await slf.setBehavior(1);

    await expect(
      presale.connect(alice).buyWithUSDC(amount, usdcPayment, proof)
    ).to.emit(presale, "Purchase");

    expect(await slf.balanceOf(alice.address)).to.equal(amount);
    expect(await presale.totalSold()).to.equal(amount);
  });

  it("rejects false-return SLF safeTransfer and rolls back ETH purchase", async function () {
    const { alice, treasury, presale, slf, amount, ethPayment, proof } =
      await deployFixture(null, "MockUSDC", [], "MockSLFTransferBehavior");

    await slf.setBehavior(2);

    const treasuryBefore = await ethers.provider.getBalance(treasury.address);
    const presaleBefore = await slf.balanceOf(await presale.getAddress());

    await expect(
      presale.connect(alice).buyWithETH(
        amount, ethPayment, proof, { value: ethPayment }
      )
    ).to.be.revert(ethers);

    expect(await ethers.provider.getBalance(treasury.address)).to.equal(treasuryBefore);
    expect(await slf.balanceOf(await presale.getAddress())).to.equal(presaleBefore);
    expect(await slf.balanceOf(alice.address)).to.equal(0n);
    expect(await presale.totalSold()).to.equal(0n);
    expect(await presale.walletPurchased(1, alice.address)).to.equal(0n);
  });

  it("rejects false-return SLF safeTransfer and rolls back USDC purchase", async function () {
    const { alice, treasury, presale, slf, usdc, amount, usdcPayment, proof } =
      await deployFixture(null, "MockUSDC", [], "MockSLFTransferBehavior");

    await slf.setBehavior(2);

    const aliceUsdcBefore = await usdc.balanceOf(alice.address);
    const treasuryUsdcBefore = await usdc.balanceOf(treasury.address);
    const presaleSlfBefore = await slf.balanceOf(await presale.getAddress());

    await expect(
      presale.connect(alice).buyWithUSDC(amount, usdcPayment, proof)
    ).to.be.revert(ethers);

    expect(await usdc.balanceOf(alice.address)).to.equal(aliceUsdcBefore);
    expect(await usdc.balanceOf(treasury.address)).to.equal(treasuryUsdcBefore);
    expect(await slf.balanceOf(await presale.getAddress())).to.equal(presaleSlfBefore);
    expect(await slf.balanceOf(alice.address)).to.equal(0n);
    expect(await presale.totalSold()).to.equal(0n);
    expect(await presale.walletPurchased(1, alice.address)).to.equal(0n);
  });

  it("bubbles SLF transfer reverts and rolls back the USDC purchase", async function () {
    const { alice, treasury, presale, slf, usdc, amount, usdcPayment, proof } =
      await deployFixture(null, "MockUSDC", [], "MockSLFTransferBehavior");

    await slf.setBehavior(3);

    const aliceUsdcBefore = await usdc.balanceOf(alice.address);
    const treasuryUsdcBefore = await usdc.balanceOf(treasury.address);
    const presaleSlfBefore = await slf.balanceOf(await presale.getAddress());

    await expect(
      presale.connect(alice).buyWithUSDC(amount, usdcPayment, proof)
    ).to.be.revertedWithCustomError(slf, "MockTransferRejected");

    expect(await usdc.balanceOf(alice.address)).to.equal(aliceUsdcBefore);
    expect(await usdc.balanceOf(treasury.address)).to.equal(treasuryUsdcBefore);
    expect(await slf.balanceOf(await presale.getAddress())).to.equal(presaleSlfBefore);
    expect(await slf.balanceOf(alice.address)).to.equal(0n);
    expect(await presale.totalSold()).to.equal(0n);
    expect(await presale.walletPurchased(1, alice.address)).to.equal(0n);
  });

  it("rolls back failed unsold transfer and permits a later retry", async function () {
    const { presale, slf, reserve } =
      await deployFixture(null, "MockUSDC", [], "MockSLFTransferBehavior");

    const presaleAddress = await presale.getAddress();
    const reserveBefore = await slf.balanceOf(reserve.address);
    const presaleBefore = await slf.balanceOf(presaleAddress);

    const phase3End = await presale.phase3End();
    await ethers.provider.send("evm_setNextBlockTimestamp", [Number(phase3End)]);
    await ethers.provider.send("evm_mine", []);
    await presale.closeSale();

    await slf.setBehavior(2);

    await expect(presale.transferUnsold()).to.be.revert(ethers);

    expect(await presale.unsoldTransferred()).to.equal(false);
    expect(await slf.balanceOf(presaleAddress)).to.equal(presaleBefore);
    expect(await slf.balanceOf(reserve.address)).to.equal(reserveBefore);

    await slf.setBehavior(0);
    await expect(presale.transferUnsold()).to.emit(presale, "UnsoldTransferred");

    expect(await presale.unsoldTransferred()).to.equal(true);
    expect(await slf.balanceOf(presaleAddress)).to.equal(0n);
    expect(await slf.balanceOf(reserve.address)).to.equal(presaleBefore);
  });

  it("accepts SLF safeTransfer without return data when transferring unsold tokens", async function () {
    const { presale, slf, reserve } =
      await deployFixture(null, "MockUSDC", [], "MockSLFTransferBehavior");

    const presaleAddress = await presale.getAddress();
    const presaleBefore = await slf.balanceOf(presaleAddress);

    const phase3End = await presale.phase3End();
    await ethers.provider.send("evm_setNextBlockTimestamp", [Number(phase3End)]);
    await ethers.provider.send("evm_mine", []);
    await presale.closeSale();

    await slf.setBehavior(1);

    await expect(presale.transferUnsold()).to.emit(presale, "UnsoldTransferred");

    expect(await presale.unsoldTransferred()).to.equal(true);
    expect(await slf.balanceOf(presaleAddress)).to.equal(0n);
    expect(await slf.balanceOf(reserve.address)).to.equal(presaleBefore);
  });

});