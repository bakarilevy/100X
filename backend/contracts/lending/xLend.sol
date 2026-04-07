// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {InterestLib} from "../lib/InterestLib.sol";

/// @notice Loan struct
struct Loan {
    address borrower;
    address lender;
    address collateralToken;      // Address of collateral token
    uint256 collateralAmount;
    uint256 loanAmount;           // Amount of xUSD lent
    uint256 rate;                 // Interest rate per second (InterestLib format)
    uint256 startTime;
    uint256 minimumDuration;
    uint256 callTime;
}

/// @notice Request struct
struct Request {
    address borrower;
    address collateralToken;
    uint256 collateralAmount;
    uint256 minimumDuration;
}

/// @notice Offer struct
struct Offer {
    uint256 requestId;
    address lender;
    uint256 loanAmount;
    uint256 rate;
}

/// @title xLend Events and Errors
interface xLendEE {
    event LoanAccepted(uint256 id, uint256 startTime);
    event LoanCalled(uint256 id, uint256 callTime);
    event LoanOffered(uint256 id, address lender, uint256 loanAmount, uint256 rate);
    event LoanRepaid(uint256 id);
    event LoanRequested(
        uint256 id,
        address borrower,
        address collateralToken,
        uint256 collateralAmount,
        uint256 minimumDuration
    );
    event LoanTransferred(uint256 oldId, uint256 newId, address newLender, uint256 newRate);
    event LoanReclaimed(uint256 id);
    event CollateralWhitelisted(address token, bool whitelisted);
    event FeeBasisPointsUpdated(uint256 oldFee, uint256 newFee);

    error CollateralAmountIsZero();
    error InsufficientCollateralBalance();
    error CollateralNotApproved();
    error CollateralNotWhitelisted();
    error OnlyBorrower();
    error OnlyLender();
    error InvalidRequest();
    error InvalidOffer();
    error InvalidLoan();
    error InsufficientFunds();
    error InsufficientAllowance();
    error InvalidRate();
    error InvalidRepayTimestamp();
    error LoanIsNotCalled();
    error LoanIsCalled();
    error MinimumDurationHasNotPassed();
    error AuctionHasEnded();
    error AuctionHasNotEnded();
    error TransferFailed();
}

