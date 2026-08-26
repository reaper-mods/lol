import express from 'express';
import { OrderController } from '../controllers/orderController';
import { authenticate } from '../middleware/auth';
import { validate } from '../middleware/validation';
import { createOrderValidation } from '../middleware/validation';

const router = express.Router();

router.post('/', validate(createOrderValidation), OrderController.createOrder);
router.get('/:id', OrderController.getOrder);
router.post('/:id/cancel', OrderController.cancelOrder);
router.get('/:id/status', OrderController.getOrderStatus);
router.post('/:id/return', OrderController.requestReturn);

export default router;