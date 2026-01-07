const cron = require('node-cron');
const pool = require('../config/database');
const emailService = require('../services/emailService');
const smsService = require('../services/smsService');

class ScheduledJobs {
  constructor() {
    this.isRunning = false;
  }

  start() {
    if (this.isRunning) {
      console.log('Scheduled jobs are already running');
      return;
    }

    this.isRunning = true;
    console.log('Starting scheduled jobs...');

    // Weekly summary - Every Monday at 9:00 AM
    cron.schedule('0 9 * * 1', async () => {
      console.log('Running weekly summary job...');
      await this.sendWeeklySummary();
    });

    // Monthly summary - 1st day of every month at 9:00 AM
    cron.schedule('0 9 1 * *', async () => {
      console.log('Running monthly summary job...');
      await this.sendMonthlySummary();
    });

    // Weekly SMS notifications - Every Friday at 4:00 PM
    cron.schedule('0 16 * * 5', async () => {
      console.log('Running weekly SMS notifications...');
      await this.sendWeeklySMSNotifications();
    });

    // Monthly SMS notifications - Last day of every month at 4:00 PM
    cron.schedule('0 16 28-31 * *', async () => {
      const today = new Date();
      const lastDayOfMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
      
      if (today.getDate() === lastDayOfMonth) {
        console.log('Running monthly SMS notifications...');
        await this.sendMonthlySMSNotifications();
      }
    });

    // Daily overdue job check - Every day at 8:00 AM
    cron.schedule('0 8 * * *', async () => {
      console.log('Running overdue job check...');
      await this.checkOverdueJobs();
    });

    console.log('Scheduled jobs started successfully');
  }

  async sendWeeklySummary() {
    try {
      const weekStart = new Date();
      weekStart.setDate(weekStart.getDate() - weekStart.getDay());
      weekStart.setHours(0, 0, 0, 0);

      const weekEnd = new Date(weekStart);
      weekEnd.setDate(weekEnd.getDate() + 6);
      weekEnd.setHours(23, 59, 59, 999);

      // Get weekly stats
      const [newJobs] = await pool.execute(
        'SELECT COUNT(*) as count FROM products WHERE created_at >= ? AND created_at <= ?',
        [weekStart, weekEnd]
      );

      const [completedJobs] = await pool.execute(
        'SELECT COUNT(*) as count FROM products WHERE status = "Delivered" AND actual_completion_date >= ? AND actual_completion_date <= ?',
        [weekStart, weekEnd]
      );

      const [inProgressJobs] = await pool.execute(
        'SELECT COUNT(*) as count FROM products WHERE status = "In Progress"'
      );

      const [readyJobs] = await pool.execute(
        'SELECT COUNT(*) as count FROM products WHERE status = "Ready"'
      );

      const [revenue] = await pool.execute(
        'SELECT COALESCE(SUM(amount), 0) as total FROM payments WHERE payment_date >= ? AND payment_date <= ?',
        [weekStart, weekEnd]
      );

      const [paymentsReceived] = await pool.execute(
        'SELECT COALESCE(SUM(amount), 0) as total FROM payments WHERE payment_date >= ? AND payment_date <= ?',
        [weekStart, weekEnd]
      );

      const [outstandingBalance] = await pool.execute(`
        SELECT 
          SUM(p.final_cost - COALESCE(SUM(pay.amount), 0)) as balance
        FROM products p
        LEFT JOIN payments pay ON p.id = pay.product_id
        WHERE p.status != 'Delivered'
        GROUP BY NULL
      `);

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

      const summaryData = {
        weekRange: `${weekStart.toLocaleDateString()} - ${weekEnd.toLocaleDateString()}`,
        newJobs: newJobs[0].count,
        completedJobs: completedJobs[0].count,
        inProgressJobs: inProgressJobs[0].count,
        readyJobs: readyJobs[0].count,
        totalRevenue: revenue[0].total,
        paymentsReceived: paymentsReceived[0].total,
        outstandingBalance: outstandingBalance[0]?.balance || 0,
        topCustomers
      };

      // Send email
      await emailService.sendWeeklySummary(summaryData);

      // Send SMS
      await smsService.sendWeeklySummary(summaryData);

      console.log('Weekly summary sent successfully');
    } catch (error) {
      console.error('Error sending weekly summary:', error);
    }
  }

