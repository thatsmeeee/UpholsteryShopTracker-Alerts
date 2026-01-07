# Upholstery Shop Tracking System

A comprehensive web-based tracking system for upholstery shops to manage customers, products, payments, and notifications with automated email/SMS capabilities.

## Features

### Core Functionality
- **Customer Management**: Complete CRUD operations for customer data with contact information
- **Product/Job Tracking**: Track upholstery jobs from intake to completion with status updates
- **Payment Management**: Record and track payments with multiple payment methods
- **Material Management**: Track materials used and costs for each job
- **Status History**: Automatic logging of all status changes with timestamps

### Advanced Features
- **Automated Notifications**: Email and SMS notifications for status updates
- **Scheduled Reports**: Weekly and monthly summaries sent automatically
- **Dashboard Analytics**: Real-time charts and statistics
- **Search & Filtering**: Advanced search and filtering capabilities
- **Responsive Design**: Works on desktop, tablet, and mobile devices

### Authentication & Security
- **Role-based Access**: Admin and staff roles with different permissions
- **JWT Authentication**: Secure token-based authentication
- **Input Validation**: Comprehensive validation on all inputs
- **Error Handling**: Robust error handling and logging

## Technology Stack

### Backend
- **Node.js** - Runtime environment
- **Express.js** - Web framework
- **MySQL** - Database
- **JWT** - Authentication tokens
- **bcryptjs** - Password hashing
- **node-cron** - Scheduled jobs
- **nodemailer** - Email service
- **twilio** - SMS service

### Frontend
- **HTML5** - Markup
- **CSS3** - Styling with Bootstrap 5
- **JavaScript (ES6+)** - Client-side logic
- **Chart.js** - Data visualization
- **Bootstrap 5** - UI framework
- **Font Awesome** - Icons

## Project Structure

```
upholstery-shop/
├── backend/
│   ├── config/
│   │   └── database.js          # Database configuration
│   ├── controllers/
│   │   ├── authController.js     # Authentication logic
│   │   ├── customerController.js # Customer CRUD operations
│   │   ├── productController.js  # Product CRUD operations
│   │   ├── paymentController.js  # Payment CRUD operations
│   │   ├── notificationController.js # Notification logic
│   │   └── dashboardController.js # Dashboard data
│   ├── cron/
│   │   └── scheduledJobs.js      # Automated tasks
│   ├── middleware/
│   │   └── auth.js              # Authentication middleware
│   ├── routes/
│   │   ├── auth.js               # Authentication routes
│   │   ├── customers.js          # Customer routes
│   │   ├── products.js           # Product routes
│   │   ├── payments.js           # Payment routes
│   │   ├── notifications.js      # Notification routes
│   │   └── dashboard.js          # Dashboard routes
│   ├── services/
│   │   ├── emailService.js       # Email functionality
│   │   └── smsService.js         # SMS functionality
│   ├── package.json              # Backend dependencies
│   ├── server.js                 # Main server file
│   └── .env.example              # Environment variables template
├── frontend/
│   ├── css/
│   │   └── styles.css            # Custom styles
│   ├── js/
│   │   ├── api.js                # API service layer
│   │   ├── app.js                # Main application logic
│   │   ├── dashboard.js          # Dashboard functionality
│   │   ├── products.js           # Product management
│   │   ├── customers.js          # Customer management
│   │   ├── payments.js           # Payment management
│   │   └── notifications.js      # Notification management
│   └── index.html                # Main HTML file
├── database/
│   └── schema.sql                # Database schema
└── README.md                     # This file
```

## Installation & Setup

### Prerequisites
- Node.js (v16 or higher)
- MySQL (v8.0 or higher)
- npm or yarn

### 1. Database Setup

1. Create a MySQL database:
```sql
CREATE DATABASE upholstery_shop;
```

2. Import the database schema:
```bash
mysql -u root -p upholstery_shop < database/schema.sql
```

### 2. Backend Setup

1. Navigate to the backend directory:
```bash
cd backend
```

2. Install dependencies:
```bash
npm install
```

3. Create environment file:
```bash
cp .env.example .env
```

4. Configure environment variables in `.env`:
```env
# Database Configuration
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_password
DB_NAME=upholstery_shop

# JWT Configuration
JWT_SECRET=your_super_secret_jwt_key_here
JWT_EXPIRES_IN=24h

# Email Configuration (Gmail)
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=your_email@gmail.com
EMAIL_PASS=your_app_password

# Twilio SMS Configuration
TWILIO_ACCOUNT_SID=your_twilio_account_sid
TWILIO_AUTH_TOKEN=your_twilio_auth_token
TWILIO_PHONE_NUMBER=your_twilio_phone_number

# Server Configuration
PORT=3001
NODE_ENV=development
```

5. Start the backend server:
```bash
npm run dev
```

The backend will be running on `http://localhost:3001`

### 3. Frontend Setup

1. Navigate to the frontend directory:
```bash
cd frontend
```

2. The frontend uses static files, so no installation is required. Simply serve the files:

Option A: Using Node.js serve:
```bash
npx serve .
```

Option B: Using Python:
```bash
python -m http.server 8080
```

Option C: Using Live Server extension in VS Code

The frontend will be running on `http://localhost:8080`

### 4. Default Login

The system comes with a default admin user:
- **Username**: admin
- **Password**: admin123

## API Documentation

