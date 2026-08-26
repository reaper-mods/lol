import express from 'express';
import { CartController } from '../controllers/cartController';
import { authenticate } from '../middleware/auth';
import { validate } from '../middleware/validation';
import { addToCartValidation } from '../middleware/validation';

const router = express.Router();

router.get('/', CartController.getCart);
router.post('/add', validate(addToCartValidation), CartController.addToCart);
router.put('/:itemId', CartController.updateCartItem);
router.delete('/:itemId', CartController.removeFromCart);
router.delete('/', CartController.clearCart);
router.post('/discount', CartController.applyDiscount);
router.get('/totals', CartController.calculateTotals);

export default router;