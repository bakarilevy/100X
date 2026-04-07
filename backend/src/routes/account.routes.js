import { Router } from "express";
import { 
    requestWithdrawal,
    checkDeposit,
    getDeposits,
    getUserBalance,
    getUsersTransactions,
} from "../controllers/account.controller.js";
import { authenticate } from "../middlewares/auth.middleware.js";


const router = Router();

router.post('/withdrawals', authenticate, requestWithdrawal);
router.get('/deposits',authenticate, getDeposits);
router.get('/deposits/:txHash', checkDeposit);
router.get('/transactions', authenticate, getUsersTransactions);
router.get('/balance', authenticate, getUserBalance);

export default router;