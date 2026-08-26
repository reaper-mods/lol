import express from 'express';
import { UserController } from '../controllers/userController';
import { authenticate } from '../middleware/auth';
import { uploadAvatar } from '../config/multer';
import { validate } from '../middleware/validation';
import { addToCartValidation } from '../middleware/validation';

const router = express.Router();

// Profile
router.get('/profile', UserController.getProfile);
router.put('/profile', UserController.updateProfile);
router.post('/profile/avatar', uploadAvatar, UserController.updateAvatar);
router.post('/profile/change-password', UserController.changePassword);

// Addresses
router.get('/addresses', UserController.getAddresses);
router.post('/addresses', UserController.addAddress);
router.put('/addresses/:id', UserController.updateAddress);
router.delete('/addresses/:id', UserController.deleteAddress);

// Orders
router.get('/orders', UserController.getUserOrders);
router.get('/orders/:id', UserController.getOrderDetails);
router.post('/orders/:id/cancel', UserController.cancelOrder);

// Wishlist
router.get('/wishlist', UserController.getWishlist);
router.post('/wishlist', UserController.addToWishlist);
router.delete('/wishlist/:productId', UserController.removeFromWishlist);

// Reviews
router.post('/reviews', UserController.leaveReview);

export default router;