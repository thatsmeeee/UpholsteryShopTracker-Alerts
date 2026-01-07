const twilio = require('twilio');
require('dotenv').config();

class SMSService {
  constructor() {
    this.client = null;
    this.fromNumber = process.env.TWILIO_PHONE_NUMBER;
    
    // Only initialize if Twilio credentials are provided and not placeholder values
    if (process.env.TWILIO_ACCOUNT_SID && 
        process.env.TWILIO_AUTH_TOKEN && 
        process.env.TWILIO_ACCOUNT_SID !== 'your_twilio_account_sid' &&
        process.env.TWILIO_AUTH_TOKEN !== 'your_twilio_auth_token') {
      this.client = twilio(
        process.env.TWILIO_ACCOUNT_SID,
        process.env.TWILIO_AUTH_TOKEN
      );
    }
  }

  async sendSMS(to, message) {
    if (!this.client) {
      console.log('SMS service not configured - skipping SMS send');
      return { success: false, error: 'SMS service not configured' };
    }
    
    try {
      const result = await this.client.messages.create({
        body: message,
        from: this.fromNumber,
        to: to
      });

      console.log('SMS sent successfully:', result.sid);
      return { success: true, messageId: result.sid };
    } catch (error) {
      console.error('SMS sending failed:', error);
      throw new Error(`SMS sending failed: ${error.message}`);
    }
  }

  async sendWeeklySummary(summaryData) {
    const message = `Weekly Summary: ${summaryData.newJobs} new jobs, ${summaryData.completedJobs} completed, $${summaryData.totalRevenue.toFixed(2)} revenue. ${summaryData.weekRange}`;
    
    return await this.sendSMS(process.env.ADMIN_PHONE_NUMBER || this.fromNumber, message);
  }

  async sendMonthlySummary(summaryData) {
    const message = `Monthly Summary: ${summaryData.totalJobs} jobs, $${summaryData.totalRevenue.toFixed(2)} revenue, $${summaryData.netProfit.toFixed(2)} profit. ${summaryData.monthYear}`;
    
    return await this.sendSMS(process.env.ADMIN_PHONE_NUMBER || this.fromNumber, message);
  }

  async sendStatusUpdateNotification(customerPhone, productName, newStatus) {
    const message = `Status Update: Your upholstery job "${productName}" is now ${newStatus}. Thank you!`;
    
    return await this.sendSMS(customerPhone, message);
  }

  formatPhoneNumber(phone) {
    // Remove all non-digit characters
    const cleaned = phone.replace(/\D/g, '');
    
    // Check if it's a valid US number (10 or 11 digits)
    if (cleaned.length === 10) {
      return `+1${cleaned}`;
    } else if (cleaned.length === 11 && cleaned.startsWith('1')) {
      return `+${cleaned}`;
    } else if (cleaned.length === 11 && !cleaned.startsWith('1')) {
      return `+1${cleaned}`;
    }
    
    // Return as-is if it doesn't match expected patterns
    return phone.startsWith('+') ? phone : `+${cleaned}`;
  }
}

module.exports = new SMSService();
