import jwt from 'jsonwebtoken';
import { redisClient } from '../config/redis';

interface TokenPayload {
  id: string;
  email?: string;
  role?: string;
}

export class JWTService {
  private static readonly ACCESS_SECRET = process.env.JWT_SECRET || 'access-secret';
  private static readonly REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'refresh-secret';
  private static readonly ACCESS_EXPIRY = process.env.JWT_EXPIRY || '7d';
  private static readonly REFRESH_EXPIRY = process.env.JWT_REFRESH_EXPIRY || '30d';

  static generateAccessToken(payload: TokenPayload): string {
    return jwt.sign(payload, this.ACCESS_SECRET, { expiresIn: this.ACCESS_EXPIRY });
  }

  static generateRefreshToken(payload: TokenPayload): string {
    return jwt.sign(payload, this.REFRESH_SECRET, { expiresIn: this.REFRESH_EXPIRY });
  }

  static async verifyAccessToken(token: string): Promise<TokenPayload> {
    try {
      const decoded = jwt.verify(token, this.ACCESS_SECRET) as TokenPayload;
      
      // Check if token is blacklisted
      const isBlacklisted = await redisClient.get(`blacklist:${token}`);
      if (isBlacklisted) {
        throw new Error('Token has been revoked');
      }
      
      return decoded;
    } catch (error) {
      throw new Error('Invalid or expired token');
    }
  }

  static async verifyRefreshToken(token: string): Promise<TokenPayload> {
    try {
      const decoded = jwt.verify(token, this.REFRESH_SECRET) as TokenPayload;
      return decoded;
    } catch (error) {
      throw new Error('Invalid or expired refresh token');
    }
  }

  static async blacklistToken(token: string, expiry: number): Promise<void> {
    // Store token in Redis blacklist until it expires
    await redisClient.setex(`blacklist:${token}`, Math.floor(expiry / 1000), 'revoked');
  }

  static decodeToken(token: string): TokenPayload | null {
    try {
      return jwt.decode(token) as TokenPayload;
    } catch {
      return null;
    }
  }
}

export default JWTService;