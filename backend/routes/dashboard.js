const express = require('express');
const dashboardController = require('../controllers/dashboardController');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// All routes require authentication
router.use(authenticateToken);

// GET /api/dashboard - Get dashboard statistics
router.get('/', dashboardController.getDashboardStats);

// GET /api/dashboard/weekly-summary - Get weekly summary for notifications
router.get('/weekly-summary', dashboardController.getWeeklySummary);

// GET /api/dashboard/monthly-summary - Get monthly summary for notifications
router.get('/monthly-summary', dashboardController.getMonthlySummary);

module.exports = router;
