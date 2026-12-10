// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

// Test-only mock: tenta una chiamata rientrante durante la ricezione di ETH.
contract ReentrantTreasury {
    address public presale;
    uint256 public slfAmount;
    uint256 public maxPaymentAmount;

    bytes32[] private proof;

    bool public reentryAttempted;
    bool public reentrySucceeded;
    bytes public reentryResult;

    function configure(
        address presaleAddress,
        uint256 amount,
        uint256 maxPayment,
        bytes32[] calldata merkleProof
    ) external {
        require(presale == address(0), "Already configured");
        require(presaleAddress != address(0), "Invalid presale");

        presale = presaleAddress;
        slfAmount = amount;
        maxPaymentAmount = maxPayment;

        for (uint256 i = 0; i < merkleProof.length; i++) {
            proof.push(merkleProof[i]);
        }
    }

    receive() external payable {
        if (presale == address(0)) return;

        reentryAttempted = true;

        bytes memory payload = abi.encodeWithSignature(
            "buyWithETH(uint256,uint256,bytes32[])",
            slfAmount,
            maxPaymentAmount,
            proof
        );

        (bool success, bytes memory result) =
            presale.call{value: msg.value}(payload);

        reentrySucceeded = success;
        reentryResult = result;
    }
}
