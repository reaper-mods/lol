import { Request, Response } from 'express';
import { prisma } from '../config/database';
import { startOfDay, subDays, subMonths, startOfMonth } from 'date-fns';

export class AdminController {
  // Get dashboard stats
  static async getDashboardStats(req: Request, res: Response) {
    try {
      const { period = '7days' } = req.query;
      
      let startDate: Date;
      switch (period) {
        case 'today':
          startDate = startOfDay(new Date());
          break;
        case '7days':
          startDate = subDays(new Date(), 7);
          break;
        case '30days':
          startDate = subDays(new Date(), 30);
          break;
        case 'month':
          startDate = startOfMonth(new Date());
          break;
        default:
          startDate = subDays(new Date(), 30);
      }
      
      const [
        totalUsers,
        totalOrders,
        totalRevenue,
        totalProducts,
        recentOrders,
        topProducts,
        salesData,
        ordersByStatus
      ] = await Promise.all([
        prisma.user.count(),
        prisma.order.count({
          where: {
            status: { not: 'CANCELLED' }
          }
        }),
        prisma.order.aggregate({
          where: {
            status: { not: 'CANCELLED' },
            createdAt: { gte: startDate }
          },
          _sum: { totalAmount: true }
        }),
        prisma.product.count(),
        prisma.order.findMany({
          take: 10,
          orderBy: { createdAt: 'desc' },
          include: {
            user: {
              select: { fullName: true }
            }
          }
        }),
        prisma.orderItem.groupBy({
          by: ['productId'],
          _sum: { quantity: true },
          orderBy: { _sum: { quantity: 'desc' } },
          take: 10
        }),
        prisma.order.groupBy({
          by: ['status'],
          _count: true
        }),
        prisma.order.groupBy({
          by: ['status'],
          _count: true
        })
      ]);
      
      // Get top product details
      const topProductIds = topProducts.map(p => p.productId);
      const topProductDetails = await prisma.product.findMany({
        where: { id: { in: topProductIds } },
        select: { id: true, name: true, price: true, images: true }
      });
      
      const topProductsWithDetails = topProducts.map(p => {
        const details = topProductDetails.find(d => d.id === p.productId);
        return {
          ...p,
          product: details
        };
      });
      
      // Get daily sales for chart
      const dailySales = await prisma.$queryRaw`
        SELECT 
          DATE(created_at) as date,
          SUM(total_amount) as revenue,
          COUNT(*) as orders
        FROM orders
        WHERE created_at >= ${startDate}
        AND status != 'CANCELLED'
        GROUP BY DATE(created_at)
        ORDER BY date DESC
      `;
      
      res.json({
        stats: {
          totalUsers,
          totalOrders,
          totalRevenue: totalRevenue._sum.totalAmount || 0,
          totalProducts
        },
        recentOrders,
        topProducts: topProductsWithDetails,
        salesData: dailySales,
        ordersByStatus: ordersByStatus.reduce((acc, curr) => {
          acc[curr.status] = curr._count;
          return acc;
        }, {})
      });
    } catch (error) {
      console.error('Dashboard stats error:', error);
      res.status(500).json({ error: 'Failed to fetch dashboard stats' });
    }
  }
  
  // Get sales report
  static async getSalesReport(req: Request, res: Response) {
    try {
      const { startDate, endDate } = req.query;
      
      const start = startDate ? new Date(startDate as string) : subDays(new Date(), 30);
      const end = endDate ? new Date(endDate as string) : new Date();
      
      const orders = await prisma.order.findMany({
        where: {
          createdAt: {
            gte: start,
            lte: end
          },
          status: { not: 'CANCELLED' }
        },
        include: {
          user: {
            select: { fullName: true, email: true }
          },
          items: {
            include: {
              product: {
                select: { name: true }
              }
            }
          }
        },
        orderBy: { createdAt: 'desc' }
      });
      
      const summary = {
        totalOrders: orders.length,
        totalRevenue: orders.reduce((sum, order) => sum + order.totalAmount, 0),
        averageOrderValue: orders.length > 0
          ? orders.reduce((sum, order) => sum + order.totalAmount, 0) / orders.length
          : 0,
        totalItems: orders.reduce((sum, order) => 
          sum + order.items.reduce((s, item) => s + item.quantity, 0), 0
        )
      };
      
      res.json({
        period: { start, end },
        summary,
        orders
      });
    } catch (error) {
      res.status(500).json({ error: 'Failed to generate sales report' });
    }
  }
  
