const express = require('express');
const { 
  notificationController, 
  sendEmailValidation,
  sendSMSValidation,
  sendStatusUpdateValidation 
} = require('../controllers/notificationController');
const { authenticateToken, requireRole } = require('../middleware/auth');

const router = express.Router();

// All routes require authentication
router.use(authenticateToken);

// GET /api/notifications - Get all notifications with pagination and filters
router.get('/', notificationController.getAllNotifications);

// GET /api/notifications/stats - Get notification statistics
router.get('/stats', notificationController.getNotificationStats);

// POST /api/notifications/email - Send email notification (admin/staff only)
router.post('/email', requireRole(['admin', 'staff']), sendEmailValidation, notificationController.sendEmailNotification);

// POST /api/notifications/sms - Send SMS notification (admin/staff only)
router.post('/sms', requireRole(['admin', 'staff']), sendSMSValidation, notificationController.sendSMSNotification);

// POST /api/notifications/status-update - Send status update notification (admin/staff only)
router.post('/status-update', requireRole(['admin', 'staff']), sendStatusUpdateValidation, notificationController.sendStatusUpdateNotification);

module.exports = router;
