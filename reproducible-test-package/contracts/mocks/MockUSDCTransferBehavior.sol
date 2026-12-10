// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

// SOLO PER TEST LOCALI. NON UTILIZZARE SU MAINNET O SEPOLIA.
contract MockUSDCTransferBehavior {
    error MockTransferRejected();

    uint8 public immutable behavior;

    mapping(address => uint256) private balances;
    mapping(address => mapping(address => uint256)) private allowances;

    constructor(uint8 behavior_) {
        require(behavior_ <= 2, "Invalid behavior");
        behavior = behavior_;
    }

    function decimals() external pure returns (uint8) {
        return 6;
    }

    function balanceOf(address account) external view returns (uint256) {
        return balances[account];
    }

    function mint(address to, uint256 amount) external {
        balances[to] += amount;
    }

    function approve(address spender, uint256 amount) external returns (bool) {
        allowances[msg.sender][spender] = amount;
        return true;
    }

    function transferFrom(
        address from,
        address to,
        uint256 amount
    ) external returns (bool) {
        if (behavior == 2) {
            revert MockTransferRejected();
        }

        require(allowances[from][msg.sender] >= amount, "Insufficient allowance");
        require(balances[from] >= amount, "Insufficient balance");

        allowances[from][msg.sender] -= amount;
        balances[from] -= amount;
        balances[to] += amount;

        // Simula un token che restituisce esplicitamente false.
        if (behavior == 1) {
            return false;
        }

        // Simula un token ERC-20 legacy che non restituisce dati.
        assembly ("memory-safe") {
            return(0, 0)
        }
    }
}
