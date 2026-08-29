import rateLimit from 'express-rate-limit';
import { Request, Response } from 'express';

// General API rate limiter
export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // 100 requests per window
  message: {
    success: false,
    error: 'Too many requests, please try again later.'
  },
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: false,
  skipFailedRequests: false,
  keyGenerator: (req: Request): string => {
    return req.ip || req.headers['x-forwarded-for'] as string || 'unknown';
  },
  handler: (req: Request, res: Response) => {
    res.status(429).json({
      success: false,
      error: 'Too many requests, please try again after 15 minutes.'
    });
  }
});

// Strict rate limiter for authentication endpoints
export const authLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 5, // 5 requests per hour
  message: {
    success: false,
    error: 'Too many authentication attempts, please try again later.'
  },
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req: Request): string => {
    return req.ip || req.headers['x-forwarded-for'] as string || 'unknown';
  }
});

// Admin rate limiter (stricter)
export const adminLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 50, // 50 requests per 15 minutes
  message: {
    success: false,
    error: 'Too many admin requests, please try again later.'
  },
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req: Request): string => {
    return req.ip || req.headers['x-forwarded-for'] as string || 'unknown';
  }
});

// File upload rate limiter
export const uploadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 10, // 10 uploads per hour
  message: {
    success: false,
    error: 'Too many uploads, please try again later.'
  },
  standardHeaders: true,
  legacyHeaders: false
});

// Password reset rate limiter
export const passwordResetLimiter = rateLimit({
  windowMs: 24 * 60 * 60 * 1000, // 24 hours
  max: 3, // 3 reset attempts per day
  message: {
    success: false,
    error: 'Too many password reset attempts. Please try again tomorrow.'
  },
  standardHeaders: true,
  legacyHeaders: false
});

// Order rate limiter (prevent spam orders)
export const orderLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 20, // 20 orders per hour
  message: {
    success: false,
    error: 'Too many orders placed. Please wait before placing more orders.'
  },
  standardHeaders: true,
  legacyHeaders: false
});

// Wishlist rate limiter
export const wishlistLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 50, // 50 wishlist actions per hour
  message: {
    success: false,
    error: 'Too many wishlist actions. Please slow down.'
  },
  standardHeaders: true,
  legacyHeaders: false
});

// Review rate limiter
export const reviewLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 10, // 10 reviews per hour
  message: {
    success: false,
    error: 'Too many reviews submitted. Please wait before submitting more.'
  },
  standardHeaders: true,
  legacyHeaders: false
});

// Export combined rate limiters
export const rateLimiters = {
  api: apiLimiter,
  auth: authLimiter,
  admin: adminLimiter,
  upload: uploadLimiter,
  passwordReset: passwordResetLimiter,
  order: orderLimiter,
  wishlist: wishlistLimiter,
  review: reviewLimiter
};