import { Router } from "express";
import { 
    getNonce,
    walletLogin,
    refreshToken,
    getMe,
    logout
} from "../controllers/auth.controller.js";
import { authenticate } from "../middlewares/auth.middleware.js";


const router = Router();

router.get('/nonce', getNonce);
router.post('/wallet', walletLogin);
router.post('/refresh', refreshToken);
router.get('/me', authenticate, getMe);
router.post('/logout', logout);

export default router;