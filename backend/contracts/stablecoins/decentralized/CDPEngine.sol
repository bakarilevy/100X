// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import { OracleLib, AggregatorV3Interface } from "../../lib/OracleLib.sol";
import {xUSD} from "./xUSD.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

/*
* @title: CDPEngine
* Collateral: Exogenous protocol accepts only gold tokens (PAXG, XAUt)
* Minting: Algorithmic
* Relative Stability: Pegged to fiat currency
* CDPEngine, governs minting & burning of stablecoins (xUSD) system should always be overcollateralized
*/

contract CDPEngine is ReentrancyGuard, Ownable {

    // Errors
    error CDPEngine__MoreThanZero();
    error CDPEngine__TokenAddressToPriceFeedMismatch();
    error CDPEngine__TokenNotAllowed();
    error CDPEngine__TransferFailed();
    error CDPEngine__HealthFactorOK();
    error CDPEngine__HealthFactorNotImproved();
    error CDPEngine__BreaksHealthFactor(uint256 healthFactor);
    error CDPEngine__InvalidFeeBasisPoints();
    error CDPEngine__InvalidTreasuryAddress();

    // Type
    using OracleLib for AggregatorV3Interface;

    // State Variables
    uint256 private constant ADDITIONAL_FEED_PRECISION = 1e10;
    uint256 private constant PRECISION = 1e18;
    uint256 private constant LIQUIDATION_THRESHOLD = 80; // 125% Overcollateralized
    uint256 private constant LIQUIDATION_PRECISION = 100;
    uint256 private constant MIN_HEALTH_FACTOR = 1e18;
    uint256 private constant LIQUIDATION_BONUS = 10; // 10% bonus
    uint256 private constant FEE_DENOMINATOR = 10000; // Basis points denominator

    mapping(address token => address priceFeed) private s_priceFeeds;
    mapping(address user => mapping(address token => uint256 amount)) public s_collateralDeposited;
    mapping(address user => uint256 xUSDAmountMinted) public s_XUSDMinted;
    address[] private s_collateralTokens;
    xUSD private immutable i_xUSD;

    uint256 private s_feeBasisPoints; // e.g. 50 = 0.5%
    address private s_treasury;

    // Events
    event CollateralDeposited(address indexed user, address indexed token, uint256 amount);
    event CollateralRedeemed(address indexed redeemedFrom, address indexed redeemedTo, address indexed token, uint256 amount);
    event FeeBasisPointsUpdated(uint256 oldFee, uint256 newFee);
    event CollateralTokenAdded(address indexed token, address indexed priceFeed);
    event CollateralTokenRemoved(address indexed token);

    // Modifiers
    modifier moreThanZero(uint256 amount) {
        if(amount <= 0 ) {
            revert CDPEngine__MoreThanZero();
        }
        _;
    }

    modifier isAllowedCollateral(address token) {
        if(s_priceFeeds[token] == address(0)) {
            revert CDPEngine__TokenNotAllowed();
        }
        _;
    }

    // Internal Functions
    constructor(address[] memory tokenAddresses, address[] memory priceFeedAddresses, address xUSDAddress, uint256 initialFeeBasisPoints, address treasury)
        Ownable(msg.sender)
    {
        if(tokenAddresses.length != priceFeedAddresses.length) {
            revert CDPEngine__TokenAddressToPriceFeedMismatch();
        }
        if (treasury == address(0)) revert CDPEngine__InvalidTreasuryAddress();
        if (initialFeeBasisPoints > FEE_DENOMINATOR) revert CDPEngine__InvalidFeeBasisPoints();

        for(uint256 i = 0; i< tokenAddresses.length; i++) {
            s_priceFeeds[tokenAddresses[i]] = priceFeedAddresses[i];
            s_collateralTokens.push(tokenAddresses[i]);
        }
        i_xUSD = xUSD(xUSDAddress);
        s_feeBasisPoints = initialFeeBasisPoints;
        s_treasury = treasury;
    }

    // Public & External Functions

    /*
    * @param token: Contract address of accepted collateral
    * @param priceFeed: Contract address of price feed for collateral
    * @notice Allows admin to add collateral tokens to mint xUSD from the system
    */
    function addCollateralToken(address token, address priceFeed) external onlyOwner {
        require(token != address(0), "Invalid token address");
        require(priceFeed != address(0), "Invalid price feed address");
        require(s_priceFeeds[token] == address(0), "Token already whitelisted");
        
        s_priceFeeds[token] = priceFeed;
        s_collateralTokens.push(token);
        
        emit CollateralTokenAdded(token, priceFeed);
    }

    /*
    * @param token: Contract address of accepted collateral
    * @notice Allows admin to remove collateral tokens from the system
    */
    function removeCollateralToken(address token) external onlyOwner {
        require(s_priceFeeds[token] != address(0), "Token not whitelisted");
        
        // Remove from price feed mapping
        delete s_priceFeeds[token];
        
        for (uint256 i = 0; i < s_collateralTokens.length; i++) {
            if (s_collateralTokens[i] == token) {
                s_collateralTokens[i] = s_collateralTokens[s_collateralTokens.length - 1];
                s_collateralTokens.pop();
                break;
            }
        }
        
        emit CollateralTokenRemoved(token);
    }

    /*
    * @param tokenCollateralAddress: Contract address of accepted collateral
    * @param amountCollateral: Amount of collateral to deposit
    * @param amountToMint: Amount of stablecoin to mint
    * @notice Accepts collateral and mints xUSD in one transaction
    */
    function depositCollateralAndMintxUSD(address tokenCollateralAddress, uint256 amountCollateral, uint256 amountToMint) external {
        depositCollateral(tokenCollateralAddress, amountCollateral);
        xUSDMint(amountToMint);
    }

    /*
    * @param tokenCollateralAddress: Contract address of accepted collateral
    * @param amountCollateral: Amount of collateral to deposit
    */
    function depositCollateral(address tokenCollateralAddress, uint256 amountCollateral) 
    public
    moreThanZero(amountCollateral) 
    isAllowedCollateral(tokenCollateralAddress)
    nonReentrant {
        s_collateralDeposited[msg.sender][tokenCollateralAddress] += amountCollateral;
        emit CollateralDeposited(msg.sender, tokenCollateralAddress, amountCollateral);
        bool success = IERC20(tokenCollateralAddress).transferFrom(msg.sender, address(this), amountCollateral);
        if(!success) {
            revert CDPEngine__TransferFailed();
        }
    }

    /*
    * @param tokenCollateralAddress: Contract address of accepted collateral
    * @param amountCollateral: Amount of collateral to withdraw
    * @param amountToBurn: Amount of stablecoin to burn
    * @notice Returns collateral and burns xUSD in one transaction
    */
    function redeemCollateralForxUSD(address tokenCollateralAddress, uint256 amountCollateral, uint256 amountToBurn) external {
        xUSDBurn(amountToBurn);
        redeemCollateral(tokenCollateralAddress, amountCollateral);
    }

    function redeemCollateral(address tokenCollateralAddress, uint256 amountCollateral) public moreThanZero(amountCollateral) nonReentrant {
        _redeemCollateral(tokenCollateralAddress, amountCollateral, msg.sender, msg.sender);
        _revertIfHealthFactorIsBroken(msg.sender);
    }

    /*
    * @param amountToMint: Amount of stablecoin to mint (user receives this amount, but total minted includes fee)
    */
    function xUSDMint(uint256 amountToMint) public moreThanZero(amountToMint) nonReentrant {
        uint256 fee = (amountToMint * s_feeBasisPoints) / FEE_DENOMINATOR;
        uint256 totalMint = amountToMint + fee;

        s_XUSDMinted[msg.sender] += totalMint;
        _revertIfHealthFactorIsBroken(msg.sender);

        i_xUSD.mint(msg.sender, amountToMint);
        if (fee > 0) {
            i_xUSD.mint(s_treasury, fee);
        }
    }

    /*
    * @param amountToBurn: Amount of stablecoin to burn
    */
    function xUSDBurn(uint256 amountToBurn) public moreThanZero(amountToBurn) nonReentrant {
        _xUSDBurn(amountToBurn, msg.sender, msg.sender);
        _revertIfHealthFactorIsBroken(msg.sender); // May not be needed
    }

    /*
    * @param collateral: Contract address of collateral to liquidate from user
    * @param user: User with health factor bellow minimum
    * @param debtToCover: Amount of stablecoin to burn to improve user's health factor
    * @notice User can be partially liquidated
    * @notice Liquidation bonus granted to user for covering debt and claiming collateral
    * @notice Assumes protocol will be roughly 200% overcollateralized for liquidation to work
    */
    function liquidate(address collateral, address user, uint256 debtToCover) external moreThanZero(debtToCover) nonReentrant {
        uint256 startingUserHealthFactor = _healthFactor(user);
        if(startingUserHealthFactor >= MIN_HEALTH_FACTOR) {
            revert CDPEngine__HealthFactorOK();
        }
        uint256 tokenAmountFromDebtCovered = getTokenAmountFromUsd(collateral, debtToCover);
        uint256 bonusCollateral = (tokenAmountFromDebtCovered * LIQUIDATION_BONUS) / LIQUIDATION_PRECISION;
        uint256 totalCollateralToRedeem = tokenAmountFromDebtCovered + bonusCollateral;
        _redeemCollateral(collateral, totalCollateralToRedeem, user, msg.sender);
        _xUSDBurn(debtToCover, user, msg.sender);
        uint256 endingUserHealthFactor = _healthFactor(user);
        if(endingUserHealthFactor <= startingUserHealthFactor) {
            revert CDPEngine__HealthFactorNotImproved();
        }
        _revertIfHealthFactorIsBroken(msg.sender);
    }

    // New owner-only functions to adjust fee and treasury
    function setFeeBasisPoints(uint256 newFeeBasisPoints) external onlyOwner {
        if (newFeeBasisPoints > FEE_DENOMINATOR) revert CDPEngine__InvalidFeeBasisPoints();
        uint256 oldFee = s_feeBasisPoints;
        s_feeBasisPoints = newFeeBasisPoints;
        emit FeeBasisPointsUpdated(oldFee, newFeeBasisPoints);
    }

    function setTreasury(address newTreasury) external onlyOwner {
        if (newTreasury == address(0)) revert CDPEngine__InvalidTreasuryAddress();
        s_treasury = newTreasury;
    }

    // View functions
    function getFeeBasisPoints() external view returns (uint256) {
        return s_feeBasisPoints;
    }

    function getTreasury() external view returns (address) {
        return s_treasury;
    }

    function getHealthFactor(address user) external view returns (uint256) {
        return _healthFactor(user);
    }

    function getTokenAmountFromUsd(address token, uint256 usdAmountInWei) public view returns (uint256) {
        AggregatorV3Interface priceFeed = AggregatorV3Interface(s_priceFeeds[token]);
        (,int256 price,,,) = priceFeed.staleCheckLatestRoundData();
        return (usdAmountInWei * PRECISION) / (uint256(price) * ADDITIONAL_FEED_PRECISION);
    }

    function getUSDValue(address token, uint256 amount) public view returns (uint256) {
        AggregatorV3Interface priceFeed = AggregatorV3Interface(s_priceFeeds[token]);
        (,int256 price,,,) = priceFeed.staleCheckLatestRoundData();
        return ((uint256(price) * ADDITIONAL_FEED_PRECISION) * amount) / PRECISION;
    }

    function getAccountCollateralValue(address user) public view returns (uint256) {
        uint256 totalCollateralValueUSD;
        for(uint256 i = 0; i < s_collateralTokens.length; i++) {
            address token = s_collateralTokens[i];
            uint256 amount = s_collateralDeposited[user][token];
            totalCollateralValueUSD += getUSDValue(token, amount);
        }
        return totalCollateralValueUSD;
    }

    // Internal functions

    function _xUSDBurn(uint256 amountToBurn, address onBehalfOf, address from) private {
        s_XUSDMinted[onBehalfOf] -= amountToBurn;
        bool success = i_xUSD.transferFrom(from, address(this), amountToBurn);
        if(!success) {
            revert CDPEngine__TransferFailed();
        }
        i_xUSD.burn(amountToBurn);
    }

    function _redeemCollateral(address tokenCollateralAddress, uint256 amountCollateral, address from, address to) private {
        s_collateralDeposited[from][tokenCollateralAddress] -= amountCollateral;
        emit CollateralRedeemed(from, to, tokenCollateralAddress, amountCollateral);
        bool success = IERC20(tokenCollateralAddress).transfer(to, amountCollateral);
        if(!success) {
            revert CDPEngine__TransferFailed();
        }
    }

    function _getAccountInformation(address user) private view returns (uint256, uint256) {
        uint256 totalxUSDMinted = s_XUSDMinted[user];
        uint256 collateralValueUSD = getAccountCollateralValue(user);
        return (totalxUSDMinted, collateralValueUSD);
    }

    /*
    * Returns how close to liquidation a user is, if user is below 1 liquidation is possible
    */
    function _healthFactor(address user) private view returns (uint256) {
        uint256 totalxUSDMinted = s_XUSDMinted[user];
        if (totalxUSDMinted == 0) return type(uint256).max;
        uint256 collateralValueUSD = getAccountCollateralValue(user);
        uint256 collateralAdjustedForThreshold = (collateralValueUSD * LIQUIDATION_THRESHOLD) / LIQUIDATION_PRECISION;
        return (collateralAdjustedForThreshold * PRECISION) / totalxUSDMinted;
    }

    function _revertIfHealthFactorIsBroken(address user) internal view {
        uint256 userHealthFactor = _healthFactor(user);
        if(userHealthFactor < MIN_HEALTH_FACTOR) {
            revert CDPEngine__BreaksHealthFactor(userHealthFactor);
        }
    }
}