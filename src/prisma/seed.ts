import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting seed...');

  // Create admin user
  const adminPassword = await bcrypt.hash('Admin@123', 12);
  
  const admin = await prisma.user.upsert({
    where: { email: 'admin@ecommerce.com' },
    update: {},
    create: {
      email: 'admin@ecommerce.com',
      phone: '+1234567890',
      fullName: 'Super Admin',
      password: adminPassword,
      role: 'SUPER_ADMIN',
      isVerified: true,
      profile: {
        create: {
          bio: 'System Administrator'
        }
      },
      cart: {
        create: {}
      }
    }
  });

  console.log('✅ Admin created:', admin.email);

  // Create categories
  const categories = [
    { name: 'Men', description: 'Men\'s clothing and accessories' },
    { name: 'Women', description: 'Women\'s clothing and accessories' },
    { name: 'Accessories', description: 'Fashion accessories' },
    { name: 'Shoes', description: 'Footwear for all occasions' },
    { name: 'Watches', description: 'Luxury and casual watches' },
    { name: 'Trending', description: 'Trending items' },
    { name: 'Offers', description: 'Special offers and discounts' }
  ];

  for (const category of categories) {
    await prisma.category.upsert({
      where: { name: category.name },
      update: {},
      create: {
        name: category.name,
        slug: category.name.toLowerCase().replace(/ /g, '-'),
        description: category.description,
        isActive: true
      }
    });
  }

  console.log('✅ Categories created');

  // Create sample products
  const categoriesList = await prisma.category.findMany();
  const menCategory = categoriesList.find(c => c.name === 'Men');
  const womenCategory = categoriesList.find(c => c.name === 'Women');

  const products = [
    {
      name: 'Classic Men\'s T-Shirt',
      description: 'High quality cotton t-shirt for men. Comfortable and stylish.',
      price: 29.99,
      stock: 100,
      categoryId: menCategory?.id || '',
      tags: ['tshirt', 'men', 'casual'],
      images: ['https://via.placeholder.com/400x400'],
      isTrending: true
    },
    {
      name: 'Women\'s Summer Dress',
      description: 'Elegant summer dress perfect for any occasion.',
      price: 49.99,
      stock: 50,
      categoryId: womenCategory?.id || '',
      tags: ['dress', 'women', 'summer'],
      images: ['https://via.placeholder.com/400x400'],
      isTrending: true,
      isOffered: true,
      offerPercentage: 20
    }
  ];

  for (const product of products) {
    await prisma.product.upsert({
      where: { name: product.name },
      update: {},
      create: {
        ...product,
        slug: product.name.toLowerCase().replace(/[^a-z0-9]/g, '-')
      }
    });
  }

  console.log('✅ Sample products created');
  console.log('🌱 Seed completed successfully!');
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });