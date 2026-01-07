const { body, validationResult } = require('express-validator');
const pool = require('../config/database');

class PaymentController {
  async getAllPayments(req, res) {
    try {
      const { 
        productId, 
        paymentMethod,
        startDate,
        endDate,
        page = 1, 
        limit = 50
      } = req.query;
      
      const offset = (page - 1) * limit;

      let query = `
        SELECT p.*, 
               pr.product_name,
               CONCAT(c.first_name, ' ', c.last_name) as customer_name,
               u.full_name as created_by_name
        FROM payments p
        JOIN products pr ON p.product_id = pr.id
        JOIN customers c ON pr.customer_id = c.id
        JOIN users u ON p.created_by = u.id
      `;
      
      let countQuery = `
        SELECT COUNT(*) as total 
        FROM payments p
        JOIN products pr ON p.product_id = pr.id
        JOIN customers c ON pr.customer_id = c.id
      `;
      
      const params = [];
      const whereConditions = [];

      if (productId) {
        whereConditions.push('p.product_id = ?');
        params.push(productId);
      }

      if (paymentMethod) {
        whereConditions.push('p.payment_method = ?');
        params.push(paymentMethod);
      }

      if (startDate) {
        whereConditions.push('p.payment_date >= ?');
        params.push(startDate);
      }

      if (endDate) {
        whereConditions.push('p.payment_date <= ?');
        params.push(endDate);
      }

      if (whereConditions.length > 0) {
        const whereClause = ' WHERE ' + whereConditions.join(' AND ');
        query += whereClause;
        countQuery += whereClause;
      }

      query += ' ORDER BY p.payment_date DESC, p.created_at DESC';
      query += ' LIMIT ? OFFSET ?';
      params.push(parseInt(limit), offset);

      const [payments] = await pool.execute(query, params);
      
      const [countResult] = await pool.execute(countQuery, params.slice(0, -2));

      res.json({
        payments,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total: countResult[0].total,
          pages: Math.ceil(countResult[0].total / limit)
        }
      });
    } catch (error) {
      console.error('Get payments error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  async getPaymentById(req, res) {
    try {
      const { id } = req.params;

      const [payments] = await pool.execute(`
        SELECT p.*, 
               pr.product_name,
               CONCAT(c.first_name, ' ', c.last_name) as customer_name,
               c.phone as customer_phone,
               c.email as customer_email,
               u.full_name as created_by_name
        FROM payments p
        JOIN products pr ON p.product_id = pr.id
        JOIN customers c ON pr.customer_id = c.id
        JOIN users u ON p.created_by = u.id
        WHERE p.id = ?
      `, [id]);

      if (payments.length === 0) {
        return res.status(404).json({ error: 'Payment not found' });
      }

      res.json(payments[0]);
    } catch (error) {
      console.error('Get payment error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  async createPayment(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const {
        productId,
        amount,
        paymentMethod,
        paymentDate,
        referenceNumber,
        notes
      } = req.body;

      const connection = await pool.getConnection();
      
      try {
        await connection.beginTransaction();

        // Create payment
        const [result] = await connection.execute(
          `INSERT INTO payments (product_id, amount, payment_method, payment_date, 
                                reference_number, notes, created_by) 
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [productId, amount, paymentMethod, paymentDate, referenceNumber, notes, req.user.id]
        );

        const paymentId = result.insertId;

        // Update product final cost if this is the first payment or if total payments exceed current final cost
        const [totalPayments] = await connection.execute(
          'SELECT COALESCE(SUM(amount), 0) as total FROM payments WHERE product_id = ?',
          [productId]
        );

        const [product] = await connection.execute(
          'SELECT final_cost FROM products WHERE id = ?',
          [productId]
        );

        if (product.length > 0 && totalPayments[0].total > (product[0].final_cost || 0)) {
          await connection.execute(
            'UPDATE products SET final_cost = ? WHERE id = ?',
            [totalPayments[0].total, productId]
          );
        }

        await connection.commit();

        res.status(201).json({
          message: 'Payment created successfully',
          paymentId
        });
      } catch (error) {
        await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    } catch (error) {
      console.error('Create payment error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  async updatePayment(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { id } = req.params;
      const {
        amount,
        paymentMethod,
        paymentDate,
        referenceNumber,
        notes
      } = req.body;

      const [result] = await pool.execute(
        `UPDATE payments SET amount = ?, payment_method = ?, payment_date = ?, 
                            reference_number = ?, notes = ? 
         WHERE id = ?`,
        [amount, paymentMethod, paymentDate, referenceNumber, notes, id]
      );

      if (result.affectedRows === 0) {
        return res.status(404).json({ error: 'Payment not found' });
      }

      res.json({ message: 'Payment updated successfully' });
    } catch (error) {
      console.error('Update payment error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  async deletePayment(req, res) {
    try {
      const { id } = req.params;

      const connection = await pool.getConnection();
      
      try {
        await connection.beginTransaction();

        // Get payment details before deletion
        const [payment] = await connection.execute(
          'SELECT product_id, amount FROM payments WHERE id = ?',
          [id]
        );

        if (payment.length === 0) {
          return res.status(404).json({ error: 'Payment not found' });
        }

        const [result] = await connection.execute(
          'DELETE FROM payments WHERE id = ?',
          [id]
        );

        // Recalculate product final cost
        const [totalPayments] = await connection.execute(
          'SELECT COALESCE(SUM(amount), 0) as total FROM payments WHERE product_id = ?',
          [payment[0].product_id]
        );

        await connection.execute(
          'UPDATE products SET final_cost = ? WHERE id = ?',
          [totalPayments[0].total, payment[0].product_id]
        );

        await connection.commit();

        res.json({ message: 'Payment deleted successfully' });
      } catch (error) {
        await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    } catch (error) {
      console.error('Delete payment error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  async getPaymentStats(req, res) {
    try {
      const [methodStats] = await pool.execute(`
        SELECT payment_method, COUNT(*) as count, SUM(amount) as total
        FROM payments
        GROUP BY payment_method
        ORDER BY total DESC
      `);

      const [monthlyStats] = await pool.execute(`
        SELECT 
          DATE_FORMAT(payment_date, '%Y-%m') as month,
          COUNT(*) as payment_count,
          SUM(amount) as total_amount
        FROM payments
        WHERE payment_date >= DATE_SUB(NOW(), INTERVAL 12 MONTH)
        GROUP BY DATE_FORMAT(payment_date, '%Y-%m')
        ORDER BY month DESC
      `);

      const [totalStats] = await pool.execute(`
        SELECT 
          COUNT(*) as total_payments,
          SUM(amount) as total_amount,
          AVG(amount) as average_amount,
          MIN(payment_date) as first_payment,
          MAX(payment_date) as last_payment
        FROM payments
      `);

      const [outstandingBalances] = await pool.execute(`
        SELECT 
          p.id as product_id,
          p.product_name,
          CONCAT(c.first_name, ' ', c.last_name) as customer_name,
          p.final_cost,
          COALESCE(SUM(pay.amount), 0) as paid_amount,
          (p.final_cost - COALESCE(SUM(pay.amount), 0)) as balance
        FROM products p
        JOIN customers c ON p.customer_id = c.id
        LEFT JOIN payments pay ON p.id = pay.product_id
        WHERE p.final_cost > 0
        GROUP BY p.id, p.product_name, c.first_name, c.last_name, p.final_cost
        HAVING balance > 0
        ORDER BY balance DESC
        LIMIT 20
      `);

      res.json({
        methodStats,
        monthlyStats,
        totalStats: totalStats[0],
        outstandingBalances
      });
    } catch (error) {
      console.error('Get payment stats error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
}

// Validation rules
const createPaymentValidation = [
  body('productId').isInt().withMessage('Valid product ID is required'),
  body('amount').isDecimal({ decimal_digits: '2' }).withMessage('Amount must be a valid decimal number'),
  body('paymentMethod').isIn(['Cash', 'Credit Card', 'Check', 'Bank Transfer']).withMessage('Invalid payment method'),
  body('paymentDate').isDate().withMessage('Valid payment date is required')
];

const updatePaymentValidation = [
  body('amount').optional().isDecimal({ decimal_digits: '2' }).withMessage('Amount must be a valid decimal number'),
  body('paymentMethod').optional().isIn(['Cash', 'Credit Card', 'Check', 'Bank Transfer']).withMessage('Invalid payment method'),
  body('paymentDate').optional().isDate().withMessage('Valid payment date is required')
];

module.exports = {
  paymentController: new PaymentController(),
  createPaymentValidation,
  updatePaymentValidation
};
