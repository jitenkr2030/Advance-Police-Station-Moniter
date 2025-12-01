# 🚀 Deployment Guide
## Police Station Monitoring Platform

---

## Table of Contents

1. [System Requirements](#system-requirements)
2. [Server Deployment](#server-deployment)
3. [Agent Deployment](#agent-deployment)
4. [Dashboard Deployment](#dashboard-deployment)
5. [Database Setup](#database-setup)
6. [SSL Configuration](#ssl-configuration)
7. [Monitoring & Maintenance](#monitoring--maintenance)
8. [Troubleshooting](#troubleshooting)

---

## System Requirements

### Central Server

**Minimum Requirements:**
- CPU: 4 cores (8 cores recommended)
- RAM: 8GB (16GB recommended)
- Storage: 500GB SSD (1TB recommended)
- OS: Ubuntu 20.04 LTS / CentOS 8
- Network: 100 Mbps (1 Gbps recommended)

**Software:**
- Node.js 18+
- MongoDB 6+
- Redis 6+
- Nginx 1.18+
- SSL Certificate

### Police Station Agent

**Minimum Requirements:**
- CPU: 2 cores
- RAM: 2GB
- Storage: 20GB
- OS: Ubuntu 20.04 / CentOS 8 / Windows 10+
- Network: Stable internet connection

---

## Server Deployment

### 1. Prepare Server

```bash
# Update system
sudo apt update && sudo apt upgrade -y

# Install dependencies
sudo apt install -y curl git build-essential

# Install Node.js
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt install -y nodejs

# Verify installation
node -v
npm -v
```

### 2. Install MongoDB

```bash
# Import MongoDB public key
wget -qO - https://www.mongodb.org/static/pgp/server-6.0.asc | sudo apt-key add -

# Add MongoDB repository
echo "deb [ arch=amd64,arm64 ] https://repo.mongodb.org/apt/ubuntu focal/mongodb-org/6.0 multiverse" | sudo tee /etc/apt/sources.list.d/mongodb-org-6.0.list

# Install MongoDB
sudo apt update
sudo apt install -y mongodb-org

# Start MongoDB
sudo systemctl start mongod
sudo systemctl enable mongod

# Verify
sudo systemctl status mongod
```

### 3. Install Redis

```bash
# Install Redis
sudo apt install -y redis-server

# Configure Redis
sudo nano /etc/redis/redis.conf
# Set: supervised systemd
# Set: bind 127.0.0.1

# Restart Redis
sudo systemctl restart redis
sudo systemctl enable redis

# Verify
redis-cli ping
```

### 4. Deploy Monitoring Server

```bash
# Create application directory
sudo mkdir -p /opt/police-monitor
cd /opt/police-monitor

# Clone repository (or copy files)
# git clone <repository-url> .

# Copy server files
sudo cp -r /workspace/PoliceStationMonitor/server/* /opt/police-monitor/

# Install dependencies
sudo npm install --production

# Create environment file
sudo nano .env
```

**.env Configuration:**

```env
# Server Configuration
PORT=3000
NODE_ENV=production

# Database
MONGODB_URI=mongodb://localhost:27017/police_monitor
REDIS_URL=redis://localhost:6379

# Security
JWT_SECRET=<generate-secure-random-string>
SESSION_SECRET=<generate-secure-random-string>

# CORS
ALLOWED_ORIGINS=https://dashboard.police.gov.in,https://mobile.police.gov.in

# Notifications
TWILIO_ACCOUNT_SID=<your-twilio-sid>
TWILIO_AUTH_TOKEN=<your-twilio-token>
TWILIO_PHONE_NUMBER=<your-twilio-phone>

EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=<your-email>
EMAIL_PASS=<your-password>

# WhatsApp (via Twilio or WABA)
WHATSAPP_ENABLED=true
WHATSAPP_API_URL=<whatsapp-api-url>
```

### 5. Create Systemd Service

```bash
sudo nano /etc/systemd/system/police-monitor.service
```

**Service Configuration:**

```ini
[Unit]
Description=Police Station Monitoring Server
After=network.target mongod.service redis.service

[Service]
Type=simple
User=root
WorkingDirectory=/opt/police-monitor
ExecStart=/usr/bin/node /opt/police-monitor/server.js
Restart=always
RestartSec=10
StandardOutput=syslog
StandardError=syslog
SyslogIdentifier=police-monitor
Environment=NODE_ENV=production

[Install]
WantedBy=multi-user.target
```

### 6. Start Server

```bash
# Reload systemd
sudo systemctl daemon-reload

# Enable and start service
sudo systemctl enable police-monitor
sudo systemctl start police-monitor

# Check status
sudo systemctl status police-monitor

# View logs
sudo journalctl -u police-monitor -f
```

---

## SSL Configuration with Nginx

### 1. Install Nginx

```bash
sudo apt install -y nginx
```

### 2. Install SSL Certificate (Let's Encrypt)

```bash
# Install Certbot
sudo apt install -y certbot python3-certbot-nginx

# Obtain certificate
sudo certbot --nginx -d monitor.police.gov.in
```

### 3. Configure Nginx

```bash
sudo nano /etc/nginx/sites-available/police-monitor
```

**Nginx Configuration:**

```nginx
upstream police_monitor {
    server 127.0.0.1:3000;
    keepalive 64;
}

server {
    listen 80;
    server_name monitor.police.gov.in;
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name monitor.police.gov.in;

    ssl_certificate /etc/letsencrypt/live/monitor.police.gov.in/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/monitor.police.gov.in/privkey.pem;
    
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers HIGH:!aNULL:!MD5;
    ssl_prefer_server_ciphers on;

    # Security headers
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-XSS-Protection "1; mode=block" always;

    # Logging
    access_log /var/log/nginx/police-monitor-access.log;
    error_log /var/log/nginx/police-monitor-error.log;

    # WebSocket support
    location /socket.io/ {
        proxy_pass http://police_monitor;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # API endpoints
    location /api/ {
        proxy_pass http://police_monitor;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # Health check
    location /health {
        proxy_pass http://police_monitor;
        access_log off;
    }

    # Static files
    location / {
        root /var/www/police-dashboard;
        try_files $uri $uri/ /index.html;
    }
}
```

### 4. Enable and Restart Nginx

```bash
# Enable site
sudo ln -s /etc/nginx/sites-available/police-monitor /etc/nginx/sites-enabled/

# Test configuration
sudo nginx -t

# Restart Nginx
sudo systemctl restart nginx
```

---

## Agent Deployment

### Automated Installation (Recommended)

```bash
# Download installation script
curl -O https://monitor.police.gov.in/install-agent.sh

# Make executable
chmod +x install-agent.sh

# Run installation
sudo ./install-agent.sh \
  --server-url https://monitor.police.gov.in \
  --station-id PS001 \
  --device-type PC \
  --auth-token <your-auth-token>
```

### Manual Installation

See `agent/install.sh` for detailed manual installation steps.

---

## Dashboard Deployment

### 1. Build Dashboard

```bash
cd /workspace/PoliceStationMonitor/dashboard

# Install dependencies
npm install

# Build for production
npm run build

# Export static files
npm run export
```

### 2. Deploy to Nginx

```bash
# Copy built files
sudo cp -r out/* /var/www/police-dashboard/

# Set permissions
sudo chown -R www-data:www-data /var/www/police-dashboard
sudo chmod -R 755 /var/www/police-dashboard
```

---

## Database Backup & Restore

### MongoDB Backup

```bash
# Create backup
mongodump --db police_monitor --out /backup/mongodb/$(date +%Y%m%d)

# Automated backup (cron)
crontab -e
# Add: 0 2 * * * /usr/bin/mongodump --db police_monitor --out /backup/mongodb/$(date +\%Y\%m\%d)
```

### MongoDB Restore

```bash
# Restore from backup
mongorestore --db police_monitor /backup/mongodb/20250101/police_monitor
```

---

## Monitoring & Maintenance

### 1. Setup Monitoring

```bash
# Install monitoring tools
sudo apt install -y htop iotop nethogs

# Monitor system resources
htop

# Monitor server logs
sudo journalctl -u police-monitor -f

# Monitor Nginx logs
sudo tail -f /var/log/nginx/police-monitor-access.log
```

### 2. Performance Optimization

**MongoDB Indexing:**

```javascript
// Connect to MongoDB
use police_monitor

// Create indexes
db.devices.createIndex({ "deviceId": 1 }, { unique: true })
db.devices.createIndex({ "stationId": 1, "deviceType": 1 })
db.devices.createIndex({ "lastSeen": -1 })

db.eventlogs.createIndex({ "deviceId": 1, "timestamp": -1 })
db.eventlogs.createIndex({ "stationId": 1, "timestamp": -1 })
db.eventlogs.createIndex({ "eventType": 1, "severity": 1 })

db.alerts.createIndex({ "stationId": 1, "createdAt": -1 })
db.alerts.createIndex({ "resolved": 1, "severity": 1 })
```

---

## Troubleshooting

### Server Issues

**Server not starting:**
```bash
# Check logs
sudo journalctl -u police-monitor -n 100

# Check MongoDB
sudo systemctl status mongod

# Check Redis
sudo systemctl status redis

# Check port availability
sudo netstat -tulpn | grep 3000
```

**High memory usage:**
```bash
# Restart server
sudo systemctl restart police-monitor

# Check MongoDB memory
mongo --eval "db.serverStatus().mem"

# Optimize MongoDB
mongo police_monitor --eval "db.runCommand({compact: 'eventlogs'})"
```

### Agent Issues

**Agent not connecting:**
```bash
# Check agent logs
sudo journalctl -u police-monitor-agent -n 100

# Test network connectivity
ping monitor.police.gov.in
curl https://monitor.police.gov.in/health

# Restart agent
sudo systemctl restart police-monitor-agent
```

---

## Security Best Practices

1. **Firewall Configuration:**
```bash
# Allow only necessary ports
sudo ufw allow 22/tcp    # SSH
sudo ufw allow 80/tcp    # HTTP
sudo ufw allow 443/tcp   # HTTPS
sudo ufw enable
```

2. **Regular Updates:**
```bash
# Update system packages
sudo apt update && sudo apt upgrade -y

# Update Node.js dependencies
cd /opt/police-monitor
sudo npm audit fix
```

3. **Access Control:**
- Use strong passwords
- Enable 2FA for admin access
- Regularly rotate API tokens
- Monitor access logs

---

## Support

For deployment assistance:
- **Email:** support@policetech.gov.in
- **Phone:** +91-XXXX-XXXXXX
- **Documentation:** https://docs.policetech.gov.in

---

**Author:** Matrix Agent  
**Version:** 1.0.0  
**Last Updated:** 2025-11-28
