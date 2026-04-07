import { Router } from "express";
import { authenticate, authorize } from "../middlewares/auth.middleware.js";
import {
    depositCollateralAndMintXUSD,
    redeemCollateralForXUSD,
    cdpLiquidate,
    getHealthFactor,
    xLendRequest,
    xLendCancelRequest,
    xLendOffer,
    xLendCancelOffer,
    xLendAccept,
    xLendCall,
    xLendRepay,
    xLendTransfer,
    xLendReclaim,
    xLendGetLoan,
    xLendGetAmountOwed,
    xLendGetOffer,
    addCollateralToCDP,
    addCollateralToXLend,
    removeCollateralFromCDP,
    removeCollateralFromXLend,
} from "../controllers/evm.controller.js";


const router = Router();

router.use(authenticate);

// xUSD
router.post('/xusd/mint', depositCollateralAndMintXUSD);
router.post('/xusd/burn', redeemCollateralForXUSD);
router.post('/xusd/liquidate', cdpLiquidate);
router.get('/xusd/health/:address', getHealthFactor);

// Requests
router.post('/xlend/requests', xLendRequest);
router.delete('/xlend/requests/:requestId', xLendCancelRequest);

// Offers
router.post('/xlend/offers', xLendOffer);
router.delete('/xlend/offers/:offerId', xLendCancelOffer);
router.post('/xlend/offers/:offerId/accept', xLendAccept);

// Loans
router.post('/xlend/loans/:loanId/call', xLendCall);
router.post('/xlend/loans/:loanId/repay', xLendRepay);
router.post('/xlend/loans/:loanId/transfer', xLendTransfer);
router.post('/xlend/loans/:loanId/reclaim', xLendReclaim);

// Read-only
router.get('/xlend/loans/:loanId', xLendGetLoan);
router.get('/xlend/loans/:loanId/owed/:paybackTime', xLendGetAmountOwed);
router.get('/xlend/offers/:offerId', xLendGetOffer);

router.post('/collateral/cdp/add', authorize('admin'), addCollateralToCDP);
router.post('/collateral/cdp/remove', authorize('admin'), removeCollateralFromCDP);
router.post('/collateral/xlend/add', authorize('admin'), addCollateralToXLend);
router.post('/collateral/xlend/remove', authorize('admin'), removeCollateralFromXLend);

export default router;