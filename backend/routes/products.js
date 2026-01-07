const express = require('express');
const { 
  productController, 
  createProductValidation, 
  updateProductValidation,
  updateStatusValidation 
} = require('../controllers/productController');
const { authenticateToken, requireRole } = require('../middleware/auth');

const router = express.Router();

// All routes require authentication
router.use(authenticateToken);

// GET /api/products - Get all products with pagination and filters
router.get('/', productController.getAllProducts);

// GET /api/products/stats - Get product statistics
router.get('/stats', productController.getProductStats);

// GET /api/products/:id - Get product by ID with full details
router.get('/:id', productController.getProductById);

// POST /api/products - Create new product (admin/staff only)
router.post('/', requireRole(['admin', 'staff']), createProductValidation, productController.createProduct);

// PUT /api/products/:id - Update product (admin/staff only)
router.put('/:id', requireRole(['admin', 'staff']), updateProductValidation, productController.updateProduct);

// PUT /api/products/:id/status - Update product status (admin/staff only)
router.put('/:id/status', requireRole(['admin', 'staff']), updateStatusValidation, productController.updateProductStatus);

// DELETE /api/products/:id - Delete product (admin only)
router.delete('/:id', requireRole(['admin']), productController.deleteProduct);

module.exports = router;