/// @title xLend
/// @notice A P2P lending contract using xUSD as loan currency and whitelisted ERC20 tokens as collateral
contract xLend is xLendEE, Ownable {
    using SafeERC20 for IERC20;
    using InterestLib for uint256;

    // ---------- Constants ----------
    uint256 public constant MAX_INTEREST = InterestLib.ONE + InterestLib.ONE_THOUSAND_APY; // ~1000% APY
    uint256 public constant AUCTION_DURATION = 1 days;
    uint256 public constant PAYBACK_BUFFER = 1 minutes;
    uint256 public constant FEE_DENOMINATOR = 10000; // basis points

    // ---------- State ----------
    IERC20 public immutable xUSD;                      // Loan currency
    mapping(address => bool) public isCollateralToken; // Whitelisted collateral tokens

    uint256 public nextLoanId = 0;
    uint256 public nextRequestId = 0;
    uint256 public nextOfferId = 0;
    uint256 public feeBasisPoints; // e.g., 50 = 0.5%
    address public treasury;

    mapping(uint256 => Loan) public loans;
    mapping(uint256 => Request) public requests;
    mapping(uint256 => Offer) public offers;

    // ---------- Constructor ----------
    constructor(address _xUSD, uint256 _feeBasisPoints, address _treasury) Ownable(msg.sender) {
        require(_treasury != address(0), "Invalid treasury");
        require(_feeBasisPoints <= FEE_DENOMINATOR, "Fee too high");
        xUSD = IERC20(_xUSD);
        feeBasisPoints = _feeBasisPoints;
        treasury = _treasury;
    }

    // ---------- Admin Functions ----------
    /// @notice Add or remove a collateral token from the whitelist
    function setCollateralToken(address token, bool whitelisted) external onlyOwner {
        isCollateralToken[token] = whitelisted;
        emit CollateralWhitelisted(token, whitelisted);
    }

    function setFeeBasisPoints(uint256 _feeBasisPoints) external onlyOwner {
        require(_feeBasisPoints <= FEE_DENOMINATOR, "Fee too high");
        uint256 oldFee = feeBasisPoints;
        feeBasisPoints = _feeBasisPoints;
        emit FeeBasisPointsUpdated(oldFee, _feeBasisPoints);
    }

    function setTreasury(address _treasury) external onlyOwner {
        require(_treasury != address(0), "Invalid treasury");
        treasury = _treasury;
    }

    // ---------- Getters ----------
    function getAmountOwed(uint256 loanId, uint256 paybackTime) public view returns (uint256) {
        uint256 loanDuration = paybackTime - loans[loanId].startTime;
        return _calculateAmountOwed(loans[loanId].loanAmount, loans[loanId].rate, loanDuration);
    }

    // ---------- Request ----------
    /// @notice Submit a request for a loan, depositing collateral
    function request(
        address collateralToken,
        uint256 collateralAmount,
        uint256 minimumDuration
    ) external returns (uint256) {
        if (!isCollateralToken[collateralToken]) revert CollateralNotWhitelisted();
        if (collateralAmount == 0) revert CollateralAmountIsZero();

        IERC20 collateral = IERC20(collateralToken);
        if (collateral.balanceOf(msg.sender) < collateralAmount) revert InsufficientCollateralBalance();
        if (collateral.allowance(msg.sender, address(this)) < collateralAmount) revert CollateralNotApproved();

        // Transfer collateral to this contract
        collateral.safeTransferFrom(msg.sender, address(this), collateralAmount);

        uint256 requestId = nextRequestId++;
        requests[requestId] = Request(msg.sender, collateralToken, collateralAmount, minimumDuration);

        emit LoanRequested(requestId, msg.sender, collateralToken, collateralAmount, minimumDuration);
        return requestId;
    }

    /// @notice Cancel a loan request (borrower only)
    function cancelRequest(uint256 requestId) external {
        if (requests[requestId].borrower != msg.sender) revert OnlyBorrower();
        _refundCollateral(requestId);
        delete requests[requestId];
    }

    // ---------- Offer ----------
    /// @notice Submit a loan offer for a request
    function offer(uint256 requestId, uint256 loanAmount, uint256 rate) external returns (uint256) {
        Request storage req = requests[requestId];
        if (req.borrower == address(0)) revert InvalidRequest();

        if (xUSD.balanceOf(msg.sender) < loanAmount) revert InsufficientFunds();
        if (xUSD.allowance(msg.sender, address(this)) < loanAmount) revert InsufficientAllowance();
        if (rate <= InterestLib.ONE || rate > MAX_INTEREST) revert InvalidRate();

        uint256 offerId = nextOfferId++;
        offers[offerId] = Offer(requestId, msg.sender, loanAmount, rate);

        emit LoanOffered(requestId, msg.sender, loanAmount, rate);
        return offerId;
    }

    /// @notice Cancel a loan offer (lender only)
    function cancelOffer(uint256 offerId) external {
        if (offers[offerId].lender != msg.sender) revert OnlyLender();
        delete offers[offerId];
    }

    // ---------- Accept ----------
    /// @notice Accept a loan offer (borrower only)
    function accept(uint256 offerId) external returns (uint256) {
        Offer storage off = offers[offerId];
        uint256 requestId = off.requestId;
        Request storage req = requests[requestId];

        if (req.borrower != msg.sender) revert OnlyBorrower();
        if (off.lender == address(0)) revert InvalidOffer();

        uint256 loanId = nextLoanId++;
        loans[loanId] = Loan({
            borrower: req.borrower,
            lender: off.lender,
            collateralToken: req.collateralToken,
            collateralAmount: req.collateralAmount,
            loanAmount: off.loanAmount,
            rate: off.rate,
            startTime: block.timestamp,
            minimumDuration: req.minimumDuration,
            callTime: 0
        });

        xUSD.safeTransferFrom(off.lender, req.borrower, off.loanAmount);

        // Invalidate request and offer
        delete requests[requestId];
        delete offers[offerId];

        emit LoanAccepted(loanId, block.timestamp);
        return loanId;
    }

    // ---------- Call ----------
    /// @notice Call a loan (lender only) – starts the dutch auction
    function call(uint256 loanId) external {
        Loan storage loan = loans[loanId];
        if (loan.borrower == address(0)) revert InvalidLoan();
        if (loan.lender != msg.sender) revert OnlyLender();
        if (block.timestamp < loan.startTime + loan.minimumDuration) revert MinimumDurationHasNotPassed();
        if (loan.callTime != 0) revert LoanIsCalled();

        loan.callTime = block.timestamp;
        emit LoanCalled(loanId, block.timestamp);
    }

    // ---------- Repay ----------
    /// @notice Repay a loan (borrower only)
    /// @param repayTimestamp The time at which repayment is considered (must be ≤ current time + buffer)
    function repay(uint256 loanId, uint256 repayTimestamp) external {
        Loan storage loan = loans[loanId];
        if (loan.borrower != msg.sender) revert OnlyBorrower();

        // Validate timestamp
        if (loan.callTime == 0) {
            // Loan Not called – repayTimestamp must be within PAYBACK_BUFFER of current time
            if (repayTimestamp + PAYBACK_BUFFER < block.timestamp) revert InvalidRepayTimestamp();
        } else {
            // Loan Called – must repay at exactly callTime
            if (loan.callTime != repayTimestamp) revert InvalidRepayTimestamp();
        }

        uint256 amountOwed = getAmountOwed(loanId, repayTimestamp);
        uint256 principal = loan.loanAmount;
        uint256 interest = amountOwed - principal;
        uint256 fee = (interest * feeBasisPoints) / FEE_DENOMINATOR;
        uint256 lenderAmount = principal + (interest - fee);

        // Pull total owed from borrower
        xUSD.safeTransferFrom(msg.sender, address(this), amountOwed);

        xUSD.safeTransfer(loan.lender, lenderAmount);
        if (fee > 0) {
            xUSD.safeTransfer(treasury, fee);
        }

        // Return collateral to borrower
        IERC20(loan.collateralToken).safeTransfer(msg.sender, loan.collateralAmount);

        delete loans[loanId];
        emit LoanRepaid(loanId);
    }

    // ---------- Transfer (Dutch Auction) ----------
    /// @notice Transfer a called loan to a new lender at a discounted rate
    /// @param loanId The loan being auctioned
    /// @param newRate The rate the new lender offers (must be ≤ current auction rate)
    function transfer(uint256 loanId, uint256 newRate) external {
        Loan storage loan = loans[loanId];
        if (loan.borrower == address(0)) revert InvalidLoan();
        if (loan.callTime == 0) revert LoanIsNotCalled();
        if (block.timestamp > loan.callTime + AUCTION_DURATION) revert AuctionHasEnded();

        // Current auction rate declines linearly from MAX_INTEREST to 0 over AUCTION_DURATION
        uint256 currentAuctionRate = (block.timestamp - loan.callTime) * MAX_INTEREST / AUCTION_DURATION;
        if (newRate > currentAuctionRate) revert InvalidRate();

        uint256 amountOwed = getAmountOwed(loanId, loan.callTime);

        uint256 newLoanId = nextLoanId++;
        loans[newLoanId] = Loan({
            borrower: loan.borrower,
            lender: msg.sender,
            collateralToken: loan.collateralToken,
            collateralAmount: loan.collateralAmount,
            loanAmount: amountOwed,
            rate: newRate,
            startTime: block.timestamp,
            minimumDuration: 0,
            callTime: 0
        });

        // Transfer xUSD from new lender to old lender
        xUSD.safeTransferFrom(msg.sender, loan.lender, amountOwed);

        // Invalidate old loan
        delete loans[loanId];

        emit LoanTransferred(loanId, newLoanId, msg.sender, newRate);
    }

    // ---------- Reclaim ----------
    /// @notice After auction ends, lender can reclaim the collateral if no one bought the loan
    function reclaim(uint256 loanId) external {
        Loan storage loan = loans[loanId];
        if (loan.borrower == address(0)) revert InvalidLoan();
        if (loan.lender != msg.sender) revert OnlyLender();
        if (loan.callTime == 0) revert LoanIsNotCalled();
        if (block.timestamp <= loan.callTime + AUCTION_DURATION) revert AuctionHasNotEnded();

        // Transfer collateral to lender
        IERC20(loan.collateralToken).safeTransfer(msg.sender, loan.collateralAmount);

        // Delete loan
        delete loans[loanId];
        emit LoanReclaimed(loanId);
    }

    // ---------- Internal ----------
    function _calculateAmountOwed(uint256 loanAmount, uint256 rate, uint256 duration) internal pure returns (uint256) {
        uint256 interestMultiplier = rate.pow(duration);
        return loanAmount * interestMultiplier / InterestLib.ONE;
    }

    function _refundCollateral(uint256 requestId) internal {
        Request storage req = requests[requestId];
        IERC20(req.collateralToken).safeTransfer(req.borrower, req.collateralAmount);
    }
}