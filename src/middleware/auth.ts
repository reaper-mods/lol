import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { prisma } from '../config/database';

interface AuthRequest extends Request {
  user?: any;
}

export const authenticate = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    
    if (!token) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secret') as any;
    const user = await prisma.user.findUnique({
      where: { id: decoded.id },
      include: { profile: true }
    });
    
    if (!user) {
      return res.status(401).json({ error: 'User not found' });
    }
    
    if (user.isBanned) {
      return res.status(403).json({ error: 'User is banned', reason: user.bannedReason });
    }
    
    req.user = user;
    next();
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      return res.status(401).json({ error: 'Token expired' });
    }
    if (error instanceof jwt.JsonWebTokenError) {
      return res.status(401).json({ error: 'Invalid token' });
    }
    return res.status(500).json({ error: 'Authentication error' });
  }
};

export const authorizeAdmin = (req: AuthRequest, res: Response, next: NextFunction) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  
  if (req.user.role !== 'ADMIN' && req.user.role !== 'SUPER_ADMIN') {
    return res.status(403).json({ error: 'Admin access required' });
  }
  
  next();
};

export const authorizeSuperAdmin = (req: AuthRequest, res: Response, next: NextFunction) => {
  if (!req.user || req.user.role !== 'SUPER_ADMIN') {
    return res.status(403).json({ error: 'Super admin access required' });
  }
  next();
};

export const checkVerification = (req: AuthRequest, res: Response, next: NextFunction) => {
  if (!req.user.isVerified) {
    return res.status(403).json({ error: 'Please verify your email first' });
  }
  next();
};

// Admin route protection with additional security
export const adminRouteProtection = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    // Check if admin IP is whitelisted
    const adminIPs = process.env.ADMIN_IPS?.split(',') || [];
    const clientIP = req.ip || req.headers['x-forwarded-for'] as string;
    
    if (adminIPs.length > 0 && !adminIPs.includes(clientIP)) {
      return res.status(403).json({ error: 'Access denied from this IP' });
    }
    
    // Check for admin secret key in headers
    const adminKey = req.headers['x-admin-key'];
    if (adminKey !== process.env.ADMIN_SECRET_KEY) {
      return res.status(403).json({ error: 'Invalid admin key' });
    }
    
    next();
  } catch (error) {
    res.status(500).json({ error: 'Admin route protection error' });
  }
};