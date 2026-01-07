const nodemailer = require('nodemailer');
require('dotenv').config();

class EmailService {
  constructor() {
    this.transporter = null;
    
    // Only initialize if email credentials are provided and not placeholder values
    if (process.env.EMAIL_USER && 
        process.env.EMAIL_PASS && 
        process.env.EMAIL_USER !== 'your_email@gmail.com' &&
        process.env.EMAIL_PASS !== 'your_app_password') {
      this.transporter = nodemailer.createTransport({
        host: process.env.EMAIL_HOST,
        port: process.env.EMAIL_PORT,
        secure: false,
        auth: {
          user: process.env.EMAIL_USER,
          pass: process.env.EMAIL_PASS
        }
      });
    }
  }

  async sendEmail(to, subject, htmlContent) {
    if (!this.transporter) {
      console.log('Email service not configured - skipping email send');
      return { success: false, error: 'Email service not configured' };
    }
    
    try {
      const mailOptions = {
        from: process.env.EMAIL_USER,
        to: to,
        subject: subject,
        html: htmlContent
      };

      const result = await this.transporter.sendMail(mailOptions);
      console.log('Email sent successfully:', result.messageId);
      return { success: true, messageId: result.messageId };
    } catch (error) {
      console.error('Email sending failed:', error);
      throw new Error(`Email sending failed: ${error.message}`);
    }
  }

  async sendWeeklySummary(summaryData) {
    const htmlContent = this.generateWeeklySummaryHTML(summaryData);
    const subject = `Weekly Summary - Upholstery Shop (${summaryData.weekRange})`;
    
    return await this.sendEmail(process.env.EMAIL_USER, subject, htmlContent);
  }

  async sendMonthlySummary(summaryData) {
    const htmlContent = this.generateMonthlySummaryHTML(summaryData);
    const subject = `Monthly Summary - Upholstery Shop (${summaryData.monthYear})`;
    
    return await this.sendEmail(process.env.EMAIL_USER, subject, htmlContent);
  }

  async sendStatusUpdateNotification(customerEmail, productName, newStatus) {
    const htmlContent = this.generateStatusUpdateHTML(productName, newStatus);
    const subject = `Status Update: ${productName}`;
    
    return await this.sendEmail(customerEmail, subject, htmlContent);
  }

  generateWeeklySummaryHTML(data) {
    return `
      <html>
        <body style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2>Weekly Summary - Upholstery Shop</h2>
          <p><strong>Week:</strong> ${data.weekRange}</p>
          
          <h3>Job Statistics</h3>
          <ul>
            <li>New Jobs Received: ${data.newJobs}</li>
            <li>Jobs Completed: ${data.completedJobs}</li>
            <li>Jobs In Progress: ${data.inProgressJobs}</li>
            <li>Jobs Ready for Pickup: ${data.readyJobs}</li>
          </ul>
          
          <h3>Financial Summary</h3>
          <ul>
            <li>Total Revenue: $${data.totalRevenue.toFixed(2)}</li>
            <li>Payments Received: $${data.paymentsReceived.toFixed(2)}</li>
            <li>Outstanding Balance: $${data.outstandingBalance.toFixed(2)}</li>
          </ul>
          
          <h3>Top Customers</h3>
          <ul>
            ${data.topCustomers.map(customer => 
              `<li>${customer.name}: ${customer.jobCount} jobs</li>`
            ).join('')}
          </ul>
        </body>
      </html>
    `;
  }

  generateMonthlySummaryHTML(data) {
    return `
      <html>
        <body style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2>Monthly Summary - Upholstery Shop</h2>
          <p><strong>Month:</strong> ${data.monthYear}</p>
          
          <h3>Job Statistics</h3>
          <ul>
            <li>Total Jobs Processed: ${data.totalJobs}</li>
            <li>Jobs Completed: ${data.completedJobs}</li>
            <li>Average Completion Time: ${data.avgCompletionTime} days</li>
            <li>Completion Rate: ${data.completionRate}%</li>
          </ul>
          
          <h3>Financial Summary</h3>
          <ul>
            <li>Total Revenue: $${data.totalRevenue.toFixed(2)}</li>
            <li>Total Costs: $${data.totalCosts.toFixed(2)}</li>
            <li>Net Profit: $${data.netProfit.toFixed(2)}</li>
            <li>Average Job Value: $${data.avgJobValue.toFixed(2)}</li>
          </ul>
          
          <h3>Material Usage</h3>
          <ul>
            ${data.topMaterials.map(material => 
              `<li>${material.name}: ${material.quantity} ${material.unit}</li>`
            ).join('')}
          </ul>
        </body>
      </html>
    `;
  }

  generateStatusUpdateHTML(productName, newStatus) {
    return `
      <html>
        <body style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2>Status Update Notification</h2>
          <p>Your upholstery job has been updated!</p>
          
          <div style="background-color: #f5f5f5; padding: 15px; border-radius: 5px; margin: 20px 0;">
            <h3>${productName}</h3>
            <p><strong>New Status:</strong> <span style="color: #007bff;">${newStatus}</span></p>
          </div>
          
          <p>Thank you for choosing our upholstery shop!</p>
          <p>If you have any questions, please contact us.</p>
        </body>
      </html>
    `;
  }
}

module.exports = new EmailService();
