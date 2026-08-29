import express from 'express';
import dotenv from 'dotenv';
import { securityHeaders, corsConfig, compress, apiLimiter, authLimiter, xssProtection, sanitizeInput, detectSuspiciousActivity } from './middleware/security';
import { authenticate, authorizeAdmin, adminRouteProtection } from './middleware/auth';
import { prisma, connectDB } from './config/database';
import { redisClient, connectRedis } from './config/redis';
import { backupService } from './services/backupService';
import routes from './routes';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Connect to databases
connectDB();
connectRedis();

// Security middleware
app.use(securityHeaders);
app.use(corsConfig);
app.use(compress);
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));
app.use(xssProtection);
app.use(sanitizeInput);
app.use(detectSuspiciousActivity);

// Rate limiting
app.use('/api', apiLimiter);
app.use('/api/auth', authLimiter);

// Static files for uploads
app.use('/uploads', express.static('uploads'));

// Routes
app.use('/api/auth', routes.authRoutes);
app.use('/api/users', authenticate, routes.userRoutes);
app.use('/api/products', routes.productRoutes);
app.use('/api/cart', authenticate, routes.cartRoutes);
app.use('/api/orders', authenticate, routes.orderRoutes);
app.use('/api/admin', authenticate, authorizeAdmin, adminRouteProtection, routes.adminRoutes);

// Health check
app.get('/health', (req, res) => {
  res.json({ 
    status: 'healthy', 
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV
  });
});

// Error handling middleware
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('Error:', err);
  res.status(err.status || 500).json({
    error: err.message || 'Internal server error'
  });
});

// Start backup scheduler
if (process.env.NODE_ENV === 'production') {
  backupService.startScheduledBackups();
}

// Start server
app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
  console.log(`📊 Environment: ${process.env.NODE_ENV}`);
});

export default app;