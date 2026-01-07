const { body, validationResult } = require('express-validator');
const pool = require('../config/database');

class CustomerController {
  async getAllCustomers(req, res) {
    try {
      const { search, page = 1, limit = 50 } = req.query;
      const offset = (page - 1) * limit;

      let query = `
        SELECT id, first_name, last_name, email, phone, city, state, 
               created_at, updated_at
        FROM customers
      `;
      let countQuery = 'SELECT COUNT(*) as total FROM customers';
      const params = [];

      if (search) {
        const searchCondition = ` WHERE first_name LIKE ? OR last_name LIKE ? 
                                 OR email LIKE ? OR phone LIKE ?`;
        query += searchCondition;
        countQuery += searchCondition;
        const searchParam = `%${search}%`;
        params.push(searchParam, searchParam, searchParam, searchParam);
      }

      query += ' ORDER BY last_name, first_name LIMIT ? OFFSET ?';
      params.push(parseInt(limit), offset);

      const [customers] = await pool.execute(query, params);
      
      const [countResult] = await pool.execute(
        search ? countQuery.replace('SELECT COUNT(*) as total FROM customers', 'SELECT COUNT(*) as total FROM customers WHERE first_name LIKE ? OR last_name LIKE ? OR email LIKE ? OR phone LIKE ?') : countQuery,
        search ? [`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`] : []
      );

      res.json({
        customers,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total: countResult[0].total,
          pages: Math.ceil(countResult[0].total / limit)
        }
      });
    } catch (error) {
      console.error('Get customers error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  async getCustomerById(req, res) {
    try {
      const { id } = req.params;

      const [customers] = await pool.execute(
        'SELECT * FROM customers WHERE id = ?',
        [id]
      );

      if (customers.length === 0) {
        return res.status(404).json({ error: 'Customer not found' });
      }

      // Get customer's products
      const [products] = await pool.execute(
        'SELECT * FROM products WHERE customer_id = ? ORDER BY created_at DESC',
        [id]
      );

      const customer = customers[0];
      customer.products = products;

      res.json(customer);
    } catch (error) {
      console.error('Get customer error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  async createCustomer(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const {
        firstName,
        lastName,
        email,
        phone,
        address,
        city,
        state,
        zipCode,
        notes
      } = req.body;

      const [result] = await pool.execute(
        `INSERT INTO customers (first_name, last_name, email, phone, address, 
                                city, state, zip_code, notes) 
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [firstName, lastName, email, phone, address, city, state, zipCode, notes]
      );

      res.status(201).json({
        message: 'Customer created successfully',
        customerId: result.insertId
      });
    } catch (error) {
      console.error('Create customer error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  async updateCustomer(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { id } = req.params;
      const {
        firstName,
        lastName,
        email,
        phone,
        address,
        city,
        state,
        zipCode,
        notes
      } = req.body;

      const [result] = await pool.execute(
        `UPDATE customers SET first_name = ?, last_name = ?, email = ?, phone = ?, 
                           address = ?, city = ?, state = ?, zip_code = ?, notes = ? 
         WHERE id = ?`,
        [firstName, lastName, email, phone, address, city, state, zipCode, notes, id]
      );

      if (result.affectedRows === 0) {
        return res.status(404).json({ error: 'Customer not found' });
      }

      res.json({ message: 'Customer updated successfully' });
    } catch (error) {
      console.error('Update customer error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  async deleteCustomer(req, res) {
    try {
      const { id } = req.params;

      // Check if customer has products
      const [products] = await pool.execute(
        'SELECT COUNT(*) as count FROM products WHERE customer_id = ?',
        [id]
      );

      if (products[0].count > 0) {
        return res.status(400).json({ 
          error: 'Cannot delete customer with existing products' 
        });
      }

      const [result] = await pool.execute(
        'DELETE FROM customers WHERE id = ?',
        [id]
      );

      if (result.affectedRows === 0) {
        return res.status(404).json({ error: 'Customer not found' });
      }

      res.json({ message: 'Customer deleted successfully' });
    } catch (error) {
      console.error('Delete customer error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  async getCustomerStats(req, res) {
    try {
      const [stats] = await pool.execute(`
        SELECT 
          COUNT(*) as total_customers,
          COUNT(CASE WHEN email IS NOT NULL AND email != '' THEN 1 END) as customers_with_email,
          COUNT(CASE WHEN created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY) THEN 1 END) as new_this_month,
          COUNT(CASE WHEN created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY) THEN 1 END) as new_this_week
        FROM customers
      `);

      const [topCustomers] = await pool.execute(`
        SELECT 
          c.first_name,
          c.last_name,
          COUNT(p.id) as job_count,
          COALESCE(SUM(p.final_cost), 0) as total_spent
        FROM customers c
        LEFT JOIN products p ON c.id = p.customer_id
        GROUP BY c.id, c.first_name, c.last_name
        HAVING job_count > 0
        ORDER BY job_count DESC, total_spent DESC
        LIMIT 10
      `);

      res.json({
        stats: stats[0],
        topCustomers
      });
    } catch (error) {
      console.error('Get customer stats error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
}

// Validation rules
const createCustomerValidation = [
  body('firstName').notEmpty().withMessage('First name is required'),
  body('lastName').notEmpty().withMessage('Last name is required'),
  body('phone').notEmpty().withMessage('Phone is required'),
  body('email').optional().isEmail().withMessage('Valid email is required')
];

const updateCustomerValidation = [
  body('firstName').optional().notEmpty().withMessage('First name cannot be empty'),
  body('lastName').optional().notEmpty().withMessage('Last name cannot be empty'),
  body('phone').optional().notEmpty().withMessage('Phone cannot be empty'),
  body('email').optional().isEmail().withMessage('Valid email is required')
];

module.exports = {
  customerController: new CustomerController(),
  createCustomerValidation,
  updateCustomerValidation
};
