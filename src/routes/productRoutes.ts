import express from 'express';
import { ProductController } from '../controllers/productController';
import { validate } from '../middleware/validation';
import { searchValidation, paginationValidation } from '../middleware/validation';

const router = express.Router();

router.get('/', validate([...searchValidation, ...paginationValidation]), ProductController.getProducts);
router.get('/categories', ProductController.getCategories);
router.get('/:id', ProductController.getProduct);

export default router;