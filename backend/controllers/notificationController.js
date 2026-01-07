const { body, validationResult } = require('express-validator');
const pool = require('../config/database');
const emailService = require('../services/emailService');
const smsService = require('../services/smsService');

class NotificationController {
  async getAllNotifications(req, res) {
    try {
      const { 
        type, 
        status,
        customerId,
        productId,
        page = 1, 
        limit = 50
      } = req.query;
      
      const offset = (page - 1) * limit;

      let query = `
        SELECT n.*, 
               CONCAT(c.first_name, ' ', c.last_name) as customer_name,
               p.product_name
        FROM notifications n
        LEFT JOIN customers c ON n.customer_id = c.id
        LEFT JOIN products p ON n.product_id = p.id
      `;
      
      let countQuery = 'SELECT COUNT(*) as total FROM notifications n';
      
      const params = [];
      const whereConditions = [];

      if (type) {
        whereConditions.push('n.notification_type = ?');
        params.push(type);
      }

      if (status) {
        whereConditions.push('n.status = ?');
        params.push(status);
      }

      if (customerId) {
        whereConditions.push('n.customer_id = ?');
        params.push(customerId);
      }

      if (productId) {
        whereConditions.push('n.product_id = ?');
        params.push(productId);
      }

      if (whereConditions.length > 0) {
        const whereClause = ' WHERE ' + whereConditions.join(' AND ');
        query += whereClause;
        countQuery += whereClause;
      }

      query += ' ORDER BY n.created_at DESC';
      query += ' LIMIT ? OFFSET ?';
      params.push(parseInt(limit), offset);

      const [notifications] = await pool.execute(query, params);
      
      const [countResult] = await pool.execute(countQuery, params.slice(0, -2));

      res.json({
        notifications,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total: countResult[0].total,
          pages: Math.ceil(countResult[0].total / limit)
        }
      });
    } catch (error) {
      console.error('Get notifications error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  async sendEmailNotification(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { customerId, productId, recipient, subject, message } = req.body;

      try {
        // Send email
        const result = await emailService.sendEmail(recipient, subject, message);

        // Log notification
        await pool.execute(
          `INSERT INTO notifications (customer_id, product_id, notification_type, 
                                      recipient, subject, message, status, sent_at) 
           VALUES (?, ?, 'Email', ?, ?, ?, 'Sent', NOW())`,
          [customerId, productId, recipient, subject, message]
        );

        res.json({
          message: 'Email sent successfully',
          messageId: result.messageId
        });
      } catch (error) {
        // Log failed notification
        await pool.execute(
          `INSERT INTO notifications (customer_id, product_id, notification_type, 
                                      recipient, subject, message, status, error_message) 
           VALUES (?, ?, 'Email', ?, ?, ?, 'Failed', ?)`,
          [customerId, productId, recipient, subject, message, error.message]
        );

        res.status(500).json({ error: 'Failed to send email' });
      }
    } catch (error) {
      console.error('Send email notification error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  async sendSMSNotification(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { customerId, productId, recipient, message } = req.body;

      try {
        // Format phone number
        const formattedPhone = smsService.formatPhoneNumber(recipient);

        // Send SMS
        const result = await smsService.sendSMS(formattedPhone, message);

        // Log notification
        await pool.execute(
          `INSERT INTO notifications (customer_id, product_id, notification_type, 
                                      recipient, message, status, sent_at) 
           VALUES (?, ?, 'SMS', ?, ?, 'Sent', NOW())`,
          [customerId, productId, formattedPhone, message]
        );

        res.json({
          message: 'SMS sent successfully',
          messageId: result.messageId
        });
      } catch (error) {
        // Log failed notification
        await pool.execute(
          `INSERT INTO notifications (customer_id, product_id, notification_type, 
                                      recipient, message, status, error_message) 
           VALUES (?, ?, 'SMS', ?, ?, 'Failed', ?)`,
          [customerId, productId, recipient, message, error.message]
        );

        res.status(500).json({ error: 'Failed to send SMS' });
      }
    } catch (error) {
      console.error('Send SMS notification error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  async sendStatusUpdateNotification(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { productId, type } = req.body; // type: 'email', 'sms', 'both'

      // Get product and customer details
      const [productData] = await pool.execute(`
        SELECT p.*, c.email as customer_email, c.phone as customer_phone,
               CONCAT(c.first_name, ' ', c.last_name) as customer_name
        FROM products p
        JOIN customers c ON p.customer_id = c.id
        WHERE p.id = ?
      `, [productId]);

      if (productData.length === 0) {
        return res.status(404).json({ error: 'Product not found' });
      }

      const product = productData[0];
      const results = [];

      // Send email if requested
      if ((type === 'email' || type === 'both') && product.customer_email) {
        try {
          const emailResult = await emailService.sendStatusUpdateNotification(
            product.customer_email,
            product.product_name,
            product.status
          );

          await pool.execute(
            `INSERT INTO notifications (customer_id, product_id, notification_type, 
                                        recipient, subject, message, status, sent_at) 
             VALUES (?, ?, 'Email', ?, ?, ?, 'Sent', NOW())`,
            [product.customer_id, productId, product.customer_email, 
             `Status Update: ${product.product_name}`, 
             `Your upholstery job "${product.product_name}" is now ${product.status}`]
          );

          results.push({ type: 'email', success: true, messageId: emailResult.messageId });
        } catch (error) {
          await pool.execute(
            `INSERT INTO notifications (customer_id, product_id, notification_type, 
                                        recipient, subject, message, status, error_message) 
             VALUES (?, ?, 'Email', ?, ?, ?, 'Failed', ?)`,
            [product.customer_id, productId, product.customer_email, 
             `Status Update: ${product.product_name}`, 
             `Your upholstery job "${product.product_name}" is now ${product.status}`,
             error.message]
          );

          results.push({ type: 'email', success: false, error: error.message });
        }
      }

      // Send SMS if requested
      if ((type === 'sms' || type === 'both') && product.customer_phone) {
        try {
          const smsResult = await smsService.sendStatusUpdateNotification(
            product.customer_phone,
            product.product_name,
            product.status
          );

          await pool.execute(
            `INSERT INTO notifications (customer_id, product_id, notification_type, 
                                        recipient, message, status, sent_at) 
             VALUES (?, ?, 'SMS', ?, ?, 'Sent', NOW())`,
            [product.customer_id, productId, product.customer_phone, 
             `Status Update: Your upholstery job "${product.product_name}" is now ${product.status}`]
          );

          results.push({ type: 'sms', success: true, messageId: smsResult.messageId });
        } catch (error) {
          await pool.execute(
            `INSERT INTO notifications (customer_id, product_id, notification_type, 
                                        recipient, message, status, error_message) 
             VALUES (?, ?, 'SMS', ?, ?, 'Failed', ?)`,
            [product.customer_id, productId, product.customer_phone, 
             `Status Update: Your upholstery job "${product.product_name}" is now ${product.status}`,
             error.message]
          );

          results.push({ type: 'sms', success: false, error: error.message });
        }
      }

      res.json({
        message: 'Status update notifications processed',
        results
      });
    } catch (error) {
      console.error('Send status update notification error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  async getNotificationStats(req, res) {
    try {
      const [typeStats] = await pool.execute(`
        SELECT notification_type, status, COUNT(*) as count
        FROM notifications
        GROUP BY notification_type, status
        ORDER BY notification_type, status
      `);

      const [recentStats] = await pool.execute(`
        SELECT 
          DATE_FORMAT(created_at, '%Y-%m-%d') as date,
          notification_type,
          COUNT(*) as count
        FROM notifications
        WHERE created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)
        GROUP BY DATE_FORMAT(created_at, '%Y-%m-%d'), notification_type
        ORDER BY date DESC, notification_type
      `);

      const [totalStats] = await pool.execute(`
        SELECT 
          COUNT(*) as total_notifications,
          SUM(CASE WHEN status = 'Sent' THEN 1 ELSE 0 END) as sent_count,
          SUM(CASE WHEN status = 'Failed' THEN 1 ELSE 0 END) as failed_count,
          SUM(CASE WHEN status = 'Pending' THEN 1 ELSE 0 END) as pending_count
        FROM notifications
      `);

      res.json({
        typeStats,
        recentStats,
        totalStats: totalStats[0]
      });
    } catch (error) {
      console.error('Get notification stats error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
}

// Validation rules
const sendEmailValidation = [
  body('recipient').isEmail().withMessage('Valid email recipient is required'),
  body('subject').notEmpty().withMessage('Subject is required'),
  body('message').notEmpty().withMessage('Message is required')
];

const sendSMSValidation = [
  body('recipient').notEmpty().withMessage('Phone number is required'),
  body('message').notEmpty().withMessage('Message is required')
];

const sendStatusUpdateValidation = [
  body('productId').isInt().withMessage('Valid product ID is required'),
  body('type').isIn(['email', 'sms', 'both']).withMessage('Type must be email, sms, or both')
];

module.exports = {
  notificationController: new NotificationController(),
  sendEmailValidation,
  sendSMSValidation,
  sendStatusUpdateValidation
};
