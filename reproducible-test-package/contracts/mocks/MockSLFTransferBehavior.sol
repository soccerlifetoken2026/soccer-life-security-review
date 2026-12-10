// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

// SOLO PER TEST LOCALI. NON UTILIZZARE SU MAINNET O SEPOLIA.
contract MockSLFTransferBehavior {
    error MockTransferRejected();

    uint256 public constant MAX_SUPPLY = 1_500_000_000 ether;

    uint8 public behavior;
    uint256 private immutable supply;

    mapping(address => uint256) private balances;

    constructor(address initialHolder) {
        require(initialHolder != address(0), "Zero holder");
        supply = MAX_SUPPLY;
        balances[initialHolder] = MAX_SUPPLY;
    }

    function decimals() external pure returns (uint8) {
        return 18;
    }

    function totalSupply() external view returns (uint256) {
        return supply;
    }

    function balanceOf(address account) external view returns (uint256) {
        return balances[account];
    }

    function setBehavior(uint8 behavior_) external {
        require(behavior_ <= 3, "Invalid behavior");
        behavior = behavior_;
    }

    function transfer(address to, uint256 amount) external returns (bool) {
        require(to != address(0), "Zero recipient");
        require(balances[msg.sender] >= amount, "Insufficient balance");

        if (behavior == 3) {
            revert MockTransferRejected();
        }

        balances[msg.sender] -= amount;
        balances[to] += amount;

        if (behavior == 1) {
            assembly ("memory-safe") {
                return(0, 0)
            }
        }

        if (behavior == 2) {
            return false;
        }

        return true;
    }
}
