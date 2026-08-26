import { body, param, query, validationResult } from 'express-validator';
import { Request, Response, NextFunction } from 'express';

// Validation result handler
export const handleValidationErrors = (req: Request, res: Response, next: NextFunction) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      errors: errors.array().map(err => ({
        field: err.param,
        message: err.msg
      }))
    });
  }
  next();
};

// ============ AUTH VALIDATIONS ============

export const validateRegister = [
  body('email')
    .isEmail()
    .withMessage('Valid email is required')
    .normalizeEmail(),
  
  body('phone')
    .matches(/^\+?[1-9]\d{1,14}$/)
    .withMessage('Valid phone number with country code is required'),
  
  body('fullName')
    .isLength({ min: 2, max: 100 })
    .withMessage('Full name must be between 2 and 100 characters')
    .trim()
    .escape(),
  
  body('password')
    .isLength({ min: 8 })
    .withMessage('Password must be at least 8 characters')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
    .withMessage('Password must contain at least one uppercase, one lowercase, and one number'),
  
  handleValidationErrors
];

export const validateLogin = [
  body('emailOrPhone')
    .notEmpty()
    .withMessage('Email or phone is required')
    .trim(),
  
  body('password')
    .notEmpty()
    .withMessage('Password is required'),
  
  handleValidationErrors
];

export const validateVerifyEmail = [
  body('email')
    .isEmail()
    .withMessage('Valid email is required')
    .normalizeEmail(),
  
  body('code')
    .isLength({ min: 6, max: 6 })
    .withMessage('Verification code must be 6 digits')
    .isNumeric()
    .withMessage('Verification code must be numeric'),
  
  handleValidationErrors
];

export const validateForgotPassword = [
  body('email')
    .isEmail()
    .withMessage('Valid email is required')
    .normalizeEmail(),
  
  handleValidationErrors
];

export const validateResetPassword = [
  body('token')
    .notEmpty()
    .withMessage('Reset token is required'),
  
  body('newPassword')
    .isLength({ min: 8 })
    .withMessage('Password must be at least 8 characters')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
    .withMessage('Password must contain at least one uppercase, one lowercase, and one number'),
  
  handleValidationErrors
];

// ============ PRODUCT VALIDATIONS ============

export const validateCreateProduct = [
  body('name')
    .isLength({ min: 3, max: 200 })
    .withMessage('Product name must be between 3 and 200 characters')
    .trim()
    .escape(),
  
  body('description')
    .isLength({ min: 10 })
    .withMessage('Description must be at least 10 characters')
    .trim()
    .escape(),
  
  body('price')
    .isFloat({ min: 0 })
    .withMessage('Price must be a positive number')
    .toFloat(),
  
  body('stock')
    .isInt({ min: 0 })
    .withMessage('Stock must be a positive integer')
    .toInt(),
  
  body('categoryId')
    .isUUID()
    .withMessage('Valid category ID is required'),
  
  body('discountPrice')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Discount price must be a positive number')
    .toFloat(),
  
  body('tags')
    .optional()
    .isString()
    .withMessage('Tags must be a string')
    .trim(),
  
  body('brand')
    .optional()
    .isString()
    .withMessage('Brand must be a string')
    .trim()
    .escape(),
  
  handleValidationErrors
];

export const validateUpdateProduct = [
  param('id')
    .isUUID()
    .withMessage('Valid product ID is required'),
  
  body('name')
    .optional()
    .isLength({ min: 3, max: 200 })
    .withMessage('Product name must be between 3 and 200 characters')
    .trim()
    .escape(),
  
  body('price')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Price must be a positive number')
    .toFloat(),
  
  body('stock')
    .optional()
    .isInt({ min: 0 })
    .withMessage('Stock must be a positive integer')
    .toInt(),
  
  body('isTrending')
    .optional()
    .isBoolean()
    .withMessage('isTrending must be a boolean'),
  
  body('isOffered')
    .optional()
    .isBoolean()
    .withMessage('isOffered must be a boolean'),
  
  handleValidationErrors
];

// ============ CART VALIDATIONS ============

export const validateAddToCart = [
  body('productId')
    .isUUID()
    .withMessage('Valid product ID is required'),
  
  body('quantity')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('Quantity must be between 1 and 100')
    .toInt(),
  
  handleValidationErrors
];

export const validateUpdateCartItem = [
  param('itemId')
    .isUUID()
    .withMessage('Valid cart item ID is required'),
  
  body('quantity')
    .isInt({ min: 1, max: 100 })
    .withMessage('Quantity must be between 1 and 100')
    .toInt(),
  
  handleValidationErrors
];

// ============ ORDER VALIDATIONS ============

export const validateCreateOrder = [
  body('address')
    .isObject()
    .withMessage('Shipping address is required'),
  
  body('address.fullName')
    .isString()
    .withMessage('Full name is required')
    .trim()
    .escape(),
  
  body('address.phone')
    .matches(/^\+?[1-9]\d{1,14}$/)
    .withMessage('Valid phone number is required'),
  
  body('address.address')
    .isString()
    .withMessage('Address is required')
    .trim()
    .escape(),
  
  body('address.city')
    .isString()
    .withMessage('City is required')
    .trim()
    .escape(),
  
  body('address.state')
    .isString()
    .withMessage('State is required')
    .trim()
    .escape(),
  
  body('address.zipCode')
    .isString()
    .withMessage('Zip code is required')
    .trim(),
  
  body('address.country')
    .isString()
    .withMessage('Country is required')
    .trim()
    .escape(),
  
  body('paymentMethod')
    .isIn(['credit_card', 'debit_card', 'paypal', 'cod'])
    .withMessage('Invalid payment method'),
  
  body('notes')
    .optional()
    .isString()
    .withMessage('Notes must be a string')
    .trim()
    .escape(),
  
  handleValidationErrors
];

