import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const main = async () => {
  console.log('🌱 Starting database seeding...');

  // 1. Clean existing data (safe order to prevent foreign key constraint violations)
  console.log('Cleaning up existing database records...');
  await prisma.notification.deleteMany();
  await prisma.review.deleteMany();
  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();
  await prisma.coupon.deleteMany();
  await prisma.wishlist.deleteMany();
  await prisma.cartItem.deleteMany();
  await prisma.cart.deleteMany();
  await prisma.productVariant.deleteMany();
  await prisma.productCollection.deleteMany();
  await prisma.product.deleteMany();
  await prisma.collection.deleteMany();
  await prisma.category.deleteMany();
  await prisma.address.deleteMany();
  await prisma.user.deleteMany();

  console.log('Cleanup complete. Seeding records...');

  // 2. Create Users (Admin & Customer)
  const hashedPassword = await bcrypt.hash('Admin@Cosman2026', 10);
  const customerPassword = await bcrypt.hash('Customer@Cosman2026', 10);

  const admin = await prisma.user.create({
    data: {
      email: 'admin@cosman.com',
      password: hashedPassword,
      firstName: 'Admin',
      lastName: 'COSMAN',
      role: 'ADMIN',
      isEmailVerified: true,
      phone: '+212600000000',
    },
  });
  console.log(`- Created Admin user: ${admin.email}`);

  const customer = await prisma.user.create({
    data: {
      email: 'customer@cosman.com',
      password: customerPassword,
      firstName: 'Youssef',
      lastName: 'Alami',
      role: 'CUSTOMER',
      isEmailVerified: true,
      phone: '+212611111111',
    },
  });
  console.log(`- Created Customer user: ${customer.email}`);

  // Create an Address for Customer
  const address = await prisma.address.create({
    data: {
      userId: customer.id,
      label: 'Home',
      firstName: 'Youssef',
      lastName: 'Alami',
      street: '15 Boulevard de l\'Anfa',
      city: 'Casablanca',
      state: 'Casablanca-Settat',
      postalCode: '20250',
      country: 'Morocco',
      phone: '+212611111111',
      isDefault: true,
    },
  });
  console.log(`- Created Customer address in ${address.city}`);

  // 3. Create Categories
  const babouches = await prisma.category.create({
    data: {
      name: 'Babouches',
      slug: 'babouches',
      description: 'Handcrafted luxury Moroccan leather slippers.',
      image: 'https://res.cloudinary.com/cosman/image/upload/v1/categories/babouches.jpg',
    },
  });

  const loafers = await prisma.category.create({
    data: {
      name: 'Moroccan Loafers',
      slug: 'moroccan-loafers',
      description: 'Elegant modern loafers inspired by traditional patterns.',
      image: 'https://res.cloudinary.com/cosman/image/upload/v1/categories/loafers.jpg',
    },
  });
  console.log('- Created categories: Babouches, Moroccan Loafers');

  // 4. Create Collections
  const royalCollection = await prisma.collection.create({
    data: {
      name: 'Royal Berber Collection',
      slug: 'royal-berber-collection',
      description: 'Exquisite patterns inspired by ancient Berber heritage.',
      isActive: true,
    },
  });
  console.log(`- Created collection: ${royalCollection.name}`);

  // 5. Create Sample Products
  const baboucheProduct = await prisma.product.create({
    data: {
      name: 'Royal Suede Babouche',
      slug: 'royal-suede-babouche',
      description: 'Indulge in absolute luxury with our hand-stitched suede babouches. Crafted in Fez using methods passed down through generations.',
      price: 120.00,
      compareAtPrice: 150.00,
      sku: 'BAB-ROY-SUE-01',
      categoryId: babouches.id,
      brand: 'COSMAN',
      isActive: true,
      isFeatured: true,
      mainImage: 'https://res.cloudinary.com/cosman/image/upload/v1/products/royal-suede-main.jpg',
      images: [
        'https://res.cloudinary.com/cosman/image/upload/v1/products/royal-suede-side.jpg',
        'https://res.cloudinary.com/cosman/image/upload/v1/products/royal-suede-bottom.jpg'
      ],
      tags: ['handcrafted', 'suede', 'traditional', 'royal'],
    },
  });

  const loaferProduct = await prisma.product.create({
    data: {
      name: 'Atlas Premium Loafer',
      slug: 'atlas-premium-loafer',
      description: 'A modern silhouette with premium full-grain Moroccan leather. Extremely comfortable, stylish, and perfect for business-casual attire.',
      price: 195.00,
      sku: 'LOA-ATL-PRE-02',
      categoryId: loafers.id,
      brand: 'COSMAN',
      isActive: true,
      isFeatured: true,
      mainImage: 'https://res.cloudinary.com/cosman/image/upload/v1/products/atlas-loafer-main.jpg',
      images: [
        'https://res.cloudinary.com/cosman/image/upload/v1/products/atlas-loafer-side.jpg'
      ],
      tags: ['leather', 'modern', 'premium', 'atlas'],
    },
  });
  console.log(`- Created products: ${baboucheProduct.name}, ${loaferProduct.name}`);

  // 6. Link Product to Collection
  await prisma.productCollection.create({
    data: {
      productId: baboucheProduct.id,
      collectionId: royalCollection.id,
    },
  });
  console.log(`- Linked ${baboucheProduct.name} to ${royalCollection.name}`);

  // 7. Create Product Variants
  await prisma.productVariant.createMany({
    data: [
      {
        productId: baboucheProduct.id,
        size: '42',
        color: 'Royal Blue',
        colorHex: '#002366',
        sku: 'BAB-ROY-SUE-42-BL',
        stock: 15,
        priceAdjustment: 0.0,
      },
      {
        productId: baboucheProduct.id,
        size: '43',
        color: 'Royal Blue',
        colorHex: '#002366',
        sku: 'BAB-ROY-SUE-43-BL',
        stock: 20,
        priceAdjustment: 0.0,
      },
      {
        productId: loaferProduct.id,
        size: '42',
        color: 'Tan Leather',
        colorHex: '#B87333',
        sku: 'LOA-ATL-PRE-42-TN',
        stock: 8,
        priceAdjustment: 0.0,
      },
      {
        productId: loaferProduct.id,
        size: '43',
        color: 'Tan Leather',
        colorHex: '#B87333',
        sku: 'LOA-ATL-PRE-43-TN',
        stock: 12,
        priceAdjustment: 0.0,
      },
    ],
  });
  console.log('- Created product variants (sizes and colors)');

  // 8. Create a Promo Coupon
  const coupon = await prisma.coupon.create({
    data: {
      code: 'WELCOME10',
      type: 'PERCENTAGE',
      value: 10,
      minAmount: 50.00,
      isActive: true,
      validFrom: new Date(),
      validUntil: new Date('2027-12-31T23:59:59.999Z'),
    },
  });
  console.log(`- Created discount coupon: ${coupon.code}`);

  console.log('✅ Database seeding finished successfully!');
};

main()
  .catch((e) => {
    console.error('❌ Seeding failed with error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