  // Admin: Get all users with filters
  static async getUsers(req: Request, res: Response) {
    try {
      const {
        page = 1,
        limit = 20,
        search,
        role,
        isVerified,
        isBanned,
        sortBy = 'createdAt',
        sortOrder = 'desc'
      } = req.query;
      
      const skip = (Number(page) - 1) * Number(limit);
      
      const where: any = {};
      
      if (search) {
        where.OR = [
          { email: { contains: search as string, mode: 'insensitive' } },
          { fullName: { contains: search as string, mode: 'insensitive' } },
          { phone: { contains: search as string } }
        ];
      }
      
      if (role) where.role = role;
      if (isVerified !== undefined) where.isVerified = isVerified === 'true';
      if (isBanned !== undefined) where.isBanned = isBanned === 'true';
      
      const [users, total] = await Promise.all([
        prisma.user.findMany({
          where,
          include: {
            profile: true,
            _count: {
              select: { orders: true }
            }
          },
          orderBy: {
            [sortBy as string]: sortOrder
          },
          skip,
          take: Number(limit)
        }),
        prisma.user.count({ where })
      ]);
      
      res.json({
        users,
        pagination: {
          page: Number(page),
          limit: Number(limit),
          total,
          totalPages: Math.ceil(total / Number(limit))
        }
      });
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch users' });
    }
  }
  
  // Admin: Get user details
  static async getUserDetails(req: Request, res: Response) {
    try {
      const { id } = req.params;
      
      const user = await prisma.user.findUnique({
        where: { id },
        include: {
          profile: true,
          addresses: true,
          orders: {
            include: {
              items: {
                include: {
                  product: true
                }
              }
            },
            orderBy: { createdAt: 'desc' }
          },
          cart: {
            include: {
              items: {
                include: {
                  product: true
                }
              }
            }
          },
          wishlist: {
            include: {
              product: true
            }
          },
          reviews: {
            include: {
              product: true
            }
          }
        }
      });
      
      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }
      
      // Calculate stats
      const totalOrders = user.orders.length;
      const completedOrders = user.orders.filter(o => o.status === 'DELIVERED').length;
      const cancelledOrders = user.orders.filter(o => o.status === 'CANCELLED').length;
      const totalSpent = user.orders
        .filter(o => o.status !== 'CANCELLED')
        .reduce((sum, o) => sum + o.totalAmount, 0);
      
      res.json({
        user,
        stats: {
          totalOrders,
          completedOrders,
          cancelledOrders,
          totalSpent,
          totalReviews: user.reviews.length,
          totalWishlist: user.wishlist.length
        }
      });
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch user details' });
    }
  }
  
  // Admin: Update user
  static async updateUser(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const updates = req.body;
      
      // Prevent updating password through this endpoint
      delete updates.password;
      
      const user = await prisma.user.update({
        where: { id },
        data: updates
      });
      
      res.json(user);
    } catch (error) {
      res.status(500).json({ error: 'Failed to update user' });
    }
  }
  
  // Admin: Ban user
  static async banUser(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const { reason } = req.body;
      
      const user = await prisma.user.update({
        where: { id },
        data: {
          isBanned: true,
          bannedReason: reason || 'Violation of terms'
        }
      });
      
      // Clear user's refresh tokens
      await redisClient.del(`refresh:${id}`);
      
      res.json({ message: 'User banned successfully', user });
    } catch (error) {
      res.status(500).json({ error: 'Failed to ban user' });
    }
  }
  
  // Admin: Unban user
  static async unbanUser(req: Request, res: Response) {
    try {
      const { id } = req.params;
      
      const user = await prisma.user.update({
        where: { id },
        data: {
          isBanned: false,
          bannedReason: null
        }
      });
      
      res.json({ message: 'User unbanned successfully', user });
    } catch (error) {
      res.status(500).json({ error: 'Failed to unban user' });
    }
  }
  
  // Admin: Delete user
  static async deleteUser(req: Request, res: Response) {
    try {
      const { id } = req.params;
      
      // Soft delete or hard delete? Hard delete here
      await prisma.user.delete({
        where: { id }
      });
      
      // Clear user's tokens
      await redisClient.del(`refresh:${id}`);
      
      res.json({ message: 'User deleted successfully' });
    } catch (error) {
      res.status(500).json({ error: 'Failed to delete user' });
    }
  }
  
  // Admin: Create category
  static async createCategory(req: Request, res: Response) {
    try {
      const { name, description, parentId } = req.body;
      
      const slug = name.toLowerCase().replace(/[^a-z0-9]/g, '-');
      
      const category = await prisma.category.create({
        data: {
          name,
          slug,
          description,
          parentId
        }
      });
      
      res.status(201).json(category);
    } catch (error) {
      res.status(500).json({ error: 'Failed to create category' });
    }
  }
  
  // Admin: Update category
  static async updateCategory(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const updates = req.body;
      
      if (updates.name) {
        updates.slug = updates.name.toLowerCase().replace(/[^a-z0-9]/g, '-');
      }
      
      const category = await prisma.category.update({
        where: { id },
        data: updates
      });
      
      res.json(category);
    } catch (error) {
      res.status(500).json({ error: 'Failed to update category' });
    }
  }
}