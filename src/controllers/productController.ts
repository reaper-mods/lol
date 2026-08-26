import { Request, Response } from 'express';
import { prisma } from '../config/database';

export class ProductController {
  // Get all products with filters
  static async getProducts(req: Request, res: Response) {
    try {
      const {
        page = 1,
        limit = 20,
        category,
        search,
        minPrice,
        maxPrice,
        sortBy = 'createdAt',
        sortOrder = 'desc',
        isTrending,
        isOffered
      } = req.query;
      
      const skip = (Number(page) - 1) * Number(limit);
      
      const where: any = {};
      
      if (category) {
        where.categoryId = category;
      }
      
      if (search) {
        where.OR = [
          { name: { contains: search as string, mode: 'insensitive' } },
          { description: { contains: search as string, mode: 'insensitive' } },
          { tags: { hasSome: [search as string] } }
        ];
      }
      
      if (minPrice || maxPrice) {
        where.price = {};
        if (minPrice) where.price.gte = Number(minPrice);
        if (maxPrice) where.price.lte = Number(maxPrice);
      }
      
      if (isTrending === 'true') {
        where.isTrending = true;
      }
      
      if (isOffered === 'true') {
        where.isOffered = true;
      }
      
      const [products, total] = await Promise.all([
        prisma.product.findMany({
          where,
          include: {
            category: true,
            reviews: {
              select: {
                rating: true
              }
            }
          },
          orderBy: {
            [sortBy as string]: sortOrder
          },
          skip,
          take: Number(limit)
        }),
        prisma.product.count({ where })
      ]);
      
      // Calculate average rating
      const productsWithRating = products.map(product => {
        const avgRating = product.reviews.length > 0
          ? product.reviews.reduce((acc, review) => acc + review.rating, 0) / product.reviews.length
          : 0;
        return {
          ...product,
          averageRating: avgRating,
          reviewCount: product.reviews.length
        };
      });
      
      res.json({
        products: productsWithRating,
        pagination: {
          page: Number(page),
          limit: Number(limit),
          total,
          totalPages: Math.ceil(total / Number(limit))
        }
      });
    } catch (error) {
      console.error('Get products error:', error);
      res.status(500).json({ error: 'Failed to fetch products' });
    }
  }
  
  // Get single product
  static async getProduct(req: Request, res: Response) {
    try {
      const { id } = req.params;
      
      const product = await prisma.product.findUnique({
        where: { id },
        include: {
          category: true,
          reviews: {
            include: {
              user: {
                select: {
                  id: true,
                  fullName: true,
                  profile: true
                }
              }
            }
          }
        }
      });
      
      if (!product) {
        return res.status(404).json({ error: 'Product not found' });
      }
      
      res.json(product);
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch product' });
    }
  }
  
  // Get categories
  static async getCategories(req: Request, res: Response) {
    try {
      const categories = await prisma.category.findMany({
        where: { isActive: true },
        include: {
          children: true,
          products: {
            take: 1
          }
        }
      });
      
      res.json(categories);
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch categories' });
    }
  }
  
  // Admin: Create product
  static async createProduct(req: Request, res: Response) {
    try {
      const {
        name,
        description,
        price,
        discountPrice,
        stock,
        categoryId,
        brand,
        tags,
        isTrending,
        isOffered,
        offerPercentage
      } = req.body;
      
      const images = (req.files as any[])?.map(file => file.path) || [];
      const video = req.file?.path || null;
      
      const slug = name.toLowerCase().replace(/[^a-z0-9]/g, '-');
      
      const product = await prisma.product.create({
        data: {
          name,
          slug,
          description,
          price: Number(price),
          discountPrice: discountPrice ? Number(discountPrice) : null,
          stock: Number(stock),
          categoryId,
          brand,
          tags: tags ? tags.split(',').map((t: string) => t.trim()) : [],
          images,
          video,
          isTrending: isTrending === 'true',
          isOffered: isOffered === 'true',
          offerPercentage: offerPercentage ? Number(offerPercentage) : null
        }
      });
      
      res.status(201).json(product);
    } catch (error) {
      console.error('Create product error:', error);
      res.status(500).json({ error: 'Failed to create product' });
    }
  }
  
  // Admin: Update product
  static async updateProduct(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const updates = req.body;
      
      if (updates.name) {
        updates.slug = updates.name.toLowerCase().replace(/[^a-z0-9]/g, '-');
      }
      
      if (updates.tags && typeof updates.tags === 'string') {
        updates.tags = updates.tags.split(',').map((t: string) => t.trim());
      }
      
      const product = await prisma.product.update({
        where: { id },
        data: updates
      });
      
      res.json(product);
    } catch (error) {
      res.status(500).json({ error: 'Failed to update product' });
    }
  }
  
  // Admin: Delete product
  static async deleteProduct(req: Request, res: Response) {
    try {
      const { id } = req.params;
      
      await prisma.product.delete({
        where: { id }
      });
      
      res.json({ message: 'Product deleted successfully' });
    } catch (error) {
      res.status(500).json({ error: 'Failed to delete product' });
    }
  }
}