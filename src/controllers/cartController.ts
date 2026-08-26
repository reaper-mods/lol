import { Request, Response } from 'express';
import { prisma } from '../config/database';

export class CartController {
  // Get cart
  static async getCart(req: Request, res: Response) {
    try {
      const userId = (req as any).user.id;
      
      const cart = await prisma.cart.findUnique({
        where: { userId },
        include: {
          items: {
            include: {
              product: {
                include: {
                  category: true
                }
              }
            }
          }
        }
      });
      
      if (!cart) {
        return res.status(404).json({ error: 'Cart not found' });
      }
      
      // Calculate cart totals
      const subtotal = cart.items.reduce((sum, item) => {
        return sum + (item.product.price * item.quantity);
      }, 0);
      
      const totalItems = cart.items.reduce((sum, item) => sum + item.quantity, 0);
      
      res.json({
        ...cart,
        subtotal,
        totalItems
      });
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch cart' });
    }
  }

  // Add to cart
  static async addToCart(req: Request, res: Response) {
    try {
      const userId = (req as any).user.id;
      const { productId, quantity = 1 } = req.body;
      
      // Check product exists and has stock
      const product = await prisma.product.findUnique({
        where: { id: productId }
      });
      
      if (!product) {
        return res.status(404).json({ error: 'Product not found' });
      }
      
      if (product.stock < quantity) {
        return res.status(400).json({ error: 'Not enough stock available' });
      }
      
      // Get user's cart
      let cart = await prisma.cart.findUnique({
        where: { userId }
      });
      
      if (!cart) {
        cart = await prisma.cart.create({
          data: { userId }
        });
      }
      
      // Check if item already in cart
      const existingItem = await prisma.cartItem.findFirst({
        where: {
          cartId: cart.id,
          productId
        }
      });
      
      let cartItem;
      if (existingItem) {
        // Update quantity
        const newQuantity = existingItem.quantity + quantity;
        if (newQuantity > product.stock) {
          return res.status(400).json({ error: 'Not enough stock available' });
        }
        
        cartItem = await prisma.cartItem.update({
          where: { id: existingItem.id },
          data: { quantity: newQuantity },
          include: { product: true }
        });
      } else {
        cartItem = await prisma.cartItem.create({
          data: {
            cartId: cart.id,
            productId,
            quantity
          },
          include: { product: true }
        });
      }
      
      // Get updated cart
      const updatedCart = await prisma.cart.findUnique({
        where: { userId },
        include: {
          items: {
            include: {
              product: true
            }
          }
        }
      });
      
      res.status(201).json({
        message: 'Item added to cart',
        cart: updatedCart
      });
    } catch (error) {
      console.error('Add to cart error:', error);
      res.status(500).json({ error: 'Failed to add to cart' });
    }
  }

  // Update cart item quantity
  static async updateCartItem(req: Request, res: Response) {
    try {
      const userId = (req as any).user.id;
      const { itemId } = req.params;
      const { quantity } = req.body;
      
      // Verify cart item belongs to user
      const cartItem = await prisma.cartItem.findFirst({
        where: {
          id: itemId,
          cart: {
            userId
          }
        },
        include: {
          product: true
        }
      });
      
      if (!cartItem) {
        return res.status(404).json({ error: 'Cart item not found' });
      }
      
      if (quantity < 1) {
        return res.status(400).json({ error: 'Quantity must be at least 1' });
      }
      
      if (cartItem.product.stock < quantity) {
        return res.status(400).json({ error: 'Not enough stock available' });
      }
      
      const updatedItem = await prisma.cartItem.update({
        where: { id: itemId },
        data: { quantity },
        include: { product: true }
      });
      
      res.json(updatedItem);
    } catch (error) {
      res.status(500).json({ error: 'Failed to update cart' });
    }
  }

  // Remove from cart
  static async removeFromCart(req: Request, res: Response) {
    try {
      const userId = (req as any).user.id;
      const { itemId } = req.params;
      
      // Verify cart item belongs to user
      const cartItem = await prisma.cartItem.findFirst({
        where: {
          id: itemId,
          cart: {
            userId
          }
        }
      });
      
      if (!cartItem) {
        return res.status(404).json({ error: 'Cart item not found' });
      }
      
      await prisma.cartItem.delete({
        where: { id: itemId }
      });
      
      res.json({ message: 'Item removed from cart' });
    } catch (error) {
      res.status(500).json({ error: 'Failed to remove from cart' });
    }
  }

  // Clear cart
  static async clearCart(req: Request, res: Response) {
    try {
      const userId = (req as any).user.id;
      
      const cart = await prisma.cart.findUnique({
        where: { userId }
      });
      
      if (!cart) {
        return res.status(404).json({ error: 'Cart not found' });
      }
      
      await prisma.cartItem.deleteMany({
        where: { cartId: cart.id }
      });
      
      res.json({ message: 'Cart cleared successfully' });
    } catch (error) {
      res.status(500).json({ error: 'Failed to clear cart' });
    }
  }

  // Apply discount code (simplified)
  static async applyDiscount(req: Request, res: Response) {
    try {
      const userId = (req as any).user.id;
      const { discountCode } = req.body;
      
      // This would connect to a discounts/promotions system
      // For now, just a placeholder
      res.json({ message: 'Discount applied successfully', discount: 10 });
    } catch (error) {
      res.status(500).json({ error: 'Failed to apply discount' });
    }
  }

  // Calculate cart totals (for checkout)
  static async calculateTotals(req: Request, res: Response) {
    try {
      const userId = (req as any).user.id;
      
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
      
      let subtotal = 0;
      let totalItems = 0;
      
      for (const item of cart.items) {
        const price = item.product.discountPrice || item.product.price;
        subtotal += price * item.quantity;
        totalItems += item.quantity;
      }
      
      const tax = subtotal * 0.1; // 10% tax
      const shippingCost = subtotal >= 1000 ? 0 : 50; // Free shipping over $1000
      const total = subtotal + tax + shippingCost;
      
      res.json({
        subtotal,
        tax,
        shippingCost,
        total,
        totalItems,
        currency: 'USD'
      });
    } catch (error) {
      res.status(500).json({ error: 'Failed to calculate totals' });
    }
  }
}