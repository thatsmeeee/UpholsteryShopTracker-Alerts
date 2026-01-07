const express = require('express');
const { 
  paymentController, 
  createPaymentValidation, 
  updatePaymentValidation 
} = require('../controllers/paymentController');
const { authenticateToken, requireRole } = require('../middleware/auth');

const router = express.Router();

// All routes require authentication
router.use(authenticateToken);

// GET /api/payments - Get all payments with pagination and filters
router.get('/', paymentController.getAllPayments);

// GET /api/payments/stats - Get payment statistics
router.get('/stats', paymentController.getPaymentStats);

// GET /api/payments/:id - Get payment by ID
router.get('/:id', paymentController.getPaymentById);

// POST /api/payments - Create new payment (admin/staff only)
router.post('/', requireRole(['admin', 'staff']), createPaymentValidation, paymentController.createPayment);

// PUT /api/payments/:id - Update payment (admin/staff only)
router.put('/:id', requireRole(['admin', 'staff']), updatePaymentValidation, paymentController.updatePayment);

// DELETE /api/payments/:id - Delete payment (admin only)
router.delete('/:id', requireRole(['admin']), paymentController.deletePayment);

module.exports = router;
