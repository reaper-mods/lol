import express from 'express';
import { AdminController } from '../controllers/adminController';
import { validate } from '../middleware/validation';
import { uploadProductImages, uploadProductVideo } from '../config/multer';
import {
  createProductValidation,
  updateProductValidation,
  createCategoryValidation,
  banUserValidation,
  updateUserValidation
} from '../middleware/validation';

const router = express.Router();

// Dashboard
router.get('/dashboard', AdminController.getDashboardStats);
router.get('/sales-report', AdminController.getSalesReport);

// User management
router.get('/users', AdminController.getUsers);
router.get('/users/:id', AdminController.getUserDetails);
router.put('/users/:id', validate(updateUserValidation), AdminController.updateUser);
router.post('/users/:id/ban', validate(banUserValidation), AdminController.banUser);
router.post('/users/:id/unban', AdminController.unbanUser);
router.delete('/users/:id', AdminController.deleteUser);

// Product management
router.post(
  '/products',
  uploadProductImages,
  uploadProductVideo,
  validate(createProductValidation),
  AdminController.createProduct
);
router.put(
  '/products/:id',
  validate(updateProductValidation),
  AdminController.updateProduct
);
router.delete('/products/:id', AdminController.deleteProduct);

// Category management
router.post(
  '/categories',
  validate(createCategoryValidation),
  AdminController.createCategory
);
router.put(
  '/categories/:id',
  validate(createCategoryValidation),
  AdminController.updateCategory
);

// Backup management
// router.get('/backups', backupController.getBackups);
// router.post('/backups', backupController.createBackup);
// router.get('/backups/:fileName', backupController.downloadBackup);

export default router;