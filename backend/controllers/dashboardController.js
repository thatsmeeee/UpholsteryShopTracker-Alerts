const pool = require('../config/database');

class DashboardController {
  async getDashboardStats(req, res) {
    try {
      // Get overall stats
      const [overallStats] = await pool.execute(`
        SELECT 
          (SELECT COUNT(*) FROM customers) as total_customers,
          (SELECT COUNT(*) FROM products) as total_products,
          (SELECT COUNT(*) FROM products WHERE status = 'Received') as received_jobs,
          (SELECT COUNT(*) FROM products WHERE status = 'In Progress') as in_progress_jobs,
          (SELECT COUNT(*) FROM products WHERE status = 'Ready') as ready_jobs,
          (SELECT COUNT(*) FROM products WHERE status = 'Delivered') as delivered_jobs,
          (SELECT COUNT(*) FROM products WHERE status != 'Delivered' AND estimated_completion_date < CURDATE()) as overdue_jobs,
          (SELECT COALESCE(SUM(amount), 0) FROM payments WHERE payment_date >= DATE_SUB(NOW(), INTERVAL 30 DAY)) as monthly_revenue,
          (SELECT COALESCE(SUM(amount), 0) FROM payments) as total_revenue
      `);

      // Get monthly revenue for the past 12 months
      const [monthlyRevenue] = await pool.execute(`
        SELECT 
          DATE_FORMAT(payment_date, '%Y-%m') as month,
          SUM(amount) as revenue,
          COUNT(*) as payment_count
        FROM payments
        WHERE payment_date >= DATE_SUB(NOW(), INTERVAL 12 MONTH)
        GROUP BY DATE_FORMAT(payment_date, '%Y-%m')
        ORDER BY month ASC
      `);

      // Get job status distribution
      const [jobStatusDistribution] = await pool.execute(`
        SELECT status, COUNT(*) as count
        FROM products
        GROUP BY status
        ORDER BY FIELD(status, 'Received', 'In Progress', 'Ready', 'Delivered')
      `);

      // Get priority distribution
      const [priorityDistribution] = await pool.execute(`
        SELECT priority, COUNT(*) as count
        FROM products
        WHERE status != 'Delivered'
        GROUP BY priority
        ORDER BY FIELD(priority, 'High', 'Medium', 'Low')
      `);

      // Get recent activities
      const [recentActivities] = await pool.execute(`
        (SELECT 
          'Status Change' as activity_type,
          CONCAT('Product status changed to ', sh.new_status) as description,
          sh.timestamp as created_at,
          u.full_name as user_name,
          p.product_name,
          CONCAT(c.first_name, ' ', c.last_name) as customer_name
        FROM status_history sh
        JOIN users u ON sh.changed_by = u.id
        JOIN products p ON sh.product_id = p.id
        JOIN customers c ON p.customer_id = c.id
        ORDER BY sh.timestamp DESC
        LIMIT 5)
        UNION ALL
        (SELECT 
          'New Payment' as activity_type,
          CONCAT('Payment of $', FORMAT(p.amount, 2), ' received') as description,
          p.created_at as created_at,
          u.full_name as user_name,
          pr.product_name,
          CONCAT(c.first_name, ' ', c.last_name) as customer_name
        FROM payments p
        JOIN users u ON p.created_by = u.id
        JOIN products pr ON p.product_id = pr.id
        JOIN customers c ON pr.customer_id = c.id
        ORDER BY p.created_at DESC
        LIMIT 5)
        ORDER BY created_at DESC
        LIMIT 10
      `);

      // Get top customers by revenue
      const [topCustomers] = await pool.execute(`
        SELECT 
          c.id,
          CONCAT(c.first_name, ' ', c.last_name) as customer_name,
          COUNT(p.id) as job_count,
          COALESCE(SUM(p.final_cost), 0) as total_spent,
          COALESCE(SUM(pay.amount), 0) as total_paid
        FROM customers c
        LEFT JOIN products p ON c.id = p.customer_id
        LEFT JOIN payments pay ON p.id = pay.product_id
        GROUP BY c.id, c.first_name, c.last_name
        HAVING job_count > 0
        ORDER BY total_spent DESC
        LIMIT 10
      `);

      // Get upcoming deadlines
      const [upcomingDeadlines] = await pool.execute(`
        SELECT 
          p.id,
          p.product_name,
          p.status,
          p.estimated_completion_date,
          DATEDIFF(p.estimated_completion_date, CURDATE()) as days_until_deadline,
          CONCAT(c.first_name, ' ', c.last_name) as customer_name,
          c.phone
        FROM products p
        JOIN customers c ON p.customer_id = c.id
        WHERE p.status != 'Delivered'
        AND p.estimated_completion_date >= CURDATE()
        AND p.estimated_completion_date <= DATE_ADD(CURDATE(), INTERVAL 7 DAY)
        ORDER BY p.estimated_completion_date ASC
        LIMIT 10
      `);

      // Get material usage stats
      const [materialUsage] = await pool.execute(`
        SELECT 
          m.name,
          m.type,
          SUM(pm.quantity_used) as total_used,
          SUM(pm.total_cost) as total_cost
        FROM materials m
        JOIN product_materials pm ON m.id = pm.material_id
        GROUP BY m.id, m.name, m.type
        ORDER BY total_cost DESC
        LIMIT 10
      `);

      res.json({
        overallStats: overallStats[0],
        monthlyRevenue,
        jobStatusDistribution,
        priorityDistribution,
        recentActivities,
        topCustomers,
        upcomingDeadlines,
        materialUsage
      });
    } catch (error) {
      console.error('Get dashboard stats error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  async getWeeklySummary(req, res) {
    try {
      const weekStart = new Date();
      weekStart.setDate(weekStart.getDate() - weekStart.getDay());
      weekStart.setHours(0, 0, 0, 0);

      const weekEnd = new Date(weekStart);
      weekEnd.setDate(weekEnd.getDate() + 6);
      weekEnd.setHours(23, 59, 59, 999);

      // Get new jobs this week
      const [newJobs] = await pool.execute(
        'SELECT COUNT(*) as count FROM products WHERE created_at >= ? AND created_at <= ?',
        [weekStart, weekEnd]
      );

      // Get completed jobs this week
      const [completedJobs] = await pool.execute(
        'SELECT COUNT(*) as count FROM products WHERE status = "Delivered" AND actual_completion_date >= ? AND actual_completion_date <= ?',
        [weekStart, weekEnd]
      );

      // Get revenue this week
      const [revenue] = await pool.execute(
        'SELECT COALESCE(SUM(amount), 0) as total FROM payments WHERE payment_date >= ? AND payment_date <= ?',
        [weekStart, weekEnd]
      );

      // Get top customers this week
      const [topCustomers] = await pool.execute(`
        SELECT 
          CONCAT(c.first_name, ' ', c.last_name) as name,
          COUNT(p.id) as job_count
        FROM customers c
        JOIN products p ON c.id = p.customer_id
        WHERE p.created_at >= ? AND p.created_at <= ?
        GROUP BY c.id, c.first_name, c.last_name
        ORDER BY job_count DESC
        LIMIT 5
      `, [weekStart, weekEnd]);

      const weekRange = `${weekStart.toLocaleDateString()} - ${weekEnd.toLocaleDateString()}`;

      res.json({
        weekRange,
        newJobs: newJobs[0].count,
        completedJobs: completedJobs[0].count,
        totalRevenue: revenue[0].total,
        topCustomers
      });
    } catch (error) {
      console.error('Get weekly summary error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  async getMonthlySummary(req, res) {
    try {
      const monthStart = new Date();
      monthStart.setDate(1);
      monthStart.setHours(0, 0, 0, 0);

      const monthEnd = new Date(monthStart);
      monthEnd.setMonth(monthEnd.getMonth() + 1);
      monthEnd.setDate(0);
      monthEnd.setHours(23, 59, 59, 999);

      // Get total jobs this month
      const [totalJobs] = await pool.execute(
        'SELECT COUNT(*) as count FROM products WHERE created_at >= ? AND created_at <= ?',
        [monthStart, monthEnd]
      );

      // Get completed jobs this month
      const [completedJobs] = await pool.execute(
        'SELECT COUNT(*) as count FROM products WHERE status = "Delivered" AND actual_completion_date >= ? AND actual_completion_date <= ?',
        [monthStart, monthEnd]
      );

      // Get revenue and costs
      const [financials] = await pool.execute(`
        SELECT 
          COALESCE(SUM(p.amount), 0) as revenue,
          COALESCE(SUM(pm.total_cost), 0) as costs
        FROM payments p
        LEFT JOIN product_materials pm ON DATE(p.payment_date) = DATE(pm.created_at)
        WHERE p.payment_date >= ? AND p.payment_date <= ?
      `, [monthStart, monthEnd]);

      // Get average completion time
      const [avgCompletion] = await pool.execute(`
        SELECT AVG(DATEDIFF(actual_completion_date, created_at)) as avg_days
        FROM products
        WHERE status = 'Delivered' 
        AND actual_completion_date >= ? AND actual_completion_date <= ?
      `, [monthStart, monthEnd]);

      // Get top materials
      const [topMaterials] = await pool.execute(`
        SELECT 
          m.name,
          SUM(pm.quantity_used) as quantity,
          m.unit
        FROM materials m
        JOIN product_materials pm ON m.id = pm.material_id
        WHERE pm.created_at >= ? AND pm.created_at <= ?
        GROUP BY m.id, m.name, m.unit
        ORDER BY quantity DESC
        LIMIT 5
      `, [monthStart, monthEnd]);

      const monthYear = monthStart.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

      res.json({
        monthYear,
        totalJobs: totalJobs[0].count,
        completedJobs: completedJobs[0].count,
        totalRevenue: financials[0].revenue,
        totalCosts: financials[0].costs,
        netProfit: financials[0].revenue - financials[0].costs,
        avgCompletionTime: Math.round(avgCompletion[0].avg_days || 0),
        completionRate: totalJobs[0].count > 0 ? Math.round((completedJobs[0].count / totalJobs[0].count) * 100) : 0,
        avgJobValue: totalJobs[0].count > 0 ? financials[0].revenue / totalJobs[0].count : 0,
        topMaterials
      });
    } catch (error) {
      console.error('Get monthly summary error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
}

module.exports = new DashboardController();