### Authentication Endpoints
- `POST /api/auth/login` - User login
- `POST /api/auth/register` - User registration
- `GET /api/auth/profile` - Get user profile
- `PUT /api/auth/profile` - Update user profile

### Customer Endpoints
- `GET /api/customers` - Get all customers
- `GET /api/customers/:id` - Get customer by ID
- `POST /api/customers` - Create new customer
- `PUT /api/customers/:id` - Update customer
- `DELETE /api/customers/:id` - Delete customer

### Product Endpoints
- `GET /api/products` - Get all products
- `GET /api/products/:id` - Get product by ID
- `POST /api/products` - Create new product
- `PUT /api/products/:id` - Update product
- `PUT /api/products/:id/status` - Update product status
- `DELETE /api/products/:id` - Delete product

### Payment Endpoints
- `GET /api/payments` - Get all payments
- `GET /api/payments/:id` - Get payment by ID
- `POST /api/payments` - Create new payment
- `PUT /api/payments/:id` - Update payment
- `DELETE /api/payments/:id` - Delete payment

### Notification Endpoints
- `GET /api/notifications` - Get all notifications
- `POST /api/notifications/email` - Send email notification
- `POST /api/notifications/sms` - Send SMS notification
- `POST /api/notifications/status-update` - Send status update notification

### Dashboard Endpoints
- `GET /api/dashboard` - Get dashboard statistics
- `GET /api/dashboard/weekly-summary` - Get weekly summary
- `GET /api/dashboard/monthly-summary` - Get monthly summary

## Scheduled Jobs

The system includes automated tasks that run on schedules:

### Weekly Summary (Every Monday at 9:00 AM)
- Sends email summary of weekly activities
- Sends SMS summary to admin
- Includes new jobs, completed jobs, and revenue

### Monthly Summary (1st of every month at 9:00 AM)
- Sends comprehensive monthly report
- Includes financial summaries and statistics
- Sends both email and SMS notifications

### Weekly SMS Notifications (Every Friday at 4:00 PM)
- Sends SMS to customers with jobs ready for pickup
- Avoids duplicate notifications

### Monthly SMS Notifications (Last day of month at 4:00 PM)
- Sends overdue job reminders to customers
- Includes days overdue information

### Daily Overdue Check (Every day at 8:00 AM)
- Checks for overdue jobs
- Sends notifications to customers
- Updates system alerts

## Email & SMS Configuration

### Gmail Setup
1. Enable 2-factor authentication on your Gmail account
2. Generate an App Password:
   - Go to Google Account settings
   - Security → 2-Step Verification → App passwords
   - Generate a new app password for this application
3. Use the app password in the `EMAIL_PASS` environment variable

### Twilio Setup
1. Create a Twilio account
2. Get your Account SID and Auth Token from the dashboard
3. Purchase a phone number or use your Twilio number
4. Add these credentials to your environment variables

## Deployment

### Production Deployment

1. **Backend Deployment**:
```bash
# Install production dependencies
npm install --production

# Set NODE_ENV=production
export NODE_ENV=production

# Start the server
npm start
```

2. **Frontend Deployment**:
- Upload the frontend files to a web server
- Configure the web server to serve static files
- Update the API base URL in `frontend/js/api.js` if needed

3. **Database**:
- Use a production MySQL database
- Configure proper security settings
- Set up regular backups

4. **Process Management**:
- Use PM2 or similar process manager
- Configure auto-restart on crashes
- Set up monitoring

### Docker Deployment

Create a `Dockerfile` for the backend:

```dockerfile
FROM node:16-alpine

WORKDIR /app

COPY package*.json ./
RUN npm install --production

COPY . .

EXPOSE 3001

CMD ["npm", "start"]
```

Create a `docker-compose.yml`:

```yaml
version: '3.8'

services:
  app:
    build: ./backend
    ports:
      - "3001:3001"
    environment:
      - NODE_ENV=production
      - DB_HOST=db
    depends_on:
      - db

  db:
    image: mysql:8.0
    environment:
      MYSQL_ROOT_PASSWORD: your_password
      MYSQL_DATABASE: upholstery_shop
    volumes:
      - mysql_data:/var/lib/mysql

volumes:
  mysql_data:
```

## Security Considerations

1. **Environment Variables**: Never commit `.env` files to version control
2. **Database Security**: Use strong passwords and limit access
3. **HTTPS**: Use HTTPS in production
4. **Input Validation**: All inputs are validated on both client and server
5. **Rate Limiting**: Consider implementing rate limiting for API endpoints
6. **Regular Updates**: Keep dependencies updated for security patches

## Troubleshooting

### Common Issues

1. **Database Connection Errors**:
   - Check MySQL service is running
   - Verify database credentials in `.env`
   - Ensure database exists and schema is imported

2. **Email Sending Fails**:
   - Verify Gmail app password is correct
   - Check if 2-factor authentication is enabled
   - Ensure less secure apps access is allowed (if needed)

3. **SMS Sending Fails**:
   - Verify Twilio credentials
   - Check Twilio account balance
   - Ensure phone numbers are in E.164 format

4. **Frontend API Errors**:
   - Check backend is running on correct port
   - Verify CORS settings
   - Check network connectivity

### Logs

- Backend logs are displayed in the console
- Check browser console for frontend errors
- Database errors are logged to console

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## License

This project is licensed under the MIT License.

## Support

For support and questions, please create an issue in the repository or contact the development team.

---

**Note**: This is a production-ready system. Ensure proper security measures are in place before deploying to a production environment.
