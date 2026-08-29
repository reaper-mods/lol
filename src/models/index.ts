// This file re-exports all models for easier imports
export * from '@prisma/client';
export { prisma } from '../config/database';

// If you need custom models or types
export interface CartWithItems {
  id: string;
  userId: string;
  items: CartItemWithProduct[];
  subtotal: number;
  totalItems: number;
}

export interface CartItemWithProduct {
  id: string;
  cartId: string;
  productId: string;
  quantity: number;
  product: {
    id: string;
    name: string;
    price: number;
    discountPrice: number | null;
    images: string[];
    stock: number;
  };
}

export interface OrderWithItems {
  id: string;
  orderNumber: string;
  userId: string;
  totalAmount: number;
  subtotal: number;
  tax: number;
  shippingCost: number;
  discount: number;
  status: string;
  paymentStatus: string;
  paymentMethod: string | null;
  shippingAddress: any;
  trackingNumber: string | null;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
  items: OrderItemWithProduct[];
  user: {
    id: string;
    fullName: string;
    email: string;
    phone: string;
  };
}

export interface OrderItemWithProduct {
  id: string;
  orderId: string;
  productId: string;
  quantity: number;
  price: number;
  total: number;
  product: {
    id: string;
    name: string;
    images: string[];
  };
}

export interface UserWithProfile {
  id: string;
  email: string;
  phone: string;
  fullName: string;
  isVerified: boolean;
  role: string;
  isBanned: boolean;
  bannedReason: string | null;
  createdAt: Date;
  updatedAt: Date;
  profile: {
    id: string;
    avatar: string | null;
    bio: string | null;
    dateOfBirth: Date | null;
    gender: string | null;
  } | null;
  addresses: Address[];
}

export interface Address {
  id: string;
  userId: string;
  fullName: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  zipCode: string;
  country: string;
  isDefault: boolean;
  createdAt: Date;
}