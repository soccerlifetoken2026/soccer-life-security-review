import { expect } from "chai";
import { network } from "hardhat";

const { ethers } = await network.create();

describe("SoccerLife - deployment integration", function () {
  it("deploys locally and verifies receipt, bytecode and all allocations", async function () {
    const currentNetwork = await ethers.provider.getNetwork();

    expect(currentNetwork.chainId).not.to.equal(1n);

    const signers = await ethers.getSigners();

    expect(signers.length).to.be.greaterThan(6);

    const wallets = signers.slice(1, 7).map(
      (signer) => signer.address
    );

    expect(new Set(wallets.map((address) => address.toLowerCase())).size)
      .to.equal(6);

    const factory = await ethers.getContractFactory("SoccerLife");

    const token = await factory.deploy(...wallets);

    await token.waitForDeployment();

    const deploymentTx = token.deploymentTransaction();

    expect(deploymentTx).not.to.equal(null);

    const receipt = await deploymentTx.wait();

    expect(receipt).not.to.equal(null);
    expect(receipt.status).to.equal(1);

    const deployedAddress = await token.getAddress();

    expect(receipt.contractAddress.toLowerCase())
      .to.equal(deployedAddress.toLowerCase());

    const deployedCode = await ethers.provider.getCode(deployedAddress);

    expect(deployedCode).not.to.equal("0x");

    expect(await token.name()).to.equal("Soccer Life");
    expect(await token.symbol()).to.equal("SLF");
    expect(await token.decimals()).to.equal(18n);

    const expectedAllocations = [
      ethers.parseUnits("500000000", 18),
      ethers.parseUnits("70000000", 18),
      ethers.parseUnits("105000000", 18),
      ethers.parseUnits("105000000", 18),
      ethers.parseUnits("220000000", 18),
      ethers.parseUnits("500000000", 18)
    ];

    const allocationGetters = [
      "PRESALE_ALLOCATION",
      "DEX_ALLOCATION",
      "CEX_ALLOCATION",
      "MARKET_MAKING_ALLOCATION",
      "FUTURE_EXCHANGE_ALLOCATION",
      "STAKING_ALLOCATION"
    ];

    for (let i = 0; i < wallets.length; i++) {
      expect(await token[allocationGetters[i]]())
        .to.equal(expectedAllocations[i]);

      expect(await token.balanceOf(wallets[i]))
        .to.equal(expectedAllocations[i]);
    }

    expect(await token.totalSupply())
      .to.equal(ethers.parseUnits("1500000000", 18));

    expect(await token.totalSupply())
      .to.equal(await token.MAX_SUPPLY());

    console.log("Local chain ID:", currentNetwork.chainId.toString());
    console.log("Deployment transaction:", receipt.hash);
    console.log("Contract address:", deployedAddress);
    console.log("Gas used:", receipt.gasUsed.toString());
    console.log("Bytecode length:", (deployedCode.length - 2) / 2);
    console.log("Total supply: 1,500,000,000 SLF");
    console.log("All six allocations verified.");
  });
});
