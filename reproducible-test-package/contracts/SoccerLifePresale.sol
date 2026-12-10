// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {IERC20Metadata} from "@openzeppelin/contracts/token/ERC20/extensions/IERC20Metadata.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {MerkleProof} from "@openzeppelin/contracts/utils/cryptography/MerkleProof.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {Math} from "@openzeppelin/contracts/utils/math/Math.sol";

interface ISLFPriceFeed {
    function decimals() external view returns (uint8);

    function latestRoundData()
        external
        view
        returns (
            uint80 roundId,
            int256 answer,
            uint256 startedAt,
            uint256 updatedAt,
            uint80 answeredInRound
        );
}

/// @title SoccerLifePresale
/// @notice Contratto separato per la vendita di SLF.
/// @dev Versione di sviluppo. Non autorizza deployment o vendita su Mainnet.
contract SoccerLifePresale is Ownable2Step, Pausable, ReentrancyGuard {
    using SafeERC20 for IERC20Metadata;

    uint256 public constant UNIT = 1e18;

    uint256 public constant TOTAL_ALLOCATION = 500_000_000 * UNIT;

    uint256 public constant WHITELIST_ALLOCATION = 100_000_000 * UNIT;
    uint256 public constant PHASE_1_ALLOCATION = 150_000_000 * UNIT;
    uint256 public constant PHASE_2_ALLOCATION = 130_000_000 * UNIT;
    uint256 public constant PHASE_3_ALLOCATION = 120_000_000 * UNIT;

    uint256 public constant WHITELIST_PRICE = 3e16;
    uint256 public constant PHASE_1_PRICE = 4e16;
    uint256 public constant PHASE_2_PRICE = 6e16;
    uint256 public constant PHASE_3_PRICE = 8e16;

    uint256 public constant MINIMUM_PURCHASE_USD = 10 * UNIT;

    uint256 public constant WHITELIST_WALLET_LIMIT = 10_000_000 * UNIT;

    uint256 public constant PHASE_1_WALLET_CAP_USD = 10_000 * UNIT;
    uint256 public constant PHASE_2_WALLET_CAP_USD = 25_000 * UNIT;
    uint256 public constant PHASE_3_WALLET_CAP_USD = 50_000 * UNIT;

    uint256 public constant WHITELIST_DURATION = 1 days;
    uint256 public constant PUBLIC_PHASE_DURATION = 30 days;

    uint256 public constant ETH_MAX_ORACLE_AGE = 2 hours;
    uint256 public constant USDC_MAX_ORACLE_AGE = 25 hours;

    uint256 private constant EXPECTED_SLF_SUPPLY = 1_500_000_000 * UNIT;

    IERC20Metadata public immutable slfToken;
    IERC20Metadata public immutable usdcToken;

    ISLFPriceFeed public immutable ethUsdFeed;
    ISLFPriceFeed public immutable usdcUsdFeed;

    address public immutable treasury;
    address public immutable futureExchangeReserve;

    uint8 public immutable ethFeedDecimals;
    uint8 public immutable usdcFeedDecimals;

    uint256 public immutable whitelistStart;
    uint256 public immutable whitelistEnd;
    uint256 public immutable phase1End;
    uint256 public immutable phase2End;
    uint256 public immutable phase3End;

    bytes32 public whitelistMerkleRoot;
    bool public whitelistRootSet;

    uint256 public totalSold;
    bool public saleClosed;
    bool public unsoldTransferred;

    mapping(uint8 => uint256) public phaseSold;
    mapping(uint8 => mapping(address => uint256)) public walletPurchased;

    error InvalidAddress();
    error InvalidContract();
    error InvalidTokenConfiguration();
    error InvalidFeedConfiguration();
    error InvalidSchedule();
    error InvalidMerkleRoot();
    error MerkleRootAlreadySet();
    error MerkleRootNotSet();
    error InvalidProof();
    error SaleNotActive();
    error SaleAlreadyClosed();
    error PhaseSoldOut();
    error InvalidAmount();
    error PurchaseBelowMinimum();
    error PhaseAllocationExceeded();
    error WalletLimitExceeded();
    error InsufficientPresaleFunding();
    error InvalidOracleAnswer();
    error InvalidOracleTimestamp();
    error StaleOraclePrice();
    error InvalidOracleRound();
    error PaymentExceedsMaximum();
    error IncorrectETHAmount();
    error TreasuryTransferFailed();
    error UnexpectedUSDCReceipt();
    error SaleNotEnded();
    error UnsoldAlreadyTransferred();
    error InsufficientUnsoldBalance();
    error OwnershipRenunciationDisabled();

    event WhitelistRootSet(bytes32 indexed merkleRoot);

    event Purchase(
        address indexed buyer,
        uint8 indexed phase,
        address indexed paymentAsset,
        uint256 slfAmount,
        uint256 nominalUsdValue,
        uint256 paymentAmount
    );

    event SaleClosed(uint256 totalSold, uint256 unsoldAmount);

    event UnsoldTransferred(
        address indexed reserve,
        uint256 amount
    );

    constructor(
        address initialOwner,
        address slfTokenAddress,
        address usdcTokenAddress,
        address ethUsdFeedAddress,
        address usdcUsdFeedAddress,
        address treasuryAddress,
        address futureExchangeReserveAddress,
        uint256 whitelistStartTimestamp
    ) Ownable(initialOwner) {
        if (
            slfTokenAddress == address(0) ||
            usdcTokenAddress == address(0) ||
            ethUsdFeedAddress == address(0) ||
            usdcUsdFeedAddress == address(0) ||
            treasuryAddress == address(0) ||
            futureExchangeReserveAddress == address(0)
        ) {
            revert InvalidAddress();
        }

        if (
            slfTokenAddress == usdcTokenAddress ||
            slfTokenAddress == ethUsdFeedAddress ||
            slfTokenAddress == usdcUsdFeedAddress ||
            usdcTokenAddress == ethUsdFeedAddress ||
            usdcTokenAddress == usdcUsdFeedAddress ||
            ethUsdFeedAddress == usdcUsdFeedAddress ||
            treasuryAddress == futureExchangeReserveAddress ||
            treasuryAddress == slfTokenAddress ||
            treasuryAddress == usdcTokenAddress ||
            treasuryAddress == ethUsdFeedAddress ||
            treasuryAddress == usdcUsdFeedAddress ||
            futureExchangeReserveAddress == slfTokenAddress ||
            futureExchangeReserveAddress == usdcTokenAddress ||
            futureExchangeReserveAddress == ethUsdFeedAddress ||
            futureExchangeReserveAddress == usdcUsdFeedAddress ||
            treasuryAddress == address(this) ||
            futureExchangeReserveAddress == address(this)
        ) {
            revert InvalidAddress();
        }

        if (
            slfTokenAddress.code.length == 0 ||
            usdcTokenAddress.code.length == 0 ||
            ethUsdFeedAddress.code.length == 0 ||
            usdcUsdFeedAddress.code.length == 0
        ) {
            revert InvalidContract();
        }

        IERC20Metadata slf = IERC20Metadata(slfTokenAddress);
        IERC20Metadata usdc = IERC20Metadata(usdcTokenAddress);

        if (
            slf.decimals() != 18 ||
            usdc.decimals() != 6 ||
            slf.totalSupply() != EXPECTED_SLF_SUPPLY
        ) {
            revert InvalidTokenConfiguration();
        }

        ISLFPriceFeed ethFeed = ISLFPriceFeed(ethUsdFeedAddress);
        ISLFPriceFeed usdcFeed = ISLFPriceFeed(usdcUsdFeedAddress);

        uint8 ethDecimals = ethFeed.decimals();
        uint8 usdcDecimals = usdcFeed.decimals();

        if (
            ethDecimals == 0 ||
            ethDecimals > 18 ||
            usdcDecimals == 0 ||
            usdcDecimals > 18
        ) {
            revert InvalidFeedConfiguration();
        }

        if (whitelistStartTimestamp <= block.timestamp) {
            revert InvalidSchedule();
        }

        slfToken = slf;
        usdcToken = usdc;
        ethUsdFeed = ethFeed;
        usdcUsdFeed = usdcFeed;

        treasury = treasuryAddress;
        futureExchangeReserve = futureExchangeReserveAddress;

        ethFeedDecimals = ethDecimals;
        usdcFeedDecimals = usdcDecimals;

        whitelistStart = whitelistStartTimestamp;
        whitelistEnd = whitelistStartTimestamp + WHITELIST_DURATION;
        phase1End = whitelistEnd + PUBLIC_PHASE_DURATION;
        phase2End = phase1End + PUBLIC_PHASE_DURATION;
        phase3End = phase2End + PUBLIC_PHASE_DURATION;
    }

    function setWhitelistRoot(bytes32 root) external onlyOwner {
        if (block.timestamp >= whitelistStart) {
            revert InvalidSchedule();
        }

        if (whitelistRootSet) {
            revert MerkleRootAlreadySet();
        }

        if (root == bytes32(0)) {
            revert InvalidMerkleRoot();
        }

        whitelistMerkleRoot = root;
        whitelistRootSet = true;

        emit WhitelistRootSet(root);
    }

    function currentPhase() public view returns (uint8) {
        if (saleClosed) return 0;

        if (
            block.timestamp >= whitelistStart &&
            block.timestamp < whitelistEnd
        ) return 1;

        if (
            block.timestamp >= whitelistEnd &&
            block.timestamp < phase1End
        ) return 2;

        if (
            block.timestamp >= phase1End &&
            block.timestamp < phase2End
        ) return 3;

        if (
            block.timestamp >= phase2End &&
            block.timestamp < phase3End
        ) return 4;

        return 0;
    }

    function getPhasePrice(uint8 phase) public pure returns (uint256) {
        if (phase == 1) return WHITELIST_PRICE;
        if (phase == 2) return PHASE_1_PRICE;
        if (phase == 3) return PHASE_2_PRICE;
        if (phase == 4) return PHASE_3_PRICE;

        revert SaleNotActive();
    }

    function getPhaseAllocation(uint8 phase) public pure returns (uint256) {
        if (phase == 1) return WHITELIST_ALLOCATION;
        if (phase == 2) return PHASE_1_ALLOCATION;
        if (phase == 3) return PHASE_2_ALLOCATION;
        if (phase == 4) return PHASE_3_ALLOCATION;

        revert SaleNotActive();
    }

    function getWalletLimit(uint8 phase) public pure returns (uint256) {
        if (phase == 1) return WHITELIST_WALLET_LIMIT;

        if (phase == 2) {
            return Math.mulDiv(
                PHASE_1_WALLET_CAP_USD,
                UNIT,
                PHASE_1_PRICE
            );
        }

        if (phase == 3) {
            return Math.mulDiv(
                PHASE_2_WALLET_CAP_USD,
                UNIT,
                PHASE_2_PRICE
            );
        }

        if (phase == 4) {
            return Math.mulDiv(
                PHASE_3_WALLET_CAP_USD,
                UNIT,
                PHASE_3_PRICE
            );
        }

        revert SaleNotActive();
    }

    function quoteETH(uint256 slfAmount) external view returns (uint256) {
        uint8 phase = currentPhase();
        if (phase == 0) revert SaleNotActive();

        return _quotePayment(
            slfAmount,
            getPhasePrice(phase),
            18,
            ethUsdFeed,
            ethFeedDecimals,
            ETH_MAX_ORACLE_AGE
        );
    }

    function quoteUSDC(uint256 slfAmount) external view returns (uint256) {
        uint8 phase = currentPhase();
        if (phase == 0) revert SaleNotActive();

        return _quotePayment(
            slfAmount,
            getPhasePrice(phase),
            6,
            usdcUsdFeed,
            usdcFeedDecimals,
            USDC_MAX_ORACLE_AGE
        );
    }

    function buyWithETH(
        uint256 slfAmount,
        uint256 maxPaymentAmount,
        bytes32[] calldata merkleProof
    ) external payable whenNotPaused nonReentrant {
        uint8 phase = currentPhase();
        uint256 price = getPhasePrice(phase);

        _validatePurchase(msg.sender, phase, slfAmount, merkleProof);

        uint256 usdValue = _usdValue(slfAmount, price);

        uint256 paymentAmount = _quotePayment(
            slfAmount,
            price,
            18,
            ethUsdFeed,
            ethFeedDecimals,
            ETH_MAX_ORACLE_AGE
        );

        if (paymentAmount > maxPaymentAmount) {
            revert PaymentExceedsMaximum();
        }

        if (msg.value != paymentAmount) {
            revert IncorrectETHAmount();
        }

        _recordPurchase(msg.sender, phase, slfAmount);

        (bool success, ) = payable(treasury).call{value: paymentAmount}("");

        if (!success) {
            revert TreasuryTransferFailed();
        }

        slfToken.safeTransfer(msg.sender, slfAmount);

        emit Purchase(
            msg.sender,
            phase,
            address(0),
            slfAmount,
            usdValue,
            paymentAmount
        );
    }

    function buyWithUSDC(
        uint256 slfAmount,
        uint256 maxPaymentAmount,
        bytes32[] calldata merkleProof
    ) external whenNotPaused nonReentrant {
        uint8 phase = currentPhase();
        uint256 price = getPhasePrice(phase);

        _validatePurchase(msg.sender, phase, slfAmount, merkleProof);

        uint256 usdValue = _usdValue(slfAmount, price);

        uint256 paymentAmount = _quotePayment(
            slfAmount,
            price,
            6,
            usdcUsdFeed,
            usdcFeedDecimals,
            USDC_MAX_ORACLE_AGE
        );

        if (paymentAmount > maxPaymentAmount) {
            revert PaymentExceedsMaximum();
        }

        _recordPurchase(msg.sender, phase, slfAmount);

        uint256 treasuryBalanceBefore = usdcToken.balanceOf(treasury);

        usdcToken.safeTransferFrom(
            msg.sender,
            treasury,
            paymentAmount
        );

        uint256 treasuryBalanceAfter = usdcToken.balanceOf(treasury);

        if (
            treasuryBalanceAfter < treasuryBalanceBefore ||
            treasuryBalanceAfter - treasuryBalanceBefore != paymentAmount
        ) {
            revert UnexpectedUSDCReceipt();
        }

        slfToken.safeTransfer(msg.sender, slfAmount);

        emit Purchase(
            msg.sender,
            phase,
            address(usdcToken),
            slfAmount,
            usdValue,
            paymentAmount
        );
    }

    function pause() external onlyOwner {
        _pause();
    }

    function unpause() external onlyOwner {
        _unpause();
    }

    function closeSale() external {
        if (saleClosed) revert SaleAlreadyClosed();
        if (block.timestamp < phase3End) revert SaleNotEnded();

        saleClosed = true;

        uint256 unsold = TOTAL_ALLOCATION - totalSold;

        emit SaleClosed(totalSold, unsold);
    }

    function transferUnsold() external nonReentrant {
        if (!saleClosed) revert SaleNotEnded();
        if (unsoldTransferred) revert UnsoldAlreadyTransferred();

        uint256 unsold = TOTAL_ALLOCATION - totalSold;

        if (slfToken.balanceOf(address(this)) < unsold) {
            revert InsufficientUnsoldBalance();
        }

        unsoldTransferred = true;

        if (unsold > 0) {
            slfToken.safeTransfer(futureExchangeReserve, unsold);
        }

        emit UnsoldTransferred(futureExchangeReserve, unsold);
    }

    function _validatePurchase(
        address buyer,
        uint8 phase,
        uint256 slfAmount,
        bytes32[] calldata merkleProof
    ) internal view {
        if (saleClosed) revert SaleAlreadyClosed();
        if (phase == 0) revert SaleNotActive();
        if (slfAmount == 0) revert InvalidAmount();

        if (phase == 1) {
            _validateWhitelistPurchase(buyer, merkleProof);
        }

        _validatePurchaseLimits(buyer, phase, slfAmount);
        _validatePresaleFunding();
    }

    function _validateWhitelistPurchase(
        address buyer,
        bytes32[] calldata merkleProof
    ) private view {
        if (!whitelistRootSet) revert MerkleRootNotSet();

        bytes32 leaf = keccak256(
            bytes.concat(
                keccak256(
                    abi.encode(block.chainid, address(this), buyer)
                )
            )
        );

        if (
            !MerkleProof.verifyCalldata(
                merkleProof,
                whitelistMerkleRoot,
                leaf
            )
        ) {
            revert InvalidProof();
        }
    }

    function _validatePurchaseLimits(
        address buyer,
        uint8 phase,
        uint256 slfAmount
    ) private view {
        uint256 price = getPhasePrice(phase);

        // Minimum check uses floor rounding to reject values below $10 exactly.
        if (Math.mulDiv(slfAmount, price, UNIT) < MINIMUM_PURCHASE_USD) {
            revert PurchaseBelowMinimum();
        }

        uint256 allocation = getPhaseAllocation(phase);

        if (phaseSold[phase] + slfAmount > allocation) {
            revert PhaseAllocationExceeded();
        }

        if (
            walletPurchased[phase][buyer] + slfAmount >
            getWalletLimit(phase)
        ) {
            revert WalletLimitExceeded();
        }

        if (totalSold + slfAmount > TOTAL_ALLOCATION) {
            revert PhaseAllocationExceeded();
        }
    }

    function _validatePresaleFunding() private view {
        uint256 requiredBalance = TOTAL_ALLOCATION - totalSold;

        if (slfToken.balanceOf(address(this)) < requiredBalance) {
            revert InsufficientPresaleFunding();
        }
    }

    function _recordPurchase(
        address buyer,
        uint8 phase,
        uint256 slfAmount
    ) internal {
        phaseSold[phase] += slfAmount;
        walletPurchased[phase][buyer] += slfAmount;
        totalSold += slfAmount;
    }

    function _usdValue(
        uint256 slfAmount,
        uint256 price
    ) internal pure returns (uint256) {
        return Math.mulDiv(slfAmount, price, UNIT, Math.Rounding.Ceil);
    }

    function _quotePayment(
        uint256 slfAmount,
        uint256 slfPrice,
        uint8 assetDecimals,
        ISLFPriceFeed feed,
        uint8 feedDecimals,
        uint256 maxOracleAge
    ) internal view returns (uint256) {
        uint256 usdValue = _usdValue(slfAmount, slfPrice);
        uint256 assetPrice = _readOraclePrice(feed, feedDecimals, maxOracleAge);

        return _mulDivUp(
            usdValue,
            10 ** uint256(assetDecimals),
            assetPrice
        );
    }

    function _readOraclePrice(
        ISLFPriceFeed feed,
        uint8 feedDecimals,
        uint256 maxOracleAge
    ) internal view returns (uint256) {
        (
            uint80 roundId,
            int256 answer,
            uint256 startedAt,
            uint256 updatedAt,
            uint80 answeredInRound
        ) = feed.latestRoundData();

        if (answer <= 0) revert InvalidOracleAnswer();

        if (
            updatedAt == 0 ||
            updatedAt > block.timestamp ||
            startedAt == 0 ||
            startedAt > updatedAt
        ) {
            revert InvalidOracleTimestamp();
        }

        if (block.timestamp - updatedAt > maxOracleAge) {
            revert StaleOraclePrice();
        }

        if (roundId == 0 || answeredInRound < roundId) {
            revert InvalidOracleRound();
        }

        return uint256(answer) * (10 ** uint256(18 - feedDecimals));
    }

    function _mulDivUp(
        uint256 x,
        uint256 y,
        uint256 denominator
    ) internal pure returns (uint256) {
        uint256 result = Math.mulDiv(x, y, denominator);

        if (mulmod(x, y, denominator) > 0) {
            result += 1;
        }

        return result;
    }

    function renounceOwnership()
        public
        pure
        override
    {
        revert OwnershipRenunciationDisabled();
    }
}
