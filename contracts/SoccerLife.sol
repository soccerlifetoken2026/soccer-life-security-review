// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";

contract SoccerLife is ERC20 {
    uint256 private constant UNIT = 10 ** 18;

    // Presale
    uint256 public constant PRESALE_ALLOCATION = 500_000_000 * UNIT;

    // Exchange: 500 million SLF total
    uint256 public constant DEX_ALLOCATION = 70_000_000 * UNIT;
    uint256 public constant CEX_ALLOCATION = 105_000_000 * UNIT;
    uint256 public constant MARKET_MAKING_ALLOCATION = 105_000_000 * UNIT;
    uint256 public constant FUTURE_EXCHANGE_ALLOCATION = 220_000_000 * UNIT;
    uint256 public constant EXCHANGE_ALLOCATION = 500_000_000 * UNIT;

    // Staking
    uint256 public constant STAKING_ALLOCATION = 500_000_000 * UNIT;

    // Fixed total supply
    uint256 public constant MAX_SUPPLY = 1_500_000_000 * UNIT;

    constructor(
        address presaleWallet,
        address dexWallet,
        address cexWallet,
        address marketMakingWallet,
        address futureExchangeWallet,
        address stakingWallet
    ) ERC20("Soccer Life", "SLF") {
        address[6] memory wallets = [
            presaleWallet,
            dexWallet,
            cexWallet,
            marketMakingWallet,
            futureExchangeWallet,
            stakingWallet
        ];

        for (uint256 i = 0; i < wallets.length; i++) {
            require(wallets[i] != address(0), "Zero wallet");

            for (uint256 j = 0; j < i; j++) {
                require(wallets[i] != wallets[j], "Duplicate wallet");
            }
        }

        require(
            DEX_ALLOCATION +
            CEX_ALLOCATION +
            MARKET_MAKING_ALLOCATION +
            FUTURE_EXCHANGE_ALLOCATION == EXCHANGE_ALLOCATION,
            "Exchange allocation mismatch"
        );

        _mint(presaleWallet, PRESALE_ALLOCATION);
        _mint(dexWallet, DEX_ALLOCATION);
        _mint(cexWallet, CEX_ALLOCATION);
        _mint(marketMakingWallet, MARKET_MAKING_ALLOCATION);
        _mint(futureExchangeWallet, FUTURE_EXCHANGE_ALLOCATION);
        _mint(stakingWallet, STAKING_ALLOCATION);

        require(totalSupply() == MAX_SUPPLY, "Supply mismatch");
    }
}
