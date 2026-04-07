import { ENV } from "../utils/env.js";
import { redis } from "../utils/redis.js";
import { verifyMessage } from "ethers";
import { DatabaseUtils } from "../models/database.js";
import { generateToken, verifyToken } from "../middlewares/auth.middleware.js";

const MESSAGE_PREFIX = ENV.AUTH_MESSAGE_PREFIX;
const NONCE_EXPIRY = 300;

export const getNonce = async (req, res) => {
  try {
    const nonce = Math.floor(Math.random() * 1000000).toString();
    const message = `${MESSAGE_PREFIX}${nonce}`;

    await redis.setex(`nonce:${nonce}`, NONCE_EXPIRY, 'valid');
    res.json({ success: true, message, nonce });
  } catch (error) {
    console.error('Error in getNonce:', error);
    res.status(500).json({ success: false, error: 'Internal Server Error' });
  }
};

export const walletLogin = async (req, res) => {
  try {
    const { address, signature, message } = req.body;

    if (!address || !signature || !message) {
      return res.status(400).json({ success: false, error: 'Missing required fields' });
    }

    const nonce = message.replace(MESSAGE_PREFIX, '');
    const stored = await redis.get(`nonce:${nonce}`);
    if (!stored) {
      return res.status(401).json({ success: false, error: 'Invalid or expired nonce' });
    }
    await redis.del(`nonce:${nonce}`);

    let recoveredAddress;
    try {
      recoveredAddress = verifyMessage(message, signature);
    } catch (err) {
      return res.status(401).json({ success: false, error: 'Signature verification failed' });
    }

    if (recoveredAddress.toLowerCase() !== address.toLowerCase()) {
      return res.status(401).json({ success: false, error: 'Signature does not match address' });
    }

    let user = await DatabaseUtils.getUserByWallet(address);
    if (!user) {
      user = await DatabaseUtils.createUser(address);
    }

    // Generate tokens
    const accessToken = generateToken(user.id);
    const refreshToken = generateToken(user.id, true);

    // Set httpOnly cookies
    res.cookie('accessToken', accessToken, {
      maxAge: 30 * 60 * 1000, // 30 minutes
      httpOnly: true,
      sameSite: ENV.NODE_ENV === 'production' ? 'strict' : 'lax',
      secure: ENV.NODE_ENV === 'production',
      path: '/',
    });

    res.cookie('refreshToken', refreshToken, {
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
      httpOnly: true,
      sameSite: 'strict',
      secure: ENV.NODE_ENV === 'production',
      path: '/',
    });

    // Return user only (no token)
    res.json({
      success: true,
      user: {
        id: user.id,
        role: user.role,
        walletAddress: user.walletAddress,
      },
      token: accessToken,
    });
  } catch (error) {
    console.error('Error in auth.controller walletLogin:', error);
    res.status(500).json({ success: false, error: 'Internal Server Error' });
  }
};

export const refreshToken = async (req, res) => {
  try {
    const refreshToken = req.cookies.refreshToken;
    if (!refreshToken) {
      return res.status(401).json({ success: false, error: 'No refresh token' });
    }

    const decoded = verifyToken(refreshToken, true);
    if (!decoded) {
      return res.status(401).json({ success: false, error: 'Invalid refresh token' });
    }

    const user = await DatabaseUtils.getUserById(decoded.userId);
    if (!user) {
      return res.status(401).json({ success: false, error: 'User not found' });
    }

    const newAccessToken = generateToken(user.id);

    res.cookie('accessToken', newAccessToken, {
      maxAge: 30 * 60 * 1000,
      httpOnly: true,
      sameSite: ENV.NODE_ENV === 'production' ? 'strict' : 'lax',
      secure: ENV.NODE_ENV === 'production',
      path: '/',
    });

    res.json({ success: true });
  } catch (error) {
    console.error('Error in refreshToken:', error);
    res.status(500).json({ success: false, error: 'Internal Server Error' });
  }
};

export const getMe = async (req, res) => {
  try {
    const userId = req.userId; // Find user from authenticate middleware
    const user = await DatabaseUtils.getUserById(userId);
    if (!user) {
      return res.status(404).json({ success: false, error: 'User not found' });
    }
    const accessToken = generateToken(user.id);
    res.json({
      success: true,
      user: {
        id: user.id,
        role: user.role,
        walletAddress: user.walletAddress,
      },
      token: accessToken,
    });
  } catch (error) {
    console.error('Error in getMe:', error);
    res.status(500).json({ success: false, error: 'Internal Server Error' });
  }
};

export const logout = async (req, res) => {
  res.clearCookie('accessToken', { path: '/' });
  res.clearCookie('refreshToken', { path: '/' });
  // TODO: blacklist refresh token in Redis
  res.json({ success: true });
};