  async sendMonthlySummary() {
    try {
      const monthStart = new Date();
      monthStart.setDate(1);
      monthStart.setHours(0, 0, 0, 0);

      const monthEnd = new Date(monthStart);
      monthEnd.setMonth(monthEnd.getMonth() + 1);
      monthEnd.setDate(0);
      monthEnd.setHours(23, 59, 59, 999);

      // Get monthly stats
      const [totalJobs] = await pool.execute(
        'SELECT COUNT(*) as count FROM products WHERE created_at >= ? AND created_at <= ?',
        [monthStart, monthEnd]
      );

      const [completedJobs] = await pool.execute(
        'SELECT COUNT(*) as count FROM products WHERE status = "Delivered" AND actual_completion_date >= ? AND actual_completion_date <= ?',
        [monthStart, monthEnd]
      );

      const [avgCompletion] = await pool.execute(`
        SELECT AVG(DATEDIFF(actual_completion_date, created_at)) as avg_days
        FROM products
        WHERE status = 'Delivered' 
        AND actual_completion_date >= ? AND actual_completion_date <= ?
      `, [monthStart, monthEnd]);

      const [financials] = await pool.execute(`
        SELECT 
          COALESCE(SUM(p.amount), 0) as revenue,
          COALESCE(SUM(pm.total_cost), 0) as costs
        FROM payments p
        LEFT JOIN product_materials pm ON DATE(p.payment_date) = DATE(pm.created_at)
        WHERE p.payment_date >= ? AND p.payment_date <= ?
      `, [monthStart, monthEnd]);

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

      const summaryData = {
        monthYear,
        totalJobs: totalJobs[0].count,
        completedJobs: completedJobs[0].count,
        avgCompletionTime: Math.round(avgCompletion[0].avg_days || 0),
        completionRate: totalJobs[0].count > 0 ? Math.round((completedJobs[0].count / totalJobs[0].count) * 100) : 0,
        totalRevenue: financials[0].revenue,
        totalCosts: financials[0].costs,
        netProfit: financials[0].revenue - financials[0].costs,
        avgJobValue: totalJobs[0].count > 0 ? financials[0].revenue / totalJobs[0].count : 0,
        topMaterials
      };

      // Send email
      await emailService.sendMonthlySummary(summaryData);

      // Send SMS
      await smsService.sendMonthlySummary(summaryData);

      console.log('Monthly summary sent successfully');
    } catch (error) {
      console.error('Error sending monthly summary:', error);
    }
  }

  async sendWeeklySMSNotifications() {
    try {
      // Get customers with jobs ready for pickup
      const [readyJobs] = await pool.execute(`
        SELECT 
          p.id,
          p.product_name,
          c.phone,
          CONCAT(c.first_name, ' ', c.last_name) as customer_name
        FROM products p
        JOIN customers c ON p.customer_id = c.id
        WHERE p.status = 'Ready'
        AND p.id NOT IN (
          SELECT DISTINCT product_id 
          FROM notifications 
          WHERE notification_type = 'SMS' 
          AND message LIKE '%ready for pickup%'
          AND created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)
        )
        LIMIT 50
      `);

      for (const job of readyJobs) {
        if (job.phone) {
          try {
            const message = `Hi ${job.customer_name}, your upholstery job "${job.product_name}" is ready for pickup. Thank you!`;
            const formattedPhone = smsService.formatPhoneNumber(job.phone);
            
            await smsService.sendSMS(formattedPhone, message);

            // Log notification
            await pool.execute(
              `INSERT INTO notifications (customer_id, product_id, notification_type, 
                                          recipient, message, status, sent_at) 
               VALUES (?, ?, 'SMS', ?, ?, 'Sent', NOW())`,
              [null, job.id, formattedPhone, message]
            );

            console.log(`Weekly SMS sent to ${job.customer_name} for job ${job.product_name}`);
          } catch (error) {
            console.error(`Failed to send SMS to ${job.customer_name}:`, error);
          }
        }
      }

      console.log(`Weekly SMS notifications sent to ${readyJobs.length} customers`);
    } catch (error) {
      console.error('Error sending weekly SMS notifications:', error);
    }
  }

