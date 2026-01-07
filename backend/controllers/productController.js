const { body, validationResult } = require('express-validator');
const pool = require('../config/database');

class ProductController {
  async getAllProducts(req, res) {
    try {
      const { 
        search, 
        status, 
        customerId, 
        priority,
        page = 1, 
        limit = 50,
        sortBy = 'created_at',
        sortOrder = 'DESC'
      } = req.query;
      
      const offset = (page - 1) * limit;

      let query = `
        SELECT p.*, 
               CONCAT(c.first_name, ' ', c.last_name) as customer_name,
               c.phone as customer_phone,
               c.email as customer_email
        FROM products p
        JOIN customers c ON p.customer_id = c.id
      `;
      
      let countQuery = `
        SELECT COUNT(*) as total 
        FROM products p
        JOIN customers c ON p.customer_id = c.id
      `;
      
      const params = [];
      const whereConditions = [];

      if (search) {
        whereConditions.push('(p.product_name LIKE ? OR p.description LIKE ? OR CONCAT(c.first_name, " ", c.last_name) LIKE ?)');
        const searchParam = `%${search}%`;
        params.push(searchParam, searchParam, searchParam);
      }

      if (status) {
        whereConditions.push('p.status = ?');
        params.push(status);
      }

      if (customerId) {
        whereConditions.push('p.customer_id = ?');
        params.push(customerId);
      }

      if (priority) {
        whereConditions.push('p.priority = ?');
        params.push(priority);
      }

      if (whereConditions.length > 0) {
        const whereClause = ' WHERE ' + whereConditions.join(' AND ');
        query += whereClause;
        countQuery += whereClause;
      }

      // Add sorting
      const allowedSortFields = ['created_at', 'updated_at', 'product_name', 'status', 'priority', 'estimated_completion_date'];
      const sortField = allowedSortFields.includes(sortBy) ? sortBy : 'created_at';
      const sortDirection = sortOrder.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';
      
      query += ` ORDER BY p.${sortField} ${sortDirection}`;
      query += ' LIMIT ? OFFSET ?';
      params.push(parseInt(limit), offset);

      const [products] = await pool.execute(query, params);
      
      const [countResult] = await pool.execute(countQuery, params.slice(0, -2));

      res.json({
        products,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total: countResult[0].total,
          pages: Math.ceil(countResult[0].total / limit)
        }
      });
    } catch (error) {
      console.error('Get products error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  async getProductById(req, res) {
    try {
      const { id } = req.params;

      const [products] = await pool.execute(`
        SELECT p.*, 
               CONCAT(c.first_name, ' ', c.last_name) as customer_name,
               c.phone as customer_phone,
               c.email as customer_email,
               c.address as customer_address
        FROM products p
        JOIN customers c ON p.customer_id = c.id
        WHERE p.id = ?
      `, [id]);

      if (products.length === 0) {
        return res.status(404).json({ error: 'Product not found' });
      }

      const product = products[0];

      // Get materials used
      const [materials] = await pool.execute(`
        SELECT pm.*, m.name as material_name, m.type as material_type
        FROM product_materials pm
        JOIN materials m ON pm.material_id = m.id
        WHERE pm.product_id = ?
      `, [id]);

      product.materials = materials;

      // Get status history
      const [statusHistory] = await pool.execute(`
        SELECT sh.*, u.full_name as changed_by_name
        FROM status_history sh
        JOIN users u ON sh.changed_by = u.id
        WHERE sh.product_id = ?
        ORDER BY sh.timestamp DESC
      `, [id]);

      product.status_history = statusHistory;

      // Get payments
      const [payments] = await pool.execute(`
        SELECT p.*, u.full_name as created_by_name
        FROM payments p
        JOIN users u ON p.created_by = u.id
        WHERE p.product_id = ?
        ORDER BY p.payment_date DESC
      `, [id]);

      product.payments = payments;

      res.json(product);
    } catch (error) {
      console.error('Get product error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  async createProduct(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const {
        customerId,
        productName,
        description,
        productType,
        fabricType,
        color,
        dimensions,
        estimatedCost,
        finalCost,
        estimatedCompletionDate,
        priority = 'Medium'
      } = req.body;

      const connection = await pool.getConnection();
      
      try {
        await connection.beginTransaction();

        const [result] = await connection.execute(
          `INSERT INTO products (customer_id, product_name, description, product_type, 
                                fabric_type, color, dimensions, estimated_cost, final_cost, 
                                estimated_completion_date, priority) 
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [customerId, productName, description, productType, fabricType, color, 
           dimensions, estimatedCost, finalCost, estimatedCompletionDate, priority]
        );

        const productId = result.insertId;

        // Log initial status
        await connection.execute(
          `INSERT INTO status_history (product_id, old_status, new_status, changed_by, notes) 
           VALUES (?, NULL, 'Received', ?, 'Product received')`,
          [productId, req.user.id]
        );

        await connection.commit();

        res.status(201).json({
          message: 'Product created successfully',
          productId
        });
      } catch (error) {
        await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    } catch (error) {
      console.error('Create product error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  async updateProduct(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { id } = req.params;
      const {
        productName,
        description,
        productType,
        fabricType,
        color,
        dimensions,
        estimatedCost,
        finalCost,
        estimatedCompletionDate,
        actualCompletionDate,
        status,
        priority
      } = req.body;

      const connection = await pool.getConnection();
      
      try {
        await connection.beginTransaction();

        // Get current product data
        const [currentProducts] = await connection.execute(
          'SELECT * FROM products WHERE id = ?',
          [id]
        );

        if (currentProducts.length === 0) {
          return res.status(404).json({ error: 'Product not found' });
        }

        const currentProduct = currentProducts[0];

        // Update product
        const [result] = await connection.execute(
          `UPDATE products SET product_name = ?, description = ?, product_type = ?, 
                              fabric_type = ?, color = ?, dimensions = ?, estimated_cost = ?, 
                              final_cost = ?, estimated_completion_date = ?, actual_completion_date = ?, 
                              status = ?, priority = ? 
           WHERE id = ?`,
          [productName, description, productType, fabricType, color, dimensions, 
           estimatedCost, finalCost, estimatedCompletionDate, actualCompletionDate, 
           status, priority, id]
        );

        // Log status change if status changed
        if (status && status !== currentProduct.status) {
          await connection.execute(
            `INSERT INTO status_history (product_id, old_status, new_status, changed_by, notes) 
             VALUES (?, ?, ?, ?, ?)`,
            [id, currentProduct.status, status, req.user.id, 'Status updated']
          );
        }

        await connection.commit();

        res.json({ message: 'Product updated successfully' });
      } catch (error) {
        await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    } catch (error) {
      console.error('Update product error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  async updateProductStatus(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { id } = req.params;
      const { newStatus, notes } = req.body;

      const connection = await pool.getConnection();
      
      try {
        await connection.beginTransaction();

        // Get current product
        const [currentProducts] = await connection.execute(
          'SELECT * FROM products WHERE id = ?',
          [id]
        );

        if (currentProducts.length === 0) {
          return res.status(404).json({ error: 'Product not found' });
        }

        const currentProduct = currentProducts[0];

        // Update status
        await connection.execute(
          'UPDATE products SET status = ? WHERE id = ?',
          [newStatus, id]
        );

        // Log status change
        await connection.execute(
          `INSERT INTO status_history (product_id, old_status, new_status, changed_by, notes) 
           VALUES (?, ?, ?, ?, ?)`,
          [id, currentProduct.status, newStatus, req.user.id, notes || '']
        );

        // Set actual completion date if status is 'Delivered'
        if (newStatus === 'Delivered' && !currentProduct.actual_completion_date) {
          await connection.execute(
            'UPDATE products SET actual_completion_date = CURDATE() WHERE id = ?',
            [id]
          );
        }

        await connection.commit();

        res.json({ message: 'Product status updated successfully' });
      } catch (error) {
        await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    } catch (error) {
      console.error('Update product status error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  async deleteProduct(req, res) {
    try {
      const { id } = req.params;

      const [result] = await pool.execute(
        'DELETE FROM products WHERE id = ?',
        [id]
      );

      if (result.affectedRows === 0) {
        return res.status(404).json({ error: 'Product not found' });
      }

      res.json({ message: 'Product deleted successfully' });
    } catch (error) {
      console.error('Delete product error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  async getProductStats(req, res) {
    try {
      const [statusStats] = await pool.execute(`
        SELECT status, COUNT(*) as count
        FROM products
        GROUP BY status
        ORDER BY FIELD(status, 'Received', 'In Progress', 'Ready', 'Delivered')
      `);

      const [priorityStats] = await pool.execute(`
        SELECT priority, COUNT(*) as count
        FROM products
        GROUP BY priority
        ORDER BY FIELD(priority, 'High', 'Medium', 'Low')
      `);

      const [monthlyStats] = await pool.execute(`
        SELECT 
          DATE_FORMAT(created_at, '%Y-%m') as month,
          COUNT(*) as jobs_created,
          SUM(COALESCE(final_cost, 0)) as total_revenue
        FROM products
        WHERE created_at >= DATE_SUB(NOW(), INTERVAL 12 MONTH)
        GROUP BY DATE_FORMAT(created_at, '%Y-%m')
        ORDER BY month DESC
      `);

      const [overdueJobs] = await pool.execute(`
        SELECT COUNT(*) as count
        FROM products
        WHERE status != 'Delivered' 
        AND estimated_completion_date < CURDATE()
      `);

      res.json({
        statusStats,
        priorityStats,
        monthlyStats,
        overdueJobs: overdueJobs[0].count
      });
    } catch (error) {
      console.error('Get product stats error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
}

// Validation rules
const createProductValidation = [
  body('customerId').isInt().withMessage('Valid customer ID is required'),
  body('productName').notEmpty().withMessage('Product name is required'),
  body('estimatedCost').optional().isDecimal().withMessage('Estimated cost must be a number'),
  body('finalCost').optional().isDecimal().withMessage('Final cost must be a number'),
  body('estimatedCompletionDate').optional().isDate().withMessage('Valid completion date is required'),
  body('priority').optional().isIn(['Low', 'Medium', 'High']).withMessage('Priority must be Low, Medium, or High')
];

const updateProductValidation = [
  body('productName').optional().notEmpty().withMessage('Product name cannot be empty'),
  body('estimatedCost').optional().isDecimal().withMessage('Estimated cost must be a number'),
  body('finalCost').optional().isDecimal().withMessage('Final cost must be a number'),
  body('estimatedCompletionDate').optional().isDate().withMessage('Valid completion date is required'),
  body('status').optional().isIn(['Received', 'In Progress', 'Ready', 'Delivered']).withMessage('Invalid status'),
  body('priority').optional().isIn(['Low', 'Medium', 'High']).withMessage('Priority must be Low, Medium, or High')
];

const updateStatusValidation = [
  body('newStatus').isIn(['Received', 'In Progress', 'Ready', 'Delivered']).withMessage('Invalid status'),
  body('notes').optional().isString().withMessage('Notes must be text')
];

module.exports = {
  productController: new ProductController(),
  createProductValidation,
  updateProductValidation,
  updateStatusValidation
};
