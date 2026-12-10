// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

// Test-only mock: permette di verificare i limiti dei decimali nel costruttore.
contract MockSLFInvalidDecimalsFeed {
    uint8 public immutable decimals;

    constructor(uint8 decimals_) {
        decimals = decimals_;
    }

    function latestRoundData()
        external
        view
        returns (
            uint80 roundId,
            int256 answer,
            uint256 startedAt,
            uint256 updatedAt,
            uint80 answeredInRound
        )
    {
        return (1, 1, block.timestamp, block.timestamp, 1);
    }
}