export const validateCancelOrder = [
  param('id')
    .isUUID()
    .withMessage('Valid order ID is required'),
  
  body('reason')
    .optional()
    .isString()
    .withMessage('Reason must be a string')
    .trim()
    .escape(),
  
  handleValidationErrors
];

// ============ USER VALIDATIONS ============

export const validateUpdateProfile = [
  body('fullName')
    .optional()
    .isLength({ min: 2, max: 100 })
    .withMessage('Full name must be between 2 and 100 characters')
    .trim()
    .escape(),
  
  body('bio')
    .optional()
    .isLength({ max: 500 })
    .withMessage('Bio must be less than 500 characters')
    .trim()
    .escape(),
  
  body('dateOfBirth')
    .optional()
    .isDate()
    .withMessage('Invalid date format')
    .toDate(),
  
  body('gender')
    .optional()
    .isIn(['male', 'female', 'other', 'prefer_not_to_say'])
    .withMessage('Invalid gender'),
  
  handleValidationErrors
];

export const validateChangePassword = [
  body('currentPassword')
    .notEmpty()
    .withMessage('Current password is required'),
  
  body('newPassword')
    .isLength({ min: 8 })
    .withMessage('New password must be at least 8 characters')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
    .withMessage('Password must contain at least one uppercase, one lowercase, and one number'),
  
  handleValidationErrors
];

// ============ ADDRESS VALIDATIONS ============

export const validateAddress = [
  body('fullName')
    .isString()
    .withMessage('Full name is required')
    .trim()
    .escape(),
  
  body('phone')
    .matches(/^\+?[1-9]\d{1,14}$/)
    .withMessage('Valid phone number is required'),
  
  body('address')
    .isString()
    .withMessage('Address is required')
    .trim()
    .escape(),
  
  body('city')
    .isString()
    .withMessage('City is required')
    .trim()
    .escape(),
  
  body('state')
    .isString()
    .withMessage('State is required')
    .trim()
    .escape(),
  
  body('zipCode')
    .isString()
    .withMessage('Zip code is required')
    .trim(),
  
  body('country')
    .isString()
    .withMessage('Country is required')
    .trim()
    .escape(),
  
  body('isDefault')
    .optional()
    .isBoolean()
    .withMessage('isDefault must be a boolean'),
  
  handleValidationErrors
];

// ============ ADMIN VALIDATIONS ============

export const validateBanUser = [
  param('id')
    .isUUID()
    .withMessage('Valid user ID is required'),
  
  body('reason')
    .optional()
    .isString()
    .withMessage('Ban reason must be a string')
    .trim()
    .escape(),
  
  handleValidationErrors
];

export const validateUpdateUserByAdmin = [
  param('id')
    .isUUID()
    .withMessage('Valid user ID is required'),
  
  body('fullName')
    .optional()
    .isLength({ min: 2, max: 100 })
    .withMessage('Full name must be between 2 and 100 characters')
    .trim()
    .escape(),
  
  body('email')
    .optional()
    .isEmail()
    .withMessage('Valid email is required')
    .normalizeEmail(),
  
  body('phone')
    .optional()
    .matches(/^\+?[1-9]\d{1,14}$/)
    .withMessage('Valid phone number is required'),
  
  body('role')
    .optional()
    .isIn(['USER', 'ADMIN', 'SUPER_ADMIN'])
    .withMessage('Invalid role'),
  
  body('isVerified')
    .optional()
    .isBoolean()
    .withMessage('isVerified must be a boolean'),
  
  handleValidationErrors
];

// ============ CATEGORY VALIDATIONS ============

export const validateCreateCategory = [
  body('name')
    .isLength({ min: 2, max: 50 })
    .withMessage('Category name must be between 2 and 50 characters')
    .trim()
    .escape(),
  
  body('description')
    .optional()
    .isString()
    .withMessage('Description must be a string')
    .trim()
    .escape(),
  
  body('parentId')
    .optional()
    .isUUID()
    .withMessage('Valid parent category ID is required'),
  
  handleValidationErrors
];

// ============ REVIEW VALIDATIONS ============

export const validateReview = [
  body('productId')
    .isUUID()
    .withMessage('Valid product ID is required'),
  
  body('rating')
    .isInt({ min: 1, max: 5 })
    .withMessage('Rating must be between 1 and 5')
    .toInt(),
  
  body('comment')
    .optional()
    .isLength({ max: 1000 })
    .withMessage('Comment must be less than 1000 characters')
    .trim()
    .escape(),
  
  handleValidationErrors
];

// ============ PAGINATION & SEARCH VALIDATIONS ============

export const validatePagination = [
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Page must be a positive integer')
    .toInt(),
  
  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('Limit must be between 1 and 100')
    .toInt(),
  
  handleValidationErrors
];

export const validateSearch = [
  query('search')
    .optional()
    .isString()
    .withMessage('Search term must be a string')
    .trim()
    .escape(),
  
  query('category')
    .optional()
    .isString()
    .withMessage('Category must be a string')
    .trim()
    .escape(),
  
  query('minPrice')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Min price must be a positive number')
    .toFloat(),
  
  query('maxPrice')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Max price must be a positive number')
    .toFloat(),
  
  query('sortBy')
    .optional()
    .isIn(['createdAt', 'price', 'rating', 'name'])
    .withMessage('Invalid sort field'),
  
  query('sortOrder')
    .optional()
    .isIn(['asc', 'desc'])
    .withMessage('Sort order must be asc or desc'),
  
  handleValidationErrors
];