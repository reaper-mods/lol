import express from 'express';
import { AuthController } from '../controllers/authController';
import { validate } from '../middleware/validation';
import {
  registerValidation,
  loginValidation,
  verifyEmailValidation,
  forgotPasswordValidation,
  resetPasswordValidation
} from '../middleware/validation';

const router = express.Router();

router.post('/register', validate(registerValidation), AuthController.register);
router.post('/verify-email', validate(verifyEmailValidation), AuthController.verifyEmail);
router.post('/login', validate(loginValidation), AuthController.login);
router.post('/refresh-token', AuthController.refreshToken);
router.post('/forgot-password', validate(forgotPasswordValidation), AuthController.forgotPassword);
router.post('/reset-password', validate(resetPasswordValidation), AuthController.resetPassword);
router.post('/logout', AuthController.logout);

export default router;