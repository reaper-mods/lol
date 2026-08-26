import { Request, Response } from 'express';
import { prisma } from '../config/database';
import { v4 as uuidv4 } from 'uuid';

export class OrderController {
  // Create order from cart
  static async createOrder(req: Request, res: Response) {
    try {
      const userId = (req as any).user.id;
      const { address, paymentMethod, notes } = req.body;
      
      // Get user's cart
      const cart = await prisma.cart.findUnique({
        where: { userId },
        include: {
          items: {
            include: {
              product: true
            }
          }
        }
      });
      
      if (!cart || cart.items.length === 0) {
        return res.status(400).json({ error: 'Cart is empty' });
      }
      
      // Calculate totals and validate stock
      let subtotal = 0;
      const orderItems = [];
      
      for (const item of cart.items) {
        const product = item.product;
        
        if (product.stock < item.quantity) {
          return res.status(400).json({ 
            error: `Not enough stock for ${product.name}. Available: ${product.stock}` 
          });
        }
        
        const price = product.discountPrice || product.price;
        const total = price * item.quantity;
        subtotal += total;
        
        orderItems.push({
          productId: product.id,
          quantity: item.quantity,
          price: price,
          total: total
        });
        
        // Update stock
        await prisma.product.update({
          where: { id: product.id },
          data: { stock: { decrement: item.quantity } }
        });
      }
      
      const tax = subtotal * 0.1;
      const shippingCost = subtotal >= 1000 ? 0 : 50;
      const totalAmount = subtotal + tax + shippingCost;
      
      // Generate order number
      const orderNumber = `ORD-${Date.now()}-${Math.random().toString(36).substring(2, 7).toUpperCase()}`;
      
      // Create order
      const order = await prisma.order.create({
        data: {
          orderNumber,
          userId,
          subtotal,
          tax,
          shippingCost,
          totalAmount,
          shippingAddress: address,
          paymentMethod,
          notes,
          items: {
            create: orderItems
          }
        },
        include: {
          items: {
            include: {
              product: true
            }
          },
          user: {
            select: {
              id: true,
              fullName: true,
              email: true,
              phone: true
            }
          }
        }
      });
      
      // Clear cart
      await prisma.cartItem.deleteMany({
        where: { cartId: cart.id }
      });
      
      // Send order confirmation email
      // await emailService.sendOrderConfirmation(user.email, orderNumber, totalAmount);
      
      res.status(201).json(order);
    } catch (error) {
      console.error('Create order error:', error);
      res.status(500).json({ error: 'Failed to create order' });
    }
  }

  // Get order by ID
  static async getOrder(req: Request, res: Response) {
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
      res.status(500).json({ error: 'Failed to fetch order' });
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
        },
        include: {
          items: true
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
      
      // Restore stock
      for (const item of order.items) {
        await prisma.product.update({
          where: { id: item.productId },
          data: { stock: { increment: item.quantity } }
        });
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

  // Get order status
  static async getOrderStatus(req: Request, res: Response) {
    try {
      const userId = (req as any).user.id;
      const { id } = req.params;
      
      const order = await prisma.order.findFirst({
        where: {
          id,
          userId
        },
        select: {
          id: true,
          status: true,
          paymentStatus: true,
          trackingNumber: true,
          createdAt: true,
          updatedAt: true,
          deliveredAt: true
        }
      });
      
      if (!order) {
        return res.status(404).json({ error: 'Order not found' });
      }
      
      res.json(order);
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch order status' });
    }
  }

  // Request return
  static async requestReturn(req: Request, res: Response) {
    try {
      const userId = (req as any).user.id;
      const { id } = req.params;
      const { reason } = req.body;
      
      const order = await prisma.order.findFirst({
        where: {
          id,
          userId,
          status: 'DELIVERED'
        }
      });
      
      if (!order) {
        return res.status(404).json({ error: 'Order not found or not delivered' });
      }
      
      // Check if return window is still open (7 days after delivery)
      if (order.deliveredAt) {
        const daysSinceDelivery = (Date.now() - order.deliveredAt.getTime()) / (1000 * 60 * 60 * 24);
        if (daysSinceDelivery > 7) {
          return res.status(400).json({ error: 'Return window has expired' });
        }
      }
      
      const updatedOrder = await prisma.order.update({
        where: { id },
        data: {
          status: 'RETURNED',
          notes: `${order.notes || ''} Return requested: ${reason}`
        }
      });
      
      res.json({ message: 'Return request submitted successfully', order: updatedOrder });
    } catch (error) {
      res.status(500).json({ error: 'Failed to request return' });
    }
  }
}