const express = require('express');
const { 
  customerController, 
  createCustomerValidation, 
  updateCustomerValidation 
} = require('../controllers/customerController');
const { authenticateToken, requireRole } = require('../middleware/auth');

const router = express.Router();

// All routes require authentication
router.use(authenticateToken);

// GET /api/customers - Get all customers with pagination and search
router.get('/', customerController.getAllCustomers);

// GET /api/customers/stats - Get customer statistics
router.get('/stats', customerController.getCustomerStats);

// GET /api/customers/:id - Get customer by ID with products
router.get('/:id', customerController.getCustomerById);

// POST /api/customers - Create new customer (admin/staff only)
router.post('/', requireRole(['admin', 'staff']), createCustomerValidation, customerController.createCustomer);

// PUT /api/customers/:id - Update customer (admin/staff only)
router.put('/:id', requireRole(['admin', 'staff']), updateCustomerValidation, customerController.updateCustomer);

// DELETE /api/customers/:id - Delete customer (admin only)
router.delete('/:id', requireRole(['admin']), customerController.deleteCustomer);

module.exports = router;
