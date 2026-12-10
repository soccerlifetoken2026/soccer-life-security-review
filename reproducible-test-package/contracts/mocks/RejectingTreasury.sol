// SPDX-License-Identifier: MIT
// Test-only mock: rejects every incoming ETH transfer.
pragma solidity 0.8.28;

contract RejectingTreasury {
    receive() external payable {
        revert();
    }
}
