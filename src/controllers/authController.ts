import { Request, Response } from 'express';
import { prisma } from '../config/database';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { emailService } from '../services/emailService';
import { redisClient } from '../config/redis';

export class AuthController {
  // Register user
  static async register(req: Request, res: Response) {
    try {
      const { email, phone, fullName, password } = req.body;
      
      // Check if user exists
      const existingUser = await prisma.user.findFirst({
        where: {
          OR: [{ email }, { phone }]
        }
      });
      
      if (existingUser) {
        return res.status(400).json({ error: 'User already exists with this email or phone' });
      }
      
      // Hash password
      const hashedPassword = await bcrypt.hash(password, 12);
      
      // Generate verification code
      const verificationCode = Math.floor(100000 + Math.random() * 900000).toString();
      
      // Create user
      const user = await prisma.user.create({
        data: {
          email,
          phone,
          fullName,
          password: hashedPassword,
          verificationCode,
          verificationExpiry: new Date(Date.now() + 10 * 60 * 1000), // 10 minutes
          profile: {
            create: {}
          },
          cart: {
            create: {}
          }
        }
      });
      
      // Send verification email
      await emailService.sendVerificationEmail(email, verificationCode);
      
      // Generate tokens
      const accessToken = jwt.sign(
        { id: user.id, email: user.email },
        process.env.JWT_SECRET || 'secret',
        { expiresIn: process.env.JWT_EXPIRY || '7d' }
      );
      
      const refreshToken = jwt.sign(
        { id: user.id },
        process.env.JWT_REFRESH_SECRET || 'refresh-secret',
        { expiresIn: process.env.JWT_REFRESH_EXPIRY || '30d' }
      );
      
      // Store refresh token in Redis
      await redisClient.setex(
        `refresh:${user.id}`,
        30 * 24 * 60 * 60, // 30 days
        refreshToken
      );
      
      res.status(201).json({
        message: 'Registration successful. Please verify your email.',
        user: {
          id: user.id,
          email: user.email,
          phone: user.phone,
          fullName: user.fullName,
          isVerified: user.isVerified
        },
        accessToken,
        refreshToken
      });
    } catch (error) {
      console.error('Registration error:', error);
      res.status(500).json({ error: 'Registration failed' });
    }
  }
  
  // Verify email
  static async verifyEmail(req: Request, res: Response) {
    try {
      const { email, code } = req.body;
      
      const user = await prisma.user.findUnique({
        where: { email }
      });
      
      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }
      
      if (user.isVerified) {
        return res.status(400).json({ error: 'Email already verified' });
      }
      
      if (user.verificationCode !== code) {
        return res.status(400).json({ error: 'Invalid verification code' });
      }
      
      if (user.verificationExpiry && new Date() > user.verificationExpiry) {
        return res.status(400).json({ error: 'Verification code expired' });
      }
      
      // Update user
      await prisma.user.update({
        where: { id: user.id },
        data: {
          isVerified: true,
          verificationCode: null,
          verificationExpiry: null
        }
      });
      
      res.json({ message: 'Email verified successfully' });
    } catch (error) {
      res.status(500).json({ error: 'Verification failed' });
    }
  }
  
  // Login
  static async login(req: Request, res: Response) {
    try {
      const { emailOrPhone, password } = req.body;
      
      const user = await prisma.user.findFirst({
        where: {
          OR: [
            { email: emailOrPhone },
            { phone: emailOrPhone }
          ]
        }
      });
      
      if (!user) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }
      
      const isValidPassword = await bcrypt.compare(password, user.password);
      if (!isValidPassword) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }
      
      if (user.isBanned) {
        return res.status(403).json({ error: 'Account banned', reason: user.bannedReason });
      }
      
      // Generate tokens
      const accessToken = jwt.sign(
        { id: user.id, email: user.email },
        process.env.JWT_SECRET || 'secret',
        { expiresIn: process.env.JWT_EXPIRY || '7d' }
      );
      
      const refreshToken = jwt.sign(
        { id: user.id },
        process.env.JWT_REFRESH_SECRET || 'refresh-secret',
        { expiresIn: process.env.JWT_REFRESH_EXPIRY || '30d' }
      );
      
      // Store refresh token
      await redisClient.setex(
        `refresh:${user.id}`,
        30 * 24 * 60 * 60,
        refreshToken
      );
      
      res.json({
        message: 'Login successful',
        user: {
          id: user.id,
          email: user.email,
          phone: user.phone,
          fullName: user.fullName,
          role: user.role,
          isVerified: user.isVerified
        },
        accessToken,
        refreshToken
      });
    } catch (error) {
      res.status(500).json({ error: 'Login failed' });
    }
  }
  
  // Refresh token
  static async refreshToken(req: Request, res: Response) {
    try {
      const { refreshToken } = req.body;
      
      if (!refreshToken) {
        return res.status(401).json({ error: 'Refresh token required' });
      }
      
      const decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET || 'refresh-secret') as any;
      
      const storedToken = await redisClient.get(`refresh:${decoded.id}`);
      if (storedToken !== refreshToken) {
        return res.status(401).json({ error: 'Invalid refresh token' });
      }
      
      const user = await prisma.user.findUnique({
        where: { id: decoded.id }
      });
      
      if (!user) {
        return res.status(401).json({ error: 'User not found' });
      }
      
      const newAccessToken = jwt.sign(
        { id: user.id, email: user.email },
        process.env.JWT_SECRET || 'secret',
        { expiresIn: process.env.JWT_EXPIRY || '7d' }
      );
      
      res.json({ accessToken: newAccessToken });
    } catch (error) {
      res.status(401).json({ error: 'Invalid refresh token' });
    }
  }
  
  // Forgot password
  static async forgotPassword(req: Request, res: Response) {
    try {
      const { email } = req.body;
      
      const user = await prisma.user.findUnique({
        where: { email }
      });
      
      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }
      
      const resetToken = jwt.sign(
        { id: user.id },
        process.env.JWT_SECRET || 'secret',
        { expiresIn: '1h' }
      );
      
      await emailService.sendPasswordResetEmail(email, resetToken);
      
      // Store reset token
      await redisClient.setex(
        `reset:${user.id}`,
        3600, // 1 hour
        resetToken
      );
      
      res.json({ message: 'Password reset email sent' });
    } catch (error) {
      res.status(500).json({ error: 'Failed to send reset email' });
    }
  }
  
  // Reset password
  static async resetPassword(req: Request, res: Response) {
    try {
      const { token, newPassword } = req.body;
      
      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secret') as any;
      
      const storedToken = await redisClient.get(`reset:${decoded.id}`);
      if (storedToken !== token) {
        return res.status(400).json({ error: 'Invalid or expired reset token' });
      }
      
      const hashedPassword = await bcrypt.hash(newPassword, 12);
      
      await prisma.user.update({
        where: { id: decoded.id },
        data: { password: hashedPassword }
      });
      
      await redisClient.del(`reset:${decoded.id}`);
      
      res.json({ message: 'Password reset successful' });
    } catch (error) {
      res.status(400).json({ error: 'Invalid or expired reset token' });
    }
  }
  
  // Logout
  static async logout(req: Request, res: Response) {
    try {
      const userId = (req as any).user.id;
      await redisClient.del(`refresh:${userId}`);
      res.json({ message: 'Logged out successfully' });
    } catch (error) {
      res.status(500).json({ error: 'Logout failed' });
    }
  }
}