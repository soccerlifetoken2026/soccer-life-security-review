// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

// SOLO PER TEST LOCALI. NON UTILIZZARE SU SEPOLIA O MAINNET.
contract MockSLFPriceFeed {
    uint8 public immutable decimals;

    uint80 private currentRoundId;
    int256 private currentAnswer;
    uint256 private currentStartedAt;
    uint256 private currentUpdatedAt;
    uint80 private currentAnsweredInRound;

    constructor(uint8 decimals_, int256 initialAnswer) {
        require(decimals_ > 0 && decimals_ <= 18, "Invalid decimals");

        decimals = decimals_;
        setPrice(initialAnswer);
    }

    function setPrice(int256 answer) public {
        currentRoundId++;
        currentAnswer = answer;
        currentStartedAt = block.timestamp;
        currentUpdatedAt = block.timestamp;
        currentAnsweredInRound = currentRoundId;
    }

    function setRoundData(
        uint80 roundId,
        int256 answer,
        uint256 updatedAt,
        uint80 answeredInRound
    ) external {
        currentRoundId = roundId;
        currentAnswer = answer;
        currentStartedAt = updatedAt;
        currentUpdatedAt = updatedAt;
        currentAnsweredInRound = answeredInRound;
    }

    function setRoundDataWithStartedAt(
        uint80 roundId,
        int256 answer,
        uint256 startedAt,
        uint256 updatedAt,
        uint80 answeredInRound
    ) external {
        currentRoundId = roundId;
        currentAnswer = answer;
        currentStartedAt = startedAt;
        currentUpdatedAt = updatedAt;
        currentAnsweredInRound = answeredInRound;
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
        return (
            currentRoundId,
            currentAnswer,
            currentStartedAt,
            currentUpdatedAt,
            currentAnsweredInRound
        );
    }
}