  async sendMonthlySMSNotifications() {
    try {
      // Get customers with overdue jobs
      const [overdueJobs] = await pool.execute(`
        SELECT 
          p.id,
          p.product_name,
          p.estimated_completion_date,
          c.phone,
          CONCAT(c.first_name, ' ', c.last_name) as customer_name,
          DATEDIFF(CURDATE(), p.estimated_completion_date) as days_overdue
        FROM products p
        JOIN customers c ON p.customer_id = c.id
        WHERE p.status != 'Delivered' 
        AND p.estimated_completion_date < CURDATE()
        AND p.id NOT IN (
          SELECT DISTINCT product_id 
          FROM notifications 
          WHERE notification_type = 'SMS' 
          AND message LIKE '%overdue%'
          AND created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)
        )
        LIMIT 50
      `);

      for (const job of overdueJobs) {
        if (job.phone) {
          try {
            const message = `Hi ${job.customer_name}, your upholstery job "${job.product_name}" is ${job.days_overdue} days overdue. Please contact us. Thank you!`;
            const formattedPhone = smsService.formatPhoneNumber(job.phone);
            
            await smsService.sendSMS(formattedPhone, message);

            // Log notification
            await pool.execute(
              `INSERT INTO notifications (customer_id, product_id, notification_type, 
                                          recipient, message, status, sent_at) 
               VALUES (?, ?, 'SMS', ?, ?, 'Sent', NOW())`,
              [null, job.id, formattedPhone, message]
            );

            console.log(`Monthly overdue SMS sent to ${job.customer_name} for job ${job.product_name}`);
          } catch (error) {
            console.error(`Failed to send overdue SMS to ${job.customer_name}:`, error);
          }
        }
      }

      console.log(`Monthly SMS notifications sent to ${overdueJobs.length} customers`);
    } catch (error) {
      console.error('Error sending monthly SMS notifications:', error);
    }
  }

  async checkOverdueJobs() {
    try {
      const [overdueJobs] = await pool.execute(`
        SELECT 
          p.id,
          p.product_name,
          p.estimated_completion_date,
          c.phone,
          c.email,
          CONCAT(c.first_name, ' ', c.last_name) as customer_name,
          DATEDIFF(CURDATE(), p.estimated_completion_date) as days_overdue
        FROM products p
        JOIN customers c ON p.customer_id = c.id
        WHERE p.status != 'Delivered' 
        AND p.estimated_completion_date < CURDATE()
        AND p.estimated_completion_date >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)
      `);

      for (const job of overdueJobs) {
        // Send email notification
        if (job.email) {
          try {
            const subject = `Overdue Job Alert: ${job.product_name}`;
            const htmlContent = `
              <html>
                <body style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                  <h2>Overdue Job Alert</h2>
                  <p>Your upholstery job is now overdue:</p>
                  <div style="background-color: #f8d7da; padding: 15px; border-radius: 5px; margin: 20px 0;">
                    <h3>${job.product_name}</h3>
                    <p><strong>Days Overdue:</strong> ${job.days_overdue}</p>
                    <p><strong>Original Due Date:</strong> ${new Date(job.estimated_completion_date).toLocaleDateString()}</p>
                  </div>
                  <p>Please contact us to update on the status of your job.</p>
                </body>
              </html>
            `;
            
            await emailService.sendEmail(job.email, subject, htmlContent);
          } catch (error) {
            console.error(`Failed to send overdue email to ${job.customer_name}:`, error);
          }
        }

        // Send SMS notification
        if (job.phone) {
          try {
            const message = `Alert: Your upholstery job "${job.product_name}" is ${job.days_overdue} days overdue. Please contact us.`;
            const formattedPhone = smsService.formatPhoneNumber(job.phone);
            
            await smsService.sendSMS(formattedPhone, message);
          } catch (error) {
            console.error(`Failed to send overdue SMS to ${job.customer_name}:`, error);
          }
        }
      }

      console.log(`Overdue job check completed for ${overdueJobs.length} jobs`);
    } catch (error) {
      console.error('Error checking overdue jobs:', error);
    }
  }

  stop() {
    this.isRunning = false;
    console.log('Scheduled jobs stopped');
  }
}

module.exports = new ScheduledJobs();
