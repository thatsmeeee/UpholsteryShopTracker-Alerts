# Deployment Guide

This guide provides detailed instructions for deploying the Upholstery Shop Tracking System in various environments.

## Table of Contents
1. [Development Setup](#development-setup)
2. [Production Deployment](#production-deployment)
3. [Docker Deployment](#docker-deployment)
4. [Cloud Deployment](#cloud-deployment)
5. [Security Considerations](#security-considerations)
6. [Monitoring and Maintenance](#monitoring-and-maintenance)

## Development Setup

### Prerequisites
- Node.js 16+ and npm
- MySQL 8.0+
- Git

### Quick Start
```bash
# Clone the repository
git clone <repository-url>
cd upholstery-shop

# Setup database
mysql -u root -p < database/schema.sql

# Backend setup
cd backend
npm install
cp .env.example .env
# Edit .env with your credentials
npm run dev

# Frontend setup (new terminal)
cd frontend
npx serve .
```

Access the application at `http://localhost:8080`

## Production Deployment

### Option 1: Traditional Server Setup

#### 1. Server Requirements
- Ubuntu 20.04+ / CentOS 8+ / Amazon Linux 2
- Minimum 2GB RAM, 2 CPU cores
- 20GB storage
- MySQL 8.0
- Node.js 16+
- Nginx (recommended)

#### 2. Database Setup
```bash
# Install MySQL
sudo apt update
sudo apt install mysql-server

# Secure MySQL
sudo mysql_secure_installation

# Create database and user
mysql -u root -p
CREATE DATABASE upholstery_shop;
CREATE USER 'upholstery_user'@'localhost' IDENTIFIED BY 'strong_password';
GRANT ALL PRIVILEGES ON upholstery_shop.* TO 'upholstery_user'@'localhost';
FLUSH PRIVILEGES;

# Import schema
mysql -u upholstery_user -p upholstery_shop < database/schema.sql
```

#### 3. Backend Deployment
```bash
# Clone repository
git clone <repository-url> /var/www/upholstery-shop
cd /var/www/upholstery-shop/backend

# Install dependencies
npm install --production

# Create environment file
cp .env.example .env
nano .env  # Edit with production values

# Install PM2 for process management
sudo npm install -g pm2

# Start application
pm2 start server.js --name "upholstery-api"
pm2 save
pm2 startup
```

#### 4. Frontend Deployment with Nginx
```bash
# Install Nginx
sudo apt install nginx

# Configure Nginx
sudo nano /etc/nginx/sites-available/upholstery-shop
```

Nginx configuration (`/etc/nginx/sites-available/upholstery-shop`):
```nginx
server {
    listen 80;
    server_name your-domain.com;
    
    # Frontend files
    location / {
        root /var/www/upholstery-shop/frontend;
        try_files $uri $uri/ /index.html;
    }
    
    # API proxy
    location /api/ {
        proxy_pass http://localhost:3001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}
```

```bash
# Enable site
sudo ln -s /etc/nginx/sites-available/upholstery-shop /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl restart nginx
```

#### 5. SSL Certificate (Let's Encrypt)
```bash
# Install Certbot
sudo apt install certbot python3-certbot-nginx

# Get certificate
sudo certbot --nginx -d your-domain.com

# Auto-renewal
sudo crontab -e
# Add: 0 12 * * * /usr/bin/certbot renew --quiet
```

### Option 2: PaaS Deployment

#### Heroku
```bash
# Install Heroku CLI
# Login to Heroku
heroku login

# Create app
heroku create your-app-name

# Set environment variables
heroku config:set NODE_ENV=production
heroku config:set DB_HOST=your-db-host
heroku config:set DB_USER=your-db-user
heroku config:set DB_PASSWORD=your-db-password
heroku config:set DB_NAME=your-db-name
heroku config:set JWT_SECRET=your-jwt-secret

# Deploy
git add .
git commit -m "Deploy to Heroku"
git push heroku main
```

#### Vercel (Frontend only)
```bash
# Install Vercel CLI
npm i -g vercel

# Deploy frontend
cd frontend
vercel --prod
```

## Docker Deployment

### Prerequisites
- Docker 20.10+
- Docker Compose 2.0+

### Quick Docker Setup
```bash
# Clone repository
git clone <repository-url>
cd upholstery-shop

# Create environment file
cp backend/.env.example .env
# Edit .env with your values

# Start all services
docker-compose up -d

# Check status
docker-compose ps

# View logs
docker-compose logs -f
```

### Production Docker Setup
```bash
# Use production compose file
docker-compose -f docker-compose.yml -f docker-compose.prod.yml up -d

# Scale if needed
docker-compose up -d --scale app=2
```

### Docker Maintenance
```bash
# Update services
docker-compose pull
docker-compose up -d

# Backup database
docker-compose exec mysql mysqldump -u root -p upholstery_shop > backup.sql

# Clean up
docker system prune -f
```

## Cloud Deployment

### AWS Deployment

#### 1. RDS Database
```bash
# Create RDS MySQL instance
aws rds create-db-instance \
    --db-instance-identifier upholstery-shop-db \
    --db-instance-class db.t3.micro \
    --engine mysql \
    --master-username admin \
    --master-user-password your-password \
    --allocated-storage 20 \
    --vpc-security-group-ids sg-xxxxxxxxx \
    --db-subnet-group-name default
```

#### 2. EC2 Application Server
```bash
# Create EC2 instance
aws ec2 run-instances \
    --image-id ami-xxxxxxxxx \
    --instance-type t3.micro \
    --key-name your-key-pair \
    --security-group-ids sg-xxxxxxxxx \
    --subnet-id subnet-xxxxxxxxx \
    --user-data file://setup-script.sh
```

User data script (`setup-script.sh`):
```bash
#!/bin/bash
yum update -y
yum install -y git nodejs npm mysql
cd /opt
git clone <repository-url>
cd upholstery-shop/backend
npm install --production
pm2 start server.js --name upholstery-api
```

#### 3. ECS (Container) Deployment
```bash
# Create ECR repository
aws ecr create-repository --repository-name upholstery-shop

# Build and push image
docker build -t upholstery-shop ./backend
aws ecr get-login-password --region us-west-2 | docker login --username AWS --password-stdin <account-id>.dkr.ecr.us-west-2.amazonaws.com
docker tag upholstery-shop:latest <account-id>.dkr.ecr.us-west-2.amazonaws.com/upholstery-shop:latest
docker push <account-id>.dkr.ecr.us-west-2.amazonaws.com/upholstery-shop:latest

# Deploy to ECS
aws ecs create-service --cluster upholstery-shop --service-name api --task-definition upholstery-shop-task --desired-count 2
```

### Google Cloud Platform

#### Cloud Run Deployment
```bash
# Enable APIs
gcloud services enable run.googleapis.com
gcloud services enable sqladmin.googleapis.com

# Create Cloud SQL instance
gcloud sql instances create upholstery-shop-db \
    --database-version=MYSQL_8_0 \
    --tier=db-f1-micro \
    --region=us-central1

# Deploy to Cloud Run
gcloud run deploy upholstery-shop-api \
    --image gcr.io/your-project/upholstery-shop \
    --platform managed \
    --region us-central1 \
    --allow-unauthenticated
```

### Azure Deployment

#### Container Instances
```bash
# Create resource group
az group create --name upholstery-shop-rg --location eastus

# Create container instance
az container create \
    --resource-group upholstery-shop-rg \
    --name upholstery-shop-api \
    --image your-registry/upholstery-shop \
    --cpu 1 \
    --memory 2 \
    --ports 3001 \
    --environment-variables NODE_ENV=production DB_HOST=your-db-host
```

## Security Considerations

### 1. Environment Security
- Use strong, unique passwords
- Rotate secrets regularly
- Use environment variables for sensitive data
- Never commit `.env` files to version control

### 2. Network Security
- Use HTTPS in production
- Implement rate limiting
- Configure firewall rules
- Use VPN for admin access

### 3. Application Security
- Keep dependencies updated
- Implement input validation
- Use prepared statements for database queries
- Enable security headers

### 4. Database Security
- Restrict database access
- Use least privilege principle
- Enable database auditing
- Regular backups

### 5. Monitoring and Logging
```bash
# Set up log rotation
sudo nano /etc/logrotate.d/upholstery-shop

# Content:
/var/log/upholstery-shop/*.log {
    daily
    missingok
    rotate 52
    compress
    delaycompress
    notifempty
    create 644 www-data www-data
    postrotate
        pm2 reload upholstery-api
    endscript
}
```

## Monitoring and Maintenance

### 1. Health Checks
```bash
# Add to crontab
*/5 * * * * curl -f http://localhost:3001/health || echo "API down" | mail -s "API Alert" admin@example.com
```

### 2. Backup Strategy
```bash
# Database backup script
#!/bin/bash
DATE=$(date +%Y%m%d_%H%M%S)
mysqldump -u upholstery_user -p upholstery_shop > /backup/upholstery_shop_$DATE.sql
find /backup -name "upholstery_shop_*.sql" -mtime +7 -delete
```

### 3. Performance Monitoring
```bash
# PM2 Monitoring
pm2 monit

# System monitoring
htop
iotop
nethogs
```

### 4. Update Process
```bash
# Update application
cd /var/www/upholstery-shop
git pull origin main
npm install --production
pm2 restart upholstery-api

# Update dependencies
npm audit fix
npm update
```

### 5. Scaling Considerations
- Use load balancers for multiple instances
- Implement database read replicas
- Use CDN for static assets
- Consider microservices architecture for large scale

## Troubleshooting

### Common Issues

1. **Database Connection Failed**
   ```bash
   # Check MySQL status
   sudo systemctl status mysql
   
   # Check connection
   mysql -u upholstery_user -p -h localhost upholstery_shop
   ```

2. **Application Won't Start**
   ```bash
   # Check PM2 logs
   pm2 logs upholstery-api
   
   # Check Node.js version
   node --version
   ```

3. **Nginx 502 Bad Gateway**
   ```bash
   # Check Nginx error log
   sudo tail -f /var/log/nginx/error.log
   
   # Test backend directly
   curl http://localhost:3001/health
   ```

4. **SSL Certificate Issues**
   ```bash
   # Check certificate
   openssl x509 -in /etc/letsencrypt/live/your-domain.com/cert.pem -text -noout
   
   # Renew certificate
   sudo certbot renew
   ```

### Performance Optimization

1. **Database Optimization**
   ```sql
   -- Add indexes
   CREATE INDEX idx_products_status ON products(status);
   CREATE INDEX idx_products_customer ON products(customer_id);
   ```

2. **Application Caching**
   ```javascript
   // Implement Redis caching
   const redis = require('redis');
   const client = redis.createClient();
   ```

3. **Frontend Optimization**
   ```bash
   # Minify assets
   npm run build
   
   # Enable compression
   # Already configured in nginx.conf
   ```

This deployment guide covers the most common deployment scenarios. Choose the option that best fits your infrastructure requirements and expertise level.
