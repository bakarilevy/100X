import jwt from "jsonwebtoken";
import { ENV } from "../utils/env.js";
import { DatabaseUtils } from "../models/database.js";


export const generateToken = (userId, isRefreshToken = false, expiresIn = null) => {
  const secret = isRefreshToken ? ENV.REFRESH_TOKEN_SECRET : ENV.ACCESS_TOKEN_SECRET;
  
  // Default expiration times
  if (!expiresIn) {
    expiresIn = isRefreshToken ? "7d" : "1h";
  }
  
  const token = jwt.sign(
    { userId, type: isRefreshToken ? "refresh" : "access" },
    secret,
    { expiresIn }
  );
  
  return token;
};

// Verify token
export const verifyToken = (token, isRefreshToken = false) => {
  try {
    const secret = isRefreshToken ? ENV.REFRESH_TOKEN_SECRET : ENV.ACCESS_TOKEN_SECRET;
    const decoded = jwt.verify(token, secret);
    return decoded;
  } catch (error) {
    console.error("Token verification failed:", error.message);
    return null;
  }
};

// Authentication middleware (protects routes)
export const authenticate = (req, res, next) => {
  try {
    // Get token from cookies or Authorization header
    let token = req.cookies.accessToken;
    
    if (!token && req.headers.authorization) {
      const authHeader = req.headers.authorization;
      if (authHeader.startsWith("Bearer ")) {
        token = authHeader.substring(7);
      }
    }

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    // Verify token
    const decoded = verifyToken(token);
    
    if (!decoded) {
      return res.status(401).json({
        success: false,
        message: "Invalid or expired token",
      });
    }

    // Attach userId to request
    req.userId = decoded.userId;
    next();

  } catch (error) {
    console.error("Authentication middleware error:", error);
    res.status(500).json({
      success: false,
      message: "Internal Server Error",
    });
  }
};

// Role-based authorization middleware
export const authorize = (...roles) => {
  return async (req, res, next) => {
    const userId = req.userId;

    try {
      if (!userId) {
        return res.status(401).json({
          success: false,
          message: "Authentication required",
        });
      }

      const user = await DatabaseUtils.getUserById(userId);

      if(user.role !== "admin") {
        return res.status(403).json({
            success: false,
            message: "Admin access required",
        });
      }
      
      next();
      
    } catch (error) {
      console.error("auth.middleware authorize error:", error);
      res.status(500).json({
        success: false,
        message: "Internal Server Error",
      });
    }
  };
};