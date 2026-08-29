import { Request, Response } from 'express';
import { prisma } from '../config/database';
import bcrypt from 'bcryptjs';
import { uploadAvatar } from '../config/multer';

export class UserController {
  // Get user profile
  static async getProfile(req: Request, res: Response) {
    try {
      const userId = (req as any).user.id;
      
      const user = await prisma.user.findUnique({
        where: { id: userId },
        include: {
          profile: true,
          addresses: true,
          orders: {
            take: 10,
            orderBy: { createdAt: 'desc' }
          }
        }
      });
      
      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }
      
      res.json(user);
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch profile' });
    }
  }

  // Update user profile
  static async updateProfile(req: Request, res: Response) {
    try {
      const userId = (req as any).user.id;
      const { fullName, bio, dateOfBirth, gender } = req.body;
      
      const user = await prisma.user.update({
        where: { id: userId },
        data: {
          fullName,
          profile: {
            update: {
              bio,
              dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : undefined,
              gender
            }
          }
        },
        include: {
          profile: true
        }
      });
      
      res.json(user);
    } catch (error) {
      res.status(500).json({ error: 'Failed to update profile' });
    }
  }

  // Update avatar
  static async updateAvatar(req: Request, res: Response) {
    try {
      const userId = (req as any).user.id;
      const file = (req as any).file;
      
      if (!file) {
        return res.status(400).json({ error: 'No image provided' });
      }
      
      const user = await prisma.user.update({
        where: { id: userId },
        data: {
          profile: {
            update: {
              avatar: file.path
            }
          }
        },
        include: {
          profile: true
        }
      });
      
      res.json({ message: 'Avatar updated successfully', user });
    } catch (error) {
      res.status(500).json({ error: 'Failed to update avatar' });
    }
  }

  // Change password
  static async changePassword(req: Request, res: Response) {
    try {
      const userId = (req as any).user.id;
      const { currentPassword, newPassword } = req.body;
      
      const user = await prisma.user.findUnique({
        where: { id: userId }
      });
      
      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }
      
      const isValid = await bcrypt.compare(currentPassword, user.password);
      if (!isValid) {
        return res.status(400).json({ error: 'Current password is incorrect' });
      }
      
      const hashedPassword = await bcrypt.hash(newPassword, 12);
      
      await prisma.user.update({
        where: { id: userId },
        data: { password: hashedPassword }
      });
      
      res.json({ message: 'Password changed successfully' });
    } catch (error) {
      res.status(500).json({ error: 'Failed to change password' });
    }
  }

  // Get user orders
  static async getUserOrders(req: Request, res: Response) {
    try {
      const userId = (req as any).user.id;
      const { page = 1, limit = 10, status } = req.query;
      
      const skip = (Number(page) - 1) * Number(limit);
      
      const where: any = { userId };
      if (status) {
        where.status = status;
      }
      
      const [orders, total] = await Promise.all([
        prisma.order.findMany({
          where,
          include: {
            items: {
              include: {
                product: true
              }
            }
          },
          orderBy: { createdAt: 'desc' },
          skip,
          take: Number(limit)
        }),
        prisma.order.count({ where })
      ]);
      
      res.json({
        orders,
        pagination: {
          page: Number(page),
          limit: Number(limit),
          total,
          totalPages: Math.ceil(total / Number(limit))
        }
      });
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch orders' });
    }
  }

  // Get order details
  static async getOrderDetails(req: Request, res: Response) {
    try {
      const userId = (req as any).user.id;
      const { id } = req.params;
      
      const order = await prisma.order.findFirst({
        where: {
          id,
          userId
        },
        include: {
          items: {
            include: {
              product: true
            }
          }
        }
      });
      
      if (!order) {
        return res.status(404).json({ error: 'Order not found' });
      }
      
      res.json(order);
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch order details' });
    }
  }

  // Cancel order
  static async cancelOrder(req: Request, res: Response) {
    try {
      const userId = (req as any).user.id;
      const { id } = req.params;
      const { reason } = req.body;
      
      const order = await prisma.order.findFirst({
        where: {
          id,
          userId
        }
      });
      
      if (!order) {
        return res.status(404).json({ error: 'Order not found' });
      }
      
      if (order.status === 'DELIVERED') {
        return res.status(400).json({ error: 'Cannot cancel delivered order' });
      }
      
      if (order.status === 'CANCELLED') {
        return res.status(400).json({ error: 'Order already cancelled' });
      }
      
      const updatedOrder = await prisma.order.update({
        where: { id },
        data: {
          status: 'CANCELLED',
          cancelledAt: new Date(),
          cancelledReason: reason || 'Cancelled by user'
        }
      });
      
      res.json({ message: 'Order cancelled successfully', order: updatedOrder });
    } catch (error) {
      res.status(500).json({ error: 'Failed to cancel order' });
    }
  }

  // Get wishlist
  static async getWishlist(req: Request, res: Response) {
    try {
      const userId = (req as any).user.id;
      
      const wishlist = await prisma.wishlist.findMany({
        where: { userId },
        include: {
          product: {
            include: {
              category: true,
              reviews: true
            }
          }
        },
        orderBy: { createdAt: 'desc' }
      });
      
      res.json(wishlist);
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch wishlist' });
    }
  }

  // Add to wishlist
  static async addToWishlist(req: Request, res: Response) {
    try {
      const userId = (req as any).user.id;
      const { productId } = req.body;
      
      // Check if product exists
      const product = await prisma.product.findUnique({
        where: { id: productId }
      });
      
      if (!product) {
        return res.status(404).json({ error: 'Product not found' });
      }
      
      // Check if already in wishlist
      const existing = await prisma.wishlist.findFirst({
        where: {
          userId,
          productId
        }
      });
      
      if (existing) {
        return res.status(400).json({ error: 'Product already in wishlist' });
      }
      
      const wishlistItem = await prisma.wishlist.create({
        data: {
          userId,
          productId
        },
        include: {
          product: true
        }
      });
      
      res.status(201).json(wishlistItem);
    } catch (error) {
      res.status(500).json({ error: 'Failed to add to wishlist' });
    }
  }

  // Remove from wishlist
  static async removeFromWishlist(req: Request, res: Response) {
    try {
      const userId = (req as any).user.id;
      const { productId } = req.params;
      
      await prisma.wishlist.delete({
        where: {
          userId_productId: {
            userId,
            productId
          }
        }
      });
      
      res.json({ message: 'Removed from wishlist' });
    } catch (error) {
      res.status(500).json({ error: 'Failed to remove from wishlist' });
    }
  }

  // Add address
  static async addAddress(req: Request, res: Response) {
    try {
      const userId = (req as any).user.id;
      const addressData = req.body;
      
      // If this is set as default, remove default from other addresses
      if (addressData.isDefault) {
        await prisma.address.updateMany({
          where: { userId },
          data: { isDefault: false }
        });
      }
      
      const address = await prisma.address.create({
        data: {
          ...addressData,
          userId
        }
      });
      
      res.status(201).json(address);
    } catch (error) {
      res.status(500).json({ error: 'Failed to add address' });
    }
  }

  // Update address
  static async updateAddress(req: Request, res: Response) {
    try {
      const userId = (req as any).user.id;
      const { id } = req.params;
      const addressData = req.body;
      
      // Verify address belongs to user
      const existing = await prisma.address.findFirst({
        where: { id, userId }
      });
      
      if (!existing) {
        return res.status(404).json({ error: 'Address not found' });
      }
      
      // If this is set as default, remove default from other addresses
      if (addressData.isDefault) {
        await prisma.address.updateMany({
          where: { userId },
          data: { isDefault: false }
        });
      }
      
      const address = await prisma.address.update({
        where: { id },
        data: addressData
      });
      
      res.json(address);
    } catch (error) {
      res.status(500).json({ error: 'Failed to update address' });
    }
  }

  // Delete address
  static async deleteAddress(req: Request, res: Response) {
    try {
      const userId = (req as any).user.id;
      const { id } = req.params;
      
      const existing = await prisma.address.findFirst({
        where: { id, userId }
      });
      
      if (!existing) {
        return res.status(404).json({ error: 'Address not found' });
      }
      
      await prisma.address.delete({
        where: { id }
      });
      
      res.json({ message: 'Address deleted successfully' });
    } catch (error) {
      res.status(500).json({ error: 'Failed to delete address' });
    }
  }

  // Get addresses
  static async getAddresses(req: Request, res: Response) {
    try {
      const userId = (req as any).user.id;
      
      const addresses = await prisma.address.findMany({
        where: { userId },
        orderBy: { isDefault: 'desc' }
      });
      
      res.json(addresses);
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch addresses' });
    }
  }

  // Leave review
  static async leaveReview(req: Request, res: Response) {
    try {
      const userId = (req as any).user.id;
      const { productId, rating, comment } = req.body;
      
      // Check if user has purchased this product
      const hasPurchased = await prisma.order.findFirst({
        where: {
          userId,
          status: 'DELIVERED',
          items: {
            some: {
              productId
            }
          }
        }
      });
      
      if (!hasPurchased) {
        return res.status(400).json({ error: 'You can only review products you have purchased' });
      }
      
      // Check if already reviewed
      const existingReview = await prisma.review.findFirst({
        where: {
          userId,
          productId
        }
      });
      
      if (existingReview) {
        return res.status(400).json({ error: 'You have already reviewed this product' });
      }
      
      const review = await prisma.review.create({
        data: {
          userId,
          productId,
          rating: Number(rating),
          comment
        },
        include: {
          user: {
            select: {
              id: true,
              fullName: true,
              profile: true
            }
          }
        }
      });
      
      // Update product rating
      const reviews = await prisma.review.aggregate({
        where: { productId },
        _avg: { rating: true },
        _count: true
      });
      
      await prisma.product.update({
        where: { id: productId },
        data: {
          rating: reviews._avg.rating || 0,
          totalReviews: reviews._count
        }
      });
      
      res.status(201).json(review);
    } catch (error) {
      res.status(500).json({ error: 'Failed to leave review' });
    }
  }
}